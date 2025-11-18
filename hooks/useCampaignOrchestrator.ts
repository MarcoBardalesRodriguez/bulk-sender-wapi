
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
  const [overallStats, setOverallStats] = useState<CampaignStats | null>(null); // Keep overallStats
  const [workers, setWorkers] = useState<Worker[]>([]); // Keep workers
  // Contador de fallos por worker
  const workerFailures = useRef<Map<string, number>>(new Map());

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
    // Usar la zona horaria de Perú (UTC-5) para consistencia
    const now = new Date();
    const peruTimeString = now.toLocaleString('en-US', { timeZone: 'America/Lima' });
    const peruDate = new Date(peruTimeString);
    const currentHour = peruDate.getHours();

    addLog(`Checking operating hours. Current time in Peru (UTC-5): ${peruDate.toLocaleTimeString()}. Hour: ${currentHour}`);
    for (const window of OPERATING_WINDOWS) {
      if (currentHour >= window.start && currentHour < window.end) {
        return { inWindow: true, waitMs: 0 };
      }
    }
    
    let nextWindowStart = OPERATING_WINDOWS.find(w => w.start > currentHour)?.start;
    if (!nextWindowStart) { // Past last window, wait for tomorrow's first window
        nextWindowStart = OPERATING_WINDOWS[0].start;
    }
    
    const nextWindowDate = new Date(peruDate.getTime()); // Start with current Peru time
    if (nextWindowStart <= currentHour) { // Tomorrow
        nextWindowDate.setDate(nextWindowDate.getDate() + 1);
    }
    nextWindowDate.setHours(nextWindowStart, 0, 0, 0);

    const waitMs = nextWindowDate.getTime() - peruDate.getTime();
    return { inWindow: false, waitMs };
  }, []);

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

  const handleWorkerFailure = useCallback(async (workerId: string) => {
    const currentFailures = workerFailures.current.get(workerId) || 0;
    workerFailures.current.set(workerId, currentFailures + 1);

    if (currentFailures + 1 >= 5) {
      addLog(`Worker ${workerId} has failed too many times. Disabling it.`);
      try {
        await pocketbaseService.setWorkerInactive(workerId);
        await refreshWorkers(); // Recargar la lista de workers activos
      } catch (error) { addLog(`Error disabling worker ${workerId}: ${(error as Error).message}`); }
    }
  }, [addLog, refreshWorkers]);

  const processBatch = useCallback(async () => {
    addLog('Starting new batch processing cycle.');
    
    const { inWindow, waitMs } = checkOperatingHours();
    if (!inWindow) {
        const waitHours = (waitMs / (1000 * 60 * 60)).toFixed(2);
        addLog(`Outside operating hours. Sleeping for ${waitHours} hours.`);
        setStatus('Sleeping');
        // Schedule a re-check after the sleep duration.
        // The callback will set status to 'Running' which triggers the useEffect.
        timeoutRef.current = window.setTimeout(() => {
            if (status === 'Sleeping') { // Ensure we only resume if still sleeping
                setStatus('Running'); // This will trigger the useEffect to call processBatch
            }
        }, waitMs);
        return;
    }
    // If we reach here, we are in operating hours.
    // If status was 'Sleeping', it means the timeout just fired and set it to 'Running'.
    // The useEffect will then call this processBatch.
    // If status is not 'Running' here, it means it was paused/finished externally.
    if (status !== 'Running') {
        addLog(`Process halted externally (status: ${status}).`);
        return;
    }

    try {
        const batchSize = isWarmingUp ? WARMUP_BATCH_SIZE : DEFAULT_BATCH_SIZE;
        addLog(`Fetching batch of up to ${batchSize} contacts...`);
        const batch = await pocketbaseService.fetchContactsBatch(campaignId, mode, batchSize);

        if (batch.length === 0 && status === 'Running') { // Only finish if still running
            addLog('No more contacts to process for this campaign. Finished!');
            setStatus('Finished');
            return;
        }
        if (batch.length === 0) { // If no contacts but status is not Running, just return
            addLog('No more contacts to process, but campaign is not running.');
            return;
        }
        
        addLog(`Found ${batch.length} contacts. Locking them with 'Enviando' status.`);
        const contactIds = batch.map(c => c.id);
        await pocketbaseService.updateContactsStatus(contactIds, 'enviando');

        const activeWorkers = await pocketbaseService.getActiveWorkers();
        if (activeWorkers.length === 0) {
            addLog('CRITICAL: No active workers found. Pausing campaign.');
            setStatus('Paused');
            addLog(`Reverting status for ${contactIds.length} contacts.`);
            await pocketbaseService.updateContactsStatus(contactIds, mode === 'Validate' ? "pendiente" : "valido"); // Revert status
            return;
        }
        
        const campaign = await pocketbaseService.getCampaign(campaignId); // Fetch campaign details
        if (mode === 'Send' && (!campaign || !campaign.configuracion)) {
            addLog('CRITICAL: Campaign configuration (payload) not found. Pausing campaign.');
            setStatus('Paused');
            addLog(`Reverting status for ${contactIds.length} contacts due to missing configuration.`);
            await pocketbaseService.updateContactsStatus(contactIds, 'valido');
            return;
        }

        // El SDK de PocketBase ya parsea el campo JSON, por lo que `campaign.configuracion` es un objeto.
        const messagePayload = mode === 'Send' ? campaign!.configuracion : null;
        if (mode === 'Send' && messagePayload) {
            addLog('Successfully loaded campaign message configuration.');
        }

        addLog(`Processing ${batch.length} contacts with ${activeWorkers.length} workers.`);
        const promises = batch.map((contact, index) => {
            const worker = activeWorkers[index % activeWorkers.length];
            
            const process = async () => {
                await new Promise(resolve => setTimeout(resolve, Math.random() * PAUSE_BETWEEN_MESSAGES_MS));
                // Check if campaign was paused/stopped while waiting for message delay
                if (status !== 'Running') { // Use current status from closure
                    throw new Error('Campaign halted during message delay.');
                }
                if (mode === 'Validate') {
                    const result = await evolutionApiService.validateContact(worker, contact.numero);
                    return { contactId: contact.id, workerId: worker.id, success: result.exists };
                } else {
                    if (!messagePayload) {
                        throw new Error('Message payload is not available for sending.');
                    }
                    // Construye el payload final para este contacto específico
                    const contactPayload = { ...messagePayload, number: contact.numero };

                    addLog(`Enviando payload a evolutionApiService.sendPayload con worker ${worker.id} y contacto ${contact.numero}`);

                    const result = await evolutionApiService.sendPayload(worker, 'sendList', contactPayload);
                    return { contactId: contact.id, workerId: worker.id, success: result.success };
                }
            };
            return process();
        });

        const results = await Promise.allSettled(promises); // Wait for all messages in batch

        const successfulUpdates: string[] = [];
        const failedUpdates: string[] = [];
        const workerAssignments: Record<string, string> = {};

        results.forEach(res => {
            if (res.status === 'fulfilled' && res.value.success) {
                successfulUpdates.push(res.value.contactId);
                addLog(`SUCCESS: Contact ${res.value.contactId} processed by worker ${res.value.workerId}.`);
                workerAssignments[res.value.contactId] = res.value.workerId;
            } else {
                const contactId = res.status === 'fulfilled' ? res.value.contactId : res.reason?.contactId;
                const workerId = res.status === 'fulfilled' ? res.value.workerId : res.reason?.workerId;
                if (contactId) failedUpdates.push(contactId);

                if (workerId) handleWorkerFailure(workerId)

                if (contactId) addLog(`FAILED: Contact ${contactId} processed by worker ${workerId || 'N/A'}.`);
                if (contactId && workerId) workerAssignments[contactId] = workerId;
                addLog(`Processing failed for a contact. Reason: ${res.status === 'rejected' ? res.reason.message : 'API returned failure'}`);
            }
        });
        
        // Only update statuses if the campaign is still running
        if (status !== 'Running') {
            addLog('Campaign status changed during batch processing. Skipping database updates for this batch.');
            return;
        }

        addLog('Updating contact statuses in database...');
        const successStatus = mode === 'Validate' ? "valido" : "enviado";
        const failureStatus = mode === 'Validate' ? "invalido" : "fallo_envio";

        await Promise.all([
            pocketbaseService.updateContactsStatus(successfulUpdates, successStatus, workerAssignments),
            pocketbaseService.updateContactsStatus(failedUpdates, failureStatus, workerAssignments),
        ]);
        
        const batchSuccessCount = successfulUpdates.length;
        const batchFailedCount = failedUpdates.length;

        setStats(prev => ({
            ...prev,
            processed: Math.min(prev.processed + batch.length, prev.total),
            success: prev.success + batchSuccessCount,
            failed: prev.failed + batchFailedCount,
        }));
        
        addLog(`Batch finished. Success: ${batchSuccessCount}, Failed: ${batchFailedCount}.`);

    } catch (error: any) {
        addLog(`An unexpected error occurred: ${(error as Error).message}. Pausing.`);
        setStatus('Paused');
        return;
    }

    const pauseDuration = isWarmingUp ? WARMUP_PAUSE_BETWEEN_BATCHES_MS : DEFAULT_PAUSE_BETWEEN_BATCHES_MS;
    addLog(`Waiting for ${pauseDuration / 1000} seconds before next batch.`);
    timeoutRef.current = window.setTimeout(() => {
        if (status === 'Running') { // Only continue if still running
            setStatus('Running'); // This will trigger the useEffect to call processBatch
        }
    }, pauseDuration);
  }, [
    addLog,
    checkOperatingHours,
    setStatus,
    status, // Dependency for internal status checks and timeout callbacks
    isWarmingUp,
    campaignId,
    mode,
    setStats,
    pocketbaseService,
    evolutionApiService,
    PAUSE_BETWEEN_MESSAGES_MS,
    DEFAULT_BATCH_SIZE,
    WARMUP_BATCH_SIZE,
    DEFAULT_PAUSE_BETWEEN_BATCHES_MS,
    WARMUP_PAUSE_BETWEEN_BATCHES_MS,
    handleWorkerFailure,
  ]);
  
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
    // processBatch will be called by the useEffect below when status becomes 'Running'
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
    addLog('Campaign resumed. Waiting for next batch cycle.');
  }, [addLog]);

  const stopCampaign = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    setStatus('Finished');
    addLog('Campaña finalizada forzosamente por el usuario.');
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
    // Este efecto es el despachador central para processBatch
    if (status === 'Running') {
      // Limpia cualquier timeout existente para prevenir llamadas duplicadas
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      processBatch();
    }

    // Función de limpieza para el timeout cuando el estado cambia o el componente se desmonta
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    };
  }, [status, processBatch]);
  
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
