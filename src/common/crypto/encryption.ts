import crypto from 'crypto';
import { logger } from '../logger';

/**
 * AES-GCM Encryption Utility
 * 
 * Provides secure field-level encryption for sensitive data like IBAN numbers.
 * Uses AES-256-GCM for authenticated encryption with additional data (AEAD).
 */

export interface EncryptionResult {
  encrypted: string;
  iv: string;
  tag: string;
}

export interface DecryptionResult {
  decrypted: string;
  success: boolean;
}

export class EncryptionService {
  private static readonly ALGORITHM = 'aes-256-gcm';
  private static readonly KEY_LENGTH = 32; // 256 bits
  private static readonly IV_LENGTH = 16; // 128 bits
  private static readonly TAG_LENGTH = 16; // 128 bits

  /**
   * Get encryption key from environment
   */
  private static getEncryptionKey(): Buffer {
    const key = process.env.ENCRYPTION_KEY;
    
    if (!key) {
      throw new Error('ENCRYPTION_KEY environment variable is required');
    }

    // Ensure key is exactly 32 bytes (256 bits)
    if (key.length !== 64) { // 64 hex characters = 32 bytes
      throw new Error('ENCRYPTION_KEY must be 64 hex characters (32 bytes)');
    }

    return Buffer.from(key, 'hex');
  }

  /**
   * Generate a random encryption key (for setup purposes)
   */
  static generateKey(): string {
    const key = crypto.randomBytes(this.KEY_LENGTH);
    return key.toString('hex');
  }

  /**
   * Encrypt sensitive data using AES-256-GCM
   */
  static encrypt(plaintext: string, additionalData?: string): EncryptionResult {
    try {
      if (!plaintext) {
        throw new Error('Plaintext cannot be empty');
      }

      const key = this.getEncryptionKey();
      const iv = crypto.randomBytes(this.IV_LENGTH);
      const cipher = crypto.createCipher(this.ALGORITHM, key);
      
      cipher.setAAD(Buffer.from(additionalData || '', 'utf8'));
      
      let encrypted = cipher.update(plaintext, 'utf8', 'hex');
      encrypted += cipher.final('hex');
      
      const tag = cipher.getAuthTag();

      logger.debug({
        algorithm: this.ALGORITHM,
        keyLength: key.length,
        ivLength: iv.length,
        tagLength: tag.length,
        plaintextLength: plaintext.length,
        encryptedLength: encrypted.length,
      }, 'Data encrypted successfully');

      return {
        encrypted,
        iv: iv.toString('hex'),
        tag: tag.toString('hex'),
      };

    } catch (error) {
      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
        plaintextLength: plaintext?.length || 0,
      }, 'Encryption failed');

      throw new Error('Failed to encrypt data');
    }
  }

  /**
   * Decrypt sensitive data using AES-256-GCM
   */
  static decrypt(encryptedData: string, iv: string, tag: string, additionalData?: string): DecryptionResult {
    try {
      if (!encryptedData || !iv || !tag) {
        throw new Error('Encrypted data, IV, and tag are required');
      }

      const key = this.getEncryptionKey();
      const ivBuffer = Buffer.from(iv, 'hex');
      const tagBuffer = Buffer.from(tag, 'hex');
      
      const decipher = crypto.createDecipher(this.ALGORITHM, key);
      decipher.setAAD(Buffer.from(additionalData || '', 'utf8'));
      decipher.setAuthTag(tagBuffer);

      let decrypted = decipher.update(encryptedData, 'hex', 'utf8');
      decrypted += decipher.final('utf8');

      logger.debug({
        algorithm: this.ALGORITHM,
        encryptedLength: encryptedData.length,
        decryptedLength: decrypted.length,
      }, 'Data decrypted successfully');

      return {
        decrypted,
        success: true,
      };

    } catch (error) {
      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
        encryptedLength: encryptedData?.length || 0,
      }, 'Decryption failed');

      return {
        decrypted: '',
        success: false,
      };
    }
  }

  /**
   * Encrypt IBAN number
   */
  static encryptIban(iban: string): EncryptionResult {
    if (!iban) {
      throw new Error('IBAN cannot be empty');
    }

    // Basic IBAN validation
    if (!/^[A-Z]{2}[0-9]{2}[A-Z0-9]+$/.test(iban.replace(/\s/g, ''))) {
      throw new Error('Invalid IBAN format');
    }

    const cleanIban = iban.replace(/\s/g, '').toUpperCase();
    return this.encrypt(cleanIban, 'iban');
  }

  /**
   * Decrypt IBAN number
   */
  static decryptIban(encryptedIban: string, iv: string, tag: string): DecryptionResult {
    return this.decrypt(encryptedIban, iv, tag, 'iban');
  }

  /**
   * Hash sensitive data for search purposes (one-way)
   */
  static hashForSearch(data: string, salt?: string): string {
    const actualSalt = salt || process.env.HASH_SALT || 'default-salt';
    return crypto.createHash('sha256').update(data + actualSalt).digest('hex');
  }

  /**
   * Generate a secure random string
   */
  static generateSecureRandom(length: number = 32): string {
    return crypto.randomBytes(length).toString('hex');
  }

  /**
   * Verify data integrity using HMAC
   */
  static verifyIntegrity(data: string, signature: string, secret?: string): boolean {
    try {
      const actualSecret = secret || process.env.HMAC_SECRET || 'default-secret';
      const expectedSignature = crypto
        .createHmac('sha256', actualSecret)
        .update(data)
        .digest('hex');
      
      return crypto.timingSafeEqual(
        Buffer.from(signature, 'hex'),
        Buffer.from(expectedSignature, 'hex')
      );
    } catch (error) {
      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
      }, 'Integrity verification failed');
      
      return false;
    }
  }

  /**
   * Generate HMAC signature for data
   */
  static generateSignature(data: string, secret?: string): string {
    const actualSecret = secret || process.env.HMAC_SECRET || 'default-secret';
    return crypto
      .createHmac('sha256', actualSecret)
      .update(data)
      .digest('hex');
  }
}

/**
 * Utility functions for common encryption operations
 */
export const encryptField = (value: string, fieldType: 'iban' | 'ssn' | 'account' = 'iban'): EncryptionResult => {
  switch (fieldType) {
    case 'iban':
      return EncryptionService.encryptIban(value);
    case 'ssn':
      return EncryptionService.encrypt(value, 'ssn');
    case 'account':
      return EncryptionService.encrypt(value, 'account');
    default:
      return EncryptionService.encrypt(value);
  }
};

export const decryptField = (
  encrypted: string, 
  iv: string, 
  tag: string, 
  fieldType: 'iban' | 'ssn' | 'account' = 'iban'
): DecryptionResult => {
  switch (fieldType) {
    case 'iban':
      return EncryptionService.decryptIban(encrypted, iv, tag);
    case 'ssn':
      return EncryptionService.decrypt(encrypted, iv, tag, 'ssn');
    case 'account':
      return EncryptionService.decrypt(encrypted, iv, tag, 'account');
    default:
      return EncryptionService.decrypt(encrypted, iv, tag);
  }
};

export default EncryptionService;
