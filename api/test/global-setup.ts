import { execSync } from 'child_process';
import { PrismaClient } from '@prisma/client';
import { loadTestEnv } from './env';

export default async function setup() {
  loadTestEnv();
  const db = new PrismaClient();
  await db.$executeRawUnsafe('DROP SCHEMA IF EXISTS nominull_test CASCADE');
  await db.$disconnect();
  execSync('npx prisma migrate deploy', { stdio: 'ignore', env: process.env });
}
