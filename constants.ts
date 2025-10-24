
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
