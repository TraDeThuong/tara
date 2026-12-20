import { env } from '../config/env.js';
import { prisma } from '../db/prisma.js';
import { logger } from '../logging/logger.js';
import { captureError } from '../observability/error-tracking.js';

export type MaintenanceTaskFn = () => Promise<void>;

interface RegisteredTask {
  name: string;
  run: MaintenanceTaskFn;
}

const registeredTasks: RegisteredTask[] = [
  {
    name: 'cleanupExpiredSessions',
    async run() {
      const result = await prisma.session.deleteMany({
        where: {
          expiresAt: {
            lt: new Date(),
          },
        },
      });
      if (result.count > 0) {
        logger.info({ deletedCount: result.count }, 'Cleaned up expired sessions');
      }
    },
  },
];

let maintenanceTimer: NodeJS.Timeout | null = null;
let isRunningCycle = false;

/**
 * Register a domain module maintenance task (e.g., stale PENDING MediaAsset cleanup)
 * without coupling `shared/` to feature modules.
 */
export function registerMaintenanceTask(name: string, run: MaintenanceTaskFn): void {
  if (registeredTasks.some((task) => task.name === name)) {
    return;
  }
  registeredTasks.push({ name, run });
}

/**
 * Execute all registered maintenance tasks sequentially with isolated error logging.
 */
export async function runMaintenanceCycle(): Promise<void> {
  if (isRunningCycle) {
    return;
  }
  isRunningCycle = true;

  try {
    for (const task of registeredTasks) {
      try {
        await task.run();
      } catch (error) {
        logger.error({ err: error, task: task.name }, 'Maintenance task failed');
        captureError(error, { source: 'maintenance', task: task.name });
      }
    }
  } finally {
    isRunningCycle = false;
  }
}

/**
 * Start the periodic background maintenance timer in non-test environments.
 */
export function startMaintenanceScheduler(): void {
  if (
    maintenanceTimer ||
    env.NODE_ENV === 'test' ||
    env.MAINTENANCE_INTERVAL_MINUTES <= 0
  ) {
    return;
  }

  const intervalMs = env.MAINTENANCE_INTERVAL_MINUTES * 60 * 1000;
  maintenanceTimer = setInterval(() => {
    void runMaintenanceCycle();
  }, intervalMs);
  maintenanceTimer.unref();
}

/**
 * Stop the periodic background maintenance timer during graceful shutdown.
 */
export function stopMaintenanceScheduler(): void {
  if (maintenanceTimer) {
    clearInterval(maintenanceTimer);
    maintenanceTimer = null;
  }
}
