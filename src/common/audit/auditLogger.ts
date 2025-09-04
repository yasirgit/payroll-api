import { prisma } from '../database';
import { logger } from '../logger';
import { UserRole } from '@prisma/client';

/**
 * Audit Logging Service
 * 
 * Provides comprehensive audit logging for all sensitive operations
 * including authentication, employee management, payroll operations, and payments.
 */

export interface AuditLogData {
  actorUserId: string;
  action: string;
  entity: string;
  entityId: string;
  metadata?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
  requestId?: string;
}

export interface AuditLogQuery {
  actorUserId?: string;
  action?: string;
  entity?: string;
  entityId?: string;
  startDate?: Date;
  endDate?: Date;
  page?: number;
  limit?: number;
}

export class AuditLogger {
  /**
   * Create an audit log entry
   */
  static async log(data: AuditLogData): Promise<void> {
    try {
      await prisma.auditLog.create({
        data: {
          actorUserId: data.actorUserId,
          action: data.action,
          entity: data.entity,
          entityId: data.entityId,
          metadata: {
            ...data.metadata,
            ipAddress: data.ipAddress,
            userAgent: data.userAgent,
            requestId: data.requestId,
            timestamp: new Date().toISOString(),
          },
        },
      });

      logger.info({
        actorUserId: data.actorUserId,
        action: data.action,
        entity: data.entity,
        entityId: data.entityId,
        requestId: data.requestId,
      }, 'Audit log created');

    } catch (error) {
      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
        data,
      }, 'Failed to create audit log');
    }
  }

  /**
   * Log authentication events
   */
  static async logAuth(
    actorUserId: string,
    action: 'LOGIN' | 'LOGOUT' | 'LOGIN_FAILED' | 'PASSWORD_CHANGED' | 'TOKEN_REFRESHED',
    metadata?: Record<string, any>,
    ipAddress?: string,
    userAgent?: string,
    requestId?: string
  ): Promise<void> {
    await this.log({
      actorUserId,
      action,
      entity: 'AUTH',
      entityId: actorUserId,
      metadata: {
        ...metadata,
        eventType: 'AUTHENTICATION',
      },
      ipAddress,
      userAgent,
      requestId,
    });
  }

  /**
   * Log employee management events
   */
  static async logEmployee(
    actorUserId: string,
    action: 'CREATE' | 'UPDATE' | 'DELETE' | 'VIEW' | 'LIST',
    employeeId: string,
    metadata?: Record<string, any>,
    ipAddress?: string,
    userAgent?: string,
    requestId?: string
  ): Promise<void> {
    await this.log({
      actorUserId,
      action,
      entity: 'EMPLOYEE',
      entityId: employeeId,
      metadata: {
        ...metadata,
        eventType: 'EMPLOYEE_MANAGEMENT',
      },
      ipAddress,
      userAgent,
      requestId,
    });
  }

  /**
   * Log payroll run events
   */
  static async logPayrollRun(
    actorUserId: string,
    action: 'CREATE' | 'UPDATE' | 'DELETE' | 'VIEW' | 'PROCESS' | 'COMPLETE' | 'FAIL',
    payrollRunId: string,
    metadata?: Record<string, any>,
    ipAddress?: string,
    userAgent?: string,
    requestId?: string
  ): Promise<void> {
    await this.log({
      actorUserId,
      action,
      entity: 'PAYROLL_RUN',
      entityId: payrollRunId,
      metadata: {
        ...metadata,
        eventType: 'PAYROLL_MANAGEMENT',
      },
      ipAddress,
      userAgent,
      requestId,
    });
  }

  /**
   * Log payment events
   */
  static async logPayment(
    actorUserId: string,
    action: 'DISPATCH' | 'PROCESS' | 'COMPLETE' | 'FAIL' | 'RETRY' | 'VIEW',
    paymentId: string,
    metadata?: Record<string, any>,
    ipAddress?: string,
    userAgent?: string,
    requestId?: string
  ): Promise<void> {
    await this.log({
      actorUserId,
      action,
      entity: 'PAYMENT',
      entityId: paymentId,
      metadata: {
        ...metadata,
        eventType: 'PAYMENT_MANAGEMENT',
      },
      ipAddress,
      userAgent,
      requestId,
    });
  }

  /**
   * Log bank account events
   */
  static async logBankAccount(
    actorUserId: string,
    action: 'CREATE' | 'UPDATE' | 'DELETE' | 'VIEW',
    bankAccountId: string,
    metadata?: Record<string, any>,
    ipAddress?: string,
    userAgent?: string,
    requestId?: string
  ): Promise<void> {
    await this.log({
      actorUserId,
      action,
      entity: 'BANK_ACCOUNT',
      entityId: bankAccountId,
      metadata: {
        ...metadata,
        eventType: 'BANK_ACCOUNT_MANAGEMENT',
      },
      ipAddress,
      userAgent,
      requestId,
    });
  }

  /**
   * Log security events
   */
  static async logSecurity(
    actorUserId: string,
    action: 'RATE_LIMIT_EXCEEDED' | 'UNAUTHORIZED_ACCESS' | 'SUSPICIOUS_ACTIVITY' | 'DATA_EXPORT' | 'DATA_IMPORT',
    entity: string,
    entityId: string,
    metadata?: Record<string, any>,
    ipAddress?: string,
    userAgent?: string,
    requestId?: string
  ): Promise<void> {
    await this.log({
      actorUserId,
      action,
      entity,
      entityId,
      metadata: {
        ...metadata,
        eventType: 'SECURITY',
        severity: 'HIGH',
      },
      ipAddress,
      userAgent,
      requestId,
    });
  }

  /**
   * Log system events
   */
  static async logSystem(
    action: 'STARTUP' | 'SHUTDOWN' | 'ERROR' | 'MAINTENANCE' | 'BACKUP' | 'RESTORE',
    entity: string,
    entityId: string,
    metadata?: Record<string, any>
  ): Promise<void> {
    await this.log({
      actorUserId: 'system',
      action,
      entity,
      entityId,
      metadata: {
        ...metadata,
        eventType: 'SYSTEM',
        severity: 'INFO',
      },
    });
  }

  /**
   * Get audit logs with filtering
   */
  static async getAuditLogs(query: AuditLogQuery): Promise<{
    logs: any[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }> {
    try {
      const { page = 1, limit = 50, ...filters } = query;
      
      const where: any = {};
      
      if (filters.actorUserId) {
        where.actorUserId = filters.actorUserId;
      }
      
      if (filters.action) {
        where.action = filters.action;
      }
      
      if (filters.entity) {
        where.entity = filters.entity;
      }
      
      if (filters.entityId) {
        where.entityId = filters.entityId;
      }
      
      if (filters.startDate || filters.endDate) {
        where.createdAt = {};
        if (filters.startDate) {
          where.createdAt.gte = filters.startDate;
        }
        if (filters.endDate) {
          where.createdAt.lte = filters.endDate;
        }
      }

      const total = await prisma.auditLog.count({ where });
      
      const logs = await prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          actorUser: {
            select: {
              id: true,
              email: true,
              role: true,
            },
          },
        },
      });

      return {
        logs,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      };

    } catch (error) {
      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
        query,
      }, 'Failed to get audit logs');

      throw new Error('Failed to get audit logs');
    }
  }

  /**
   * Get audit logs for a specific entity
   */
  static async getEntityAuditLogs(
    entity: string,
    entityId: string,
    page: number = 1,
    limit: number = 20
  ): Promise<{
    logs: any[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }> {
    return this.getAuditLogs({
      entity,
      entityId,
      page,
      limit,
    });
  }

  /**
   * Get audit logs for a specific user
   */
  static async getUserAuditLogs(
    actorUserId: string,
    page: number = 1,
    limit: number = 50
  ): Promise<{
    logs: any[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }> {
    return this.getAuditLogs({
      actorUserId,
      page,
      limit,
    });
  }

  /**
   * Get security-related audit logs
   */
  static async getSecurityAuditLogs(
    page: number = 1,
    limit: number = 50
  ): Promise<{
    logs: any[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }> {
    return this.getAuditLogs({
      action: 'RATE_LIMIT_EXCEEDED',
      page,
      limit,
    });
  }
}

/**
 * Helper function to extract client information from request
 */
export const extractClientInfo = (req: any): { ipAddress?: string; userAgent?: string } => {
  return {
    ipAddress: req.ip || req.connection?.remoteAddress || req.socket?.remoteAddress,
    userAgent: req.get('User-Agent'),
  };
};

/**
 * Middleware to automatically log requests
 */
export const auditMiddleware = (action: string, entity: string) => {
  return (req: any, res: any, next: any) => {
    const originalSend = res.send;
    
    res.send = function(data: any) {
      // Log the request after response is sent
      if (req.user?.id) {
        const { ipAddress, userAgent } = extractClientInfo(req);
        
        AuditLogger.log({
          actorUserId: req.user.id,
          action,
          entity,
          entityId: req.params.id || 'unknown',
          metadata: {
            method: req.method,
            url: req.originalUrl,
            statusCode: res.statusCode,
            responseSize: data?.length || 0,
          },
          ipAddress,
          userAgent,
          requestId: req.requestId,
        });
      }
      
      return originalSend.call(this, data);
    };
    
    next();
  };
};

export default AuditLogger;
