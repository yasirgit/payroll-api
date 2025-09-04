import { Response, NextFunction } from 'express';
import { UserRole } from '@prisma/client';
import { AuthenticatedRequest } from '../types';
import { RequestWithRequestId } from '../../common/types';
import { logger } from '../../common/logger';
import { AllowedRoles } from '../types';

/**
 * Role-Based Access Control Middleware
 * Checks if user has required role(s) to access the resource
 */
export const requireRole = (allowedRoles: AllowedRoles) => {
  return (
    req: any,
    res: Response,
    next: NextFunction,
  ): void => {
    try {
      if (!req.user) {
        logger.warn({
          requestId: req.requestId,
          url: req.url,
          method: req.method,
        }, 'No user data found for RBAC check');

        res.status(401).json({
          success: false,
          error: 'Authentication required',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const userRole = req.user.role;
      const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];

      if (!roles.includes(userRole)) {
        logger.warn({
          requestId: req.requestId,
          userId: req.user.id,
          userRole,
          allowedRoles: roles,
          url: req.url,
          method: req.method,
        }, 'Insufficient permissions');

        res.status(403).json({
          success: false,
          error: 'Insufficient permissions',
          message: `Access denied. Required role(s): ${roles.join(', ')}`,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      logger.debug({
        requestId: req.requestId,
        userId: req.user.id,
        userRole,
        allowedRoles: roles,
      }, 'RBAC check passed');

      next();
    } catch (error) {
      logger.error({
        requestId: req.requestId,
        error: error instanceof Error ? error.message : 'Unknown error',
        userId: req.user?.id,
        allowedRoles,
      }, 'RBAC middleware error');

      res.status(500).json({
        success: false,
        error: 'Authorization check failed',
        timestamp: new Date().toISOString(),
      });
    }
  };
};

/**
 * Admin-only access middleware
 */
export const requireAdmin = requireRole(UserRole.ADMIN);

/**
 * HR or Admin access middleware
 */
export const requireHR = requireRole([UserRole.HR, UserRole.ADMIN]);

/**
 * Employee or higher access middleware
 */
export const requireEmployee = requireRole([UserRole.EMPLOYEE, UserRole.HR, UserRole.ADMIN]);

/**
 * Self-access or Admin middleware
 * Allows users to access their own data or admins to access any data
 */
export const requireSelfOrAdmin = (
  req: any,
  res: Response,
  next: NextFunction,
): void => {
  try {
    if (!req.user) {
      logger.warn({
        requestId: req.requestId,
        url: req.url,
        method: req.method,
      }, 'No user data found for self-or-admin check');

      res.status(401).json({
        success: false,
        error: 'Authentication required',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    const userRole = req.user.role;
    const userId = req.user.id;
    const targetUserId = req.params.userId || req.params.id;

    // Admin can access any data
    if (userRole === UserRole.ADMIN) {
      logger.debug({
        requestId: req.requestId,
        userId,
        userRole,
        targetUserId,
      }, 'Admin access granted');

      next();
      return;
    }

    // Users can only access their own data
    if (userId === targetUserId) {
      logger.debug({
        requestId: req.requestId,
        userId,
        userRole,
        targetUserId,
      }, 'Self-access granted');

      next();
      return;
    }

    logger.warn({
      requestId: req.requestId,
      userId,
      userRole,
      targetUserId,
      url: req.url,
      method: req.method,
    }, 'Access denied - not self or admin');

    res.status(403).json({
      success: false,
      error: 'Access denied',
      message: 'You can only access your own data',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error({
      requestId: req.requestId,
      error: error instanceof Error ? error.message : 'Unknown error',
      userId: req.user?.id,
    }, 'Self-or-admin middleware error');

    res.status(500).json({
      success: false,
      error: 'Authorization check failed',
      timestamp: new Date().toISOString(),
    });
  }
};
