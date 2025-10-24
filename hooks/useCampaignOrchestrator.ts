
import { useState, useRef, useCallback, useEffect } from 'react';
import { Contact, Worker, CampaignMode, ContactStatus, CampaignStats } from '../types';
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
  const [status, setStatus] = useState<'Idle' | 'Running' | 'Paused' | 'Finished' | 'Sleeping'>('Idle');
  const [logs, setLogs] = useState<string[]>([]);
  const [stats, setStats] = useState<CampaignStats>({ total: 0, processed: 0, success: 0, failed: 0 });
  const [workers, setWorkers] = useState<Worker[]>([]);

  const stateRef = useRef({ status });
  stateRef.current.status = status;

  const timeoutRef = useRef<number | null>(null);

  const addLog = useCallback((message: string) => {
    const timestamp = new Date().toLocaleTimeString();
    setLogs(prev => [`[${timestamp}] ${message}`, ...prev.slice(0, 99)]);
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
        await pocketbaseService.updateContactsStatus(contactIds, ContactStatus.Sending);

        const workers = await pocketbaseService.getActiveWorkers();
        if (workers.length === 0) {
            addLog('CRITICAL: No active workers found. Pausing campaign.');
            setStatus('Paused');
            await pocketbaseService.updateContactsStatus(contactIds, mode === 'Validate' ? ContactStatus.Pending : ContactStatus.Valid); // Revert status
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
                    const result = await evolutionApiService.validateContact(contact.numero_telefono, worker);
                    return { contactId: contact.id, workerId: worker.id, success: result.exists };
                } else {
                    await evolutionApiService.sendMessage(contact.numero_telefono, campaign!.mensaje, worker);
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
        const successStatus = mode === 'Validate' ? ContactStatus.Valid : ContactStatus.Sent;
        const failureStatus = mode === 'Validate' ? ContactStatus.Invalid : ContactStatus.Failed;

        await Promise.all([
            pocketbaseService.updateContactsStatus(successfulUpdates, successStatus, workerAssignments),
            pocketbaseService.updateContactsStatus(failedUpdates, failureStatus, workerAssignments),
        ]);
        
        setStats(prev => ({
            ...prev,
            processed: prev.processed + batch.length,
            success: prev.success + successfulUpdates.length,
            failed: prev.failed + failedUpdates.length,
        }));
        
        addLog(`Batch finished. Success: ${successfulUpdates.length}, Failed: ${failedUpdates.length}.`);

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
      try {
        addLog("Buscando workers activos al iniciar...");
        const activeWorkers = await pocketbaseService.getActiveWorkers();
        setWorkers(activeWorkers);
        addLog(`Se encontraron ${activeWorkers.length} workers activos.`);
      } catch (error) {
        addLog(`Error al buscar workers: ${(error as Error).message}`);
      }
    };
    fetchInitialWorkers();
  }, [addLog]);

  return {
    campaignId, setCampaignId,
    mode, setMode,
    isWarmingUp, setIsWarmingUp,
    status,
    logs,
    stats,
    workers,
    startCampaign,
    pauseCampaign,
    resumeCampaign
  };
};
