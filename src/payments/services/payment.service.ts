import { Payment, PaymentStatus } from '@prisma/client';
import { prisma } from '../../common/database';
import { logger } from '../../common/logger';
import { CustomError } from '../../common/middleware/errorHandler';
import { PaymentQueueManager } from '../queue/paymentQueue';
import { ReportService } from '../../reports/services/report.service';
import { 
  PaymentDispatchRequest,
  PaymentDispatchResponse,
  PaymentResponse,
  PaymentListQuery,
  PaymentListResponse,
  PaymentMetrics,
  PaymentJobData
} from '../types';
import { v4 as uuidv4 } from 'uuid';

export class PaymentService {
  /**
   * Dispatch payments for a payroll run
   * Enqueues one job per payslip with idempotency
   */
  static async dispatchPayments(data: PaymentDispatchRequest): Promise<PaymentDispatchResponse> {
    try {
      logger.info({
        payrollRunId: data.payrollRunId,
        providerConfig: data.providerConfig,
      }, 'Starting payment dispatch');

      // Get payroll run with payslips
      const payrollRun = await prisma.payrollRun.findUnique({
        where: { id: data.payrollRunId },
        include: {
          payslips: {
            include: {
              employee: {
                select: {
                  id: true,
                  name: true,
                  currency: true,
                },
              },
            },
          },
        },
      });

      if (!payrollRun) {
        throw new CustomError('Payroll run not found', 404);
      }

      if (payrollRun.status !== 'COMPLETED') {
        throw new CustomError('Payroll run must be completed before dispatching payments', 400);
      }

      if (payrollRun.payslips.length === 0) {
        throw new CustomError('No payslips found for this payroll run', 400);
      }

      logger.info({
        payrollRunId: data.payrollRunId,
        payslipCount: payrollRun.payslips.length,
      }, 'Found payslips for payment dispatch');

      // Check for existing payments to avoid duplicates
      const existingPayments = await prisma.payment.findMany({
        where: {
          payslipId: {
            in: payrollRun.payslips.map(p => p.id),
          },
        },
        select: {
          payslipId: true,
          status: true,
        },
      });

      const existingPayslipIds = new Set(
        existingPayments
          .filter(p => p.status === 'COMPLETED' || p.status === 'PROCESSING')
          .map(p => p.payslipId)
      );

      // Filter out payslips that already have payments
      const payslipsToProcess = payrollRun.payslips.filter(p => !existingPayslipIds.has(p.id));

      logger.info({
        payrollRunId: data.payrollRunId,
        totalPayslips: payrollRun.payslips.length,
        existingPayments: existingPayslipIds.size,
        payslipsToProcess: payslipsToProcess.length,
      }, 'Payment dispatch analysis');

      // Enqueue payment jobs
      const jobIds: string[] = [];
      let jobsEnqueued = 0;
      let jobsSkipped = 0;

      for (const payslip of payslipsToProcess) {
        try {
          // Generate idempotency key
          const idempotencyKey = `payment_${payslip.id}_${payslip.payrollRunId}`;

          // Check if job already exists in queue
          const existingJob = await PaymentQueueManager.getJob(idempotencyKey);
          if (existingJob) {
            logger.info({
              payslipId: payslip.id,
              jobId: existingJob.id,
              status: await existingJob.getState(),
            }, 'Payment job already exists in queue, skipping');
            jobsSkipped++;
            continue;
          }

          // Create payment job data
          const jobData: PaymentJobData = {
            payslipId: payslip.id,
            payrollRunId: payslip.payrollRunId,
            employeeId: payslip.employeeId,
            amount: Number(payslip.net),
            currency: payslip.employee.currency,
            idempotencyKey,
            retryCount: 0,
            maxRetries: data.providerConfig?.retryAttempts || 5,
          };

          // Add job to queue
          const job = await PaymentQueueManager.addPaymentJob(jobData);
          jobIds.push(job.id as string);
          jobsEnqueued++;

          logger.debug({
            payslipId: payslip.id,
            employeeId: payslip.employeeId,
            amount: jobData.amount,
            jobId: job.id,
            idempotencyKey,
          }, 'Payment job enqueued');

        } catch (error) {
          logger.error({
            error: error instanceof Error ? error.message : 'Unknown error',
            payslipId: payslip.id,
            employeeId: payslip.employeeId,
          }, 'Failed to enqueue payment job');
          // Continue with other payslips
        }
      }

      // Calculate estimated processing time (rough estimate)
      const estimatedProcessingTime = jobsEnqueued * 3000; // 3 seconds per job average

      logger.info({
        payrollRunId: data.payrollRunId,
        totalPayslips: payrollRun.payslips.length,
        jobsEnqueued,
        jobsSkipped,
        estimatedProcessingTime,
      }, 'Payment dispatch completed');

      // Invalidate report cache after payment dispatch
      await ReportService.invalidateReportCache();

      return {
        payrollRunId: data.payrollRunId,
        totalPayslips: payrollRun.payslips.length,
        jobsEnqueued,
        jobsSkipped,
        estimatedProcessingTime,
        jobIds,
      };

    } catch (error) {
      if (error instanceof CustomError) {
        throw error;
      }

      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
        data,
      }, 'Failed to dispatch payments');

