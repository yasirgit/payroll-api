import { Payment, PaymentStatus } from '@prisma/client';

export interface PaymentJobData {
  payslipId: string;
  payrollRunId: string;
  employeeId: string;
  amount: number;
  currency: string;
  idempotencyKey: string;
  retryCount: number;
  maxRetries: number;
}

export interface PaymentJobResult {
  success: boolean;
  paymentId?: string;
  providerRef?: string;
  error?: string;
  retryCount: number;
  processedAt: Date;
}

export interface PaymentResponse {
  id: string;
  payslipId: string;
  status: PaymentStatus;
  providerRef?: string;
  amount: number;
  currency: string;
  attemptedAt: Date;
  completedAt?: Date;
  errorMessage?: string;
  retryCount: number;
  payslip: {
    id: string;
    employeeId: string;
    gross: number;
    tax: number;
    deductions: number;
    net: number;
    employee: {
      id: string;
      name: string;
      currency: string;
    };
  };
}

export interface PaymentDispatchRequest {
  payrollRunId: string;
  providerConfig?: {
    name: string;
    endpoint: string;
    timeout: number;
    retryAttempts: number;
  };
}

export interface PaymentDispatchResponse {
  payrollRunId: string;
  totalPayslips: number;
  jobsEnqueued: number;
  jobsSkipped: number;
  estimatedProcessingTime: number;
  jobIds: string[];
}

export interface PaymentMetrics {
  total: number;
  pending: number;
  processing: number;
  completed: number;
  failed: number;
  retryCount: number;
  averageProcessingTime: number;
  successRate: number;
}

export interface PaymentListQuery {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  status?: PaymentStatus;
  payrollRunId?: string;
  employeeId?: string;
  startDate?: Date;
  endDate?: Date;
}

export interface PaymentListResponse {
  payments: PaymentResponse[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  metrics: PaymentMetrics;
}

export interface PaymentProviderConfig {
  name: string;
  endpoint: string;
  timeout: number;
  retryAttempts: number;
  successRate: number; // 0-1, for simulation
  averageResponseTime: number; // milliseconds
}

export interface PaymentProviderResponse {
  success: boolean;
  providerRef?: string;
  error?: string;
  processingTime: number;
}

export interface PaymentRetryConfig {
  maxRetries: number;
  backoffMultiplier: number;
  initialDelay: number;
  maxDelay: number;
}

export interface IdempotencyRecord {
  key: string;
  payslipId: string;
  status: PaymentStatus;
  paymentId?: string;
  createdAt: Date;
  expiresAt: Date;
}

