import { Prisma } from '@prisma/client';
import { prisma } from '../../common/database';
import { logger } from '../../common/logger';
import { redis } from '../../common/cache/redis';
import { PayrollReportFilters, PayrollReportSummary, QueryTiming } from '../types';
import { AuditLogger } from '../../common/audit/auditLogger';

export class ReportService {
  private static readonly CACHE_TTL = 300; // 5 minutes
  private static readonly CACHE_PREFIX = 'report:payroll:';

  /**
   * Generate cache key for payroll report
   */
  private static generateCacheKey(filters: PayrollReportFilters): string {
    const sortedFilters: any = {};
    Object.keys(filters)
      .sort()
      .forEach(key => {
        const typedKey = key as keyof PayrollReportFilters;
        sortedFilters[key] = filters[typedKey];
      });
    
    const hash = Buffer.from(JSON.stringify(sortedFilters)).toString('base64');
    return `${this.CACHE_PREFIX}${hash}`;
  }

  /**
   * Log query timing for performance monitoring
   */
  private static logQueryTiming(query: string, duration: number): void {
    const timing: QueryTiming = {
      query,
      duration,
      timestamp: new Date().toISOString(),
    };
    
    logger.info('Query timing', timing);
  }

  /**
   * Get payroll report with caching and optimization
   */
  static async getPayrollReport(
    filters: PayrollReportFilters,
    userId: string,
    requestId: string
  ): Promise<PayrollReportSummary> {
    const startTime = Date.now();
    
    // Check cache first
    const cacheKey = this.generateCacheKey(filters);
    const cached = await redis.get(cacheKey);
    
    if (cached) {
      logger.info('Report cache hit', { cacheKey, requestId });
      return JSON.parse(cached as string);
    }

    logger.info('Report cache miss, generating report', { cacheKey, filters, requestId });

    // Build where clause for optimized queries
    const whereClause = this.buildWhereClause(filters);
    
    // Execute optimized queries in parallel
    const [
      totalsResult,
      byEmployeeResult,
      byPeriodResult,
      payrollRunCount
    ] = await Promise.all([
      this.getTotals(whereClause),
      this.getByEmployee(whereClause),
      this.getByPeriod(whereClause),
      this.getPayrollRunCount(whereClause)
    ]);

    const totalTime = Date.now() - startTime;
    this.logQueryTiming('payroll_report_generation', totalTime);

    // Build response
    const report: PayrollReportSummary = {
      period: {
        from: filters.from || new Date(0).toISOString(),
        to: filters.to || new Date().toISOString(),
      },
      totals: {
        ...totalsResult,
        payrollRunCount,
      },
      byEmployee: byEmployeeResult,
      byPeriod: byPeriodResult,
    };

    // Cache the result
    await redis.setex(cacheKey, this.CACHE_TTL, JSON.stringify(report));
    
    // Log audit event
    await AuditLogger.logSecurity(
      userId,
      'DATA_EXPORT',
      'PAYROLL_REPORT',
      'report_generation',
      {
        filters,
        queryTime: totalTime,
        cached: false,
      },
      undefined,
      undefined,
      requestId
    );

    return report;
  }

  /**
   * Build optimized where clause
   */
  private static buildWhereClause(filters: PayrollReportFilters): Prisma.PayslipWhereInput {
    const where: Prisma.PayslipWhereInput = {
      payrollRun: {
        status: filters.status || 'COMPLETED',
      },
    };

    if (filters.employeeId) {
      where.employeeId = filters.employeeId;
    }

    if (filters.from || filters.to) {
      const payrollRunWhere: any = {
        ...where.payrollRun,
      };
      
      if (filters.from) {
        payrollRunWhere.periodStart = { gte: new Date(filters.from) };
      }
      
      if (filters.to) {
        payrollRunWhere.periodEnd = { lte: new Date(filters.to) };
      }
      
      where.payrollRun = payrollRunWhere;
    }

    return where;
  }

  /**
   * Get totals with optimized query
   */
  private static async getTotals(where: Prisma.PayslipWhereInput) {
    const startTime = Date.now();
    
    const result = await prisma.payslip.aggregate({
      where,
      _sum: {
        gross: true,
        tax: true,
        deductions: true,
        net: true,
      },
      _count: {
        employeeId: true,
      },
    });

    const duration = Date.now() - startTime;
    this.logQueryTiming('payslip_totals_aggregation', duration);

    return {
      totalGross: Number(result._sum.gross || 0),
      totalTax: Number(result._sum.tax || 0),
      totalDeductions: Number(result._sum.deductions || 0),
      totalNet: Number(result._sum.net || 0),
      employeeCount: result._count.employeeId,
    };
  }

