import { Response, NextFunction } from 'express';
import { AuthService } from '../services/auth.service';
import { AuthenticatedRequest } from '../types';
import { RequestWithRequestId } from '../../common/types';
import { logger } from '../../common/logger';
import { CustomError } from '../../common/middleware/errorHandler';

/**
 * JWT Authentication Middleware
 * Verifies JWT token and adds user info to request
 */
export const authenticateToken = async (
  req: any,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
      logger.warn({
        requestId: req.requestId,
        url: req.url,
        method: req.method,
      }, 'No token provided');

      res.status(401).json({
        success: false,
        error: 'Access token required',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    // Verify token and get user data
    const userData = await AuthService.verifyToken(token);

    // Add user data to request
    req.user = {
      id: userData.userId,
      email: userData.email,
      role: userData.role,
    };

    logger.debug({
      requestId: req.requestId,
      userId: userData.userId,
      email: userData.email,
      role: userData.role,
    }, 'Token verified successfully');

    next();
  } catch (error) {
    logger.warn({
      requestId: req.requestId,
      error: error instanceof Error ? error.message : 'Unknown error',
      url: req.url,
      method: req.method,
    }, 'Token verification failed');

    const statusCode = error instanceof CustomError ? error.statusCode : 401;

    res.status(statusCode).json({
      success: false,
      error: error instanceof Error ? error.message : 'Invalid token',
      timestamp: new Date().toISOString(),
    });
  }
};

/**
 * Optional Authentication Middleware
 * Verifies JWT token if present, but doesn't require it
 */
export const optionalAuth = async (
  req: any,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1];

    if (token) {
      try {
        const userData = await AuthService.verifyToken(token);
        req.user = {
          id: userData.userId,
          email: userData.email,
          role: userData.role,
        };

        logger.debug({
          requestId: req.requestId,
          userId: userData.userId,
          email: userData.email,
          role: userData.role,
        }, 'Optional token verified successfully');
      } catch (error) {
        // Token is invalid, but we continue without user data
        logger.debug({
          requestId: req.requestId,
          error: error instanceof Error ? error.message : 'Unknown error',
        }, 'Optional token verification failed, continuing without auth');
      }
    }

    next();
  } catch (error) {
    logger.error({
      requestId: req.requestId,
      error: error instanceof Error ? error.message : 'Unknown error',
    }, 'Optional auth middleware error');

    next();
  }
};
