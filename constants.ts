// --- Configuración Global de la API ---
export const INSTANCE_NAME = 'i51908885481';
export const API_KEY = 'AE3011B66576-4554-813A-D455A6AA8861'; 
export const BASE_URL = 'https://main.ipanplataforma.com';
export const RECIPIENT_NUMBER = '51925214315'; 



// --- ...
export const DEFAULT_BATCH_SIZE = 20;
export const WARMUP_BATCH_SIZE = 5;

export const DEFAULT_PAUSE_BETWEEN_BATCHES_MS = 15000; // 15 seconds
export const WARMUP_PAUSE_BETWEEN_BATCHES_MS = 60000; // 1 minute

export const PAUSE_BETWEEN_MESSAGES_MS = 500; // 0.5 seconds

// 24-hour format
export const OPERATING_WINDOWS = [
  { start: 8, end: 10 }, // Breakfast
  { start: 12, end: 14 }, // Lunch
  { start: 18, end: 21 }, // Post-work
];
