import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import cors from 'cors';
import { Request, Response, NextFunction } from 'express';
import { logger } from '../logger';
import { AuditLogger, extractClientInfo } from '../audit/auditLogger';

/**
 * Security Middleware Configuration
 * 
 * Provides comprehensive security middleware including:
 * - Helmet for security headers
 * - Rate limiting for API protection
 * - CORS configuration
 * - Security event logging
 */

/**
 * Helmet configuration for security headers
 */
export const helmetConfig = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  },
  crossOriginEmbedderPolicy: false,
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true,
  },
  noSniff: true,
  xssFilter: true,
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
});

/**
 * CORS configuration
 */
export const corsConfig = cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, Postman, etc.)
    if (!origin) return callback(null, true);
    
    const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(',') || [
      'http://localhost:3000',
      'http://localhost:3001',
      'http://127.0.0.1:3000',
      'http://127.0.0.1:3001',
    ];
    
    if (allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      logger.warn({
        origin,
        allowedOrigins,
      }, 'CORS: Origin not allowed');
      
      callback(new Error('Not allowed by CORS'), false);
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: [
    'Origin',
    'X-Requested-With',
    'Content-Type',
    'Accept',
    'Authorization',
    'X-Request-ID',
  ],
  exposedHeaders: ['X-Request-ID'],
  maxAge: 86400, // 24 hours
});

/**
 * General API rate limiting
 */
export const generalRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // Limit each IP to 1000 requests per windowMs
  message: {
    success: false,
    error: 'Too many requests from this IP, please try again later',
    timestamp: new Date().toISOString(),
  },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req: Request, res: Response) => {
    const { ipAddress, userAgent } = extractClientInfo(req);
    
    // Log rate limit exceeded event
    AuditLogger.logSecurity(
      (req as any).user?.id || 'anonymous',
      'RATE_LIMIT_EXCEEDED',
      'API',
      'general',
      {
        ipAddress,
        userAgent,
        endpoint: req.originalUrl,
        method: req.method,
      },
      ipAddress,
      userAgent,
      (req as any).requestId
    );
    
    logger.warn({
      ipAddress,
      userAgent,
      endpoint: req.originalUrl,
      method: req.method,
      requestId: (req as any).requestId,
    }, 'Rate limit exceeded');
    
    res.status(429).json({
      success: false,
      error: 'Too many requests from this IP, please try again later',
      timestamp: new Date().toISOString(),
    });
  },
});

/**
 * Authentication rate limiting (stricter)
 */
export const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // Limit each IP to 10 auth requests per windowMs
  message: {
    success: false,
    error: 'Too many authentication attempts, please try again later',
    timestamp: new Date().toISOString(),
  },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true, // Don't count successful requests
  handler: (req: Request, res: Response) => {
    const { ipAddress, userAgent } = extractClientInfo(req);
    
    // Log auth rate limit exceeded
    AuditLogger.logSecurity(
      'anonymous',
      'RATE_LIMIT_EXCEEDED',
      'AUTH',
      'login',
      {
        ipAddress,
        userAgent,
        endpoint: req.originalUrl,
        method: req.method,
      },
      ipAddress,
      userAgent,
      (req as any).requestId
    );
    
    logger.warn({
      ipAddress,
      userAgent,
      endpoint: req.originalUrl,
      method: req.method,
      requestId: (req as any).requestId,
    }, 'Auth rate limit exceeded');
    
    res.status(429).json({
      success: false,
      error: 'Too many authentication attempts, please try again later',
      timestamp: new Date().toISOString(),
    });
  },
});

/**
 * Payroll operations rate limiting (very strict)
 */
export const payrollRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 50, // Limit each IP to 50 payroll operations per hour
  message: {
    success: false,
    error: 'Too many payroll operations, please try again later',
    timestamp: new Date().toISOString(),
  },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req: Request, res: Response) => {
    const { ipAddress, userAgent } = extractClientInfo(req);
    
    // Log payroll rate limit exceeded
    AuditLogger.logSecurity(
      (req as any).user?.id || 'anonymous',
      'RATE_LIMIT_EXCEEDED',
      'PAYROLL',
      'operations',
      {
        ipAddress,
        userAgent,
        endpoint: req.originalUrl,
        method: req.method,
      },
      ipAddress,
      userAgent,
      (req as any).requestId
    );
    
    logger.warn({
      ipAddress,
      userAgent,
      endpoint: req.originalUrl,
      method: req.method,
      requestId: (req as any).requestId,
    }, 'Payroll rate limit exceeded');
    
    res.status(429).json({
      success: false,
      error: 'Too many payroll operations, please try again later',
      timestamp: new Date().toISOString(),
    });
  },
});

/**
 * Payment operations rate limiting (very strict)
 */
