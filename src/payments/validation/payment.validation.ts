import { z } from 'zod';
import { PaymentStatus } from '@prisma/client';

export const paymentDispatchSchema = z.object({
  payrollRunId: z.string().min(1, 'Payroll run ID is required'),
  providerConfig: z.object({
    name: z.string().min(1, 'Provider name is required'),
    endpoint: z.string().url('Invalid provider endpoint URL'),
    timeout: z.number().min(1000, 'Timeout must be at least 1000ms').max(30000, 'Timeout must be at most 30000ms'),
    retryAttempts: z.number().min(1, 'Retry attempts must be at least 1').max(10, 'Retry attempts must be at most 10'),
  }).optional(),
});

export const paymentListQuerySchema = z.object({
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
    .enum(['attemptedAt', 'completedAt', 'status', 'amount', 'retryCount'])
    .optional()
    .default('attemptedAt'),
  sortOrder: z
    .enum(['asc', 'desc'])
    .optional()
    .default('desc'),
  status: z
    .enum(['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'])
    .optional(),
  payrollRunId: z
    .string()
    .min(1, 'Payroll run ID is required')
    .optional(),
  employeeId: z
    .string()
    .min(1, 'Employee ID is required')
    .optional(),
  startDate: z
    .string()
    .datetime('Invalid start date')
    .transform(val => new Date(val))
    .optional(),
  endDate: z
    .string()
    .datetime('Invalid end date')
    .transform(val => new Date(val))
    .optional(),
});

export const paymentParamsSchema = z.object({
  id: z.string().min(1, 'Payment ID is required'),
});

export const paymentRetrySchema = z.object({
  force: z.boolean().optional().default(false),
});

export const paymentStatusUpdateSchema = z.object({
  status: z
    .enum(['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'])
    .refine(val => val !== 'PENDING', 'Cannot update to PENDING status'),
  providerRef: z.string().optional(),
  errorMessage: z.string().optional(),
});

export const paymentMetricsQuerySchema = z.object({
  payrollRunId: z.string().optional(),
  startDate: z
    .string()
    .datetime('Invalid start date')
    .transform(val => new Date(val))
    .optional(),
  endDate: z
    .string()
    .datetime('Invalid end date')
    .transform(val => new Date(val))
    .optional(),
});

export type PaymentDispatchInput = z.infer<typeof paymentDispatchSchema>;
export type PaymentListQueryInput = z.infer<typeof paymentListQuerySchema>;
export type PaymentParamsInput = z.infer<typeof paymentParamsSchema>;
export type PaymentRetryInput = z.infer<typeof paymentRetrySchema>;
export type PaymentStatusUpdateInput = z.infer<typeof paymentStatusUpdateSchema>;
export type PaymentMetricsQueryInput = z.infer<typeof paymentMetricsQuerySchema>;
