import { z } from 'zod';

export const createEmployeeSchema = z.object({
  userId: z.string().optional(),
  name: z
    .string()
    .min(1, 'Name is required')
    .max(100, 'Name must be less than 100 characters')
    .trim(),
  currency: z
    .string()
    .length(3, 'Currency must be a 3-letter code')
    .default('USD')
    .transform(val => val.toUpperCase()),
  baseSalary: z
    .number()
    .positive('Base salary must be positive')
    .max(1000000, 'Base salary must be less than 1,000,000'),
  taxCode: z
    .string()
    .min(1, 'Tax code is required')
    .max(50, 'Tax code must be less than 50 characters')
    .trim(),
});

export const updateEmployeeSchema = z.object({
  name: z
    .string()
    .min(1, 'Name is required')
    .max(100, 'Name must be less than 100 characters')
    .trim()
    .optional(),
  currency: z
    .string()
    .length(3, 'Currency must be a 3-letter code')
    .transform(val => val.toUpperCase())
    .optional(),
  baseSalary: z
    .number()
    .positive('Base salary must be positive')
    .max(1000000, 'Base salary must be less than 1,000,000')
    .optional(),
  taxCode: z
    .string()
    .min(1, 'Tax code is required')
    .max(50, 'Tax code must be less than 50 characters')
    .trim()
    .optional(),
});

export const employeeListQuerySchema = z.object({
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
    .enum(['name', 'baseSalary', 'createdAt', 'updatedAt'])
    .optional()
    .default('createdAt'),
  sortOrder: z
    .enum(['asc', 'desc'])
    .optional()
    .default('desc'),
  search: z
    .string()
    .optional()
    .transform(val => val?.trim()),
  department: z
    .string()
    .optional()
    .transform(val => val?.trim()),
  status: z
    .string()
    .optional()
    .transform(val => val?.trim()),
  currency: z
    .string()
    .optional()
    .transform(val => val?.trim().toUpperCase()),
});

export const employeeParamsSchema = z.object({
  id: z.string().min(1, 'Employee ID is required'),
});

export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;
export type EmployeeListQueryInput = z.infer<typeof employeeListQuerySchema>;
export type EmployeeParamsInput = z.infer<typeof employeeParamsSchema>;
