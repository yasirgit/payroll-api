import { PrismaClient } from '@prisma/client';
import { logger } from '../logger';

declare global {
  // eslint-disable-next-line no-var
  var __prisma: PrismaClient | undefined;
}

// Prevent multiple instances of Prisma Client in development
export const prisma = globalThis.__prisma || new PrismaClient({
  log: [
    {
      emit: 'event',
      level: 'query',
    },
    {
      emit: 'event',
      level: 'error',
    },
    {
      emit: 'event',
      level: 'info',
    },
    {
      emit: 'event',
      level: 'warn',
    },
  ],
});

// Log database queries in development
if (process.env.NODE_ENV === 'development') {
  (prisma as any).$on('query', (e: any) => {
    logger.debug({
      query: e.query,
      params: e.params,
      duration: `${e.duration}ms`,
    }, 'Database query executed');
  });
}

// Log database errors
(prisma as any).$on('error', (e: any) => {
  logger.error({
    error: e.message,
  }, 'Database error occurred');
});

// Log database info
(prisma as any).$on('info', (e: any) => {
  logger.info({
    message: e.message,
  }, 'Database info');
});

// Log database warnings
(prisma as any).$on('warn', (e: any) => {
  logger.warn({
    message: e.message,
  }, 'Database warning');
});

if (process.env.NODE_ENV !== 'production') {
  globalThis.__prisma = prisma;
}

// Graceful shutdown
process.on('beforeExit', async () => {
  await prisma.$disconnect();
});

export default prisma;

