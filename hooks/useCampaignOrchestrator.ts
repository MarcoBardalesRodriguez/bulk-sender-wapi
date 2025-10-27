
import { useState, useRef, useCallback, useEffect } from 'react';
import { CampaignStatus, Worker, CampaignMode, CampaignStats } from '../types';
import * as pocketbaseService from '../services/pocketbaseService';
import * as evolutionApiService from '../services/evolutionApiService';
import {
  DEFAULT_BATCH_SIZE,
  WARMUP_BATCH_SIZE,
  DEFAULT_PAUSE_BETWEEN_BATCHES_MS,
  WARMUP_PAUSE_BETWEEN_BATCHES_MS,
  PAUSE_BETWEEN_MESSAGES_MS,
  OPERATING_WINDOWS,
} from '../constants';

export const useCampaignOrchestrator = () => {
  const [campaignId, setCampaignId] = useState<string>('');
  const [mode, setMode] = useState<CampaignMode>('Validate');
  const [isWarmingUp, setIsWarmingUp] = useState<boolean>(false);
  const [status, setStatus] = useState<CampaignStatus>('Idle');
  const [logs, setLogs] = useState<string[]>([]);
  const [stats, setStats] = useState<CampaignStats>({ total: 0, processed: 0, success: 0, failed: 0 });
  const [overallStats, setOverallStats] = useState<CampaignStats | null>(null);
  const [workers, setWorkers] = useState<Worker[]>([]);

  const stateRef = useRef({ status });
  stateRef.current.status = status;

  const timeoutRef = useRef<number | null>(null);

  const addLog = useCallback((message: string) => {
    const timestamp = new Date().toLocaleTimeString();
    setLogs(prev => [`[${timestamp}] ${message}`, ...prev.slice(0, 99)]);
  }, []);

  // Wrapper para limpiar las stats generales cuando cambia el ID de campaña
  const handleSetCampaignId = useCallback((id: string) => {
    setCampaignId(id);
    setOverallStats(null);
  }, []);

  const checkOperatingHours = useCallback(() => {
    const now = new Date();
    const currentHour = now.getHours();
    for (const window of OPERATING_WINDOWS) {
      if (currentHour >= window.start && currentHour < window.end) {
        return { inWindow: true, waitMs: 0 };
      }
    }
    
    let nextWindowStart = OPERATING_WINDOWS.find(w => w.start > currentHour)?.start;
    if (!nextWindowStart) { // Past last window, wait for tomorrow's first window
        nextWindowStart = OPERATING_WINDOWS[0].start;
    }
    
    const nextWindowDate = new Date();
    if (nextWindowStart <= currentHour) { // Tomorrow
        nextWindowDate.setDate(nextWindowDate.getDate() + 1);
    }
    nextWindowDate.setHours(nextWindowStart, 0, 0, 0);

    const waitMs = nextWindowDate.getTime() - now.getTime();
    return { inWindow: false, waitMs };
  }, []);

  const processBatch = async () => {
    addLog('Starting new batch processing cycle.');
    
    if (stateRef.current.status !== 'Running') {
        addLog('Process halted externally.');
        return;
    }

    const { inWindow, waitMs } = checkOperatingHours();
    if (!inWindow) {
        const waitHours = (waitMs / (1000 * 60 * 60)).toFixed(2);
        addLog(`Outside operating hours. Sleeping for ${waitHours} hours.`);
        setStatus('Sleeping');
        timeoutRef.current = window.setTimeout(processBatch, waitMs);
        return;
    }
    if (status === 'Sleeping') setStatus('Running');

    try {
        const batchSize = isWarmingUp ? WARMUP_BATCH_SIZE : DEFAULT_BATCH_SIZE;
        addLog(`Fetching batch of up to ${batchSize} contacts...`);
        const batch = await pocketbaseService.fetchContactsBatch(campaignId, mode, batchSize);

        if (batch.length === 0) {
            addLog('No more contacts to process for this campaign. Finished!');
            setStatus('Finished');
            return;
        }

        addLog(`Found ${batch.length} contacts. Locking them with 'Enviando' status.`);
        const contactIds = batch.map(c => c.id);
        await pocketbaseService.updateContactsStatus(contactIds, 'enviando');

        const workers = await pocketbaseService.getActiveWorkers();
        if (workers.length === 0) {
            addLog('CRITICAL: No active workers found. Pausing campaign.');
            setStatus('Paused');
            await pocketbaseService.updateContactsStatus(contactIds, mode === 'Validate' ? "pendiente" : "valido"); // Revert status
            return;
        }
        
        const campaign = await pocketbaseService.getCampaign(campaignId);
        if (mode === 'Send' && !campaign?.mensaje) {
            addLog('CRITICAL: Campaign message not found. Pausing campaign.');
            setStatus('Paused');
            return;
        }

        addLog(`Processing ${batch.length} contacts with ${workers.length} workers.`);
        const promises = batch.map((contact, index) => {
            const worker = workers[index % workers.length];
            
            const process = async () => {
                await new Promise(resolve => setTimeout(resolve, Math.random() * PAUSE_BETWEEN_MESSAGES_MS));
                if (mode === 'Validate') {
                    const result = await evolutionApiService.validateContact(worker, contact.numero);
                    return { contactId: contact.id, workerId: worker.id, success: result.exists };
                } else {
                    await evolutionApiService.sendMessage(worker, contact.numero, campaign!.mensaje);
                    return { contactId: contact.id, workerId: worker.id, success: true };
                }
            };
            return process();
        });

        const results = await Promise.allSettled(promises);

        const successfulUpdates: string[] = [];
        const failedUpdates: string[] = [];
        const workerAssignments: Record<string, string> = {};

        results.forEach(res => {
            if (res.status === 'fulfilled' && res.value.success) {
                successfulUpdates.push(res.value.contactId);
                workerAssignments[res.value.contactId] = res.value.workerId;
            } else {
                if(res.status === 'fulfilled') {
                  failedUpdates.push(res.value.contactId);
                  workerAssignments[res.value.contactId] = res.value.workerId;
                } else if(res.reason?.contactId) {
                  failedUpdates.push(res.reason.contactId);
                  workerAssignments[res.reason.contactId] = res.reason.workerId;
                }
                addLog(`Processing failed for a contact. Reason: ${res.status === 'rejected' ? res.reason.message : 'API returned failure'}`);
            }
        });
        
        addLog('Updating contact statuses in database...');
        const successStatus = mode === 'Validate' ? "valido" : "enviado";
        const failureStatus = mode === 'Validate' ? "invalido" : "fallo_envio";

        await Promise.all([
            pocketbaseService.updateContactsStatus(successfulUpdates, successStatus, workerAssignments),
            pocketbaseService.updateContactsStatus(failedUpdates, failureStatus, workerAssignments),
        ]);
        
        // Lógica mejorada para actualizar estadísticas en tiempo real
        const batchSuccessCount = successfulUpdates.length;
        const batchFailedCount = failedUpdates.length;

        setStats(prev => ({
            ...prev,
            // Aseguramos que 'processed' no exceda el total
            processed: Math.min(prev.processed + batch.length, prev.total),
            success: prev.success + batchSuccessCount,
            failed: prev.failed + batchFailedCount,
        }));
        
        addLog(`Batch finished. Success: ${batchSuccessCount}, Failed: ${batchFailedCount}.`);

    } catch (error) {
        addLog(`An unexpected error occurred: ${(error as Error).message}. Pausing.`);
        setStatus('Paused');
        return;
    }

    const pauseDuration = isWarmingUp ? WARMUP_PAUSE_BETWEEN_BATCHES_MS : DEFAULT_PAUSE_BETWEEN_BATCHES_MS;
    addLog(`Waiting for ${pauseDuration / 1000} seconds before next batch.`);
    timeoutRef.current = window.setTimeout(processBatch, pauseDuration);
  };
  
  const startCampaign = useCallback(async () => {
    if (!campaignId) {
        addLog('Error: Campaign ID is required.');
        return;
    }
    setLogs([]);
    addLog(`Starting campaign ${campaignId} in '${mode}' mode.`);
    const total = await pocketbaseService.getTotalContactsForCampaign(campaignId);
    setStats({ total, processed: 0, success: 0, failed: 0 });
    addLog(`Found ${total} total contacts for this campaign.`);
    setStatus('Running');
    processBatch();
  }, [campaignId, mode, addLog, isWarmingUp]);

  const pauseCampaign = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    setStatus('Paused');
    addLog('Campaign paused by user.');
  }, [addLog]);
  
  const resumeCampaign = useCallback(() => {
    setStatus('Running');
    addLog('Campaign resumed by user.');
    processBatch();
  }, [addLog]);

  const stopCampaign = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    setStatus('Finished');
    addLog('Campaña finalizada forzosamente por el usuario.');
  }, [addLog]);

  const refreshWorkers = useCallback(async () => {
    addLog("Refrescando lista de workers activos...");
    try {
      const activeWorkers = await pocketbaseService.getActiveWorkers();
      setWorkers(activeWorkers);
      addLog(`Se encontraron ${activeWorkers.length} workers activos.`);
    } catch (error) {
      addLog(`Error al refrescar workers: ${(error as Error).message}`);
    }
  }, [addLog]);

  const refreshStats = useCallback(async () => {
    if (!campaignId) {
      addLog("Por favor, introduce un ID de campaña para obtener estadísticas.");
      return;
    }
    addLog(`Obteniendo estadísticas para la campaña ${campaignId}...`);
    const newStats = await pocketbaseService.getCampaignStats(campaignId);
    setOverallStats(newStats);
    addLog("Estadísticas actualizadas.");
  }, [campaignId, addLog]);


  useEffect(() => {
    return () => { // Cleanup on unmount
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);
  
  // Efecto para cargar los workers activos al montar el componente
  useEffect(() => {
    const fetchInitialWorkers = async () => {
      refreshWorkers(); // Usamos la nueva función para cargar los workers iniciales
    };
    fetchInitialWorkers();
  }, [refreshWorkers]);

  return {
    campaignId, setCampaignId: handleSetCampaignId,
    mode, setMode,
    isWarmingUp, setIsWarmingUp,
    status,
    logs,
    stats,
    overallStats,
    workers,
    startCampaign,
    pauseCampaign,
    resumeCampaign,
    stopCampaign,
    refreshWorkers, // Exponemos la función refreshWorkers
    refreshStats,
  };
};
