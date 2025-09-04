import { 
  PayrollCalculationInput, 
  PayrollCalculationResult, 
  TaxCalculationConfig, 
  DeductionConfig 
} from '../types';

/**
 * Pure function for calculating payroll
 * This function has no side effects and is deterministic
 */
export class PayrollCalculationService {
  // Tax brackets and rates (simplified for demo)
  private static readonly TAX_CONFIG: TaxCalculationConfig = {
    single: {
      rate: 0.22, // 22% federal tax rate
      deduction: 12550, // Standard deduction
    },
    marriedJoint: {
      rate: 0.20, // 20% federal tax rate
      deduction: 25100, // Standard deduction for married filing jointly
    },
    marriedSeparate: {
      rate: 0.24, // 24% federal tax rate
      deduction: 12550, // Standard deduction
    },
    headOfHousehold: {
      rate: 0.21, // 21% federal tax rate
      deduction: 18800, // Standard deduction for head of household
    },
  };

  // Deduction rates (simplified for demo)
  private static readonly DEDUCTION_CONFIG: DeductionConfig = {
    socialSecurity: {
      rate: 0.062, // 6.2% Social Security
      maxWage: 160200, // 2023 Social Security wage base
    },
    medicare: {
      rate: 0.0145, // 1.45% Medicare
    },
    federalUnemployment: {
      rate: 0.006, // 0.6% FUTA
      maxWage: 7000, // FUTA wage base
    },
    stateUnemployment: {
      rate: 0.03, // 3% SUTA (varies by state)
      maxWage: 7000, // SUTA wage base
    },
  };

  /**
   * Calculate payroll for a single employee
   * Pure function - no side effects, deterministic
   */
  static calculatePayroll(input: PayrollCalculationInput): PayrollCalculationResult {
    const { baseSalary, taxCode, periodStart, periodEnd } = input;

    // Calculate gross pay (assuming monthly salary)
    const gross = this.calculateGrossPay(baseSalary, periodStart, periodEnd);

    // Calculate tax based on tax code
    const tax = this.calculateTax(gross, taxCode);

    // Calculate deductions
    const deductions = this.calculateDeductions(gross);

    // Calculate net pay
    const net = gross - tax - deductions;

    // Get tax rate for breakdown
    const taxRate = this.getTaxRate(taxCode);

    return {
      employeeId: input.employeeId,
      gross,
      tax,
      deductions,
      net,
      breakdown: {
        baseSalary,
        taxRate,
        taxAmount: tax,
        deductionRate: this.getTotalDeductionRate(),
        deductionAmount: deductions,
      },
    };
  }

  /**
   * Calculate gross pay based on period
   * Assumes monthly salary, prorated for partial periods
   */
  private static calculateGrossPay(baseSalary: number, periodStart: Date, periodEnd: Date): number {
    const daysInPeriod = Math.ceil((periodEnd.getTime() - periodStart.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    const daysInMonth = new Date(periodStart.getFullYear(), periodStart.getMonth() + 1, 0).getDate();
    
    // Prorate salary based on days in period
    const proratedSalary = (baseSalary * daysInPeriod) / daysInMonth;
    
    return Math.round(proratedSalary * 100) / 100; // Round to 2 decimal places
  }

  /**
   * Calculate federal tax based on tax code
   */
  private static calculateTax(gross: number, taxCode: string): number {
    // Normalize tax code to lowercase and handle variations
    const normalizedTaxCode = taxCode.toLowerCase().replace(/_/g, '');
    const config = this.TAX_CONFIG[normalizedTaxCode as keyof TaxCalculationConfig];
    
    if (!config) {
      // Default to single if tax code not found
      const defaultConfig = this.TAX_CONFIG.single;
      const taxableIncome = Math.max(0, gross - defaultConfig.deduction);
      return Math.round(taxableIncome * defaultConfig.rate * 100) / 100;
    }

    // Calculate taxable income after standard deduction
    const taxableIncome = Math.max(0, gross - config.deduction);
    
    // Apply tax rate
    const tax = taxableIncome * config.rate;
    
    return Math.round(tax * 100) / 100; // Round to 2 decimal places
  }

  /**
   * Calculate all deductions
   */
  private static calculateDeductions(gross: number): number {
    const { socialSecurity, medicare, federalUnemployment, stateUnemployment } = this.DEDUCTION_CONFIG;

    // Social Security (capped at max wage)
    const ssWage = Math.min(gross, socialSecurity.maxWage);
    const ssDeduction = ssWage * socialSecurity.rate;

    // Medicare (no cap)
    const medicareDeduction = gross * medicare.rate;

    // Federal Unemployment (capped at max wage)
    const futaWage = Math.min(gross, federalUnemployment.maxWage);
    const futaDeduction = futaWage * federalUnemployment.rate;

    // State Unemployment (capped at max wage)
    const sutaWage = Math.min(gross, stateUnemployment.maxWage);
    const sutaDeduction = sutaWage * stateUnemployment.rate;

    const totalDeductions = ssDeduction + medicareDeduction + futaDeduction + sutaDeduction;
    
    return Math.round(totalDeductions * 100) / 100; // Round to 2 decimal places
  }

  /**
   * Get tax rate for a given tax code
   */
  private static getTaxRate(taxCode: string): number {
    const normalizedTaxCode = taxCode.toLowerCase().replace(/_/g, '');
    const config = this.TAX_CONFIG[normalizedTaxCode as keyof TaxCalculationConfig];
    return config ? config.rate : this.TAX_CONFIG.single.rate;
  }

  /**
   * Get total deduction rate
   */
  private static getTotalDeductionRate(): number {
    const { socialSecurity, medicare, federalUnemployment, stateUnemployment } = this.DEDUCTION_CONFIG;
    return socialSecurity.rate + medicare.rate + federalUnemployment.rate + stateUnemployment.rate;
  }

  /**
   * Validate payroll calculation input
   */
  static validateInput(input: PayrollCalculationInput): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!input.employeeId || input.employeeId.trim() === '') {
      errors.push('Employee ID is required');
    }

    if (!input.baseSalary || input.baseSalary <= 0) {
      errors.push('Base salary must be positive');
    }

    if (!input.currency || input.currency.trim() === '') {
      errors.push('Currency is required');
    }

    if (!input.taxCode || input.taxCode.trim() === '') {
      errors.push('Tax code is required');
    }

    if (!input.periodStart || !input.periodEnd) {
      errors.push('Period start and end dates are required');
    }

    if (input.periodStart && input.periodEnd && input.periodEnd <= input.periodStart) {
      errors.push('Period end must be after period start');
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  /**
   * Get supported tax codes
   */
  static getSupportedTaxCodes(): string[] {
    return Object.keys(this.TAX_CONFIG).map(code => code.toUpperCase());
  }

  /**
   * Get tax configuration for a specific code
   */
  static getTaxConfig(taxCode: string): { rate: number; deduction: number } | null {
    const normalizedTaxCode = taxCode.toLowerCase().replace(/_/g, '');
    const config = this.TAX_CONFIG[normalizedTaxCode as keyof TaxCalculationConfig];
    return config || null;
  }

  /**
   * Get deduction configuration
   */
  static getDeductionConfig(): DeductionConfig {
    return { ...this.DEDUCTION_CONFIG };
  }
}
