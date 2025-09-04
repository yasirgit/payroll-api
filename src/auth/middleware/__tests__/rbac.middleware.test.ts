import { Request, Response, NextFunction } from 'express';
import { UserRole } from '@prisma/client';
import { requireRole, requireAdmin, requireHR, requireEmployee, requireSelfOrAdmin } from '../rbac.middleware';
import { AuthenticatedRequest } from '../../types';

// Mock logger
jest.mock('../../../common/logger', () => ({
  logger: {
    warn: jest.fn(),
    debug: jest.fn(),
    error: jest.fn(),
  },
}));

describe('RBAC Middleware', () => {
  let mockReq: Partial<AuthenticatedRequest>;
  let mockRes: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    mockReq = {
      requestId: 'test-request-id',
      user: {
        id: 'user-123',
        email: 'test@example.com',
        role: UserRole.EMPLOYEE,
      },
    };
    mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    mockNext = jest.fn();
  });

  describe('requireRole', () => {
    it('should allow access for single allowed role', () => {
      const middleware = requireRole(UserRole.EMPLOYEE);
      middleware(mockReq as AuthenticatedRequest, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should allow access for multiple allowed roles', () => {
      const middleware = requireRole([UserRole.HR, UserRole.ADMIN]);
      mockReq.user!.role = UserRole.HR;
      middleware(mockReq as AuthenticatedRequest, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should deny access for disallowed role', () => {
      const middleware = requireRole(UserRole.ADMIN);
      middleware(mockReq as AuthenticatedRequest, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        error: 'Insufficient permissions',
        message: 'Access denied. Required role(s): ADMIN',
        timestamp: expect.any(String),
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should deny access when user is not authenticated', () => {
      mockReq.user = undefined;
      const middleware = requireRole(UserRole.EMPLOYEE);
      middleware(mockReq as AuthenticatedRequest, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        error: 'Authentication required',
        timestamp: expect.any(String),
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should handle middleware errors gracefully', () => {
      const middleware = requireRole(UserRole.EMPLOYEE);
      // Simulate error by making user property throw
      Object.defineProperty(mockReq, 'user', {
        get() {
          throw new Error('Test error');
        },
      });

      middleware(mockReq as AuthenticatedRequest, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(500);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        error: 'Authorization check failed',
        timestamp: expect.any(String),
      });
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('requireAdmin', () => {
    it('should allow access for admin role', () => {
      mockReq.user!.role = UserRole.ADMIN;
      requireAdmin(mockReq as AuthenticatedRequest, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should deny access for non-admin role', () => {
      requireAdmin(mockReq as AuthenticatedRequest, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('requireHR', () => {
    it('should allow access for HR role', () => {
      mockReq.user!.role = UserRole.HR;
      requireHR(mockReq as AuthenticatedRequest, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should allow access for admin role', () => {
      mockReq.user!.role = UserRole.ADMIN;
      requireHR(mockReq as AuthenticatedRequest, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should deny access for employee role', () => {
      requireHR(mockReq as AuthenticatedRequest, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('requireEmployee', () => {
    it('should allow access for employee role', () => {
      requireEmployee(mockReq as AuthenticatedRequest, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should allow access for HR role', () => {
      mockReq.user!.role = UserRole.HR;
      requireEmployee(mockReq as AuthenticatedRequest, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should allow access for admin role', () => {
      mockReq.user!.role = UserRole.ADMIN;
      requireEmployee(mockReq as AuthenticatedRequest, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });
  });

  describe('requireSelfOrAdmin', () => {
    it('should allow admin to access any user data', () => {
      mockReq.user!.role = UserRole.ADMIN;
      mockReq.params = { userId: 'other-user-123' };
      requireSelfOrAdmin(mockReq as AuthenticatedRequest, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should allow user to access their own data via userId param', () => {
      mockReq.params = { userId: 'user-123' };
      requireSelfOrAdmin(mockReq as AuthenticatedRequest, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should allow user to access their own data via id param', () => {
      mockReq.params = { id: 'user-123' };
      requireSelfOrAdmin(mockReq as AuthenticatedRequest, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should deny user access to other user data', () => {
      mockReq.params = { userId: 'other-user-123' };
      requireSelfOrAdmin(mockReq as AuthenticatedRequest, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        error: 'Access denied',
        message: 'You can only access your own data',
        timestamp: expect.any(String),
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should deny access when user is not authenticated', () => {
      mockReq.user = undefined;
      mockReq.params = { userId: 'user-123' };
      requireSelfOrAdmin(mockReq as AuthenticatedRequest, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        error: 'Authentication required',
        timestamp: expect.any(String),
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should handle missing target user ID', () => {
      mockReq.params = {};
      requireSelfOrAdmin(mockReq as AuthenticatedRequest, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should handle middleware errors gracefully', () => {
      // Simulate error by making user property throw
      Object.defineProperty(mockReq, 'user', {
        get() {
          throw new Error('Test error');
        },
      });

      requireSelfOrAdmin(mockReq as AuthenticatedRequest, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(500);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        error: 'Authorization check failed',
        timestamp: expect.any(String),
      });
      expect(mockNext).not.toHaveBeenCalled();
    });
  });
});
