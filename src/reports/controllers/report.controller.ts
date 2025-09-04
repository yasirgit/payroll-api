import { Request, Response } from 'express';
import { ReportService } from '../services/report.service';
import { PayrollReportResponse } from '../types';
import { logger } from '../../common/logger';
import { extractClientInfo } from '../../common/audit/auditLogger';

export class ReportController {
  /**
   * Get payroll report
   */
  static async getPayrollReport(req: Request, res: Response): Promise<void> {
    const startTime = Date.now();
    const requestId = (req as any).requestId;
    const userId = (req as any).user?.id;

    try {
      const filters = req.query;
      const report = await ReportService.getPayrollReport(filters, userId, requestId);
      
      const totalTime = Date.now() - startTime;
      
      const response: PayrollReportResponse = {
        success: true,
        data: report,
        message: 'Payroll report generated successfully',
        timestamp: new Date().toISOString(),
        queryTime: totalTime,
      };

      logger.info('Payroll report generated', {
        requestId,
        userId,
        filters,
        queryTime: totalTime,
        employeeCount: report.totals.employeeCount,
        payrollRunCount: report.totals.payrollRunCount,
      });

      res.status(200).json(response);
    } catch (error) {
      const totalTime = Date.now() - startTime;
      
      logger.error('Failed to generate payroll report', {
        requestId,
        userId,
        error: error instanceof Error ? error.message : 'Unknown error',
        queryTime: totalTime,
      });

      res.status(500).json({
        success: false,
        error: 'Failed to generate payroll report',
        timestamp: new Date().toISOString(),
        queryTime: totalTime,
      });
    }
  }

  /**
   * Get cache statistics
   */
  static async getCacheStats(req: Request, res: Response): Promise<void> {
    const requestId = (req as any).requestId;
    const userId = (req as any).user?.id;

    try {
      const stats = await ReportService.getCacheStats();
      
      logger.info('Cache stats retrieved', {
        requestId,
        userId,
        stats,
      });

      res.status(200).json({
        success: true,
        data: stats,
        message: 'Cache statistics retrieved successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error('Failed to get cache stats', {
        requestId,
        userId,
        error: error instanceof Error ? error.message : 'Unknown error',
      });

      res.status(500).json({
        success: false,
        error: 'Failed to get cache statistics',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Invalidate report cache
   */
  static async invalidateCache(req: Request, res: Response): Promise<void> {
    const requestId = (req as any).requestId;
    const userId = (req as any).user?.id;
    const { pattern } = req.body;

    try {
      await ReportService.invalidateReportCache(pattern);
      
      logger.info('Report cache invalidated', {
        requestId,
        userId,
        pattern: pattern || 'all',
      });

      res.status(200).json({
        success: true,
        message: 'Report cache invalidated successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error('Failed to invalidate cache', {
        requestId,
        userId,
        error: error instanceof Error ? error.message : 'Unknown error',
      });

      res.status(500).json({
        success: false,
        error: 'Failed to invalidate cache',
        timestamp: new Date().toISOString(),
      });
    }
  }
}
