import { PayrollService } from '../payroll.service';
import { prisma } from '../../../common/database';
import { UserRole } from '@prisma/client';
import { CustomError } from '../../../common/middleware/errorHandler';

describe('PayrollService Integration Tests', () => {
  let testUser: any;
  let testEmployee: any;

  beforeEach(async () => {
    // Create test user
    testUser = await prisma.user.create({
      data: {
        email: 'test@example.com',
        passwordHash: 'hashedpassword',
        role: UserRole.HR,
      },
    });

    // Create test employee
    testEmployee = await prisma.employee.create({
      data: {
        userId: testUser.id,
        name: 'Test Employee',
        baseSalary: 5000,
        currency: 'USD',
        taxCode: 'SINGLE',
      },
    });
  });

  describe('createPayrollRun', () => {
    const payrollRunData = {
      periodStart: new Date('2024-01-01'),
      periodEnd: new Date('2024-01-31'),
      description: 'January 2024 Payroll',
    };

    it('should create payroll run with payslips for all active employees', async () => {
      const result = await PayrollService.createPayrollRun(payrollRunData);

      expect(result.id).toBeDefined();
      expect(result.periodStart).toEqual(payrollRunData.periodStart);
      expect(result.periodEnd).toEqual(payrollRunData.periodEnd);
      expect(result.status).toBe('COMPLETED');
      expect(result.payslips).toHaveLength(1);
      expect(result.employeeCount).toBe(1);

      // Verify payslip data
      const payslip = result.payslips[0];
      expect(payslip.employeeId).toBe(testEmployee.id);
      expect(payslip.gross).toBe(5000);
      expect(payslip.tax).toBeGreaterThan(0);
      expect(payslip.deductions).toBeGreaterThan(0);
      expect(payslip.net).toBe(payslip.gross - payslip.tax - payslip.deductions);

      // Verify database state
      const dbPayrollRun = await prisma.payrollRun.findUnique({
        where: { id: result.id },
        include: { payslips: true },
      });
      expect(dbPayrollRun).toBeTruthy();
      expect(dbPayrollRun!.payslips).toHaveLength(1);
    });

    it('should prevent duplicate payroll runs for overlapping periods', async () => {
      // Create first payroll run
      await PayrollService.createPayrollRun(payrollRunData);

      // Try to create overlapping payroll run
      const overlappingData = {
        periodStart: new Date('2024-01-15'),
        periodEnd: new Date('2024-02-15'),
        description: 'Overlapping Payroll',
      };

      await expect(
        PayrollService.createPayrollRun(overlappingData)
      ).rejects.toThrow(CustomError);

      // Verify only one payroll run exists
      const payrollRuns = await prisma.payrollRun.findMany();
      expect(payrollRuns).toHaveLength(1);
    });

    it('should allow non-overlapping payroll runs', async () => {
      // Create first payroll run
      await PayrollService.createPayrollRun(payrollRunData);

      // Create non-overlapping payroll run
      const nonOverlappingData = {
        periodStart: new Date('2024-02-01'),
        periodEnd: new Date('2024-02-29'),
        description: 'February 2024 Payroll',
      };

      const result = await PayrollService.createPayrollRun(nonOverlappingData);

      expect(result.id).toBeDefined();
      expect(result.periodStart).toEqual(nonOverlappingData.periodStart);

      // Verify both payroll runs exist
      const payrollRuns = await prisma.payrollRun.findMany();
      expect(payrollRuns).toHaveLength(2);
    });

    it('should handle multiple employees correctly', async () => {
      // Create additional employees
      const user2 = await prisma.user.create({
        data: {
          email: 'test2@example.com',
          passwordHash: 'hashedpassword',
          role: UserRole.EMPLOYEE,
        },
      });

      const employee2 = await prisma.employee.create({
        data: {
          userId: user2.id,
          name: 'Test Employee 2',
          baseSalary: 6000,
          currency: 'USD',
          taxCode: 'MARRIED_JOINT',
        },
      });

      const user3 = await prisma.user.create({
        data: {
          email: 'test3@example.com',
          passwordHash: 'hashedpassword',
          role: UserRole.EMPLOYEE,
        },
      });

      const employee3 = await prisma.employee.create({
        data: {
          userId: user3.id,
          name: 'Test Employee 3',
          baseSalary: 4000,
          currency: 'USD',
          taxCode: 'HEAD_OF_HOUSEHOLD',
        },
      });

      const result = await PayrollService.createPayrollRun(payrollRunData);

      expect(result.payslips).toHaveLength(3);
      expect(result.employeeCount).toBe(3);

      // Verify each payslip has correct calculations
      const payslips = result.payslips;
      const employee1Payslip = payslips.find(p => p.employeeId === testEmployee.id);
      const employee2Payslip = payslips.find(p => p.employeeId === employee2.id);
      const employee3Payslip = payslips.find(p => p.employeeId === employee3.id);

      expect(employee1Payslip).toBeDefined();
      expect(employee2Payslip).toBeDefined();
      expect(employee3Payslip).toBeDefined();

      // Employee 2 should have different tax calculation (married joint)
      expect(employee2Payslip!.gross).toBe(6000);
      expect(employee2Payslip!.tax).not.toBe(employee1Payslip!.tax);

      // Employee 3 should have different tax calculation (head of household)
      expect(employee3Payslip!.gross).toBe(4000);
      expect(employee3Payslip!.tax).not.toBe(employee1Payslip!.tax);
    });

    it('should exclude employees without user accounts', async () => {
      // Create employee without user account
      await prisma.employee.create({
        data: {
          userId: null,
          name: 'Employee Without User',
          baseSalary: 3000,
          currency: 'USD',
          taxCode: 'SINGLE',
        },
      });

      const result = await PayrollService.createPayrollRun(payrollRunData);

      expect(result.payslips).toHaveLength(1);
      expect(result.employeeCount).toBe(1);
    });

    it('should throw error when no active employees found', async () => {
      // Delete the test employee
      await prisma.employee.delete({ where: { id: testEmployee.id } });
      await prisma.user.delete({ where: { id: testUser.id } });

      await expect(
        PayrollService.createPayrollRun(payrollRunData)
      ).rejects.toThrow(CustomError);
    });

    it('should handle transaction rollback on error', async () => {
      // Mock prisma to throw error during payslip creation
      const originalCreate = prisma.payslip.create;
      jest.spyOn(prisma.payslip, 'create').mockRejectedValueOnce(new Error('Database error'));

      await expect(
        PayrollService.createPayrollRun(payrollRunData)
      ).rejects.toThrow();

      // Verify no payroll run was created
      const payrollRuns = await prisma.payrollRun.findMany();
      expect(payrollRuns).toHaveLength(0);

      // Restore original method
      prisma.payslip.create = originalCreate;
    });

    it('should calculate totals correctly', async () => {
      const result = await PayrollService.createPayrollRun(payrollRunData);

      const expectedGross = 5000;
      const expectedTax = result.payslips[0].tax;
      const expectedDeductions = result.payslips[0].deductions;
      const expectedNet = expectedGross - expectedTax - expectedDeductions;

      expect(result.totalGross).toBe(expectedGross);
      expect(result.totalTax).toBe(expectedTax);
      expect(result.totalDeductions).toBe(expectedDeductions);
      expect(result.totalNet).toBe(expectedNet);
    });
  });

  describe('getPayrollRunById', () => {
    let payrollRunId: string;

    beforeEach(async () => {
      const result = await PayrollService.createPayrollRun({
        periodStart: new Date('2024-01-01'),
        periodEnd: new Date('2024-01-31'),
        description: 'January 2024 Payroll',
      });
      payrollRunId = result.id;
    });

    it('should retrieve payroll run with payslips', async () => {
      const result = await PayrollService.getPayrollRunById(payrollRunId);

      expect(result).toBeTruthy();
      expect(result!.id).toBe(payrollRunId);
      expect(result!.payslips).toHaveLength(1);
      expect(result!.payslips[0].employeeId).toBe(testEmployee.id);
    });

    it('should return null for non-existent payroll run', async () => {
      const result = await PayrollService.getPayrollRunById('non-existent-id');
      expect(result).toBeNull();
    });
  });

  describe('getPayrollRuns', () => {
    beforeEach(async () => {
      // Create multiple payroll runs
      await PayrollService.createPayrollRun({
        periodStart: new Date('2024-01-01'),
        periodEnd: new Date('2024-01-31'),
        description: 'January 2024 Payroll',
      });

      await PayrollService.createPayrollRun({
        periodStart: new Date('2024-02-01'),
        periodEnd: new Date('2024-02-29'),
        description: 'February 2024 Payroll',
      });
    });

    it('should retrieve paginated payroll runs', async () => {
      const result = await PayrollService.getPayrollRuns({ page: 1, limit: 10 });

      expect(result.payrollRuns).toHaveLength(2);
      expect(result.pagination.page).toBe(1);
      expect(result.pagination.limit).toBe(10);
      expect(result.pagination.total).toBe(2);
      expect(result.pagination.totalPages).toBe(1);
    });

    it('should filter by status', async () => {
      const result = await PayrollService.getPayrollRuns({ status: 'COMPLETED' });

      expect(result.payrollRuns).toHaveLength(2);
      result.payrollRuns.forEach(run => {
        expect(run.status).toBe('COMPLETED');
      });
    });

    it('should filter by period', async () => {
      const result = await PayrollService.getPayrollRuns({
        periodStart: new Date('2024-01-01'),
        periodEnd: new Date('2024-01-31'),
      });

      expect(result.payrollRuns).toHaveLength(1);
      expect(result.payrollRuns[0].periodStart).toEqual(new Date('2024-01-01'));
    });
  });

  describe('updatePayrollRunStatus', () => {
    let payrollRunId: string;

    beforeEach(async () => {
      const result = await PayrollService.createPayrollRun({
        periodStart: new Date('2024-01-01'),
        periodEnd: new Date('2024-01-31'),
        description: 'January 2024 Payroll',
      });
      payrollRunId = result.id;
    });

    it('should update payroll run status', async () => {
      const result = await PayrollService.updatePayrollRunStatus(payrollRunId, 'PENDING');

      expect(result.status).toBe('PENDING');
      expect(result.id).toBe(payrollRunId);
    });

    it('should throw error for non-existent payroll run', async () => {
      await expect(
        PayrollService.updatePayrollRunStatus('non-existent-id', 'PENDING')
      ).rejects.toThrow(CustomError);
    });
  });

  describe('deletePayrollRun', () => {
    let payrollRunId: string;

    beforeEach(async () => {
      const result = await PayrollService.createPayrollRun({
        periodStart: new Date('2024-01-01'),
        periodEnd: new Date('2024-01-31'),
        description: 'January 2024 Payroll',
      });
      payrollRunId = result.id;
    });

    it('should delete pending payroll run', async () => {
      // First update to pending
      await PayrollService.updatePayrollRunStatus(payrollRunId, 'PENDING');

      await PayrollService.deletePayrollRun(payrollRunId);

      const payrollRun = await prisma.payrollRun.findUnique({
        where: { id: payrollRunId },
      });
      expect(payrollRun).toBeNull();
    });

    it('should throw error when trying to delete completed payroll run', async () => {
      await expect(
        PayrollService.deletePayrollRun(payrollRunId)
      ).rejects.toThrow(CustomError);
    });

    it('should throw error for non-existent payroll run', async () => {
      await expect(
        PayrollService.deletePayrollRun('non-existent-id')
      ).rejects.toThrow(CustomError);
    });
  });
});
