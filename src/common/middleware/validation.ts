import { Request, Response, NextFunction } from 'express';
import { z, ZodSchema } from 'zod';
import { logger } from '../logger';
import { RequestWithRequestId } from '../types';

export const validateRequest = (schema: ZodSchema) => {
  return (req: any, res: Response, next: NextFunction): void => {
    try {
      schema.parse({
        body: req.body,
        query: req.query,
        params: req.params,
      });
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errorMessages = error.errors.map((err) => ({
          field: err.path.join('.'),
          message: err.message,
        }));

        logger.warn({
          requestId: req.requestId,
          validationErrors: errorMessages,
          body: req.body,
        }, 'Request validation failed');

        res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: errorMessages,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      logger.error({
        requestId: req.requestId,
        error: error instanceof Error ? error.message : 'Unknown validation error',
      }, 'Validation middleware error');

      res.status(500).json({
        success: false,
        error: 'Internal server error',
        timestamp: new Date().toISOString(),
      });
    }
  };
};

export const validateBody = (schema: ZodSchema) => {
  return (req: any, res: Response, next: NextFunction): void => {
    try {
      req.body = schema.parse(req.body);
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errorMessages = error.errors.map((err) => ({
          field: err.path.join('.'),
          message: err.message,
        }));

        logger.warn({
          requestId: req.requestId,
          validationErrors: errorMessages,
          body: req.body,
        }, 'Body validation failed');

        res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: errorMessages,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      logger.error({
        requestId: req.requestId,
        error: error instanceof Error ? error.message : 'Unknown validation error',
      }, 'Body validation middleware error');

      res.status(500).json({
        success: false,
        error: 'Internal server error',
        timestamp: new Date().toISOString(),
      });
    }
  };
};
