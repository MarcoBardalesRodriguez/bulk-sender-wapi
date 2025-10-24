
export enum ContactStatus {
  Pending = 'Pendiente',
  Valid = 'Valido',
  Invalid = 'Invalido',
  Sending = 'Enviando',
  Sent = 'Enviado',
  Failed = 'Fallo_Envio',
}

export interface Contact {
  id: string;
  numero_telefono: string;
  campaña_id: string;
  estado: ContactStatus;
  trabajador_id: string | null;
  fecha_actualizacion: string;
}

export interface Worker {
  id: string;
  url_base: string;
  api_key: string;
  activo: boolean;
}

export interface Campaign {
  id: string;
  nombre_campaña: string;
  mensaje: string;
}

export type CampaignMode = 'Validate' | 'Send';

export interface CampaignStats {
  total: number;
  processed: number;
  success: number;
  failed: number;
}
