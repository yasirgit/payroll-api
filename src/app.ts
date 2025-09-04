import express from 'express';
import compression from 'compression';
import swaggerUi from 'swagger-ui-express';
import { config } from './common/config';
import { logger } from './common/logger';
import { requestIdMiddleware } from './common/middleware/requestId';
import { httpLoggerMiddleware } from './common/middleware/logger';
import { errorHandler, notFoundHandler } from './common/middleware/errorHandler';
import { 
  helmetConfig, 
  corsConfig, 
  generalRateLimit, 
  securityHeaders, 
  validateRequest,
  requestSizeLimit 
} from './common/middleware/security';
import { swaggerSpec } from './common/utils/swagger';

const app = express();

// Security middleware
app.use(helmetConfig);
app.use(corsConfig);
app.use(securityHeaders);
app.use(validateRequest);
app.use(requestSizeLimit(10 * 1024 * 1024)); // 10MB limit
app.use(generalRateLimit);

// Compression middleware
app.use(compression());

// Request ID middleware (must be first)
app.use(requestIdMiddleware);

// HTTP logging middleware
app.use(httpLoggerMiddleware);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    success: true,
    data: {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      environment: config.environment,
    },
    timestamp: new Date().toISOString(),
  });
});

// API documentation
app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  explorer: true,
  customCss: '.swagger-ui .topbar { display: none }',
  customSiteTitle: 'Payroll API Documentation',
}));

// Import routes
import authRoutes from './auth/routes/auth.routes';
import employeeRoutes from './employees/routes/employee.routes';
import payrollRoutes from './payroll/routes/payroll.routes';
import paymentRoutes from './payments/routes/payment.routes';
import { reportRoutes } from './reports/routes/report.routes';

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/payroll-runs', payrollRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/reports', reportRoutes);

// Default API route
app.use('/api', (req, res) => {
  res.json({
    success: true,
    message: 'Payroll API is running',
    data: {
      version: '1.0.0',
              endpoints: {
          health: '/health',
          docs: '/docs',
          auth: '/api/auth',
          employees: '/api/employees',
          payrollRuns: '/api/payroll-runs',
          payments: '/api/payments',
          reports: '/api/reports',
          api: '/api',
        },
    },
    timestamp: new Date().toISOString(),
  });
});

// 404 handler
app.use(notFoundHandler);

// Error handling middleware (must be last)
app.use(errorHandler);

// Graceful shutdown handling
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully');
  process.exit(0);
});

export default app;
