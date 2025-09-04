export interface PayrollReportFilters {
  from?: string;
  to?: string;
  employeeId?: string;
  status?: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  currency?: string;
}

export interface PayrollReportSummary {
  period: {
    from: string;
    to: string;
  };
  totals: {
    totalGross: number;
    totalTax: number;
    totalDeductions: number;
    totalNet: number;
    employeeCount: number;
    payrollRunCount: number;
  };
  byEmployee: Array<{
    employeeId: string;
    employeeName: string;
    gross: number;
    tax: number;
    deductions: number;
    net: number;
    payrollRuns: number;
  }>;
  byPeriod: Array<{
    period: string;
    gross: number;
    tax: number;
    deductions: number;
    net: number;
    employeeCount: number;
  }>;
}

export interface PayrollReportResponse {
  success: boolean;
  data: PayrollReportSummary;
  message: string;
  timestamp: string;
  queryTime?: number;
  cached?: boolean;
}

export interface QueryTiming {
  query: string;
  duration: number;
  timestamp: string;
}

export interface ReportCacheKey {
  type: 'payroll';
  filters: PayrollReportFilters;
  hash: string;
}
