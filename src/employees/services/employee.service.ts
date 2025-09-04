import { Employee, User } from '@prisma/client';
import { prisma } from '../../common/database';
import { redisCache } from '../../common/cache/redis';
import { logger } from '../../common/logger';
import { CustomError } from '../../common/middleware/errorHandler';
import { 
  CreateEmployeeRequest, 
  UpdateEmployeeRequest, 
  EmployeeListQuery,
  EmployeeResponse,
  EmployeeListResponse,
  EmployeeFilters,
  EmployeeSortOptions,
  PaginationOptions
} from '../types';

export class EmployeeService {
  private static readonly CACHE_TTL = 3600; // 1 hour
  private static readonly CACHE_PREFIX = 'employee:';
  private static readonly CACHE_LIST_PREFIX = 'employee_list:';

  /**
   * Create a new employee
   */
  static async createEmployee(data: CreateEmployeeRequest): Promise<EmployeeResponse> {
    try {
      // Check if user already has an employee record
      if (data.userId) {
        const existingEmployee = await prisma.employee.findUnique({
          where: { userId: data.userId },
        });

        if (existingEmployee) {
          throw new CustomError('User already has an employee record', 409);
        }
      }

      const employee = await prisma.employee.create({
        data: {
          userId: data.userId,
          name: data.name,
          currency: data.currency || 'USD',
          baseSalary: data.baseSalary,
          taxCode: data.taxCode,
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

      // Invalidate employee list cache
      await this.invalidateListCache();

      logger.info({
        employeeId: employee.id,
        name: employee.name,
        userId: data.userId,
      }, 'Employee created successfully');

      return this.formatEmployeeResponse(employee);
    } catch (error) {
      if (error instanceof CustomError) {
        throw error;
      }

      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
        data,
      }, 'Failed to create employee');

      throw new CustomError('Failed to create employee', 500);
    }
  }

  /**
   * Get employee by ID with Redis caching
   */
  static async getEmployeeById(id: string): Promise<EmployeeResponse | null> {
    try {
      const cacheKey = `${this.CACHE_PREFIX}${id}`;
      
      // Try to get from cache first
      const cachedEmployee = await redisCache.get<EmployeeResponse>(cacheKey);
      if (cachedEmployee) {
        logger.debug({ employeeId: id }, 'Employee cache hit');
        return cachedEmployee;
      }

      logger.debug({ employeeId: id }, 'Employee cache miss');

      // Get from database
      const employee = await prisma.employee.findUnique({
        where: { id },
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

      if (!employee) {
        return null;
      }

      const employeeResponse = this.formatEmployeeResponse(employee);

      // Cache the result
      await redisCache.set(cacheKey, employeeResponse, this.CACHE_TTL);

      return employeeResponse;
    } catch (error) {
      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
        employeeId: id,
      }, 'Failed to get employee by ID');

      throw new CustomError('Failed to get employee', 500);
    }
  }

  /**
   * Get employees list with pagination and filters
   */
  static async getEmployees(query: EmployeeListQuery): Promise<EmployeeListResponse> {
    try {
      const { page = 1, limit = 10, sortBy = 'createdAt', sortOrder = 'desc', ...filters } = query;
      
      // Ensure page and limit are numbers
      const pageNum = typeof page === 'string' ? parseInt(page, 10) : page;
      const limitNum = typeof limit === 'string' ? parseInt(limit, 10) : limit;
      
      // Create cache key based on query parameters
      const cacheKey = `${this.CACHE_LIST_PREFIX}${JSON.stringify({ page, limit, sortBy, sortOrder, ...filters })}`;
      
      // Try to get from cache first
      const cachedResult = await redisCache.get<EmployeeListResponse>(cacheKey);
      if (cachedResult) {
        logger.debug({ query }, 'Employee list cache hit');
        return cachedResult;
      }

      logger.debug({ query }, 'Employee list cache miss');

      // Build where clause
      const where = this.buildWhereClause(filters);

      // Get total count
      const total = await prisma.employee.count({ where });

      // Get employees with pagination
      const employees = await prisma.employee.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              email: true,
              role: true,
            },
          },
        },
        orderBy: {
          [sortBy]: sortOrder,
        },
        skip: (pageNum - 1) * limitNum,
        take: limitNum,
      });

      const result: EmployeeListResponse = {
        employees: employees.map(emp => this.formatEmployeeResponse(emp)),
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          totalPages: Math.ceil(total / limitNum),
        },
      };

      // Cache the result (shorter TTL for lists)
      await redisCache.set(cacheKey, result, 300); // 5 minutes

      return result;
    } catch (error) {
      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
        query,
      }, 'Failed to get employees list');

      throw new CustomError('Failed to get employees list', 500);
    }
  }

  /**
   * Update employee
   */
  static async updateEmployee(id: string, data: UpdateEmployeeRequest): Promise<EmployeeResponse> {
    try {
      const employee = await prisma.employee.findUnique({
        where: { id },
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

      if (!employee) {
        throw new CustomError('Employee not found', 404);
      }

      const updatedEmployee = await prisma.employee.update({
        where: { id },
        data: {
          ...data,
          updatedAt: new Date(),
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

      // Invalidate caches
      await this.invalidateEmployeeCache(id);
      await this.invalidateListCache();

      logger.info({
        employeeId: id,
        updatedFields: Object.keys(data),
      }, 'Employee updated successfully');

      return this.formatEmployeeResponse(updatedEmployee);
    } catch (error) {
      if (error instanceof CustomError) {
        throw error;
      }

      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
        employeeId: id,
        data,
      }, 'Failed to update employee');

      throw new CustomError('Failed to update employee', 500);
    }
  }

  /**
   * Delete employee
   */
  static async deleteEmployee(id: string): Promise<void> {
    try {
      const employee = await prisma.employee.findUnique({
        where: { id },
      });

      if (!employee) {
        throw new CustomError('Employee not found', 404);
      }

      await prisma.employee.delete({
        where: { id },
      });

      // Invalidate caches
      await this.invalidateEmployeeCache(id);
      await this.invalidateListCache();

      logger.info({
        employeeId: id,
        name: employee.name,
      }, 'Employee deleted successfully');
    } catch (error) {
      if (error instanceof CustomError) {
        throw error;
      }

      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
        employeeId: id,
      }, 'Failed to delete employee');

      throw new CustomError('Failed to delete employee', 500);
    }
  }

  /**
   * Get employee by user ID
   */
  static async getEmployeeByUserId(userId: string): Promise<EmployeeResponse | null> {
    try {
      const employee = await prisma.employee.findUnique({
        where: { userId },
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

      if (!employee) {
        return null;
      }

      return this.formatEmployeeResponse(employee);
    } catch (error) {
      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
        userId,
      }, 'Failed to get employee by user ID');

      throw new CustomError('Failed to get employee by user ID', 500);
    }
  }

  /**
   * Build where clause for filtering
   */
  private static buildWhereClause(filters: EmployeeFilters): any {
    const where: any = {};

    if (filters.search) {
      where.name = {
        contains: filters.search,
        mode: 'insensitive',
      };
    }

    if (filters.currency) {
      where.currency = filters.currency;
    }

    // Add more filters as needed
    // if (filters.department) {
    //   where.department = filters.department;
    // }

    return where;
  }

  /**
   * Format employee response
   */
  private static formatEmployeeResponse(employee: any): EmployeeResponse {
    return {
      id: employee.id,
      userId: employee.userId || undefined,
      name: employee.name,
      currency: employee.currency,
      baseSalary: Number(employee.baseSalary),
      taxCode: employee.taxCode,
      createdAt: employee.createdAt,
      updatedAt: employee.updatedAt,
      user: employee.user ? {
        id: employee.user.id,
        email: employee.user.email,
        role: employee.user.role,
      } : undefined,
    };
  }

  /**
   * Invalidate employee cache
   */
  private static async invalidateEmployeeCache(employeeId: string): Promise<void> {
    const cacheKey = `${this.CACHE_PREFIX}${employeeId}`;
    await redisCache.del(cacheKey);
  }

  /**
   * Invalidate employee list cache
   */
  private static async invalidateListCache(): Promise<void> {
    await redisCache.delPattern(`${this.CACHE_LIST_PREFIX}*`);
  }
}
