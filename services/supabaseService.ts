
import { supabase } from './supabaseClient';
import { Contact, Worker, Campaign, CampaignMode, ContactStatus } from '../types';

export const getActiveWorkers = async (): Promise<Worker[]> => {
  const { data, error } = await supabase
    .from('workers')
    .select('*')
    .eq('activo', true);

  if (error) {
    console.error('Error fetching active workers:', error);
    throw error;
  }
  return data || [];
};

export const getCampaign = async (campaignId: string): Promise<Campaign | null> => {
    const { data, error } = await supabase
        .from('campañas')
        .select('*')
        .eq('id', campaignId)
        .single();

    if (error) {
        console.error('Error fetching campaign:', error);
        // It might not be found, which is not a critical error
        return null;
    }
    return data;
};


export const fetchContactsBatch = async (campaignId: string, mode: CampaignMode, batchSize: number): Promise<Contact[]> => {
    const statusToFetch = mode === 'Validate' ? ContactStatus.Pending : ContactStatus.Valid;

    const { data, error } = await supabase
        .from('contacts')
        .select('*')
        .eq('campaña_id', campaignId)
        .eq('estado', statusToFetch)
        .limit(batchSize);

    if (error) {
        console.error('Error fetching contacts batch:', error);
        throw error;
    }
    return data || [];
};

export const updateContactsStatus = async (contactIds: string[], status: ContactStatus, workerIds?: Record<string, string>): Promise<void> => {
    if (contactIds.length === 0) return;

    const updates = contactIds.map(id => ({
        id,
        estado: status,
        trabajador_id: workerIds ? workerIds[id] : undefined,
        fecha_actualizacion: new Date().toISOString(),
    }));

    const { error } = await supabase.from('contacts').upsert(updates);

    if (error) {
        console.error(`Error updating contacts status to ${status}:`, error);
        throw error;
    }
};

export const getTotalContactsForCampaign = async (campaignId: string): Promise<number> => {
    const { count, error } = await supabase
        .from('contacts')
        .select('*', { count: 'exact', head: true })
        .eq('campaña_id', campaignId);

    if (error) {
        console.error('Error getting total contacts count:', error);
        return 0;
    }
    return count || 0;
};
