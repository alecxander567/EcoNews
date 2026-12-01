import { pingDatabase } from '../../infrastructure/database/prisma';

export interface HealthStatus {
  status: 'ok' | 'degraded';
  service: string;
  database: 'up' | 'down';
  timestamp: string;
}

export async function getHealthStatus(): Promise<HealthStatus> {
  const databaseUp = await pingDatabase();

  return {
    status: databaseUp ? 'ok' : 'degraded',
    service: 'econews-api',
    database: databaseUp ? 'up' : 'down',
    timestamp: new Date().toISOString(),
  };
}
