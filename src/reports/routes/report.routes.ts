import { Router } from 'express';
import { ReportController } from '../controllers/report.controller';
import { validateRequest } from '../../common/middleware/validation';
import { payrollReportQuerySchema } from '../validation/report.validation';
import { authenticateToken } from '../../auth/middleware/auth.middleware';
import { requireRole } from '../../auth/middleware/rbac.middleware';
import { generalRateLimit } from '../../common/middleware/security';

const router = Router();

// Apply general rate limiting to all report endpoints
router.use(generalRateLimit);

// All report endpoints require authentication
router.use(authenticateToken);

/**
 * @swagger
 * /api/reports/payroll:
 *   get:
 *     summary: Get payroll report
 *     description: Generate comprehensive payroll report with totals by period and employee
 *     tags: [Reports]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: from
 *         schema:
 *           type: string
 *           format: date-time
 *         description: Start date for the report period
 *       - in: query
 *         name: to
 *         schema:
 *           type: string
 *           format: date-time
 *         description: End date for the report period
 *       - in: query
 *         name: employeeId
 *         schema:
 *           type: string
 *         description: Filter by specific employee ID
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [PENDING, PROCESSING, COMPLETED, FAILED]
 *         description: Filter by payroll run status
 *       - in: query
 *         name: currency
 *         schema:
 *           type: string
 *           minLength: 3
 *           maxLength: 3
 *         description: Filter by currency code
 *     responses:
 *       200:
 *         description: Payroll report generated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     period:
 *                       type: object
 *                       properties:
 *                         from:
 *                           type: string
 *                           format: date-time
 *                         to:
 *                           type: string
 *                           format: date-time
 *                     totals:
 *                       type: object
 *                       properties:
 *                         totalGross:
 *                           type: number
 *                         totalTax:
 *                           type: number
 *                         totalDeductions:
 *                           type: number
 *                         totalNet:
 *                           type: number
 *                         employeeCount:
 *                           type: number
 *                         payrollRunCount:
 *                           type: number
 *                     byEmployee:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           employeeId:
 *                             type: string
 *                           employeeName:
 *                             type: string
 *                           gross:
 *                             type: number
 *                           tax:
 *                             type: number
 *                           deductions:
 *                             type: number
 *                           net:
 *                             type: number
 *                           payrollRuns:
 *                             type: number
 *                     byPeriod:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           period:
 *                             type: string
 *                           gross:
 *                             type: number
 *                           tax:
 *                             type: number
 *                           deductions:
 *                             type: number
 *                           net:
 *                             type: number
 *                           employeeCount:
 *                             type: number
 *                 message:
 *                   type: string
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 *                 queryTime:
 *                   type: number
 *       400:
 *         description: Invalid request parameters
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get(
  '/payroll',
  validateRequest(payrollReportQuerySchema),
  ReportController.getPayrollReport
);

/**
 * @swagger
 * /api/reports/cache/stats:
 *   get:
 *     summary: Get cache statistics
 *     description: Get statistics about report cache usage
 *     tags: [Reports]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Cache statistics retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     totalKeys:
 *                       type: number
 *                     memoryUsage:
 *                       type: string
 *                 message:
 *                   type: string
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get(
  '/cache/stats',
  requireRole(['ADMIN', 'HR']),
  ReportController.getCacheStats
);

/**
 * @swagger
 * /api/reports/cache/invalidate:
 *   post:
 *     summary: Invalidate report cache
 *     description: Invalidate cached report data
 *     tags: [Reports]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               pattern:
 *                 type: string
 *                 description: Cache key pattern to invalidate (optional)
 *     responses:
 *       200:
 *         description: Cache invalidated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       500:
 *         description: Internal server error
 */
router.post(
  '/cache/invalidate',
  requireRole(['ADMIN']),
  ReportController.invalidateCache
);

export { router as reportRoutes };
