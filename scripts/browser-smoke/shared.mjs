export const DEFAULT_TIMEOUT_MS = 15000;
export const POLL_INTERVAL_MS = 100;

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
