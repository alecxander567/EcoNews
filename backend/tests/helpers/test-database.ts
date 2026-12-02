import 'dotenv/config';

import { execSync } from 'node:child_process';

import { PrismaClient } from '@prisma/client';

const TEST_DATABASE_NAME = 'econews_test';

export function getTestDatabaseUrl(): string {
  const configured = process.env.TEST_DATABASE_URL?.trim();
  if (configured) {
    return configured;
  }

  const baseUrl = process.env.DATABASE_URL;
  if (!baseUrl) {
    throw new Error('DATABASE_URL is required to derive the test database URL.');
  }

  const url = new URL(baseUrl);
  url.pathname = `/${TEST_DATABASE_NAME}`;
  return url.toString();
}

function serverUrlFor(url: URL): string {
  const serverUrl = new URL(url.toString());
  serverUrl.pathname = '/mysql';
  return serverUrl.toString();
}

function assertSafeDatabaseName(name: string): void {
  if (!/^[A-Za-z0-9_]+$/.test(name)) {
    throw new Error(`Unsafe test database name: ${name}`);
  }
}

export async function ensureTestDatabase(): Promise<void> {
  const databaseUrl = getTestDatabaseUrl();
  const parsed = new URL(databaseUrl);
  const databaseName = parsed.pathname.replace(/^\//, '');

  assertSafeDatabaseName(databaseName);

  const admin = new PrismaClient({ datasourceUrl: serverUrlFor(parsed) });

  try {
    await admin.$executeRawUnsafe(
      `CREATE DATABASE IF NOT EXISTS \`${databaseName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
  } finally {
    await admin.$disconnect();
  }

  execSync('npx prisma migrate deploy', {
    cwd: process.cwd(),
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: 'inherit',
  });
}
