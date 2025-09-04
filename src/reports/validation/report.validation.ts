import { z } from 'zod';

export const payrollReportQuerySchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  employeeId: z.string().cuid().optional(),
  status: z.enum(['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED']).optional(),
  currency: z.string().length(3).optional(),
}).refine(
  (data) => {
    if (data.from && data.to) {
      return new Date(data.from) <= new Date(data.to);
    }
    return true;
  },
  {
    message: "From date must be before or equal to to date",
    path: ["from"],
  }
);

export type PayrollReportQueryInput = z.infer<typeof payrollReportQuerySchema>;
