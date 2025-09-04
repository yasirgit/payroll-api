import { Response } from 'express';
import { PaymentService } from '../services/payment.service';
import { PaymentQueueManager } from '../queue/paymentQueue';
import { 
  PaymentDispatchInput, 
  PaymentListQueryInput,
  PaymentParamsInput,
  PaymentRetryInput,
  PaymentMetricsQueryInput
} from '../validation/payment.validation';
import { logger } from '../../common/logger';
import { AuditLogger, extractClientInfo } from '../../common/audit/auditLogger';

export class PaymentController {
  /**
   * Dispatch payments for a payroll run (Admin only)
   */
  static async dispatchPayments(req: any, res: Response): Promise<void> {
    try {
      const { id: payrollRunId }: PaymentParamsInput = req.params;
      const data: PaymentDispatchInput = {
        payrollRunId,
        ...req.body,
      };

      const result = await PaymentService.dispatchPayments(data);

      // Log audit event
      const { ipAddress, userAgent } = extractClientInfo(req);
      await AuditLogger.logPayment(
        req.user?.id || 'system',
        'DISPATCH',
        data.payrollRunId,
        {
          totalPayslips: result.totalPayslips,
          jobsEnqueued: result.jobsEnqueued,
          jobsSkipped: result.jobsSkipped,
          estimatedProcessingTime: result.estimatedProcessingTime,
        },
        ipAddress,
        userAgent,
        req.requestId
      );

      logger.info({
        requestId: req.requestId,
        payrollRunId: data.payrollRunId,
        totalPayslips: result.totalPayslips,
        jobsEnqueued: result.jobsEnqueued,
        jobsSkipped: result.jobsSkipped,
        estimatedProcessingTime: result.estimatedProcessingTime,
        userId: req.user?.id,
      }, 'Payments dispatched successfully');

      res.status(200).json({
        success: true,
        data: result,
        message: 'Payments dispatched successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error({
        requestId: req.requestId,
        error: error instanceof Error ? error.message : 'Unknown error',
        body: req.body,
        userId: req.user?.id,
      }, 'Failed to dispatch payments');

      const statusCode = error instanceof Error && 'statusCode' in error 
        ? (error as any).statusCode 
        : 500;

      res.status(statusCode).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to dispatch payments',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Get payments list with pagination and filters
   */
  static async getPayments(req: any, res: Response): Promise<void> {
    try {
      const query: PaymentListQueryInput = req.query;

      const result = await PaymentService.getPayments(query);

      logger.info({
        requestId: req.requestId,
        query,
        total: result.pagination.total,
        userId: req.user?.id,
      }, 'Payments list retrieved successfully');

      res.status(200).json({
        success: true,
        data: result,
        message: 'Payments retrieved successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error({
        requestId: req.requestId,
        error: error instanceof Error ? error.message : 'Unknown error',
        query: req.query,
        userId: req.user?.id,
      }, 'Failed to get payments list');

      const statusCode = error instanceof Error && 'statusCode' in error 
        ? (error as any).statusCode 
        : 500;

      res.status(statusCode).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get payments',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Get payment by ID
   */
  static async getPaymentById(req: any, res: Response): Promise<void> {
    try {
      const { id }: PaymentParamsInput = req.params;

      const payment = await PaymentService.getPaymentById(id);

      if (!payment) {
        res.status(404).json({
          success: false,
          error: 'Payment not found',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      logger.info({
        requestId: req.requestId,
        paymentId: id,
        status: payment.status,
        amount: payment.amount,
        userId: req.user?.id,
      }, 'Payment retrieved successfully');

      res.status(200).json({
        success: true,
        data: { payment },
        message: 'Payment retrieved successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error({
        requestId: req.requestId,
        error: error instanceof Error ? error.message : 'Unknown error',
        paymentId: req.params.id,
        userId: req.user?.id,
      }, 'Failed to get payment by ID');

      const statusCode = error instanceof Error && 'statusCode' in error 
        ? (error as any).statusCode 
        : 500;

      res.status(statusCode).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get payment',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Retry a failed payment (Admin only)
   */
  static async retryPayment(req: any, res: Response): Promise<void> {
    try {
      const { id: paymentId }: PaymentParamsInput = req.params;
      const { force }: PaymentRetryInput = req.body;

      const payment = await PaymentService.retryPayment(paymentId, force);

      logger.info({
        requestId: req.requestId,
        paymentId,
        force,
        retryCount: payment.retryCount,
        userId: req.user?.id,
      }, 'Payment retry initiated successfully');

      res.status(200).json({
        success: true,
        data: { payment },
        message: 'Payment retry initiated successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error({
        requestId: req.requestId,
        error: error instanceof Error ? error.message : 'Unknown error',
        paymentId: req.params.paymentId,
        body: req.body,
        userId: req.user?.id,
      }, 'Failed to retry payment');

      const statusCode = error instanceof Error && 'statusCode' in error 
        ? (error as any).statusCode 
        : 500;

      res.status(statusCode).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to retry payment',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Get payment metrics
   */
  static async getPaymentMetrics(req: any, res: Response): Promise<void> {
    try {
      const query: PaymentMetricsQueryInput = req.query;

      const metrics = await PaymentService.getPaymentMetrics(query);

      logger.info({
        requestId: req.requestId,
        query,
        total: metrics.total,
        successRate: metrics.successRate,
        userId: req.user?.id,
      }, 'Payment metrics retrieved successfully');

      res.status(200).json({
        success: true,
        data: { metrics },
        message: 'Payment metrics retrieved successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error({
        requestId: req.requestId,
        error: error instanceof Error ? error.message : 'Unknown error',
        query: req.query,
        userId: req.user?.id,
      }, 'Failed to get payment metrics');

      res.status(500).json({
        success: false,
        error: 'Failed to get payment metrics',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Get queue status and metrics
   */
  static async getQueueStatus(req: any, res: Response): Promise<void> {
    try {
      const queueMetrics = await PaymentQueueManager.getQueueMetrics();

      logger.info({
        requestId: req.requestId,
        queueMetrics,
        userId: req.user?.id,
      }, 'Queue status retrieved successfully');

      res.status(200).json({
        success: true,
        data: { queue: queueMetrics },
        message: 'Queue status retrieved successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error({
        requestId: req.requestId,
        error: error instanceof Error ? error.message : 'Unknown error',
        userId: req.user?.id,
      }, 'Failed to get queue status');

      res.status(500).json({
        success: false,
        error: 'Failed to get queue status',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Get job status by ID
   */
  static async getJobStatus(req: any, res: Response): Promise<void> {
    try {
      const { jobId }: { jobId: string } = req.params;

      const jobStatus = await PaymentQueueManager.getJobStatus(jobId);

      if (!jobStatus) {
        res.status(404).json({
          success: false,
          error: 'Job not found',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      logger.info({
        requestId: req.requestId,
        jobId,
        status: jobStatus.status,
        userId: req.user?.id,
      }, 'Job status retrieved successfully');

      res.status(200).json({
        success: true,
        data: { job: jobStatus },
        message: 'Job status retrieved successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error({
        requestId: req.requestId,
        error: error instanceof Error ? error.message : 'Unknown error',
        jobId: req.params.jobId,
        userId: req.user?.id,
      }, 'Failed to get job status');

      res.status(500).json({
        success: false,
        error: 'Failed to get job status',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Pause payment queue (Admin only)
   */
  static async pauseQueue(req: any, res: Response): Promise<void> {
    try {
      await PaymentQueueManager.pauseQueue();

      logger.info({
        requestId: req.requestId,
        userId: req.user?.id,
      }, 'Payment queue paused successfully');

      res.status(200).json({
        success: true,
        message: 'Payment queue paused successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error({
        requestId: req.requestId,
        error: error instanceof Error ? error.message : 'Unknown error',
        userId: req.user?.id,
      }, 'Failed to pause payment queue');

      res.status(500).json({
        success: false,
        error: 'Failed to pause payment queue',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Resume payment queue (Admin only)
   */
  static async resumeQueue(req: any, res: Response): Promise<void> {
    try {
      await PaymentQueueManager.resumeQueue();

      logger.info({
        requestId: req.requestId,
        userId: req.user?.id,
      }, 'Payment queue resumed successfully');

      res.status(200).json({
        success: true,
        message: 'Payment queue resumed successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error({
        requestId: req.requestId,
        error: error instanceof Error ? error.message : 'Unknown error',
        userId: req.user?.id,
      }, 'Failed to resume payment queue');

      res.status(500).json({
        success: false,
        error: 'Failed to resume payment queue',
        timestamp: new Date().toISOString(),
      });
    }
  }
}
