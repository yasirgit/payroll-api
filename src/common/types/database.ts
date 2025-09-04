import { 
  User, 
  Employee, 
  PayrollRun, 
  Payslip, 
  Payment, 
  AuditLog, 
  BankAccount,
  UserRole,
  PayrollRunStatus,
  PaymentStatus
} from '@prisma/client';

// Re-export Prisma types
export type {
  User,
  Employee,
  PayrollRun,
  Payslip,
  Payment,
  AuditLog,
  BankAccount,
  UserRole,
  PayrollRunStatus,
  PaymentStatus,
};

// Extended types with relations
export type UserWithEmployee = User & {
  employee?: Employee | null;
};

export type EmployeeWithUser = Employee & {
  user?: User | null;
  bankAccounts?: BankAccount[];
};

export type PayrollRunWithPayslips = PayrollRun & {
  payslips?: Payslip[];
};

export type PayslipWithRelations = Payslip & {
  payrollRun?: PayrollRun;
  employee?: Employee;
  payments?: Payment[];
};

export type PaymentWithPayslip = Payment & {
  payslip?: Payslip;
};

export type AuditLogWithActor = AuditLog & {
  actorUser?: User;
};

// Input types for creating records
export type CreateUserInput = {
  email: string;
  passwordHash: string;
  role?: UserRole;
};

export type CreateEmployeeInput = {
  userId?: string;
  name: string;
  currency?: string;
  baseSalary: number;
  taxCode: string;
};

export type CreatePayrollRunInput = {
  periodStart: Date;
  periodEnd: Date;
  status?: PayrollRunStatus;
};

export type CreatePayslipInput = {
  payrollRunId: string;
  employeeId: string;
  gross: number;
  tax: number;
  deductions: number;
  net: number;
};

export type CreatePaymentInput = {
  payslipId: string;
  status?: PaymentStatus;
  providerRef?: string;
  attemptedAt?: Date;
};

export type CreateAuditLogInput = {
  actorUserId: string;
  action: string;
  entity: string;
  entityId: string;
  metadata?: Record<string, unknown>;
};

export type CreateBankAccountInput = {
  employeeId: string;
  ibanEncrypted: string;
  last4: string;
};

// Update types
export type UpdateUserInput = Partial<Pick<User, 'email' | 'role'>>;

export type UpdateEmployeeInput = Partial<Pick<Employee, 'name' | 'currency' | 'baseSalary' | 'taxCode'>>;

export type UpdatePayrollRunInput = Partial<Pick<PayrollRun, 'status'>>;

export type UpdatePayslipInput = Partial<Pick<Payslip, 'gross' | 'tax' | 'deductions' | 'net'>>;

export type UpdatePaymentInput = Partial<Pick<Payment, 'status' | 'providerRef' | 'attemptedAt'>>;

export type UpdateBankAccountInput = Partial<Pick<BankAccount, 'ibanEncrypted' | 'last4'>>;

