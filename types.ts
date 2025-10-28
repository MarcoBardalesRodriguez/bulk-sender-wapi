
/**
 * Representa el estado de un contacto individual en la base de datos.
 */
export type ContactStatus = 'pendiente' | 'enviando' | 'enviado' | 'valido' | 'invalido' | 'fallo_envio';

/**
 * Representa el estado general del orquestador de la campaña.
 */
export type CampaignStatus = 'Idle' | 'Running' | 'Paused' | 'Sleeping' | 'Finished';


export interface Contact {
  id: string;
  campaign_id: string | null;
  worker_id: string | null;
  numero: string;
  estado: ContactStatus;
  updated: string;
}

export interface Worker {
  id: string;
  instancia: string;
  key: string;
  server: string;
  entrenamiento: boolean;
  activo: boolean;
}

export interface Campaign {
  id: string;
  nombre: string;
  mensaje: string;
  activo: boolean;
  configuracion: Record<string, any>;
}

export type CampaignMode = 'Validate' | 'Send';

export interface CampaignStats {
  total: number;
  processed: number;
  success: number; // Para estadísticas en tiempo real
  failed: number;  // Para estadísticas en tiempo real
  // Para estadísticas generales
  pending?: number;
  valid?: number;
  sent?: number;
  invalid?: number;
  failed_send?: number;
}
