import { PrismaClient } from '@prisma/client';
import { logger } from './logger.js';

let prismaInstance: PrismaClient | null = null;

export function getPrisma(): PrismaClient {
  if (prismaInstance) {
    return prismaInstance;
  }

  prismaInstance = new PrismaClient({
    log: [
      { level: 'warn', emit: 'event' },
      { level: 'error', emit: 'event' },
    ],
  });

  prismaInstance.$on('warn', (e) => {
    logger.warn({ prisma: 'warn', message: e.message }, 'Prisma warning');
  });

  prismaInstance.$on('error', (e) => {
    logger.error({ prisma: 'error', message: e.message }, 'Prisma error');
  });

  logger.info('PrismaClient initialized');

  return prismaInstance;
}

export const prisma = getPrisma();