import { z } from 'zod';
import { PayrollRunStatus } from '@prisma/client';

export const createPayrollRunSchema = z.object({
  periodStart: z
    .string()
    .datetime('Invalid period start date')
    .transform(val => new Date(val)),
  periodEnd: z
    .string()
    .datetime('Invalid period end date')
    .transform(val => new Date(val)),
  description: z
    .string()
    .max(500, 'Description must be less than 500 characters')
    .optional()
    .transform(val => val?.trim()),
}).refine(
  (data) => data.periodEnd > data.periodStart,
  {
    message: 'Period end must be after period start',
    path: ['periodEnd'],
  }
);

export const payrollRunListQuerySchema = z.object({
  page: z
    .string()
    .optional()
    .transform(val => {
      if (!val) return 1;
      const parsed = parseInt(val, 10);
      return isNaN(parsed) ? 1 : parsed;
    })
    .refine(val => val > 0, 'Page must be positive'),
  limit: z
    .string()
    .optional()
    .transform(val => {
      if (!val) return 10;
      const parsed = parseInt(val, 10);
      return isNaN(parsed) ? 10 : parsed;
    })
    .refine(val => val > 0 && val <= 100, 'Limit must be between 1 and 100'),
  sortBy: z
    .enum(['periodStart', 'periodEnd', 'status', 'createdAt', 'updatedAt'])
    .optional()
    .default('createdAt'),
  sortOrder: z
    .enum(['asc', 'desc'])
    .optional()
    .default('desc'),
  status: z
    .enum(['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'])
    .optional(),
  periodStart: z
    .string()
    .datetime('Invalid period start date')
    .transform(val => new Date(val))
    .optional(),
  periodEnd: z
    .string()
    .datetime('Invalid period end date')
    .transform(val => new Date(val))
    .optional(),
});

export const payrollRunParamsSchema = z.object({
  id: z.string().min(1, 'Payroll run ID is required'),
});

export const payslipParamsSchema = z.object({
  id: z.string().min(1, 'Payslip ID is required'),
});

export const payrollRunStatusUpdateSchema = z.object({
  status: z
    .enum(['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'])
    .refine(val => val !== 'PENDING', 'Cannot update to PENDING status'),
});

export type CreatePayrollRunInput = z.infer<typeof createPayrollRunSchema>;
export type PayrollRunListQueryInput = z.infer<typeof payrollRunListQuerySchema>;
export type PayrollRunParamsInput = z.infer<typeof payrollRunParamsSchema>;
export type PayslipParamsInput = z.infer<typeof payslipParamsSchema>;
export type PayrollRunStatusUpdateInput = z.infer<typeof payrollRunStatusUpdateSchema>;

