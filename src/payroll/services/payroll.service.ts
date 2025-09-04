import { PayrollRun, Payslip, PayrollRunStatus } from '@prisma/client';
import { prisma } from '../../common/database';
import { logger } from '../../common/logger';
import { CustomError } from '../../common/middleware/errorHandler';
import { PayrollCalculationService } from './payrollCalculation.service';
import { ReportService } from '../../reports/services/report.service';
import { 
  CreatePayrollRunRequest, 
  PayrollRunResponse,
  PayrollRunSummary,
  PayrollRunListQuery,
  PayrollRunListResponse,
  PayrollCalculationInput,
  PayslipResponse
} from '../types';

export class PayrollService {
  /**
   * Create a new payroll run with payslips for all active employees
   * Uses SERIALIZABLE transaction isolation for ACID compliance
   */
  static async createPayrollRun(data: CreatePayrollRunRequest): Promise<PayrollRunResponse> {
    try {
      logger.info({
        periodStart: data.periodStart,
        periodEnd: data.periodEnd,
        description: data.description,
      }, 'Starting payroll run creation');

      // Use SERIALIZABLE transaction isolation for maximum consistency
      const result = await prisma.$transaction(async (tx) => {
        // Check if a payroll run already exists for this period
        const existingRun = await tx.payrollRun.findFirst({
          where: {
            periodStart: {
              lte: data.periodEnd,
            },
            periodEnd: {
              gte: data.periodStart,
            },
            status: {
              in: ['PENDING', 'PROCESSING', 'COMPLETED'],
            },
          },
        });

        if (existingRun) {
          throw new CustomError(
            `Payroll run already exists for overlapping period (${existingRun.periodStart.toISOString()} - ${existingRun.periodEnd.toISOString()})`,
            409
          );
        }

        // Create the payroll run
        const payrollRun = await tx.payrollRun.create({
          data: {
            periodStart: data.periodStart,
            periodEnd: data.periodEnd,
            status: 'PROCESSING',
            description: data.description,
          },
        });

        logger.info({
          payrollRunId: payrollRun.id,
        }, 'Payroll run created, processing employees');

        // Get all active employees
        const employees = await tx.employee.findMany({
          where: {
            // Only include employees with valid user accounts
            userId: {
              not: null,
            },
          },
          include: {
            user: {
              select: {
                id: true,
                email: true,
                role: true,
              },
            },
          },
        });

        if (employees.length === 0) {
          throw new CustomError('No active employees found for payroll run', 400);
        }

        logger.info({
          payrollRunId: payrollRun.id,
          employeeCount: employees.length,
        }, 'Found active employees, calculating payslips');

        // Calculate payslips for each employee
        const payslips: Payslip[] = [];
        let totalGross = 0;
        let totalTax = 0;
        let totalDeductions = 0;
        let totalNet = 0;

        for (const employee of employees) {
          try {
            // Prepare calculation input
            const calculationInput: PayrollCalculationInput = {
              employeeId: employee.id,
              baseSalary: Number(employee.baseSalary),
              currency: employee.currency,
              taxCode: employee.taxCode,
              periodStart: data.periodStart,
              periodEnd: data.periodEnd,
            };

            // Validate input
            const validation = PayrollCalculationService.validateInput(calculationInput);
            if (!validation.isValid) {
              logger.error({
                payrollRunId: payrollRun.id,
                employeeId: employee.id,
                errors: validation.errors,
              }, 'Payroll calculation validation failed');
              throw new CustomError(`Invalid payroll data for employee ${employee.name}: ${validation.errors.join(', ')}`, 400);
            }

            // Calculate payroll
            const calculation = PayrollCalculationService.calculatePayroll(calculationInput);

            // Create payslip
            const payslip = await tx.payslip.create({
              data: {
                payrollRunId: payrollRun.id,
                employeeId: employee.id,
                gross: calculation.gross,
                tax: calculation.tax,
                deductions: calculation.deductions,
                net: calculation.net,
              },
            });

            payslips.push(payslip);

            // Update totals
            totalGross += calculation.gross;
            totalTax += calculation.tax;
            totalDeductions += calculation.deductions;
            totalNet += calculation.net;

            logger.debug({
              payrollRunId: payrollRun.id,
              employeeId: employee.id,
              gross: calculation.gross,
              tax: calculation.tax,
              deductions: calculation.deductions,
              net: calculation.net,
            }, 'Payslip calculated and created');

          } catch (error) {
            logger.error({
              payrollRunId: payrollRun.id,
              employeeId: employee.id,
              error: error instanceof Error ? error.message : 'Unknown error',
            }, 'Failed to calculate payslip for employee');
            throw error;
          }
        }

        // Update payroll run with totals and mark as completed
        const updatedPayrollRun = await tx.payrollRun.update({
          where: { id: payrollRun.id },
          data: {
            status: 'COMPLETED',
            updatedAt: new Date(),
          },
        });

        logger.info({
          payrollRunId: payrollRun.id,
          totalGross,
          totalTax,
          totalDeductions,
          totalNet,
          payslipCount: payslips.length,
        }, 'Payroll run completed successfully');

        // Invalidate report cache after successful payroll run creation
        await ReportService.invalidateReportCache();

        return {
          payrollRun: updatedPayrollRun,
          payslips,
          employees,
          totals: {
            totalGross,
            totalTax,
            totalDeductions,
            totalNet,
          },
        };
      }, {
        isolationLevel: 'Serializable',
        timeout: 30000, // 30 second timeout
      });

      // Format response
      return this.formatPayrollRunResponse(result.payrollRun, result.payslips, result.employees, result.totals);

    } catch (error) {
      if (error instanceof CustomError) {
        throw error;
      }

      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
        data,
      }, 'Failed to create payroll run');

