import { prisma } from '../../common/database';
import { logger } from '../../common/logger';
import { CustomError } from '../../common/middleware/errorHandler';
import { EncryptionService } from '../../common/crypto/encryption';
import { AuditLogger, extractClientInfo } from '../../common/audit/auditLogger';

export interface BankAccountResponse {
  id: string;
  employeeId: string;
  iban: string; // Decrypted IBAN
  last4: string;
  createdAt: Date;
  updatedAt: Date;
  employee: {
    id: string;
    name: string;
    email: string;
  };
}

export interface CreateBankAccountData {
  employeeId: string;
  iban: string;
}

export interface UpdateBankAccountData {
  iban?: string;
}

export class BankAccountService {
  /**
   * Create a new bank account with encrypted IBAN
   */
  static async createBankAccount(
    data: CreateBankAccountData,
    actorUserId: string,
    req?: any
  ): Promise<BankAccountResponse> {
    try {
      logger.info({
        employeeId: data.employeeId,
        actorUserId,
      }, 'Creating bank account with encrypted IBAN');

      // Encrypt the IBAN
      const encryptedIban = EncryptionService.encryptIban(data.iban);
      
      // Get last 4 digits for display
      const last4 = data.iban.slice(-4);

      // Create bank account with encrypted data
      const bankAccount = await prisma.bankAccount.create({
        data: {
          employeeId: data.employeeId,
          ibanEncrypted: encryptedIban.encrypted,
          ibanIv: encryptedIban.iv,
          ibanTag: encryptedIban.tag,
          last4,
        } as any,
        include: {
          employee: {
            include: {
              user: {
                select: {
                  email: true,
                },
              },
            },
          },
        },
      });

      // Log audit event
      const { ipAddress, userAgent } = extractClientInfo(req);
      await AuditLogger.logBankAccount(
        actorUserId,
        'CREATE',
        bankAccount.id,
        {
          employeeId: data.employeeId,
          last4,
        },
        ipAddress,
        userAgent,
        req?.requestId
      );

      logger.info({
        bankAccountId: bankAccount.id,
        employeeId: data.employeeId,
        last4,
      }, 'Bank account created successfully');

      return {
        id: bankAccount.id,
        employeeId: bankAccount.employeeId,
        iban: data.iban, // Return original IBAN for response
        last4: bankAccount.last4,
        createdAt: bankAccount.createdAt,
        updatedAt: bankAccount.updatedAt,
        employee: {
          id: bankAccount.employee.id,
          name: bankAccount.employee.name,
          email: bankAccount.employee.user?.email || '',
        },
      };

    } catch (error) {
      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
        data,
        actorUserId,
      }, 'Failed to create bank account');

