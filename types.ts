/**
 * ====================================================================
 * TYPES FOR CSV FILES
 * ====================================================================
 */

export type ContactStatus = 'pendiente' | 'enviando' | 'enviado' | 'valido' | 'invalido' | 'fallo_envio';

export interface Contact {
  number: string;
  status: ContactStatus;
}

export type WorkerStatus = 'libre' | 'ocupado' | 'desconectado';

export interface Worker {
  instancia: string;
  key: string;
  server: string;
  entrenamiento: boolean;
  activo: boolean;
  status: WorkerStatus;
}


/**
 * ====================================================================
 * TYPES FOR JSON FILES
 * ====================================================================
 */

export type ProcessMode = 'Validación' | 'Envío';
export type ProcessEndpoint = 'sendList' | 'sendText' | 'sendButtons';

export interface JSONProcessConfig {
  config: {
    mode: ProcessMode;
    endpoint: ProcessEndpoint;
    validateBeforeSend: boolean;
    batchSize: number;
    pauseBetweenBatchesMs: number;
    pauseBetweenMessagesMs: number;
    operatingWindows: Array<{
      start: number;
      end: number;
    }>;
  };
  payload: {
    number: string | null;
    title: string;
    description: string;
    buttonText: string;
    footerText: string;
    sections: Array<{
      title: string;
      rows: Array<{
        title: string;
        description: string;
        rowId: string;
      }>;
    }>;
    delay: number;
  };
}

/**
 * ====================================================================
 * TYPES FOR PROCESS MANAGEMENT
 * ====================================================================
 */

export type ProcessStatus = 'Inactivo' | 'Procesando' | 'Pausado' | 'Detenido' | 'Suspendido' | 'Completado';

export interface Process {
  id: string;
  endpoint: ProcessEndpoint;
  mode: ProcessMode;
  status: ProcessStatus;
  configuracion: Record<string, any>;
}

export interface ProcessStats {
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
