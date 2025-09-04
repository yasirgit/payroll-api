import { PayrollRun, Payslip, PayrollRunStatus } from '@prisma/client';

export interface CreatePayrollRunRequest {
  periodStart: Date;
  periodEnd: Date;
  description?: string;
}

export interface PayrollRunResponse {
  id: string;
  periodStart: Date;
  periodEnd: Date;
  status: PayrollRunStatus;
  description?: string;
  totalGross: number;
  totalTax: number;
  totalDeductions: number;
  totalNet: number;
  employeeCount: number;
  createdAt: Date;
  updatedAt: Date;
  payslips: PayslipResponse[];
}

export interface PayslipResponse {
  id: string;
  payrollRunId: string;
  employeeId: string;
  gross: number;
  tax: number;
  deductions: number;
  net: number;
  createdAt: Date;
  updatedAt: Date;
  employee: {
    id: string;
    name: string;
    baseSalary: number;
    currency: string;
  };
}

export interface PayrollCalculationInput {
  employeeId: string;
  baseSalary: number;
  currency: string;
  taxCode: string;
  periodStart: Date;
  periodEnd: Date;
}

export interface PayrollCalculationResult {
  employeeId: string;
  gross: number;
  tax: number;
  deductions: number;
  net: number;
  breakdown: {
    baseSalary: number;
    taxRate: number;
    taxAmount: number;
    deductionRate: number;
    deductionAmount: number;
  };
}

export interface PayrollRunSummary {
  id: string;
  periodStart: Date;
  periodEnd: Date;
  status: PayrollRunStatus;
  totalGross: number;
  totalTax: number;
  totalDeductions: number;
  totalNet: number;
  employeeCount: number;
  payslipCount: number;
}

export interface PayrollRunListQuery {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  status?: PayrollRunStatus;
  periodStart?: Date;
  periodEnd?: Date;
}

export interface PayrollRunListResponse {
  payrollRuns: PayrollRunSummary[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface TaxCalculationConfig {
  single: {
    rate: number;
    deduction: number;
  };
  marriedJoint: {
    rate: number;
    deduction: number;
  };
  marriedSeparate: {
    rate: number;
    deduction: number;
  };
  headOfHousehold: {
    rate: number;
    deduction: number;
  };
}

export interface DeductionConfig {
  socialSecurity: {
    rate: number;
    maxWage: number;
  };
  medicare: {
    rate: number;
  };
  federalUnemployment: {
    rate: number;
    maxWage: number;
  };
  stateUnemployment: {
    rate: number;
    maxWage: number;
  };
}

