import { logger } from '../telemetry/index.js';
import { purgeExpiredSoftDeletedUsers } from './users.js';

const DAY_IN_MS = 24 * 60 * 60 * 1000;

// Catches errors so a transient DB failure does not stop the schedule. Logs
// the count even when it is zero, to show the job is alive.
export const runSoftDeletePurgeOnce = async (): Promise<void> => {
  try {
    const purged = await purgeExpiredSoftDeletedUsers();
    logger.info('soft-delete purge complete', { purged });
  } catch (error) {
    logger.error('soft-delete purge failed', {
      error: error instanceof Error ? error.message : String(error)
    });
  }
};

export const startSoftDeletePurger = (intervalMs: number = DAY_IN_MS): (() => void) => {
  void runSoftDeletePurgeOnce();
  const timer = setInterval(() => {
    void runSoftDeletePurgeOnce();
  }, intervalMs);
  if (typeof timer === 'object' && timer !== null && 'unref' in timer) {
    timer.unref();
  }
  return () => clearInterval(timer);
};
