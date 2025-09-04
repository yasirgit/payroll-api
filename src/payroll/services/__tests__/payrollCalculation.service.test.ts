import { PayrollCalculationService } from '../payrollCalculation.service';
import { PayrollCalculationInput } from '../../types';

describe('PayrollCalculationService', () => {
  describe('calculatePayroll', () => {
    const baseInput: PayrollCalculationInput = {
      employeeId: 'emp-123',
      baseSalary: 5000,
      currency: 'USD',
      taxCode: 'SINGLE',
      periodStart: new Date('2024-01-01'),
      periodEnd: new Date('2024-01-31'),
    };

    it('should calculate payroll correctly for single tax code', () => {
      const result = PayrollCalculationService.calculatePayroll(baseInput);

      expect(result.employeeId).toBe('emp-123');
      expect(result.gross).toBe(5000);
      expect(result.tax).toBeGreaterThan(0);
      expect(result.deductions).toBeGreaterThan(0);
      expect(result.net).toBe(result.gross - result.tax - result.deductions);
      expect(result.breakdown.baseSalary).toBe(5000);
      expect(result.breakdown.taxRate).toBe(0.22);
    });

    it('should calculate payroll correctly for married joint tax code', () => {
      const input = { ...baseInput, taxCode: 'MARRIED_JOINT' };
      const result = PayrollCalculationService.calculatePayroll(input);

      expect(result.breakdown.taxRate).toBe(0.20);
      expect(result.tax).toBeLessThan(baseInput.baseSalary * 0.22); // Should be less than single rate
    });

    it('should calculate payroll correctly for married separate tax code', () => {
      const input = { ...baseInput, taxCode: 'MARRIED_SEPARATE' };
      const result = PayrollCalculationService.calculatePayroll(input);

      expect(result.breakdown.taxRate).toBe(0.24);
      expect(result.tax).toBeGreaterThan(baseInput.baseSalary * 0.20); // Should be more than married joint
    });

    it('should calculate payroll correctly for head of household tax code', () => {
      const input = { ...baseInput, taxCode: 'HEAD_OF_HOUSEHOLD' };
      const result = PayrollCalculationService.calculatePayroll(input);

      expect(result.breakdown.taxRate).toBe(0.21);
    });

    it('should handle unknown tax code by defaulting to single', () => {
      const input = { ...baseInput, taxCode: 'UNKNOWN_CODE' };
      const result = PayrollCalculationService.calculatePayroll(input);

      expect(result.breakdown.taxRate).toBe(0.22); // Should default to single rate
    });

    it('should calculate prorated salary for partial month', () => {
      const input = {
        ...baseInput,
        periodStart: new Date('2024-01-01'),
        periodEnd: new Date('2024-01-15'), // Half month
      };
      const result = PayrollCalculationService.calculatePayroll(input);

      expect(result.gross).toBe(2500); // Half of 5000
    });

    it('should handle edge case with 1-day period', () => {
      const input = {
        ...baseInput,
        periodStart: new Date('2024-01-01'),
        periodEnd: new Date('2024-01-01'),
      };
      const result = PayrollCalculationService.calculatePayroll(input);

      expect(result.gross).toBeGreaterThan(0);
      expect(result.gross).toBeLessThan(baseInput.baseSalary);
    });

    it('should cap social security deduction at max wage', () => {
      const input = {
        ...baseInput,
        baseSalary: 200000, // Above SS max wage of 160200
      };
      const result = PayrollCalculationService.calculatePayroll(input);

      // Social Security should be capped at 160200 * 0.062 = 9932.4
      const expectedSSDeduction = 160200 * 0.062;
      const expectedMedicareDeduction = input.baseSalary * 0.0145;
      const expectedFUTA = Math.min(input.baseSalary, 7000) * 0.006;
      const expectedSUTA = Math.min(input.baseSalary, 7000) * 0.03;
      const expectedTotalDeductions = expectedSSDeduction + expectedMedicareDeduction + expectedFUTA + expectedSUTA;

      expect(result.deductions).toBeCloseTo(expectedTotalDeductions, 2);
    });

    it('should handle zero salary', () => {
      const input = { ...baseInput, baseSalary: 0 };
      const result = PayrollCalculationService.calculatePayroll(input);

      expect(result.gross).toBe(0);
      expect(result.tax).toBe(0);
      expect(result.deductions).toBe(0);
      expect(result.net).toBe(0);
    });

    it('should handle negative salary by treating as zero', () => {
      const input = { ...baseInput, baseSalary: -1000 };
      const result = PayrollCalculationService.calculatePayroll(input);

      expect(result.gross).toBe(0);
      expect(result.tax).toBe(0);
      expect(result.deductions).toBe(0);
      expect(result.net).toBe(0);
    });

    it('should round all monetary values to 2 decimal places', () => {
      const result = PayrollCalculationService.calculatePayroll(baseInput);

      expect(result.gross).toBe(Math.round(result.gross * 100) / 100);
      expect(result.tax).toBe(Math.round(result.tax * 100) / 100);
      expect(result.deductions).toBe(Math.round(result.deductions * 100) / 100);
      expect(result.net).toBe(Math.round(result.net * 100) / 100);
    });

    it('should handle leap year February correctly', () => {
      const input = {
        ...baseInput,
        periodStart: new Date('2024-02-01'),
        periodEnd: new Date('2024-02-29'), // Leap year
      };
      const result = PayrollCalculationService.calculatePayroll(input);

      expect(result.gross).toBe(5000); // Full month
    });

    it('should handle non-leap year February correctly', () => {
      const input = {
        ...baseInput,
        periodStart: new Date('2023-02-01'),
        periodEnd: new Date('2023-02-28'), // Non-leap year
      };
      const result = PayrollCalculationService.calculatePayroll(input);

      expect(result.gross).toBe(5000); // Full month
    });
  });

  describe('validateInput', () => {
    const validInput: PayrollCalculationInput = {
      employeeId: 'emp-123',
      baseSalary: 5000,
      currency: 'USD',
      taxCode: 'SINGLE',
      periodStart: new Date('2024-01-01'),
      periodEnd: new Date('2024-01-31'),
    };

    it('should validate correct input', () => {
      const result = PayrollCalculationService.validateInput(validInput);
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject empty employee ID', () => {
      const input = { ...validInput, employeeId: '' };
      const result = PayrollCalculationService.validateInput(input);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Employee ID is required');
    });

    it('should reject zero salary', () => {
      const input = { ...validInput, baseSalary: 0 };
      const result = PayrollCalculationService.validateInput(input);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Base salary must be positive');
    });

    it('should reject negative salary', () => {
      const input = { ...validInput, baseSalary: -1000 };
      const result = PayrollCalculationService.validateInput(input);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Base salary must be positive');
    });

    it('should reject empty currency', () => {
      const input = { ...validInput, currency: '' };
      const result = PayrollCalculationService.validateInput(input);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Currency is required');
    });

    it('should reject empty tax code', () => {
      const input = { ...validInput, taxCode: '' };
      const result = PayrollCalculationService.validateInput(input);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Tax code is required');
    });

    it('should reject missing period start', () => {
      const input = { ...validInput, periodStart: undefined as any };
      const result = PayrollCalculationService.validateInput(input);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Period start and end dates are required');
    });

    it('should reject missing period end', () => {
      const input = { ...validInput, periodEnd: undefined as any };
      const result = PayrollCalculationService.validateInput(input);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Period start and end dates are required');
    });

    it('should reject period end before period start', () => {
      const input = {
        ...validInput,
        periodStart: new Date('2024-01-31'),
        periodEnd: new Date('2024-01-01'),
      };
      const result = PayrollCalculationService.validateInput(input);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Period end must be after period start');
    });

    it('should reject period end equal to period start', () => {
      const input = {
        ...validInput,
        periodStart: new Date('2024-01-01'),
        periodEnd: new Date('2024-01-01'),
      };
      const result = PayrollCalculationService.validateInput(input);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Period end must be after period start');
    });

    it('should collect multiple validation errors', () => {
      const input = {
        ...validInput,
        employeeId: '',
        baseSalary: -1000,
        currency: '',
        taxCode: '',
      };
      const result = PayrollCalculationService.validateInput(input);
      expect(result.isValid).toBe(false);
      expect(result.errors).toHaveLength(4);
      expect(result.errors).toContain('Employee ID is required');
      expect(result.errors).toContain('Base salary must be positive');
      expect(result.errors).toContain('Currency is required');
      expect(result.errors).toContain('Tax code is required');
    });
  });

  describe('getSupportedTaxCodes', () => {
    it('should return all supported tax codes in uppercase', () => {
      const codes = PayrollCalculationService.getSupportedTaxCodes();
      expect(codes).toContain('SINGLE');
      expect(codes).toContain('MARRIED_JOINT');
      expect(codes).toContain('MARRIED_SEPARATE');
      expect(codes).toContain('HEAD_OF_HOUSEHOLD');
    });
  });

  describe('getTaxConfig', () => {
    it('should return tax config for valid code', () => {
      const config = PayrollCalculationService.getTaxConfig('SINGLE');
      expect(config).toEqual({ rate: 0.22, deduction: 12550 });
    });

    it('should return tax config for case-insensitive code', () => {
      const config = PayrollCalculationService.getTaxConfig('single');
      expect(config).toEqual({ rate: 0.22, deduction: 12550 });
    });

    it('should return tax config for code with underscores', () => {
      const config = PayrollCalculationService.getTaxConfig('MARRIED_JOINT');
      expect(config).toEqual({ rate: 0.20, deduction: 25100 });
    });

    it('should return null for invalid code', () => {
      const config = PayrollCalculationService.getTaxConfig('INVALID');
      expect(config).toBeNull();
    });
  });

  describe('getDeductionConfig', () => {
    it('should return deduction configuration', () => {
      const config = PayrollCalculationService.getDeductionConfig();
      expect(config).toHaveProperty('socialSecurity');
      expect(config).toHaveProperty('medicare');
      expect(config).toHaveProperty('federalUnemployment');
      expect(config).toHaveProperty('stateUnemployment');
      expect(config.socialSecurity.rate).toBe(0.062);
      expect(config.medicare.rate).toBe(0.0145);
    });
  });
});
