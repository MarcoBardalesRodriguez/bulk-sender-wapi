
import { pb } from './pocketbaseClient';
import { Contact, Worker, Campaign, CampaignMode, ContactStatus } from '../types';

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
    const data = await pb.collection('campanas').getOne<Campaign>(campaignId);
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
  const statusToFetch = mode === 'Validate' ? ContactStatus.Pending : ContactStatus.Valid;

  try {
    const result = await pb.collection('contacts').getList<Contact>(1, batchSize, {
      filter: `campaña_id = "${campaignId}" && estado = "${statusToFetch}"`,
    });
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
    const dataToUpdate: Partial<Contact> & { fecha_actualizacion: string } = {
      estado: status,
      fecha_actualizacion: new Date().toISOString(),
    };
    if (workerIds && workerIds[id]) {
      dataToUpdate.trabajador_id = workerIds[id];
    }
    return pb.collection('contacts').update(id, dataToUpdate);
  });

  try {
    await Promise.all(updatePromises);
  } catch (error) {
    console.error(`Error updating contacts status to ${status}:`, error);
    throw error;
  }
};

export const getTotalContactsForCampaign = async (campaignId: string): Promise<number> => {
  try {
    // Obtenemos una lista con 1 elemento solo para acceder al total de items.
    const result = await pb.collection('contacts').getList(1, 1, {
      filter: `campaña_id = "${campaignId}"`,
      // No necesitamos los datos, solo el conteo.
      fields: 'id', 
    });
    return result.totalItems;
  } catch (error) {
    console.error('Error getting total contacts count:', error);
    return 0;
  }
};
