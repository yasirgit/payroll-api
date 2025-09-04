import { Request, Response, NextFunction } from 'express';
import { logger } from '../logger';
import { RequestWithRequestId } from '../types';

export interface AppError extends Error {
  statusCode?: number;
  isOperational?: boolean;
}

export class CustomError extends Error implements AppError {
  public statusCode: number;
  public isOperational: boolean;

  constructor(message: string, statusCode: number = 500, isOperational: boolean = true) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;

    Error.captureStackTrace(this, this.constructor);
  }
}

export const errorHandler = (
  error: AppError,
  req: any,
  res: Response,
  next: NextFunction,
): void => {
  const { requestId } = req;
  const statusCode = error.statusCode || 500;
  const message = error.message || 'Internal Server Error';

  // Log error with request ID
  logger.error(
    {
      requestId,
      error: {
        name: error.name,
        message: error.message,
        stack: error.stack,
      },
      url: req.url,
      method: req.method,
    },
    'Request error occurred',
  );

  // Don't leak error details in production
  const isDevelopment = process.env.NODE_ENV === 'development';
  const errorResponse = {
    success: false,
    error: message,
    ...(isDevelopment && { stack: error.stack }),
    timestamp: new Date().toISOString(),
  };

  res.status(statusCode).json(errorResponse);
};

export const notFoundHandler = (req: Request, res: Response): void => {
  res.status(404).json({
    success: false,
    error: `Route ${req.originalUrl} not found`,
    timestamp: new Date().toISOString(),
  });
};