  /**
   * Get data grouped by employee with optimized query
   */
  private static async getByEmployee(where: Prisma.PayslipWhereInput) {
    const startTime = Date.now();
    
    const result = await prisma.payslip.groupBy({
      by: ['employeeId'],
      where,
      _sum: {
        gross: true,
        tax: true,
        deductions: true,
        net: true,
      },
      _count: {
        id: true,
      },
      orderBy: {
        _sum: {
          net: 'desc',
        },
      },
    });

    const duration = Date.now() - startTime;
    this.logQueryTiming('payslip_by_employee_grouping', duration);

    // Get employee names
    const employeeIds = result.map(r => r.employeeId);
    const employees = await prisma.employee.findMany({
      where: { id: { in: employeeIds } },
      select: { id: true, name: true },
    });

    const employeeMap = new Map(employees.map(e => [e.id, e.name]));

    return result.map(row => ({
      employeeId: row.employeeId,
      employeeName: employeeMap.get(row.employeeId) || 'Unknown',
      gross: Number(row._sum.gross || 0),
      tax: Number(row._sum.tax || 0),
      deductions: Number(row._sum.deductions || 0),
      net: Number(row._sum.net || 0),
      payrollRuns: row._count.id,
    }));
  }

  /**
   * Get data grouped by period with optimized query
   */
  private static async getByPeriod(where: Prisma.PayslipWhereInput) {
    const startTime = Date.now();
    
    const result = await prisma.payslip.groupBy({
      by: ['payrollRunId'],
      where,
      _sum: {
        gross: true,
        tax: true,
        deductions: true,
        net: true,
      },
      _count: {
        employeeId: true,
      },
      orderBy: {
        payrollRunId: 'desc',
      },
    });

    const duration = Date.now() - startTime;
    this.logQueryTiming('payslip_by_period_grouping', duration);

    // Get payroll run details
    const payrollRunIds = result.map(r => r.payrollRunId);
    const payrollRuns = await prisma.payrollRun.findMany({
      where: { id: { in: payrollRunIds } },
      select: { id: true, periodStart: true, periodEnd: true },
    });

    const payrollRunMap = new Map(
      payrollRuns.map(pr => [pr.id, `${pr.periodStart.toISOString().split('T')[0]} to ${pr.periodEnd.toISOString().split('T')[0]}`])
    );

    return result.map(row => ({
      period: payrollRunMap.get(row.payrollRunId) || 'Unknown Period',
      gross: Number(row._sum.gross || 0),
      tax: Number(row._sum.tax || 0),
      deductions: Number(row._sum.deductions || 0),
      net: Number(row._sum.net || 0),
      employeeCount: row._count.employeeId,
    }));
  }

  /**
   * Get payroll run count
   */
  private static async getPayrollRunCount(where: Prisma.PayslipWhereInput) {
    const startTime = Date.now();
    
    const payrollRunWhere = where.payrollRun || {};
    const count = await prisma.payrollRun.count({
      where: payrollRunWhere,
    });

    const duration = Date.now() - startTime;
    this.logQueryTiming('payroll_run_count', duration);

    return count;
  }

  /**
   * Invalidate report cache
   */
  static async invalidateReportCache(pattern?: string): Promise<void> {
    const searchPattern = pattern || `${this.CACHE_PREFIX}*`;
    const keys = await redis.keys(searchPattern);
    
    if (keys.length > 0) {
      await redis.del(...keys);
      logger.info('Report cache invalidated', { pattern: searchPattern, keyCount: keys.length });
    }
  }

  /**
   * Get cache statistics
   */
  static async getCacheStats(): Promise<{
    totalKeys: number;
    memoryUsage: string;
    hitRate?: number;
  }> {
    const info = await redis.info('memory');
    const keys = await redis.keys(`${this.CACHE_PREFIX}*`);
    
    return {
      totalKeys: keys.length,
      memoryUsage: info.match(/used_memory_human:(\S+)/)?.[1] || 'Unknown',
    };
  }
}
