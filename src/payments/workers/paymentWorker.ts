import { Worker, Job } from 'bullmq';
import { Redis } from 'ioredis';
import { logger } from '../../common/logger';
import { prisma } from '../../common/database';
import { PaymentJobData, PaymentJobResult, PaymentProviderConfig, PaymentProviderResponse } from '../types';

// Redis connection for worker
const redis = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  password: process.env.REDIS_PASSWORD,
  maxRetriesPerRequest: 3,
  lazyConnect: true,
});

// Payment provider configuration
const providerConfig: PaymentProviderConfig = {
  name: 'MockPaymentProvider',
  endpoint: 'https://api.mockprovider.com/payments',
  timeout: 10000,
  retryAttempts: 3,
  successRate: 0.85, // 85% success rate for simulation
  averageResponseTime: 2000, // 2 seconds average
};

/**
 * Simulate payment provider API call
 */
async function simulatePaymentProvider(
  amount: number,
  currency: string,
  employeeId: string
): Promise<PaymentProviderResponse> {
  const startTime = Date.now();
  
  // Simulate network delay
  const delay = providerConfig.averageResponseTime + (Math.random() - 0.5) * 1000;
  await new Promise(resolve => setTimeout(resolve, delay));
  
  const processingTime = Date.now() - startTime;
  
  // Simulate random failures based on success rate
  const isSuccess = Math.random() < providerConfig.successRate;
  
  if (isSuccess) {
    // Generate mock provider reference
    const providerRef = `PAY_${Date.now()}_${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
    
    logger.debug({
      amount,
      currency,
      employeeId,
      providerRef,
      processingTime,
    }, 'Payment provider simulation successful');
    
    return {
      success: true,
      providerRef,
      processingTime,
    };
  } else {
    // Simulate various error scenarios
    const errors = [
      'Insufficient funds',
      'Invalid account details',
      'Network timeout',
      'Provider service unavailable',
      'Account verification failed',
      'Daily limit exceeded',
    ];
    
    const error = errors[Math.floor(Math.random() * errors.length)];
    
    logger.warn({
      amount,
      currency,
      employeeId,
      error,
      processingTime,
    }, 'Payment provider simulation failed');
    
    return {
      success: false,
      error,
      processingTime,
    };
  }
}

/**
 * Process payment job
 */
async function processPaymentJob(job: Job<PaymentJobData, PaymentJobResult>): Promise<PaymentJobResult> {
  const { payslipId, employeeId, amount, currency, idempotencyKey, retryCount } = job.data;
  
  logger.info({
    jobId: job.id,
    payslipId,
    employeeId,
    amount,
    currency,
    retryCount,
    idempotencyKey,
  }, 'Processing payment job');

  try {
    // Check if payment already exists (idempotency)
    const existingPayment = await prisma.payment.findFirst({
      where: {
        payslipId,
        status: {
          in: ['COMPLETED', 'PROCESSING'],
        },
      },
    });

    if (existingPayment) {
      logger.info({
        jobId: job.id,
        payslipId,
        existingPaymentId: existingPayment.id,
        status: existingPayment.status,
      }, 'Payment already exists, skipping');

      return {
        success: true,
        paymentId: existingPayment.id,
        providerRef: existingPayment.providerRef || undefined,
        retryCount,
        processedAt: new Date(),
      };
    }

    // Create payment record with PROCESSING status
    const payment = await prisma.payment.create({
      data: {
        payslipId,
        status: 'PROCESSING',
        amount,
        attemptedAt: new Date(),
      },
    });

    logger.info({
      jobId: job.id,
      paymentId: payment.id,
      payslipId,
    }, 'Payment record created');

    // Simulate provider API call
    const providerResponse = await simulatePaymentProvider(amount, currency, employeeId);

    // Update payment status based on provider response
    const updatedPayment = await prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: providerResponse.success ? 'COMPLETED' : 'FAILED',
        providerRef: providerResponse.providerRef,
        completedAt: new Date(),
        errorMessage: providerResponse.error,
      },
    });

    // If payment successful, update payslip status
    if (providerResponse.success) {
      await prisma.payslip.update({
        where: { id: payslipId },
        data: {
          updatedAt: new Date(),
        },
      });

      logger.info({
        jobId: job.id,
        paymentId: payment.id,
        payslipId,
        providerRef: providerResponse.providerRef,
      }, 'Payment completed successfully');
    } else {
      logger.warn({
        jobId: job.id,
        paymentId: payment.id,
        payslipId,
        error: providerResponse.error,
      }, 'Payment failed');
    }

    return {
      success: providerResponse.success,
      paymentId: payment.id,
      providerRef: providerResponse.providerRef,
      error: providerResponse.error,
      retryCount,
      processedAt: new Date(),
    };

  } catch (error) {
    logger.error({
      jobId: job.id,
      payslipId,
      employeeId,
      error: error instanceof Error ? error.message : 'Unknown error',
      retryCount,
    }, 'Payment job processing failed');

    // Update payment status to FAILED if it was created
    try {
      await prisma.payment.updateMany({
        where: {
          payslipId,
          status: 'PROCESSING',
        },
        data: {
          status: 'FAILED',
          completedAt: new Date(),
          errorMessage: error instanceof Error ? error.message : 'Unknown error',
        },
      });
    } catch (updateError) {
      logger.error({
        error: updateError instanceof Error ? updateError.message : 'Unknown error',
        payslipId,
      }, 'Failed to update payment status to FAILED');
    }

    throw error; // Re-throw to trigger retry mechanism
  }
}

// Worker configuration
const workerOptions = {
  connection: redis,
  concurrency: 5, // Process up to 5 jobs concurrently
  removeOnComplete: 100,
  removeOnFail: 50,
} as any;

// Create the worker
export const paymentWorker = new Worker<PaymentJobData, PaymentJobResult>(
  'payments',
  processPaymentJob,
  workerOptions
);

// Worker event listeners
paymentWorker.on('ready', () => {
  logger.info('Payment worker ready');
});

paymentWorker.on('error', (error) => {
  logger.error({ error: error.message }, 'Payment worker error');
});

paymentWorker.on('failed', (job, err) => {
  logger.error({
    jobId: job?.id,
    payslipId: job?.data.payslipId,
    employeeId: job?.data.employeeId,
    error: err.message,
    retryCount: job?.data.retryCount,
    attemptsMade: job?.attemptsMade,
    maxAttempts: job?.opts.attempts,
  }, 'Payment worker job failed');
});

paymentWorker.on('stalled', (jobId) => {
  logger.warn({ jobId }, 'Payment worker job stalled');
});

paymentWorker.on('completed', (job, result) => {
  logger.info({
    jobId: job.id,
    payslipId: job.data.payslipId,
    employeeId: job.data.employeeId,
    success: result.success,
    paymentId: result.paymentId,
    providerRef: result.providerRef,
    retryCount: result.retryCount,
  }, 'Payment worker job completed');
});

// Graceful shutdown
process.on('SIGINT', async () => {
  logger.info('Received SIGINT, closing payment worker...');
  await paymentWorker.close();
  await redis.quit();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  logger.info('Received SIGTERM, closing payment worker...');
  await paymentWorker.close();
  await redis.quit();
  process.exit(0);
});

export { redis as workerRedis };
