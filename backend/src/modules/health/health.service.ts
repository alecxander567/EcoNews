import { pingDatabase } from '../../infrastructure/database/prisma';

export interface LivenessStatus {
  status: 'ok';
  service: string;
  uptimeSeconds: number;
  timestamp: string;
}

export interface ReadinessStatus {
  status: 'ready' | 'not_ready';
  service: string;
  checks: {
    database: 'up' | 'down';
  };
  timestamp: string;
}

const SERVICE_NAME = 'econews-api';

/** Liveness answers "is the process running?" and never touches dependencies. */
export function getLivenessStatus(): LivenessStatus {
  return {
    status: 'ok',
    service: SERVICE_NAME,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  };
}

/** Readiness answers "can this instance serve traffic?" and checks the database. */
export async function getReadinessStatus(): Promise<ReadinessStatus> {
  const databaseUp = await pingDatabase();

  return {
    status: databaseUp ? 'ready' : 'not_ready',
    service: SERVICE_NAME,
    checks: { database: databaseUp ? 'up' : 'down' },
    timestamp: new Date().toISOString(),
  };
}
