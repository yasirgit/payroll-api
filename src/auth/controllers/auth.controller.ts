import { Request, Response } from 'express';
import { AuthService } from '../services/auth.service';
import { LoginInput, RegisterInput } from '../validation/auth.validation';
import { AuthenticatedRequest } from '../types';
import { logger } from '../../common/logger';
import { RequestWithRequestId } from '../../common/types';
import { AuditLogger, extractClientInfo } from '../../common/audit/auditLogger';

export class AuthController {
  /**
   * Register a new user
   */
  static async register(req: any, res: Response): Promise<void> {
    try {
      const data: RegisterInput = req.body;

      const result = await AuthService.register(data);

      // Log audit event
      const { ipAddress, userAgent } = extractClientInfo(req);
      await AuditLogger.logAuth(
        result.user.id,
        'LOGIN',
        {
          email: result.user.email,
          role: result.user.role,
        },
        ipAddress,
        userAgent,
        req.requestId
      );

      logger.info({
        requestId: req.requestId,
        userId: result.user.id,
        email: result.user.email,
        role: result.user.role,
      }, 'User registration successful');

      res.status(201).json({
        success: true,
        data: result,
        message: 'User registered successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error({
        requestId: req.requestId,
        error: error instanceof Error ? error.message : 'Unknown error',
        body: req.body,
      }, 'User registration failed');

      const statusCode = error instanceof Error && 'statusCode' in error 
        ? (error as any).statusCode 
        : 500;

      res.status(statusCode).json({
        success: false,
        error: error instanceof Error ? error.message : 'Registration failed',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Login user
   */
  static async login(req: any, res: Response): Promise<void> {
    try {
      const data: LoginInput = req.body;

      const result = await AuthService.login(data);

      // Log audit event
      const { ipAddress, userAgent } = extractClientInfo(req);
      await AuditLogger.logAuth(
        result.user.id,
        'LOGIN',
        {
          email: result.user.email,
          role: result.user.role,
        },
        ipAddress,
        userAgent,
        req.requestId
      );

      logger.info({
        requestId: req.requestId,
        userId: result.user.id,
        email: result.user.email,
        role: result.user.role,
      }, 'User login successful');

      res.status(200).json({
        success: true,
        data: result,
        message: 'Login successful',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error({
        requestId: req.requestId,
        error: error instanceof Error ? error.message : 'Unknown error',
        email: req.body.email,
      }, 'User login failed');

      const statusCode = error instanceof Error && 'statusCode' in error 
        ? (error as any).statusCode 
        : 500;

      res.status(statusCode).json({
        success: false,
        error: error instanceof Error ? error.message : 'Login failed',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Get current user profile
   */
  static async getProfile(req: any, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'User not authenticated',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: {
          user: req.user,
        },
        message: 'Profile retrieved successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
        userId: req.user?.id,
      }, 'Get profile failed');

      res.status(500).json({
        success: false,
        error: 'Failed to get profile',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Logout user (client-side token removal)
   */
  static async logout(req: any, res: Response): Promise<void> {
    try {
      logger.info({
        requestId: req.requestId,
        userId: (req as AuthenticatedRequest).user?.id,
      }, 'User logout');

      res.status(200).json({
        success: true,
        message: 'Logout successful',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error({
        requestId: req.requestId,
        error: error instanceof Error ? error.message : 'Unknown error',
      }, 'Logout failed');

      res.status(500).json({
        success: false,
        error: 'Logout failed',
        timestamp: new Date().toISOString(),
      });
    }
  }
}
