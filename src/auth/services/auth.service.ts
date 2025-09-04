import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User, UserRole } from '@prisma/client';
import { prisma } from '../../common/database';
import { config } from '../../common/config';
import { logger } from '../../common/logger';
import { LoginRequest, RegisterRequest, AuthResponse, JWTPayload } from '../types';
import { CustomError } from '../../common/middleware/errorHandler';

export class AuthService {
  private static readonly SALT_ROUNDS = 12;

  /**
   * Register a new user
   */
  static async register(data: RegisterRequest): Promise<AuthResponse> {
    try {
      // Check if user already exists
      const existingUser = await prisma.user.findUnique({
        where: { email: data.email },
      });

      if (existingUser) {
        throw new CustomError('User with this email already exists', 409);
      }

      // Hash password
      const passwordHash = await bcrypt.hash(data.password, this.SALT_ROUNDS);

      // Create user
      const user = await prisma.user.create({
        data: {
          email: data.email,
          passwordHash,
          role: data.role || UserRole.EMPLOYEE,
        },
      });

      // Generate JWT token
      const token = this.generateToken({
        userId: user.id,
        email: user.email,
        role: user.role,
      });

      // Log successful registration
      logger.info({
        userId: user.id,
        email: user.email,
        role: user.role,
      }, 'User registered successfully');

      return {
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
        },
        token,
      };
    } catch (error) {
      if (error instanceof CustomError) {
        throw error;
      }

      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
        email: data.email,
      }, 'Registration failed');

      throw new CustomError('Registration failed', 500);
    }
  }

  /**
   * Login user
   */
  static async login(data: LoginRequest): Promise<AuthResponse> {
    try {
      // Find user by email
      const user = await prisma.user.findUnique({
        where: { email: data.email },
      });

      if (!user) {
        throw new CustomError('Invalid email or password', 401);
      }

      // Verify password
      const isPasswordValid = await bcrypt.compare(data.password, user.passwordHash);

      if (!isPasswordValid) {
        throw new CustomError('Invalid email or password', 401);
      }

      // Generate JWT token
      const token = this.generateToken({
        userId: user.id,
        email: user.email,
        role: user.role,
      });

      // Log successful login
      logger.info({
        userId: user.id,
        email: user.email,
        role: user.role,
      }, 'User logged in successfully');

      return {
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
        },
        token,
      };
    } catch (error) {
      if (error instanceof CustomError) {
        throw error;
      }

      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
        email: data.email,
      }, 'Login failed');

      throw new CustomError('Login failed', 500);
    }
  }

  /**
   * Verify JWT token and return user data
   */
  static async verifyToken(token: string): Promise<JWTPayload> {
    try {
      const decoded = jwt.verify(token, config.jwtSecret) as JWTPayload;

      // Verify user still exists
      const user = await prisma.user.findUnique({
        where: { id: decoded.userId },
        select: { id: true, email: true, role: true },
      });

      if (!user) {
        throw new CustomError('User not found', 401);
      }

      return {
        userId: user.id,
        email: user.email,
        role: user.role,
      };
    } catch (error) {
      if (error instanceof jwt.JsonWebTokenError) {
        throw new CustomError('Invalid token', 401);
      }

      if (error instanceof jwt.TokenExpiredError) {
        throw new CustomError('Token expired', 401);
      }

      if (error instanceof CustomError) {
        throw error;
      }

      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
      }, 'Token verification failed');

      throw new CustomError('Token verification failed', 401);
    }
  }

  /**
   * Generate JWT token
   */
  private static generateToken(payload: Omit<JWTPayload, 'iat' | 'exp'>): string {
    return jwt.sign(payload, config.jwtSecret, {
      expiresIn: config.jwtExpiresIn,
    } as any);
  }

  /**
   * Get user by ID
   */
  static async getUserById(userId: string): Promise<User | null> {
    try {
      return await prisma.user.findUnique({
        where: { id: userId },
      });
    } catch (error) {
      logger.error({
        error: error instanceof Error ? error.message : 'Unknown error',
        userId,
      }, 'Failed to get user by ID');

      return null;
    }
  }
}