      throw new CustomError('Failed to create payroll run', 500);
    }
  }

  /**
   * Get payroll run by ID with payslips
   */
  static async getPayrollRunById(id: string): Promise<PayrollRunResponse | null> {
    try {
      const payrollRun = await prisma.payrollRun.findUnique({
        where: { id },
        include: {
          payslips: {
            include: {
              employee: {
                select: {
                  id: true,
                  name: true,
                  baseSalary: true,
                  currency: true,
                },
              },
            },
          },
        },
      });

      if (!payrollRun) {
        return null;
      }

      // Calculate totals
      const totals = payrollRun.payslips.reduce(
        (acc, payslip) => ({
          totalGross: acc.totalGross + Number(payslip.gross),
          totalTax: acc.totalTax + Number(payslip.tax),
          totalDeductions: acc.totalDeductions + Number(payslip.deductions),
          totalNet: acc.totalNet + Number(payslip.net),
        }),
        { totalGross: 0, totalTax: 0, totalDeductions: 0, totalNet: 0 }
      );

      return this.formatPayrollRunResponse(payrollRun, payrollRun.payslips, [], totals);

    } catch (error) {
      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
        payrollRunId: id,
      }, 'Failed to get payroll run by ID');

      throw new CustomError('Failed to get payroll run', 500);
    }
  }

  /**
   * Get payroll runs list with pagination
   */
  static async getPayrollRuns(query: PayrollRunListQuery): Promise<PayrollRunListResponse> {
    try {
      const { page = 1, limit = 10, sortBy = 'createdAt', sortOrder = 'desc', ...filters } = query;
      
      // Ensure page and limit are numbers
      const pageNum = typeof page === 'string' ? parseInt(page, 10) : page;
      const limitNum = typeof limit === 'string' ? parseInt(limit, 10) : limit;

      // Build where clause
      const where = this.buildWhereClause(filters);

      // Get total count
      const total = await prisma.payrollRun.count({ where });

      // Get payroll runs with pagination
      const payrollRuns = await prisma.payrollRun.findMany({
        where,
        include: {
          payslips: {
            select: {
              id: true,
              gross: true,
              tax: true,
              deductions: true,
              net: true,
            },
          },
        },
        orderBy: {
          [sortBy]: sortOrder,
        },
        skip: (pageNum - 1) * limitNum,
        take: limitNum,
      });

      // Format response
      const formattedRuns: PayrollRunSummary[] = payrollRuns.map(run => {
        const totals = run.payslips.reduce(
          (acc, payslip) => ({
            totalGross: acc.totalGross + Number(payslip.gross),
            totalTax: acc.totalTax + Number(payslip.tax),
            totalDeductions: acc.totalDeductions + Number(payslip.deductions),
            totalNet: acc.totalNet + Number(payslip.net),
          }),
          { totalGross: 0, totalTax: 0, totalDeductions: 0, totalNet: 0 }
        );

        return {
          id: run.id,
          periodStart: run.periodStart,
          periodEnd: run.periodEnd,
          status: run.status,
          totalGross: totals.totalGross,
          totalTax: totals.totalTax,
          totalDeductions: totals.totalDeductions,
          totalNet: totals.totalNet,
          employeeCount: run.payslips.length,
          payslipCount: run.payslips.length,
        };
      });

      return {
        payrollRuns: formattedRuns,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          totalPages: Math.ceil(total / limitNum),
        },
      };

    } catch (error) {
      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
        query,
      }, 'Failed to get payroll runs list');

      throw new CustomError('Failed to get payroll runs list', 500);
    }
  }

  /**
   * Update payroll run status
   */
  static async updatePayrollRunStatus(id: string, status: PayrollRunStatus): Promise<PayrollRunResponse> {
    try {
      const payrollRun = await prisma.payrollRun.findUnique({
        where: { id },
        include: {
          payslips: {
            include: {
              employee: {
                select: {
                  id: true,
                  name: true,
                  baseSalary: true,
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

      const updatedPayrollRun = await prisma.payrollRun.update({
        where: { id },
        data: {
          status,
          updatedAt: new Date(),
        },
        include: {
          payslips: {
            include: {
              employee: {
                select: {
                  id: true,
                  name: true,
                  baseSalary: true,
                  currency: true,
                },
              },
            },
          },
        },
      });

      // Calculate totals
      const totals = updatedPayrollRun.payslips.reduce(
        (acc, payslip) => ({
          totalGross: acc.totalGross + Number(payslip.gross),
          totalTax: acc.totalTax + Number(payslip.tax),
          totalDeductions: acc.totalDeductions + Number(payslip.deductions),
          totalNet: acc.totalNet + Number(payslip.net),
        }),
        { totalGross: 0, totalTax: 0, totalDeductions: 0, totalNet: 0 }
      );

      logger.info({
        payrollRunId: id,
        oldStatus: payrollRun.status,
        newStatus: status,
      }, 'Payroll run status updated');

      return this.formatPayrollRunResponse(updatedPayrollRun, updatedPayrollRun.payslips, [], totals);

    } catch (error) {
      if (error instanceof CustomError) {
        throw error;
      }

      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
        payrollRunId: id,
        status,
      }, 'Failed to update payroll run status');

      throw new CustomError('Failed to update payroll run status', 500);
    }
  }

  /**
   * Delete payroll run (only if PENDING or FAILED)
   */
  static async deletePayrollRun(id: string): Promise<void> {
    try {
      const payrollRun = await prisma.payrollRun.findUnique({
        where: { id },
      });

      if (!payrollRun) {
        throw new CustomError('Payroll run not found', 404);
      }

      if (payrollRun.status === 'COMPLETED') {
        throw new CustomError('Cannot delete completed payroll run', 400);
      }

      await prisma.payrollRun.delete({
        where: { id },
      });

      logger.info({
        payrollRunId: id,
        status: payrollRun.status,
      }, 'Payroll run deleted');

    } catch (error) {
      if (error instanceof CustomError) {
        throw error;
      }

      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
        payrollRunId: id,
      }, 'Failed to delete payroll run');

      throw new CustomError('Failed to delete payroll run', 500);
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

    if (filters.periodStart) {
      where.periodStart = {
        gte: filters.periodStart,
      };
    }

    if (filters.periodEnd) {
      where.periodEnd = {
        lte: filters.periodEnd,
      };
    }

    return where;
  }

  /**
   * Format payroll run response
   */
  private static formatPayrollRunResponse(
    payrollRun: PayrollRun,
    payslips: any[],
    employees: any[],
    totals: { totalGross: number; totalTax: number; totalDeductions: number; totalNet: number }
  ): PayrollRunResponse {
    return {
      id: payrollRun.id,
      periodStart: payrollRun.periodStart,
      periodEnd: payrollRun.periodEnd,
      status: payrollRun.status,
      description: payrollRun.description || undefined,
      totalGross: totals.totalGross,
      totalTax: totals.totalTax,
      totalDeductions: totals.totalDeductions,
      totalNet: totals.totalNet,
      employeeCount: payslips.length,
      createdAt: payrollRun.createdAt,
      updatedAt: payrollRun.updatedAt,
      payslips: payslips.map(payslip => ({
        id: payslip.id,
        payrollRunId: payslip.payrollRunId,
        employeeId: payslip.employeeId,
        gross: Number(payslip.gross),
        tax: Number(payslip.tax),
        deductions: Number(payslip.deductions),
        net: Number(payslip.net),
        createdAt: payslip.createdAt,
        updatedAt: payslip.updatedAt,
        employee: {
          id: payslip.employee.id,
          name: payslip.employee.name,
          baseSalary: Number(payslip.employee.baseSalary),
          currency: payslip.employee.currency,
        },
      })),
    };
  }
}

