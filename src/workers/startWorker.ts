#!/usr/bin/env node

/**
 * Payment Worker Startup Script
 * 
 * This script starts the BullMQ payment worker to process payment jobs.
 * Run this alongside the main API server to handle async payment processing.
 * 
 * Usage:
 *   npm run worker
 *   or
 *   node dist/workers/startWorker.js
 */

import { logger } from '../common/logger';
import '../payments/workers/paymentWorker'; // Import to start the worker

logger.info({
  nodeVersion: process.version,
  environment: process.env.NODE_ENV || 'development',
  pid: process.pid,
}, 'Payment worker starting...');

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  logger.error({
    error: error.message,
    stack: error.stack,
  }, 'Uncaught exception in payment worker');
  
  process.exit(1);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  logger.error({
    reason: reason instanceof Error ? reason.message : reason,
    promise: promise.toString(),
  }, 'Unhandled promise rejection in payment worker');
  
  process.exit(1);
});

// Graceful shutdown
process.on('SIGINT', () => {
  logger.info('Received SIGINT, shutting down payment worker gracefully...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  logger.info('Received SIGTERM, shutting down payment worker gracefully...');
  process.exit(0);
});

logger.info('Payment worker started successfully');

