import { Response } from 'express';
import { EmployeeService } from '../services/employee.service';
import { 
  CreateEmployeeInput, 
  UpdateEmployeeInput, 
  EmployeeListQueryInput,
  EmployeeParamsInput 
} from '../validation/employee.validation';
import { logger } from '../../common/logger';

export class EmployeeController {
  /**
   * Create a new employee (Admin only)
   */
  static async createEmployee(req: any, res: Response): Promise<void> {
    try {
      const data: CreateEmployeeInput = req.body;

      const employee = await EmployeeService.createEmployee(data);

      logger.info({
        requestId: req.requestId,
        employeeId: employee.id,
        name: employee.name,
        userId: req.user?.id,
      }, 'Employee created successfully');

      res.status(201).json({
        success: true,
        data: { employee },
        message: 'Employee created successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error({
        requestId: req.requestId,
        error: error instanceof Error ? error.message : 'Unknown error',
        body: req.body,
        userId: req.user?.id,
      }, 'Failed to create employee');

      const statusCode = error instanceof Error && 'statusCode' in error 
        ? (error as any).statusCode 
        : 500;

      res.status(statusCode).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create employee',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Get employee by ID
   */
  static async getEmployeeById(req: any, res: Response): Promise<void> {
    try {
      const { id }: EmployeeParamsInput = req.params;

      const employee = await EmployeeService.getEmployeeById(id);

      if (!employee) {
        res.status(404).json({
          success: false,
          error: 'Employee not found',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      logger.info({
        requestId: req.requestId,
        employeeId: id,
        userId: req.user?.id,
      }, 'Employee retrieved successfully');

      res.status(200).json({
        success: true,
        data: { employee },
        message: 'Employee retrieved successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error({
        requestId: req.requestId,
        error: error instanceof Error ? error.message : 'Unknown error',
        employeeId: req.params.id,
        userId: req.user?.id,
      }, 'Failed to get employee by ID');

      const statusCode = error instanceof Error && 'statusCode' in error 
        ? (error as any).statusCode 
        : 500;

      res.status(statusCode).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get employee',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Get employees list with pagination and filters
   */
  static async getEmployees(req: any, res: Response): Promise<void> {
    try {
      const query: EmployeeListQueryInput = req.query;

      const result = await EmployeeService.getEmployees(query);

      logger.info({
        requestId: req.requestId,
        query,
        total: result.pagination.total,
        userId: req.user?.id,
      }, 'Employees list retrieved successfully');

      res.status(200).json({
        success: true,
        data: result,
        message: 'Employees retrieved successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error({
        requestId: req.requestId,
        error: error instanceof Error ? error.message : 'Unknown error',
        query: req.query,
        userId: req.user?.id,
      }, 'Failed to get employees list');

      const statusCode = error instanceof Error && 'statusCode' in error 
        ? (error as any).statusCode 
        : 500;

      res.status(statusCode).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get employees',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Update employee (Admin only)
   */
  static async updateEmployee(req: any, res: Response): Promise<void> {
    try {
      const { id }: EmployeeParamsInput = req.params;
      const data: UpdateEmployeeInput = req.body;

      const employee = await EmployeeService.updateEmployee(id, data);

      logger.info({
        requestId: req.requestId,
        employeeId: id,
        updatedFields: Object.keys(data),
        userId: req.user?.id,
      }, 'Employee updated successfully');

      res.status(200).json({
        success: true,
        data: { employee },
        message: 'Employee updated successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error({
        requestId: req.requestId,
        error: error instanceof Error ? error.message : 'Unknown error',
        employeeId: req.params.id,
        body: req.body,
        userId: req.user?.id,
      }, 'Failed to update employee');

      const statusCode = error instanceof Error && 'statusCode' in error 
        ? (error as any).statusCode 
        : 500;

      res.status(statusCode).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update employee',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Delete employee (Admin only)
   */
  static async deleteEmployee(req: any, res: Response): Promise<void> {
    try {
      const { id }: EmployeeParamsInput = req.params;

      await EmployeeService.deleteEmployee(id);

      logger.info({
        requestId: req.requestId,
        employeeId: id,
        userId: req.user?.id,
      }, 'Employee deleted successfully');

      res.status(200).json({
        success: true,
        message: 'Employee deleted successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error({
        requestId: req.requestId,
        error: error instanceof Error ? error.message : 'Unknown error',
        employeeId: req.params.id,
        userId: req.user?.id,
      }, 'Failed to delete employee');

      const statusCode = error instanceof Error && 'statusCode' in error 
        ? (error as any).statusCode 
        : 500;

      res.status(statusCode).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to delete employee',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Get current user's employee profile
   */
  static async getMyProfile(req: any, res: Response): Promise<void> {
    try {
      if (!req.user?.id) {
        res.status(401).json({
          success: false,
          error: 'User not authenticated',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const employee = await EmployeeService.getEmployeeByUserId(req.user.id);

      if (!employee) {
        res.status(404).json({
          success: false,
          error: 'Employee profile not found',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      logger.info({
        requestId: req.requestId,
        employeeId: employee.id,
        userId: req.user.id,
      }, 'Employee profile retrieved successfully');

      res.status(200).json({
        success: true,
        data: { employee },
        message: 'Employee profile retrieved successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error({
        requestId: req.requestId,
        error: error instanceof Error ? error.message : 'Unknown error',
        userId: req.user?.id,
      }, 'Failed to get employee profile');

      const statusCode = error instanceof Error && 'statusCode' in error 
        ? (error as any).statusCode 
        : 500;

      res.status(statusCode).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get employee profile',
        timestamp: new Date().toISOString(),
      });
    }
  }
}
