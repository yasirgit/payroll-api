import { Queue, QueueOptions, Job } from 'bullmq';
import { Redis } from 'ioredis';
import { logger } from '../../common/logger';
import { PaymentJobData, PaymentJobResult } from '../types';

// Redis connection for BullMQ
const redis = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  password: process.env.REDIS_PASSWORD,
  maxRetriesPerRequest: 3,
  lazyConnect: true,
});

// Queue configuration
const queueOptions: QueueOptions = {
  connection: redis,
  defaultJobOptions: {
    removeOnComplete: 100, // Keep last 100 completed jobs
    removeOnFail: 50, // Keep last 50 failed jobs
    attempts: 5, // Default max attempts
    backoff: {
      type: 'exponential',
      delay: 2000, // Start with 2 seconds
    },
  },
};

// Create the payments queue
export const paymentQueue = new Queue<PaymentJobData, PaymentJobResult>('payments', queueOptions);

// Queue event listeners
paymentQueue.on('error', (error: any) => {
  logger.error({ error: error.message }, 'Payment queue error');
});

paymentQueue.on('waiting', (jobId: any) => {
  logger.debug({ jobId }, 'Payment job waiting');
});

(paymentQueue as any).on('active', (job: any) => {
  logger.info({
    jobId: job.id,
    payslipId: job.data.payslipId,
    employeeId: job.data.employeeId,
    amount: job.data.amount,
    retryCount: job.data.retryCount,
  }, 'Payment job started processing');
});

(paymentQueue as any).on('completed', (job: any, result: any) => {
  logger.info({
    jobId: job.id,
    payslipId: job.data.payslipId,
    employeeId: job.data.employeeId,
    success: result.success,
    paymentId: result.paymentId,
    providerRef: result.providerRef,
    retryCount: result.retryCount,
    processingTime: Date.now() - job.timestamp,
  }, 'Payment job completed');
});

(paymentQueue as any).on('failed', (job: any, err: any) => {
  logger.error({
    jobId: job?.id,
    payslipId: job?.data.payslipId,
    employeeId: job?.data.employeeId,
    error: err.message,
    retryCount: job?.data.retryCount,
    attemptsMade: job?.attemptsMade,
    maxAttempts: job?.opts.attempts,
  }, 'Payment job failed');
});

(paymentQueue as any).on('stalled', (jobId: any) => {
  logger.warn({ jobId }, 'Payment job stalled');
});

// Queue management functions
export class PaymentQueueManager {
  /**
   * Add a payment job to the queue
   */
  static async addPaymentJob(data: PaymentJobData, options?: any): Promise<Job<PaymentJobData, PaymentJobResult>> {
    try {
      const job = await paymentQueue.add('process-payment', data, {
        jobId: data.idempotencyKey, // Use idempotency key as job ID
        delay: 0,
        attempts: data.maxRetries,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
        ...options,
      });

      logger.info({
        jobId: job.id,
        payslipId: data.payslipId,
        employeeId: data.employeeId,
        amount: data.amount,
        idempotencyKey: data.idempotencyKey,
      }, 'Payment job added to queue');

      return job;
    } catch (error) {
      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
        data,
      }, 'Failed to add payment job to queue');
      throw error;
    }
  }

  /**
   * Get job by ID
   */
  static async getJob(jobId: string): Promise<Job<PaymentJobData, PaymentJobResult> | undefined> {
    try {
      return await paymentQueue.getJob(jobId);
    } catch (error) {
      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
        jobId,
      }, 'Failed to get payment job');
      return undefined;
    }
  }

  /**
   * Get job status
   */
  static async getJobStatus(jobId: string): Promise<{
    status: string;
    progress: number;
    data: PaymentJobData;
    result?: PaymentJobResult;
    error?: string;
    attemptsMade: number;
    maxAttempts: number;
  } | null> {
    try {
      const job = await paymentQueue.getJob(jobId);
      if (!job) {
        return null;
      }

      const state = await job.getState();
      return {
        status: state,
        progress: typeof job.progress === 'number' ? job.progress : 0,
        data: job.data,
        result: job.returnvalue,
        error: job.failedReason,
        attemptsMade: job.attemptsMade,
        maxAttempts: job.opts.attempts || 1,
      };
    } catch (error) {
      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
        jobId,
      }, 'Failed to get payment job status');
      return null;
    }
  }

  /**
   * Get queue metrics
   */
  static async getQueueMetrics(): Promise<{
    waiting: number;
    active: number;
    completed: number;
    failed: number;
    delayed: number;
    paused: number;
  }> {
    try {
      const [waiting, active, completed, failed, delayed] = await Promise.all([
        paymentQueue.getWaiting(),
        paymentQueue.getActive(),
        paymentQueue.getCompleted(),
        paymentQueue.getFailed(),
        paymentQueue.getDelayed(),
      ]);

      return {
        waiting: waiting.length,
        active: active.length,
        completed: completed.length,
        failed: failed.length,
        delayed: delayed.length,
        paused: 0, // Not available in this version
      };
    } catch (error) {
      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
      }, 'Failed to get queue metrics');
      throw error;
    }
  }

  /**
   * Pause the queue
   */
  static async pauseQueue(): Promise<void> {
    try {
      await paymentQueue.pause();
      logger.info('Payment queue paused');
    } catch (error) {
      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
      }, 'Failed to pause payment queue');
      throw error;
    }
  }

  /**
   * Resume the queue
   */
  static async resumeQueue(): Promise<void> {
    try {
      await paymentQueue.resume();
      logger.info('Payment queue resumed');
    } catch (error) {
      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
      }, 'Failed to resume payment queue');
      throw error;
    }
  }

  /**
   * Clean old jobs
   */
  static async cleanJobs(grace: number = 24 * 60 * 60 * 1000): Promise<void> {
    try {
      await paymentQueue.clean(grace, 100, 'completed');
      await paymentQueue.clean(grace, 50, 'failed');
      logger.info({ grace }, 'Payment queue cleaned');
    } catch (error) {
      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
        grace,
      }, 'Failed to clean payment queue');
      throw error;
    }
  }

  /**
   * Close the queue connection
   */
  static async close(): Promise<void> {
    try {
      await paymentQueue.close();
      await redis.quit();
      logger.info('Payment queue connection closed');
    } catch (error) {
      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
      }, 'Failed to close payment queue connection');
    }
  }
}

// Graceful shutdown
process.on('SIGINT', async () => {
  logger.info('Received SIGINT, closing payment queue...');
  await PaymentQueueManager.close();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  logger.info('Received SIGTERM, closing payment queue...');
  await PaymentQueueManager.close();
  process.exit(0);
});

export { redis };