      throw new CustomError('Failed to dispatch payments', 500);
    }
  }

  /**
   * Get payments list with pagination and filters
   */
  static async getPayments(query: PaymentListQuery): Promise<PaymentListResponse> {
    try {
      const { page = 1, limit = 10, sortBy = 'attemptedAt', sortOrder = 'desc', ...filters } = query;
      
      // Ensure page and limit are numbers
      const pageNum = typeof page === 'string' ? parseInt(page, 10) : page;
      const limitNum = typeof limit === 'string' ? parseInt(limit, 10) : limit;

      // Build where clause
      const where = this.buildWhereClause(filters);

      // Get total count
      const total = await prisma.payment.count({ where });

      // Get payments with pagination
      const payments = await prisma.payment.findMany({
        where,
        include: {
          payslip: {
            include: {
              employee: {
                select: {
                  id: true,
                  name: true,
                  currency: true,
                },
              },
            },
          },
        },
        orderBy: {
          [sortBy]: sortOrder,
        },
        skip: (pageNum - 1) * limitNum,
        take: limitNum,
      });

      // Calculate metrics
      const metrics = await this.calculatePaymentMetrics(filters);

      // Format response
      const formattedPayments: PaymentResponse[] = payments.map(payment => ({
        id: payment.id,
        payslipId: payment.payslipId,
        status: payment.status,
        providerRef: payment.providerRef || undefined,
        amount: Number((payment as any).amount),
        currency: payment.payslip.employee.currency,
        attemptedAt: (payment as any).attemptedAt,
        completedAt: (payment as any).completedAt || undefined,
        errorMessage: (payment as any).errorMessage || undefined,
        retryCount: (payment as any).retryCount || 0,
        payslip: {
          id: payment.payslip.id,
          employeeId: payment.payslip.employeeId,
          gross: Number(payment.payslip.gross),
          tax: Number(payment.payslip.tax),
          deductions: Number(payment.payslip.deductions),
          net: Number(payment.payslip.net),
          employee: {
            id: payment.payslip.employee.id,
            name: payment.payslip.employee.name,
            currency: payment.payslip.employee.currency,
          },
        },
      }));

      return {
        payments: formattedPayments,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          totalPages: Math.ceil(total / limitNum),
        },
        metrics,
      };

    } catch (error) {
      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
        query,
      }, 'Failed to get payments list');

      throw new CustomError('Failed to get payments list', 500);
    }
  }

  /**
   * Get payment by ID
   */
  static async getPaymentById(id: string): Promise<PaymentResponse | null> {
    try {
      const payment = await prisma.payment.findUnique({
        where: { id },
        include: {
          payslip: {
            include: {
              employee: {
                select: {
                  id: true,
                  name: true,
                  currency: true,
                },
              },
            },
          },
        },
      });

      if (!payment) {
        return null;
      }

      return {
        id: payment.id,
        payslipId: payment.payslipId,
        status: payment.status,
        providerRef: payment.providerRef || undefined,
        amount: Number((payment as any).amount),
        currency: payment.payslip.employee.currency,
        attemptedAt: (payment as any).attemptedAt,
        completedAt: (payment as any).completedAt || undefined,
        errorMessage: (payment as any).errorMessage || undefined,
        retryCount: (payment as any).retryCount || 0,
        payslip: {
          id: payment.payslip.id,
          employeeId: payment.payslip.employeeId,
          gross: Number(payment.payslip.gross),
          tax: Number(payment.payslip.tax),
          deductions: Number(payment.payslip.deductions),
          net: Number(payment.payslip.net),
          employee: {
            id: payment.payslip.employee.id,
            name: payment.payslip.employee.name,
            currency: payment.payslip.employee.currency,
          },
        },
      };

    } catch (error) {
      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
        paymentId: id,
      }, 'Failed to get payment by ID');

      throw new CustomError('Failed to get payment', 500);
    }
  }

  /**
   * Retry a failed payment
   */
  static async retryPayment(paymentId: string, force: boolean = false): Promise<PaymentResponse> {
    try {
      const payment = await prisma.payment.findUnique({
        where: { id: paymentId },
        include: {
          payslip: {
            include: {
              employee: {
                select: {
                  id: true,
                  name: true,
                  currency: true,
                },
              },
            },
          },
        },
      });

      if (!payment) {
        throw new CustomError('Payment not found', 404);
      }

      if (!force && payment.status !== 'FAILED') {
        throw new CustomError('Can only retry failed payments', 400);
      }

      // Generate new idempotency key for retry
      const idempotencyKey = `payment_retry_${payment.id}_${Date.now()}`;

      // Create payment job data
      const jobData: PaymentJobData = {
        payslipId: payment.payslipId,
        payrollRunId: payment.payslip.payrollRunId,
        employeeId: payment.payslip.employeeId,
        amount: Number((payment as any).amount),
        currency: payment.payslip.employee.currency,
        idempotencyKey,
        retryCount: payment.retryCount + 1,
        maxRetries: 5,
      };

      // Add job to queue
      const job = await PaymentQueueManager.addPaymentJob(jobData);

      logger.info({
        paymentId,
        jobId: job.id,
        payslipId: payment.payslipId,
        retryCount: jobData.retryCount,
      }, 'Payment retry job enqueued');

      // Return the original payment data
      return {
        id: payment.id,
        payslipId: payment.payslipId,
        status: payment.status,
        providerRef: payment.providerRef || undefined,
        amount: Number((payment as any).amount),
        currency: payment.payslip.employee.currency,
        attemptedAt: (payment as any).attemptedAt,
        completedAt: (payment as any).completedAt || undefined,
        errorMessage: (payment as any).errorMessage || undefined,
        retryCount: (payment as any).retryCount || 0,
        payslip: {
          id: payment.payslip.id,
          employeeId: payment.payslip.employeeId,
          gross: Number(payment.payslip.gross),
          tax: Number(payment.payslip.tax),
          deductions: Number(payment.payslip.deductions),
          net: Number(payment.payslip.net),
          employee: {
            id: payment.payslip.employee.id,
            name: payment.payslip.employee.name,
            currency: payment.payslip.employee.currency,
          },
        },
      };

    } catch (error) {
      if (error instanceof CustomError) {
        throw error;
      }

      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
        paymentId,
      }, 'Failed to retry payment');

      throw new CustomError('Failed to retry payment', 500);
    }
  }

  /**
   * Get payment metrics
   */
  static async getPaymentMetrics(filters: any = {}): Promise<PaymentMetrics> {
    try {
      const where = this.buildWhereClause(filters);

      const [
        total,
        pending,
        processing,
        completed,
        failed,
      ] = await Promise.all([
        prisma.payment.count({ where }),
        prisma.payment.count({ where: { ...where, status: 'PENDING' } }),
        prisma.payment.count({ where: { ...where, status: 'PROCESSING' } }),
        prisma.payment.count({ where: { ...where, status: 'COMPLETED' } }),
        prisma.payment.count({ where: { ...where, status: 'FAILED' } }),
      ]);

      const successRate = total > 0 ? (completed / total) * 100 : 0;

      return {
        total,
        pending,
        processing,
        completed,
        failed,
        retryCount: 0, // Simplified for now
        averageProcessingTime: 0, // Would need computed field
        successRate: Math.round(successRate * 100) / 100,
      };

    } catch (error) {
      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
        filters,
      }, 'Failed to calculate payment metrics');

      throw new CustomError('Failed to calculate payment metrics', 500);
    }
  }

  /**
   * Build where clause for filtering
   */
  private static buildWhereClause(filters: any): any {
    const where: any = {};

    if (filters.status) {
      where.status = filters.status;
    }

    if (filters.payrollRunId) {
      where.payslip = {
        payrollRunId: filters.payrollRunId,
      };
    }

    if (filters.employeeId) {
      where.payslip = {
        ...where.payslip,
        employeeId: filters.employeeId,
      };
    }

    if (filters.startDate) {
      where.attemptedAt = {
        ...where.attemptedAt,
        gte: filters.startDate,
      };
    }

    if (filters.endDate) {
      where.attemptedAt = {
        ...where.attemptedAt,
        lte: filters.endDate,
      };
    }

    return where;
  }

  /**
   * Calculate payment metrics
   */
  private static async calculatePaymentMetrics(filters: any): Promise<PaymentMetrics> {
    return this.getPaymentMetrics(filters);
  }
}
