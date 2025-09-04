import swaggerJsdoc from 'swagger-jsdoc';
import { config } from '../config';

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Payroll Management System API',
      version: '1.0.0',
      description: `
# Payroll Management System API

A comprehensive payroll management system with the following features:

## Key Features
- **Multi-user authentication** with role-based access control
- **Payroll calculation** with tax computation and deductions
- **Payment processing** via background workers
- **Audit logging** for compliance and tracking
- **Real-time reporting** with caching
- **Bank account management** with encryption

## Architecture
- **Backend**: Node.js + TypeScript + Express
- **Database**: PostgreSQL with Prisma ORM
- **Cache**: Redis for performance optimization
- **Queue**: BullMQ for background job processing
- **Authentication**: JWT with role-based permissions
- **Validation**: Joi schemas with Zod for runtime safety

## Data Model
- Users with role-based permissions (ADMIN, HR, EMPLOYEE)
- Employees with salary and tax information
- Payroll runs with calculated payslips
- Payment processing with worker queue
- Audit logs for compliance tracking
- Bank accounts with encrypted storage

## Security
- JWT authentication with expiration
- Role-based access control (RBAC)
- Rate limiting and request validation
- Input sanitization and SQL injection prevention
- Encrypted sensitive data storage
      `,
      contact: {
        name: 'API Support',
        email: 'support@payroll.com',
      },
      license: {
        name: 'MIT',
        url: 'https://opensource.org/licenses/MIT',
      },
    },
    servers: [
      {
        url: `http://localhost:${config.port}`,
        description: 'Development server',
      },
      {
        url: `http://localhost:3000`,
        description: 'Production server',
      },
    ],
    tags: [
      {
        name: 'Authentication',
        description: 'User authentication and authorization endpoints',
      },
      {
        name: 'Payroll',
        description: 'Payroll run management and calculation',
      },
      {
        name: 'Payments',
        description: 'Payment processing and status tracking',
      },
      {
        name: 'Employees',
        description: 'Employee management endpoints',
      },
      {
        name: 'Reports',
        description: 'Reporting and analytics endpoints',
      },
      {
        name: 'Audit',
        description: 'Audit logging and compliance',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'JWT token obtained from /auth/login endpoint',
        },
      },
      schemas: {
        // Common Response Schemas
        Error: {
          type: 'object',
          required: ['success', 'error'],
          properties: {
            success: {
              type: 'boolean',
              example: false,
            },
            error: {
              type: 'string',
              example: 'Error message describing what went wrong',
            },
            message: {
              type: 'string',
              example: 'Additional context about the error',
            },
            timestamp: {
              type: 'string',
              format: 'date-time',
              example: '2024-01-15T10:30:00.000Z',
            },
          },
        },
        Success: {
          type: 'object',
          required: ['success'],
          properties: {
            success: {
              type: 'boolean',
              example: true,
            },
            data: {
              type: 'object',
              description: 'Response data (varies by endpoint)',
            },
            message: {
              type: 'string',
              example: 'Operation completed successfully',
            },
            timestamp: {
              type: 'string',
              format: 'date-time',
              example: '2024-01-15T10:30:00.000Z',
            },
          },
        },

        // Pagination Schema
        PaginationMeta: {
          type: 'object',
          properties: {
            page: {
              type: 'integer',
              minimum: 1,
              example: 1,
            },
            limit: {
              type: 'integer',
              minimum: 1,
              maximum: 100,
              example: 10,
            },
            total: {
              type: 'integer',
              minimum: 0,
              example: 150,
            },
            totalPages: {
              type: 'integer',
              minimum: 1,
              example: 15,
            },
          },
        },

        // User Schemas
        User: {
          type: 'object',
          required: ['id', 'email', 'role'],
          properties: {
            id: {
              type: 'string',
              format: 'uuid',
              example: '550e8400-e29b-41d4-a716-446655440000',
            },
            email: {
              type: 'string',
              format: 'email',
              example: 'john.doe@company.com',
            },
            role: {
              type: 'string',
              enum: ['ADMIN', 'HR', 'EMPLOYEE'],
              example: 'EMPLOYEE',
            },
            createdAt: {
              type: 'string',
              format: 'date-time',
              example: '2024-01-15T10:30:00.000Z',
            },
            updatedAt: {
              type: 'string',
              format: 'date-time',
              example: '2024-01-15T10:30:00.000Z',
            },
          },
        },
        UserWithProfile: {
          allOf: [
            { $ref: '#/components/schemas/User' },
            {
              type: 'object',
              properties: {
                employee: {
                  $ref: '#/components/schemas/Employee',
                },
              },
            },
          ],
        },

        // Employee Schemas
        Employee: {
          type: 'object',
          required: ['id', 'name', 'baseSalary', 'currency', 'taxCode'],
          properties: {
            id: {
              type: 'string',
              format: 'uuid',
              example: '550e8400-e29b-41d4-a716-446655440001',
            },
            userId: {
              type: 'string',
              format: 'uuid',
              nullable: true,
              example: '550e8400-e29b-41d4-a716-446655440000',
            },
            name: {
              type: 'string',
              example: 'John Doe',
            },
            baseSalary: {
              type: 'number',
              format: 'decimal',
              minimum: 0,
              example: 5000.00,
            },
            currency: {
              type: 'string',
              default: 'USD',
              example: 'USD',
            },
            taxCode: {
              type: 'string',
              enum: ['SINGLE', 'MARRIED_JOINT', 'MARRIED_SEPARATE', 'HEAD_OF_HOUSEHOLD'],
              example: 'SINGLE',
            },
            createdAt: {
              type: 'string',
              format: 'date-time',
              example: '2024-01-15T10:30:00.000Z',
            },
            updatedAt: {
              type: 'string',
              format: 'date-time',
              example: '2024-01-15T10:30:00.000Z',
            },
          },
        },

        // Payroll Schemas
        PayrollRun: {
          type: 'object',
          required: ['id', 'periodStart', 'periodEnd', 'status'],
          properties: {
            id: {
              type: 'string',
              format: 'uuid',
              example: '550e8400-e29b-41d4-a716-446655440002',
            },
            periodStart: {
              type: 'string',
              format: 'date',
              example: '2024-01-01',
            },
            periodEnd: {
              type: 'string',
              format: 'date',
              example: '2024-01-31',
            },
            status: {
              type: 'string',
              enum: ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'],
              example: 'COMPLETED',
            },
            description: {
              type: 'string',
              nullable: true,
              example: 'January 2024 Payroll',
            },
            totalGross: {
              type: 'number',
              format: 'decimal',
              example: 25000.00,
            },
            totalTax: {
              type: 'number',
              format: 'decimal',
              example: 5000.00,
            },
            totalDeductions: {
              type: 'number',
              format: 'decimal',
              example: 2500.00,
            },
            totalNet: {
              type: 'number',
              format: 'decimal',
              example: 17500.00,
            },
            employeeCount: {
              type: 'integer',
              minimum: 0,
              example: 5,
            },
            createdAt: {
              type: 'string',
              format: 'date-time',
              example: '2024-01-15T10:30:00.000Z',
            },
            updatedAt: {
              type: 'string',
              format: 'date-time',
              example: '2024-01-15T10:30:00.000Z',
            },
          },
        },
        Payslip: {
          type: 'object',
          required: ['id', 'employeeId', 'gross', 'tax', 'deductions', 'net'],
          properties: {
            id: {
              type: 'string',
              format: 'uuid',
              example: '550e8400-e29b-41d4-a716-446655440003',
            },
            payrollRunId: {
              type: 'string',
              format: 'uuid',
              example: '550e8400-e29b-41d4-a716-446655440002',
            },
            employeeId: {
              type: 'string',
              format: 'uuid',
              example: '550e8400-e29b-41d4-a716-446655440001',
            },
            gross: {
              type: 'number',
              format: 'decimal',
              example: 5000.00,
            },
            tax: {
              type: 'number',
              format: 'decimal',
              example: 1000.00,
            },
            deductions: {
              type: 'number',
              format: 'decimal',
              example: 500.00,
            },
            net: {
              type: 'number',
              format: 'decimal',
              example: 3500.00,
            },
            employee: {
              $ref: '#/components/schemas/Employee',
            },
          },
        },

        // Payment Schemas
        Payment: {
          type: 'object',
          required: ['id', 'payslipId', 'status', 'amount'],
          properties: {
            id: {
              type: 'string',
              format: 'uuid',
              example: '550e8400-e29b-41d4-a716-446655440004',
            },
            payslipId: {
              type: 'string',
              format: 'uuid',
              example: '550e8400-e29b-41d4-a716-446655440003',
            },
            status: {
              type: 'string',
              enum: ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED'],
              example: 'COMPLETED',
            },
            amount: {
              type: 'number',
              format: 'decimal',
              example: 3500.00,
            },
            providerRef: {
              type: 'string',
              nullable: true,
              example: 'PAY_1234567890_ABCDEF123456',
            },
            errorMessage: {
              type: 'string',
              nullable: true,
              example: 'Payment provider temporarily unavailable',
            },
            attemptedAt: {
              type: 'string',
              format: 'date-time',
              example: '2024-01-15T10:30:00.000Z',
            },
            completedAt: {
              type: 'string',
              format: 'date-time',
              nullable: true,
              example: '2024-01-15T10:30:05.000Z',
            },
          },
        },

        // Bank Account Schema
        BankAccount: {
          type: 'object',
          required: ['id', 'employeeId', 'ibanEncrypted', 'ibanIv', 'ibanTag', 'last4'],
          properties: {
            id: {
              type: 'string',
              format: 'uuid',
              example: '550e8400-e29b-41d4-a716-446655440005',
            },
            employeeId: {
              type: 'string',
              format: 'uuid',
              example: '550e8400-e29b-41d4-a716-446655440001',
            },
            ibanEncrypted: {
              type: 'string',
              description: 'Encrypted IBAN using AES-256-GCM',
              example: 'encrypted_iban_data_here',
            },
            ibanIv: {
              type: 'string',
              description: 'Initialization vector for encryption',
              example: 'iv_data_here',
            },
            ibanTag: {
              type: 'string',
              description: 'Authentication tag for encryption',
              example: 'tag_data_here',
            },
            last4: {
              type: 'string',
              minLength: 4,
              maxLength: 4,
              example: '1234',
            },
            createdAt: {
              type: 'string',
              format: 'date-time',
              example: '2024-01-15T10:30:00.000Z',
            },
            updatedAt: {
              type: 'string',
              format: 'date-time',
              example: '2024-01-15T10:30:00.000Z',
            },
          },
        },

        // Audit Log Schema
        AuditLog: {
          type: 'object',
          required: ['id', 'actorUserId', 'action', 'entity', 'entityId'],
          properties: {
            id: {
              type: 'string',
              format: 'uuid',
              example: '550e8400-e29b-41d4-a716-446655440006',
            },
            actorUserId: {
              type: 'string',
              format: 'uuid',
              example: '550e8400-e29b-41d4-a716-446655440000',
            },
            action: {
              type: 'string',
              example: 'CREATE_PAYROLL_RUN',
            },
            entity: {
              type: 'string',
              example: 'PayrollRun',
            },
            entityId: {
              type: 'string',
              format: 'uuid',
              example: '550e8400-e29b-41d4-a716-446655440002',
            },
            metadata: {
              type: 'object',
              nullable: true,
              example: {
                periodStart: '2024-01-01',
                periodEnd: '2024-01-31',
                employeeCount: 5,
              },
            },
            createdAt: {
              type: 'string',
              format: 'date-time',
              example: '2024-01-15T10:30:00.000Z',
            },
          },
        },

        // Report Schemas
        PayrollSummary: {
          type: 'object',
          properties: {
            period: {
              type: 'object',
              properties: {
                start: {
                  type: 'string',
                  format: 'date',
                  example: '2024-01-01',
                },
                end: {
                  type: 'string',
                  format: 'date',
                  example: '2024-01-31',
                },
              },
            },
            totals: {
              type: 'object',
              properties: {
                totalGross: {
                  type: 'number',
                  format: 'decimal',
                  example: 25000.00,
                },
                totalTax: {
                  type: 'number',
                  format: 'decimal',
                  example: 5000.00,
                },
                totalDeductions: {
                  type: 'number',
                  format: 'decimal',
                  example: 2500.00,
                },
                totalNet: {
                  type: 'number',
                  format: 'decimal',
                  example: 17500.00,
                },
                employeeCount: {
                  type: 'integer',
                  example: 5,
                },
                payrollRunCount: {
                  type: 'integer',
                  example: 1,
                },
              },
            },
            breakdown: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  employeeId: {
                    type: 'string',
                    format: 'uuid',
                    example: '550e8400-e29b-41d4-a716-446655440001',
                  },
                  employeeName: {
                    type: 'string',
                    example: 'John Doe',
                  },
                  gross: {
                    type: 'number',
                    format: 'decimal',
                    example: 5000.00,
                  },
                  tax: {
                    type: 'number',
                    format: 'decimal',
                    example: 1000.00,
                  },
                  deductions: {
                    type: 'number',
                    format: 'decimal',
                    example: 500.00,
                  },
                  net: {
                    type: 'number',
                    format: 'decimal',
                    example: 3500.00,
                  },
                },
              },
            },
          },
        },

        // Request Schemas
        RegisterRequest: {
          type: 'object',
          required: ['email', 'password'],
          properties: {
            email: {
              type: 'string',
              format: 'email',
              example: 'john.doe@company.com',
            },
            password: {
              type: 'string',
              minLength: 6,
              example: 'SecurePass123!',
            },
            role: {
              type: 'string',
              enum: ['ADMIN', 'HR', 'EMPLOYEE'],
              default: 'EMPLOYEE',
              example: 'EMPLOYEE',
            },
          },
        },
        LoginRequest: {
          type: 'object',
          required: ['email', 'password'],
          properties: {
            email: {
              type: 'string',
              format: 'email',
              example: 'john.doe@company.com',
            },
            password: {
              type: 'string',
              example: 'SecurePass123!',
            },
          },
        },
        CreatePayrollRunRequest: {
          type: 'object',
          required: ['periodStart', 'periodEnd'],
          properties: {
            periodStart: {
              type: 'string',
              format: 'date',
              example: '2024-01-01',
            },
            periodEnd: {
              type: 'string',
              format: 'date',
              example: '2024-01-31',
            },
            description: {
              type: 'string',
              example: 'January 2024 Payroll',
            },
          },
        },
        PayrollRunListQuery: {
          type: 'object',
          properties: {
            page: {
              type: 'integer',
              minimum: 1,
              default: 1,
              example: 1,
            },
            limit: {
              type: 'integer',
              minimum: 1,
              maximum: 100,
              default: 10,
              example: 10,
            },
            sortBy: {
              type: 'string',
              enum: ['periodStart', 'periodEnd', 'status', 'createdAt', 'updatedAt'],
              default: 'createdAt',
              example: 'createdAt',
            },
            sortOrder: {
              type: 'string',
              enum: ['asc', 'desc'],
              default: 'desc',
              example: 'desc',
            },
            status: {
              type: 'string',
              enum: ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'],
              example: 'COMPLETED',
            },
            periodStart: {
              type: 'string',
              format: 'date',
              example: '2024-01-01',
            },
            periodEnd: {
              type: 'string',
              format: 'date',
              example: '2024-01-31',
            },
          },
        },
        UpdatePaymentStatusRequest: {
          type: 'object',
          required: ['status'],
          properties: {
            status: {
              type: 'string',
              enum: ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED'],
              example: 'COMPLETED',
            },
            errorMessage: {
              type: 'string',
              example: 'Payment failed due to insufficient funds',
            },
          },
        },
      },
    },
    security: [
      {
        bearerAuth: [],
      },
    ],
  },
  apis: ['./src/**/*.ts'], // paths to files containing OpenAPI definitions
};

export const swaggerSpec = swaggerJsdoc(options);