export const paymentRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 20, // Limit each IP to 20 payment operations per hour
  message: {
    success: false,
    error: 'Too many payment operations, please try again later',
    timestamp: new Date().toISOString(),
  },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req: Request, res: Response) => {
    const { ipAddress, userAgent } = extractClientInfo(req);
    
    // Log payment rate limit exceeded
    AuditLogger.logSecurity(
      (req as any).user?.id || 'anonymous',
      'RATE_LIMIT_EXCEEDED',
      'PAYMENT',
      'operations',
      {
        ipAddress,
        userAgent,
        endpoint: req.originalUrl,
        method: req.method,
      },
      ipAddress,
      userAgent,
      (req as any).requestId
    );
    
    logger.warn({
      ipAddress,
      userAgent,
      endpoint: req.originalUrl,
      method: req.method,
      requestId: (req as any).requestId,
    }, 'Payment rate limit exceeded');
    
    res.status(429).json({
      success: false,
      error: 'Too many payment operations, please try again later',
      timestamp: new Date().toISOString(),
    });
  },
});

/**
 * Security headers middleware
 */
export const securityHeaders = (req: Request, res: Response, next: NextFunction) => {
  // Add custom security headers
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  
  next();
};

/**
 * Request validation middleware
 */
export const validateRequest = (req: any, res: Response, next: NextFunction) => {
  // Check for suspicious patterns
  const suspiciousPatterns = [
    /<script/i,
    /javascript:/i,
    /on\w+\s*=/i,
    /union\s+select/i,
    /drop\s+table/i,
    /delete\s+from/i,
    /insert\s+into/i,
    /update\s+set/i,
  ];
  
  const requestBody = JSON.stringify(req.body);
  const queryString = req.url;
  const userAgent = req.get('User-Agent') || '';
  
  for (const pattern of suspiciousPatterns) {
    if (pattern.test(requestBody) || pattern.test(queryString) || pattern.test(userAgent)) {
      const { ipAddress, userAgent: ua } = extractClientInfo(req);
      
      // Log suspicious activity
      AuditLogger.logSecurity(
        (req as any).user?.id || 'anonymous',
        'SUSPICIOUS_ACTIVITY',
        'REQUEST',
        'validation',
        {
          ipAddress,
          userAgent: ua,
          endpoint: req.originalUrl,
          method: req.method,
          pattern: pattern.toString(),
        },
        ipAddress,
        ua,
        (req as any).requestId
      );
      
      logger.warn({
        ipAddress,
        userAgent: ua,
        endpoint: req.originalUrl,
        method: req.method,
        pattern: pattern.toString(),
        requestId: (req as any).requestId,
      }, 'Suspicious request detected');
      
      return res.status(400).json({
        success: false,
        error: 'Invalid request detected',
        timestamp: new Date().toISOString(),
      });
    }
  }
  
  return next();
};

/**
 * IP whitelist middleware (for admin operations)
 */
export const ipWhitelist = (allowedIPs: string[]) => {
  return (req: any, res: Response, next: NextFunction) => {
    const clientIP = req.ip || req.connection?.remoteAddress || req.socket?.remoteAddress;
    
    if (!clientIP || !allowedIPs.includes(clientIP)) {
      const { ipAddress, userAgent } = extractClientInfo(req);
      
      // Log unauthorized access attempt
      AuditLogger.logSecurity(
        (req as any).user?.id || 'anonymous',
        'UNAUTHORIZED_ACCESS',
        'IP_WHITELIST',
        'admin',
        {
          ipAddress: clientIP,
          userAgent,
          endpoint: req.originalUrl,
          method: req.method,
          allowedIPs,
        },
        ipAddress,
        userAgent,
        (req as any).requestId
      );
      
      logger.warn({
        clientIP,
        userAgent,
        endpoint: req.originalUrl,
        method: req.method,
        allowedIPs,
        requestId: (req as any).requestId,
      }, 'IP not in whitelist');
      
      return res.status(403).json({
        success: false,
        error: 'Access denied: IP not authorized',
        timestamp: new Date().toISOString(),
      });
    }
    
    return next();
  };
};

/**
 * Request size limiting middleware
 */
export const requestSizeLimit = (maxSize: number = 10 * 1024 * 1024) => { // 10MB default
  return (req: any, res: Response, next: NextFunction) => {
    const contentLength = parseInt(req.get('Content-Length') || '0');
    
    if (contentLength > maxSize) {
      const { ipAddress, userAgent } = extractClientInfo(req);
      
      // Log oversized request
      AuditLogger.logSecurity(
        (req as any).user?.id || 'anonymous',
        'SUSPICIOUS_ACTIVITY',
        'REQUEST',
        'size_limit',
        {
          ipAddress,
          userAgent,
          endpoint: req.originalUrl,
          method: req.method,
          contentLength,
          maxSize,
        },
        ipAddress,
        userAgent,
        (req as any).requestId
      );
      
      logger.warn({
        ipAddress,
        userAgent,
        endpoint: req.originalUrl,
        method: req.method,
        contentLength,
        maxSize,
        requestId: (req as any).requestId,
      }, 'Request size exceeded');
      
      return res.status(413).json({
        success: false,
        error: 'Request entity too large',
        timestamp: new Date().toISOString(),
      });
    }
    
    return next();
  };
};

export default {
  helmetConfig,
  corsConfig,
  generalRateLimit,
  authRateLimit,
  payrollRateLimit,
  paymentRateLimit,
  securityHeaders,
  validateRequest,
  ipWhitelist,
  requestSizeLimit,
};
