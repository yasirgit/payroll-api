import { Router } from 'express';
import { PayrollController } from '../controllers/payroll.controller';
import { authenticateToken } from '../../auth/middleware/auth.middleware';
import { requireAdmin } from '../../auth/middleware/rbac.middleware';
import { validateBody, validateRequest } from '../../common/middleware/validation';
import { validateParams } from '../../common/middleware/paramsValidation';
import { payrollRateLimit } from '../../common/middleware/security';
import { 
  createPayrollRunSchema, 
  payrollRunListQuerySchema,
  payrollRunParamsSchema,
  payrollRunStatusUpdateSchema
} from '../validation/payroll.validation';

const router = Router();

/**
 * @swagger
 * /payroll-runs:
 *   get:
 *     summary: Get payroll runs list with pagination and filters
 *     tags: [Payroll]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 10
 *         description: Number of items per page
 *       - in: query
 *         name: sortBy
 *         schema:
 *           type: string
 *           enum: [periodStart, periodEnd, status, createdAt, updatedAt]
 *           default: createdAt
 *         description: Field to sort by
 *       - in: query
 *         name: sortOrder
 *         schema:
 *           type: string
 *           enum: [asc, desc]
 *           default: desc
 *         description: Sort order
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [PENDING, PROCESSING, COMPLETED, FAILED]
 *         description: Filter by status
 *       - in: query
 *         name: periodStart
 *         schema:
 *           type: string
 *           format: date-time
 *         description: Filter by period start date
 *       - in: query
 *         name: periodEnd
 *         schema:
 *           type: string
 *           format: date-time
 *         description: Filter by period end date
 *     responses:
 *       200:
 *         description: Payroll runs retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Success'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/', authenticateToken, validateRequest(payrollRunListQuerySchema), PayrollController.getPayrollRuns);

/**
 * @swagger
 * /payroll-runs/config:
 *   get:
 *     summary: Get payroll calculation configuration
 *     tags: [Payroll]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Payroll configuration retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Success'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/config', authenticateToken, PayrollController.getPayrollConfig);

/**
 * @swagger
 * /payroll-runs:
 *   post:
 *     summary: Create a new payroll run (Admin only)
 *     tags: [Payroll]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - periodStart
 *               - periodEnd
 *             properties:
 *               periodStart:
 *                 type: string
 *                 format: date-time
 *                 example: "2024-01-01T00:00:00.000Z"
 *                 description: Start date of the payroll period
 *               periodEnd:
 *                 type: string
 *                 format: date-time
 *                 example: "2024-01-31T23:59:59.999Z"
 *                 description: End date of the payroll period
 *               description:
 *                 type: string
 *                 maxLength: 500
 *                 example: "January 2024 Payroll"
 *                 description: Optional description for the payroll run
 *     responses:
 *       201:
 *         description: Payroll run created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Success'
 *       400:
 *         description: Validation error or business logic error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       403:
 *         description: Forbidden - Admin access required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       409:
 *         description: Payroll run already exists for overlapping period
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post('/', payrollRateLimit, authenticateToken, requireAdmin, validateBody(createPayrollRunSchema), PayrollController.createPayrollRun);

/**
 * @swagger
 * /payroll-runs/{id}:
 *   get:
 *     summary: Get payroll run by ID
 *     tags: [Payroll]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Payroll run ID
 *     responses:
 *       200:
 *         description: Payroll run retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Success'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: Payroll run not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/:id', authenticateToken, validateParams(payrollRunParamsSchema), PayrollController.getPayrollRunById);

/**
 * @swagger
 * /payroll-runs/{id}/status:
 *   put:
 *     summary: Update payroll run status (Admin only)
 *     tags: [Payroll]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Payroll run ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - status
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [PROCESSING, COMPLETED, FAILED]
 *                 example: "COMPLETED"
 *                 description: New status for the payroll run
 *     responses:
 *       200:
 *         description: Payroll run status updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Success'
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       403:
 *         description: Forbidden - Admin access required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: Payroll run not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.put('/:id/status', payrollRateLimit, authenticateToken, requireAdmin, validateParams(payrollRunParamsSchema), validateBody(payrollRunStatusUpdateSchema), PayrollController.updatePayrollRunStatus);

/**
 * @swagger
 * /payroll-runs/{id}:
 *   delete:
 *     summary: Delete payroll run (Admin only)
 *     tags: [Payroll]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Payroll run ID
 *     responses:
 *       200:
 *         description: Payroll run deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Success'
 *       400:
 *         description: Cannot delete completed payroll run
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       403:
 *         description: Forbidden - Admin access required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: Payroll run not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.delete('/:id', payrollRateLimit, authenticateToken, requireAdmin, validateParams(payrollRunParamsSchema), PayrollController.deletePayrollRun);

export default router;

