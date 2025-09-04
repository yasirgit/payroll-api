import { Queue } from 'bullmq';
import { Redis } from 'ioredis';
import { prisma } from '../../../common/database';
import { UserRole } from '@prisma/client';
import { PaymentJobData, PaymentJobResult } from '../../types';

// Mock the payment worker to avoid actual Redis connections during tests
jest.mock('../paymentWorker', () => ({
  paymentWorker: {
    on: jest.fn(),
    close: jest.fn(),
  },
  workerRedis: {
    quit: jest.fn(),
  },
}));

describe('Payment Worker Integration Tests', () => {
  let testUser: any;
  let testEmployee: any;
  let testPayrollRun: any;
  let testPayslip: any;
  let redis: Redis;
  let paymentQueue: Queue<PaymentJobData, PaymentJobResult>;

  beforeAll(async () => {
    // Create test user
    testUser = await prisma.user.create({
      data: {
        email: 'test@example.com',
        passwordHash: 'hashedpassword',
        role: UserRole.EMPLOYEE,
      },
    });

    // Create test employee
    testEmployee = await prisma.employee.create({
      data: {
        userId: testUser.id,
        name: 'Test Employee',
        baseSalary: 5000,
        currency: 'USD',
        taxCode: 'SINGLE',
      },
    });

    // Create test payroll run
    testPayrollRun = await prisma.payrollRun.create({
      data: {
        periodStart: new Date('2024-01-01'),
        periodEnd: new Date('2024-01-31'),
        status: 'COMPLETED',
        description: 'January 2024 Payroll',
      },
    });

    // Create test payslip
    testPayslip = await prisma.payslip.create({
      data: {
        payrollRunId: testPayrollRun.id,
        employeeId: testEmployee.id,
        gross: 5000,
        tax: 1000,
        deductions: 500,
        net: 3500,
      },
    });

    // Initialize Redis and queue
    redis = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6380'),
      password: process.env.REDIS_PASSWORD,
      maxRetriesPerRequest: 3,
      lazyConnect: true,
    });

    paymentQueue = new Queue<PaymentJobData, PaymentJobResult>('payments', {
      connection: redis,
    });
  });

  afterAll(async () => {
    await paymentQueue.close();
    await redis.quit();
  });

  beforeEach(async () => {
    // Clean up payments before each test
    await prisma.payment.deleteMany();
  });

  describe('Payment Job Processing', () => {
    it('should process payment job successfully', async () => {
      const jobData: PaymentJobData = {
        payslipId: testPayslip.id,
        employeeId: testEmployee.id,
        amount: 3500,
        currency: 'USD',
        idempotencyKey: 'test-key-1',
        retryCount: 0,
      };

      // Add job to queue
      const job = await paymentQueue.add('process-payment', jobData, {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
      });

      // Wait for job to complete
      const result = await job.waitUntilFinished(paymentQueue.events, 10000);

      expect(result.success).toBeDefined();
      expect(result.paymentId).toBeDefined();
      expect(result.processedAt).toBeDefined();

      // Verify payment was created in database
      const payment = await prisma.payment.findUnique({
        where: { id: result.paymentId },
      });

      expect(payment).toBeTruthy();
      expect(payment!.payslipId).toBe(testPayslip.id);
      expect(payment!.amount).toBe(3500);
      expect(payment!.status).toBeDefined();
    });

    it('should handle idempotency correctly', async () => {
      const jobData: PaymentJobData = {
        payslipId: testPayslip.id,
        employeeId: testEmployee.id,
        amount: 3500,
        currency: 'USD',
        idempotencyKey: 'test-key-2',
        retryCount: 0,
      };

      // Create first payment
      const job1 = await paymentQueue.add('process-payment', jobData);
      const result1 = await job1.waitUntilFinished(paymentQueue.events, 10000);

      // Create second payment with same data
      const job2 = await paymentQueue.add('process-payment', jobData);
      const result2 = await job2.waitUntilFinished(paymentQueue.events, 10000);

      expect(result1.success).toBe(true);
      expect(result2.success).toBe(true);
      expect(result1.paymentId).toBe(result2.paymentId);

      // Verify only one payment exists
      const payments = await prisma.payment.findMany({
        where: { payslipId: testPayslip.id },
      });
      expect(payments).toHaveLength(1);
    });

    it('should handle payment failures and retries', async () => {
      // Mock the payment provider to always fail
      const originalProcessPaymentJob = require('../paymentWorker').processPaymentJob;
      const mockProcessPaymentJob = jest.fn().mockRejectedValue(new Error('Payment provider error'));

      // Replace the function temporarily
      require('../paymentWorker').processPaymentJob = mockProcessPaymentJob;

      const jobData: PaymentJobData = {
        payslipId: testPayslip.id,
        employeeId: testEmployee.id,
        amount: 3500,
        currency: 'USD',
        idempotencyKey: 'test-key-3',
        retryCount: 0,
      };

      const job = await paymentQueue.add('process-payment', jobData, {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 1000,
        },
      });

      // Wait for job to fail
      await expect(job.waitUntilFinished(paymentQueue.events, 15000)).rejects.toThrow();

      // Verify payment was marked as failed
      const payment = await prisma.payment.findFirst({
        where: { payslipId: testPayslip.id },
      });

      expect(payment).toBeTruthy();
      expect(payment!.status).toBe('FAILED');
      expect(payment!.errorMessage).toBe('Payment provider error');

      // Restore original function
      require('../paymentWorker').processPaymentJob = originalProcessPaymentJob;
    });

    it('should update payment status correctly', async () => {
      const jobData: PaymentJobData = {
        payslipId: testPayslip.id,
        employeeId: testEmployee.id,
        amount: 3500,
        currency: 'USD',
        idempotencyKey: 'test-key-4',
        retryCount: 0,
      };

      const job = await paymentQueue.add('process-payment', jobData);
      const result = await job.waitUntilFinished(paymentQueue.events, 10000);

      const payment = await prisma.payment.findUnique({
        where: { id: result.paymentId },
      });

      expect(payment!.status).toBe('COMPLETED');
      expect(payment!.providerRef).toBeDefined();
      expect(payment!.completedAt).toBeDefined();
    });

    it('should handle concurrent payment processing', async () => {
      // Create multiple payslips
      const payslip2 = await prisma.payslip.create({
        data: {
          payrollRunId: testPayrollRun.id,
          employeeId: testEmployee.id,
          gross: 6000,
          tax: 1200,
          deductions: 600,
          net: 4200,
        },
      });

      const payslip3 = await prisma.payslip.create({
        data: {
          payrollRunId: testPayrollRun.id,
          employeeId: testEmployee.id,
          gross: 4000,
          tax: 800,
          deductions: 400,
          net: 2800,
        },
      });

      // Process multiple payments concurrently
      const jobs = await Promise.all([
        paymentQueue.add('process-payment', {
          payslipId: testPayslip.id,
          employeeId: testEmployee.id,
          amount: 3500,
          currency: 'USD',
          idempotencyKey: 'test-key-5',
          retryCount: 0,
        }),
        paymentQueue.add('process-payment', {
          payslipId: payslip2.id,
          employeeId: testEmployee.id,
          amount: 4200,
          currency: 'USD',
          idempotencyKey: 'test-key-6',
          retryCount: 0,
        }),
        paymentQueue.add('process-payment', {
          payslipId: payslip3.id,
          employeeId: testEmployee.id,
          amount: 2800,
          currency: 'USD',
          idempotencyKey: 'test-key-7',
          retryCount: 0,
        }),
      ]);

      // Wait for all jobs to complete
      const results = await Promise.all(
        jobs.map(job => job.waitUntilFinished(paymentQueue.events, 10000))
      );

      // Verify all payments were processed
      expect(results).toHaveLength(3);
      results.forEach(result => {
        expect(result.success).toBe(true);
        expect(result.paymentId).toBeDefined();
      });

      // Verify all payments exist in database
      const payments = await prisma.payment.findMany({
        where: {
          payslipId: {
            in: [testPayslip.id, payslip2.id, payslip3.id],
          },
        },
      });

      expect(payments).toHaveLength(3);
    });

    it('should handle invalid payslip ID gracefully', async () => {
      const jobData: PaymentJobData = {
        payslipId: 'invalid-payslip-id',
        employeeId: testEmployee.id,
        amount: 3500,
        currency: 'USD',
        idempotencyKey: 'test-key-8',
        retryCount: 0,
      };

      const job = await paymentQueue.add('process-payment', jobData, {
        attempts: 1, // Don't retry for this test
      });

      await expect(job.waitUntilFinished(paymentQueue.events, 10000)).rejects.toThrow();
    });

    it('should handle database connection errors', async () => {
      // Mock prisma to throw error
      const originalCreate = prisma.payment.create;
      jest.spyOn(prisma.payment, 'create').mockRejectedValueOnce(new Error('Database connection error'));

      const jobData: PaymentJobData = {
        payslipId: testPayslip.id,
        employeeId: testEmployee.id,
        amount: 3500,
        currency: 'USD',
        idempotencyKey: 'test-key-9',
        retryCount: 0,
      };

      const job = await paymentQueue.add('process-payment', jobData, {
        attempts: 1,
      });

      await expect(job.waitUntilFinished(paymentQueue.events, 10000)).rejects.toThrow();

      // Restore original method
      prisma.payment.create = originalCreate;
    });
  });

  describe('Payment Status Updates', () => {
    it('should update payslip when payment is successful', async () => {
      const jobData: PaymentJobData = {
        payslipId: testPayslip.id,
        employeeId: testEmployee.id,
        amount: 3500,
        currency: 'USD',
        idempotencyKey: 'test-key-10',
        retryCount: 0,
      };

      const job = await paymentQueue.add('process-payment', jobData);
      await job.waitUntilFinished(paymentQueue.events, 10000);

      // Verify payslip was updated
      const updatedPayslip = await prisma.payslip.findUnique({
        where: { id: testPayslip.id },
      });

      expect(updatedPayslip!.updatedAt).toBeDefined();
      expect(updatedPayslip!.updatedAt.getTime()).toBeGreaterThan(testPayslip.createdAt.getTime());
    });
  });
});
