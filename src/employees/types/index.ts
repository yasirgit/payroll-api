import { Employee, UserRole } from '@prisma/client';

export interface CreateEmployeeRequest {
  userId?: string;
  name: string;
  currency?: string;
  baseSalary: number;
  taxCode: string;
}

export interface UpdateEmployeeRequest {
  name?: string;
  currency?: string;
  baseSalary?: number;
  taxCode?: string;
}

export interface EmployeeListQuery {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  search?: string;
  department?: string;
  status?: string;
  currency?: string;
}

export interface EmployeeResponse {
  id: string;
  userId?: string;
  name: string;
  currency: string;
  baseSalary: number;
  taxCode: string;
  createdAt: Date;
  updatedAt: Date;
  user?: {
    id: string;
    email: string;
    role: UserRole;
  };
}

export interface EmployeeListResponse {
  employees: EmployeeResponse[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface EmployeeFilters {
  search?: string;
  department?: string;
  status?: string;
  currency?: string;
}

export interface EmployeeSortOptions {
  sortBy: string;
  sortOrder: 'asc' | 'desc';
}

export interface PaginationOptions {
  page: number;
  limit: number;
}
