import { Request, Response, NextFunction } from 'express';
import { z, ZodSchema } from 'zod';
import { logger } from '../logger';
import { RequestWithRequestId } from '../types';

export const validateParams = (schema: ZodSchema) => {
  return (req: any, res: Response, next: NextFunction): void => {
    try {
      req.params = schema.parse(req.params);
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
          params: req.params,
        }, 'Params validation failed');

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
      }, 'Params validation middleware error');

      res.status(500).json({
        success: false,
        error: 'Internal server error',
        timestamp: new Date().toISOString(),
      });
    }
  };
};
