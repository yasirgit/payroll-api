import { config } from '../common/config';
import { prisma } from '../common/database';
import { redis } from '../common/cache/redis';

// Set test environment
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';
process.env.DATABASE_HOST = 'localhost';
process.env.DATABASE_PORT = '5433';
process.env.DATABASE_NAME = 'payroll_test';
process.env.DATABASE_USER = 'test_user';
process.env.DATABASE_PASSWORD = 'test_password';
process.env.DATABASE_URL = 'postgresql://test_user:test_password@localhost:5433/payroll_test?schema=public';
process.env.REDIS_HOST = 'localhost';
process.env.REDIS_PORT = '6380';

// Global test timeout
jest.setTimeout(30000);

// Mock console methods in tests to reduce noise
global.console = {
  ...console,
  log: jest.fn(),
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
};

// Global test setup and teardown
beforeAll(async () => {
  // Wait for database connection
  await prisma.$connect();
  await redis.connect();
});

afterAll(async () => {
  // Clean up database and close connections
  await prisma.$disconnect();
  await redis.quit();
});

// Clean database before each test
beforeEach(async () => {
  // Clean up in reverse order of dependencies
  await prisma.payment.deleteMany();
  await prisma.payslip.deleteMany();
  await prisma.payrollRun.deleteMany();
  await prisma.employee.deleteMany();
  await prisma.user.deleteMany();
  await prisma.bankAccount.deleteMany();
  
  // Clear Redis cache
  await redis.flushall();
});
