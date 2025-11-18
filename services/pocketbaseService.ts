
import { pb } from './pocketbaseClient';
import { Contact, Worker, Campaign, CampaignMode, ContactStatus, CampaignStats } from '../types';

export const getActiveWorkers = async (): Promise<Worker[]> => {
  try {
    const data = await pb.collection('workers').getFullList<Worker>({
      filter: 'activo = true',
    });
    return data;
  } catch (error) {
    console.error('Error fetching active workers:', error);
    throw error;
  }
};

export const getCampaign = async (campaignId: string): Promise<Campaign | null> => {
  try {
    // PocketBase usa 'campanas' en lugar de 'campañas' por convención.
    const data = await pb.collection('campaign').getOne<Campaign>(campaignId);
    return data;
  } catch (error) {
    // PocketBase lanza un error 404 si no se encuentra, lo cual es un caso de uso esperado.
    if (error instanceof Error && 'status' in error && error.status === 404) {
      console.warn(`Campaign with id ${campaignId} not found.`);
      return null;
    }
    console.error('Error fetching campaign:', error);
    throw error;
  }
};


export const fetchContactsBatch = async (campaignId: string, mode: CampaignMode, batchSize: number): Promise<Contact[]> => {
  let filter;
  if (mode === 'Validate') {
    filter = `campaign_id = "${campaignId}" && estado = "pendiente"`;
  } else { // 'Send' mode
    filter = `campaign_id = "${campaignId}" && (estado = "pendiente" || estado = "valido")`;
  }

  try {
    const result = await pb.collection('contacts').getList<Contact>(1, batchSize, { filter });
    return result.items;
  } catch (error) {
    console.error('Error fetching contacts batch:', error);
    throw error;
  }
};

export const updateContactsStatus = async (contactIds: string[], status: ContactStatus, workerIds?: Record<string, string>): Promise<void> => {
  if (contactIds.length === 0) return;

  // PocketBase no tiene un 'upsert' masivo, por lo que realizamos las actualizaciones en paralelo.
  const updatePromises = contactIds.map(id => {
    const dataToUpdate: Partial<Contact> & { updated: string } = {
      estado: status,
      // worker_id: workerIds && workerIds[id] ? workerIds[id] : undefined, // Ensure it can be undefined
      updated: new Date().toISOString(),
    };
    if (workerIds && workerIds[id]) {
      dataToUpdate.worker_id = workerIds[id];
    }
    return pb.collection('contacts').update(id, dataToUpdate);
  });

  try {
    await Promise.all(updatePromises);
    console.log(`[PocketBase] Successfully updated status to "${status}" for ${contactIds.length} contacts.`);
  } catch (error) {
    console.error(`Error updating contacts status to ${status}:`, error);
    throw error;
  }
};

export const setWorkerInactive = async (workerId: string): Promise<void> => {
  try {
    await pb.collection('workers').update(workerId, { activo: false });
    console.log(`[PocketBase] Worker ${workerId} set to inactive.`);
  } catch (error) {
    console.error(`Error setting worker ${workerId} to inactive:`, error);
    throw error;
  }
};

export const getTotalContactsForCampaign = async (campaignId: string): Promise<number> => {
  try {
    // Obtenemos una lista con 1 elemento solo para acceder al total de items.
    const result = await pb.collection('contacts').getList(1, 1, {
      filter: `campaign_id = "${campaignId}"`,
      // No necesitamos los datos, solo el conteo.
      fields: 'id', 
    });
    return result.totalItems;
  } catch (error) {
    console.error('Error getting total contacts count:', error);
    return 0;
  }
};

export const getCampaignStats = async (campaignId: string): Promise<CampaignStats> => {
  if (!campaignId) {
    return { total: 0, processed: 0, success: 0, failed: 0 };
  }

  // Helper para obtener el conteo para un filtro específico
  const getCount = async (filter: string): Promise<number> => {
    try {
      const result = await pb.collection('contacts').getList(1, 1, {
        filter,
        fields: 'id',
        // Deshabilita la cancelación automática para permitir llamadas en paralelo
        requestKey: null,
      });
      return result.totalItems;
    } catch (error) {
      console.error(`Error getting count for filter "${filter}":`, error);
      return 0;
    }
  };

  const baseFilter = `campaign_id = "${campaignId}"`;

  // Realizamos las consultas en paralelo para mayor eficiencia
  const [total, pending, valid, sent, invalid, failed_send] = await Promise.all([
    getCount(baseFilter),
    getCount(`${baseFilter} && estado = "pendiente"`),
    getCount(`${baseFilter} && estado = "valido"`),
    getCount(`${baseFilter} && estado = "enviado"`),
    getCount(`${baseFilter} && estado = "invalido"`),
    getCount(`${baseFilter} && estado = "fallo_envio"`),
  ]);

  // Los contactos procesados son todos aquellos que ya no están en estado 'Pendiente'.
  const processed = total - pending;
  // Los éxitos totales son la suma de los que se validaron bien y los que se enviaron bien.
  const totalSuccess = valid + sent;
  // Los fallos totales son la suma de los que eran inválidos y los que fallaron al enviar.
  const totalFailed = invalid + failed_send;

  return {
    total,
    processed,
    success: totalSuccess, // Éxito general
    failed: totalFailed,   // Fallo general
    // Desglose para la UI
    pending,
    valid,
    sent,
    invalid,
    failed_send,
  };
};