      throw new CustomError('Failed to create bank account', 500);
    }
  }

  /**
   * Get bank account by ID with decrypted IBAN
   */
  static async getBankAccountById(
    id: string,
    actorUserId: string,
    req?: any
  ): Promise<BankAccountResponse | null> {
    try {
      const bankAccount = await prisma.bankAccount.findUnique({
        where: { id },
        include: {
          employee: {
            include: {
              user: {
                select: {
                  email: true,
                },
              },
            },
          },
        },
      });

      if (!bankAccount) {
        return null;
      }

      // Decrypt the IBAN
      const decryptedIban = EncryptionService.decryptIban(
        bankAccount.ibanEncrypted,
        (bankAccount as any).ibanIv,
        (bankAccount as any).ibanTag
      );

      if (!decryptedIban.success) {
        logger.error({
          bankAccountId: id,
          actorUserId,
        }, 'Failed to decrypt IBAN');

        throw new CustomError('Failed to decrypt bank account data', 500);
      }

      // Log audit event
      const { ipAddress, userAgent } = extractClientInfo(req);
      await AuditLogger.logBankAccount(
        actorUserId,
        'VIEW',
        bankAccount.id,
        {
          employeeId: bankAccount.employeeId,
          last4: bankAccount.last4,
        },
        ipAddress,
        userAgent,
        req?.requestId
      );

      return {
        id: bankAccount.id,
        employeeId: bankAccount.employeeId,
        iban: decryptedIban.decrypted,
        last4: bankAccount.last4,
        createdAt: bankAccount.createdAt,
        updatedAt: bankAccount.updatedAt,
        employee: {
          id: bankAccount.employee.id,
          name: bankAccount.employee.name,
          email: bankAccount.employee.user?.email || '',
        },
      };

    } catch (error) {
      if (error instanceof CustomError) {
        throw error;
      }

      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
        bankAccountId: id,
        actorUserId,
      }, 'Failed to get bank account');

      throw new CustomError('Failed to get bank account', 500);
    }
  }

  /**
   * Update bank account with encrypted IBAN
   */
  static async updateBankAccount(
    id: string,
    data: UpdateBankAccountData,
    actorUserId: string,
    req?: any
  ): Promise<BankAccountResponse> {
    try {
      const existingBankAccount = await prisma.bankAccount.findUnique({
        where: { id },
      });

      if (!existingBankAccount) {
        throw new CustomError('Bank account not found', 404);
      }

      let updateData: any = {};

      if (data.iban) {
        // Encrypt the new IBAN
        const encryptedIban = EncryptionService.encryptIban(data.iban);
        const last4 = data.iban.slice(-4);

        updateData = {
          ibanEncrypted: encryptedIban.encrypted,
          ibanIv: encryptedIban.iv,
          ibanTag: encryptedIban.tag,
          last4,
        };
      }

      const bankAccount = await prisma.bankAccount.update({
        where: { id },
        data: updateData,
        include: {
          employee: {
            include: {
              user: {
                select: {
                  email: true,
                },
              },
            },
          },
        },
      });

      // Decrypt IBAN for response
      const decryptedIban = EncryptionService.decryptIban(
        bankAccount.ibanEncrypted,
        (bankAccount as any).ibanIv,
        (bankAccount as any).ibanTag
      );

      if (!decryptedIban.success) {
        logger.error({
          bankAccountId: id,
          actorUserId,
        }, 'Failed to decrypt IBAN after update');

        throw new CustomError('Failed to decrypt bank account data', 500);
      }

      // Log audit event
      const { ipAddress, userAgent } = extractClientInfo(req);
      await AuditLogger.logBankAccount(
        actorUserId,
        'UPDATE',
        bankAccount.id,
        {
          employeeId: bankAccount.employeeId,
          last4: bankAccount.last4,
          updatedFields: Object.keys(data),
        },
        ipAddress,
        userAgent,
        req?.requestId
      );

      logger.info({
        bankAccountId: id,
        employeeId: bankAccount.employeeId,
        last4: bankAccount.last4,
      }, 'Bank account updated successfully');

      return {
        id: bankAccount.id,
        employeeId: bankAccount.employeeId,
        iban: decryptedIban.decrypted,
        last4: bankAccount.last4,
        createdAt: bankAccount.createdAt,
        updatedAt: bankAccount.updatedAt,
        employee: {
          id: bankAccount.employee.id,
          name: bankAccount.employee.name,
          email: bankAccount.employee.user?.email || '',
        },
      };

    } catch (error) {
      if (error instanceof CustomError) {
        throw error;
      }

      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
        bankAccountId: id,
        data,
        actorUserId,
      }, 'Failed to update bank account');

      throw new CustomError('Failed to update bank account', 500);
    }
  }

  /**
   * Delete bank account
   */
  static async deleteBankAccount(
    id: string,
    actorUserId: string,
    req?: any
  ): Promise<void> {
    try {
      const bankAccount = await prisma.bankAccount.findUnique({
        where: { id },
      });

      if (!bankAccount) {
        throw new CustomError('Bank account not found', 404);
      }

      await prisma.bankAccount.delete({
        where: { id },
      });

      // Log audit event
      const { ipAddress, userAgent } = extractClientInfo(req);
      await AuditLogger.logBankAccount(
        actorUserId,
        'DELETE',
        id,
        {
          employeeId: bankAccount.employeeId,
          last4: bankAccount.last4,
        },
        ipAddress,
        userAgent,
        req?.requestId
      );

      logger.info({
        bankAccountId: id,
        employeeId: bankAccount.employeeId,
        last4: bankAccount.last4,
      }, 'Bank account deleted successfully');

    } catch (error) {
      if (error instanceof CustomError) {
        throw error;
      }

      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
        bankAccountId: id,
        actorUserId,
      }, 'Failed to delete bank account');

      throw new CustomError('Failed to delete bank account', 500);
    }
  }

  /**
   * Get bank accounts for an employee (with decrypted IBANs)
   */
  static async getBankAccountsByEmployee(
    employeeId: string,
    actorUserId: string,
    req?: any
  ): Promise<BankAccountResponse[]> {
    try {
      const bankAccounts = await prisma.bankAccount.findMany({
        where: { employeeId },
        include: {
          employee: {
            include: {
              user: {
                select: {
                  email: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      const decryptedAccounts: BankAccountResponse[] = [];

      for (const bankAccount of bankAccounts) {
        const decryptedIban = EncryptionService.decryptIban(
          bankAccount.ibanEncrypted,
          (bankAccount as any).ibanIv,
          (bankAccount as any).ibanTag
        );

        if (decryptedIban.success) {
          decryptedAccounts.push({
            id: bankAccount.id,
            employeeId: bankAccount.employeeId,
            iban: decryptedIban.decrypted,
            last4: bankAccount.last4,
            createdAt: bankAccount.createdAt,
            updatedAt: bankAccount.updatedAt,
            employee: {
              id: bankAccount.employee.id,
              name: bankAccount.employee.name,
              email: bankAccount.employee.user?.email || '',
            },
          });
        } else {
          logger.error({
            bankAccountId: bankAccount.id,
            employeeId,
          }, 'Failed to decrypt IBAN for bank account');
        }
      }

      // Log audit event
      const { ipAddress, userAgent } = extractClientInfo(req);
      await AuditLogger.logBankAccount(
        actorUserId,
        'VIEW',
        'multiple',
        {
          employeeId,
          count: decryptedAccounts.length,
        },
        ipAddress,
        userAgent,
        req?.requestId
      );

      return decryptedAccounts;

    } catch (error) {
      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
        employeeId,
        actorUserId,
      }, 'Failed to get bank accounts for employee');

      throw new CustomError('Failed to get bank accounts', 500);
    }
  }
}

export default BankAccountService;
