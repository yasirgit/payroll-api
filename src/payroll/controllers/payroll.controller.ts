import { Response } from 'express';
import { PayrollService } from '../services/payroll.service';
import { 
  CreatePayrollRunInput, 
  PayrollRunListQueryInput,
  PayrollRunParamsInput,
  PayrollRunStatusUpdateInput
} from '../validation/payroll.validation';
import { logger } from '../../common/logger';
import { AuditLogger, extractClientInfo } from '../../common/audit/auditLogger';

export class PayrollController {
  /**
   * Create a new payroll run (Admin only)
   */
  static async createPayrollRun(req: any, res: Response): Promise<void> {
    try {
      const data: CreatePayrollRunInput = req.body;

      const payrollRun = await PayrollService.createPayrollRun(data);

      // Log audit event
      const { ipAddress, userAgent } = extractClientInfo(req);
      await AuditLogger.logPayrollRun(
        req.user?.id || 'system',
        'CREATE',
        payrollRun.id,
        {
          periodStart: data.periodStart,
          periodEnd: data.periodEnd,
          employeeCount: payrollRun.employeeCount,
          totalGross: payrollRun.totalGross,
        },
        ipAddress,
        userAgent,
        req.requestId
      );

      logger.info({
        requestId: req.requestId,
        payrollRunId: payrollRun.id,
        periodStart: data.periodStart,
        periodEnd: data.periodEnd,
        employeeCount: payrollRun.employeeCount,
        totalGross: payrollRun.totalGross,
        userId: req.user?.id,
      }, 'Payroll run created successfully');

      res.status(201).json({
        success: true,
        data: { payrollRun },
        message: 'Payroll run created successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error({
        requestId: req.requestId,
        error: error instanceof Error ? error.message : 'Unknown error',
        body: req.body,
        userId: req.user?.id,
      }, 'Failed to create payroll run');

      const statusCode = error instanceof Error && 'statusCode' in error 
        ? (error as any).statusCode 
        : 500;

      res.status(statusCode).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create payroll run',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Get payroll run by ID
   */
  static async getPayrollRunById(req: any, res: Response): Promise<void> {
    try {
      const { id }: PayrollRunParamsInput = req.params;

      const payrollRun = await PayrollService.getPayrollRunById(id);

      if (!payrollRun) {
        res.status(404).json({
          success: false,
          error: 'Payroll run not found',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      logger.info({
        requestId: req.requestId,
        payrollRunId: id,
        status: payrollRun.status,
        employeeCount: payrollRun.employeeCount,
        userId: req.user?.id,
      }, 'Payroll run retrieved successfully');

      res.status(200).json({
        success: true,
        data: { payrollRun },
        message: 'Payroll run retrieved successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error({
        requestId: req.requestId,
        error: error instanceof Error ? error.message : 'Unknown error',
        payrollRunId: req.params.id,
        userId: req.user?.id,
      }, 'Failed to get payroll run by ID');

      const statusCode = error instanceof Error && 'statusCode' in error 
        ? (error as any).statusCode 
        : 500;

      res.status(statusCode).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get payroll run',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Get payroll runs list with pagination and filters
   */
  static async getPayrollRuns(req: any, res: Response): Promise<void> {
    try {
      const query: PayrollRunListQueryInput = req.query;

      const result = await PayrollService.getPayrollRuns(query);

      logger.info({
        requestId: req.requestId,
        query,
        total: result.pagination.total,
        userId: req.user?.id,
      }, 'Payroll runs list retrieved successfully');

      res.status(200).json({
        success: true,
        data: result,
        message: 'Payroll runs retrieved successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error({
        requestId: req.requestId,
        error: error instanceof Error ? error.message : 'Unknown error',
        query: req.query,
        userId: req.user?.id,
      }, 'Failed to get payroll runs list');

      const statusCode = error instanceof Error && 'statusCode' in error 
        ? (error as any).statusCode 
        : 500;

      res.status(statusCode).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get payroll runs',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Update payroll run status (Admin only)
   */
  static async updatePayrollRunStatus(req: any, res: Response): Promise<void> {
    try {
      const { id }: PayrollRunParamsInput = req.params;
      const { status }: PayrollRunStatusUpdateInput = req.body;

      const payrollRun = await PayrollService.updatePayrollRunStatus(id, status);

      logger.info({
        requestId: req.requestId,
        payrollRunId: id,
        newStatus: status,
        userId: req.user?.id,
      }, 'Payroll run status updated successfully');

      res.status(200).json({
        success: true,
        data: { payrollRun },
        message: 'Payroll run status updated successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error({
        requestId: req.requestId,
        error: error instanceof Error ? error.message : 'Unknown error',
        payrollRunId: req.params.id,
        body: req.body,
        userId: req.user?.id,
      }, 'Failed to update payroll run status');

      const statusCode = error instanceof Error && 'statusCode' in error 
        ? (error as any).statusCode 
        : 500;

      res.status(statusCode).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update payroll run status',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Delete payroll run (Admin only)
   */
  static async deletePayrollRun(req: any, res: Response): Promise<void> {
    try {
      const { id }: PayrollRunParamsInput = req.params;

      await PayrollService.deletePayrollRun(id);

      logger.info({
        requestId: req.requestId,
        payrollRunId: id,
        userId: req.user?.id,
      }, 'Payroll run deleted successfully');

      res.status(200).json({
        success: true,
        message: 'Payroll run deleted successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error({
        requestId: req.requestId,
        error: error instanceof Error ? error.message : 'Unknown error',
        payrollRunId: req.params.id,
        userId: req.user?.id,
      }, 'Failed to delete payroll run');

      const statusCode = error instanceof Error && 'statusCode' in error 
        ? (error as any).statusCode 
        : 500;

      res.status(statusCode).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to delete payroll run',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Get payroll calculation configuration
   */
  static async getPayrollConfig(req: any, res: Response): Promise<void> {
    try {
      const { PayrollCalculationService } = await import('../services/payrollCalculation.service');

      const config = {
        supportedTaxCodes: PayrollCalculationService.getSupportedTaxCodes(),
        taxConfig: {
          single: PayrollCalculationService.getTaxConfig('single'),
          marriedJoint: PayrollCalculationService.getTaxConfig('marriedJoint'),
          marriedSeparate: PayrollCalculationService.getTaxConfig('marriedSeparate'),
          headOfHousehold: PayrollCalculationService.getTaxConfig('headOfHousehold'),
        },
        deductionConfig: PayrollCalculationService.getDeductionConfig(),
      };

      logger.info({
        requestId: req.requestId,
        userId: req.user?.id,
      }, 'Payroll configuration retrieved successfully');

      res.status(200).json({
        success: true,
        data: { config },
        message: 'Payroll configuration retrieved successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error({
        requestId: req.requestId,
        error: error instanceof Error ? error.message : 'Unknown error',
        userId: req.user?.id,
      }, 'Failed to get payroll configuration');

      res.status(500).json({
        success: false,
        error: 'Failed to get payroll configuration',
        timestamp: new Date().toISOString(),
      });
    }
  }
}

