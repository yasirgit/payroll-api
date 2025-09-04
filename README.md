# Payroll Management System API

[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0+-blue.svg)](https://www.typescriptlang.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15+-blue.svg)](https://www.postgresql.org/)
[![Redis](https://img.shields.io/badge/Redis-7+-red.svg)](https://redis.io/)
[![License](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

A comprehensive payroll management system built with Node.js, TypeScript, PostgreSQL, and Redis. Features include multi-user authentication, automated payroll calculation, payment processing via background workers, audit logging, and real-time reporting.

## 🚀 Quick Start

```bash
# Clone the repository
git clone <repository-url>
cd payroll-api

# Install dependencies
npm install

# Start infrastructure (PostgreSQL + Redis)
npm run docker:up

# Set up database
npm run db:migrate
npm run db:seed

# Start the application
npm run dev

# Visit API documentation
open http://localhost:3000/docs
```

## 📋 Table of Contents

- [Architecture](#architecture)
- [Data Model](#data-model)
- [API Endpoints](#api-endpoints)
- [Authentication](#authentication)
- [Installation](#installation)
- [Configuration](#configuration)
- [Usage](#usage)
- [Testing](#testing)
- [Deployment](#deployment)
- [Contributing](#contributing)
- [License](#license)

## 🏗️ Architecture

### System Overview

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Web Client    │    │   Mobile App    │    │   Admin Panel   │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         └───────────────────────┼───────────────────────┘
                                 │
                    ┌─────────────────────┐
                    │   Express API       │
                    │   (Node.js/TS)     │
                    └─────────────────────┘
                             │
         ┌───────────────────┼───────────────────┐
         │                   │                   │
┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐
│  PostgreSQL     │ │     Redis       │ │   BullMQ Queue  │
│  (Data Store)   │ │   (Cache)       │ │  (Job Queue)    │
└─────────────────┘ └─────────────────┘ └─────────────────┘
```

### Core Components

- **API Layer**: Express.js with TypeScript
- **Database**: PostgreSQL with Prisma ORM
- **Cache**: Redis for performance optimization
- **Queue**: BullMQ for background job processing
- **Authentication**: JWT with role-based access control
- **Validation**: Joi schemas with runtime type checking

### Design Patterns

- **Repository Pattern**: Data access abstraction
- **Service Layer**: Business logic encapsulation
- **Middleware Pattern**: Cross-cutting concerns
- **Observer Pattern**: Event-driven architecture
- **Strategy Pattern**: Payment provider abstraction

## 💾 Data Model

### Core Entities

#### User
```sql
- id: UUID (Primary Key)
- email: String (Unique)
- passwordHash: String (Encrypted)
- role: Enum (ADMIN, HR, EMPLOYEE)
- createdAt: DateTime
- updatedAt: DateTime
```

#### Employee
```sql
- id: UUID (Primary Key)
- userId: UUID (Foreign Key, Nullable)
- name: String
- baseSalary: Decimal(10,2)
- currency: String (Default: 'USD')
- taxCode: String
- createdAt: DateTime
- updatedAt: DateTime
```

#### PayrollRun
```sql
- id: UUID (Primary Key)
- periodStart: Date
- periodEnd: Date
- status: Enum (PENDING, PROCESSING, COMPLETED, FAILED)
- description: String (Nullable)
- createdAt: DateTime
- updatedAt: DateTime
```

#### Payslip
```sql
- id: UUID (Primary Key)
- payrollRunId: UUID (Foreign Key)
- employeeId: UUID (Foreign Key)
- gross: Decimal(10,2)
- tax: Decimal(10,2)
- deductions: Decimal(10,2)
- net: Decimal(10,2)
- createdAt: DateTime
- updatedAt: DateTime
```

#### Payment
```sql
- id: UUID (Primary Key)
- payslipId: UUID (Foreign Key)
- status: Enum (PENDING, PROCESSING, COMPLETED, FAILED, CANCELLED)
- amount: Decimal(10,2)
- providerRef: String (Nullable)
- errorMessage: String (Nullable)
- attemptedAt: DateTime
- completedAt: DateTime (Nullable)
```

### Relationships

```
User (1) ──── (0..1) Employee
Employee (1) ──── (0..*) Payslip
Employee (1) ──── (0..*) BankAccount
PayrollRun (1) ──── (0..*) Payslip
Payslip (1) ──── (0..*) Payment
User (1) ──── (0..*) AuditLog
```

## 🔗 API Endpoints

### Authentication
- `POST /auth/register` - Register new user
- `POST /auth/login` - User login
- `POST /auth/logout` - User logout
- `GET /auth/me` - Get current user profile
- `POST /auth/refresh` - Refresh JWT token

### Payroll Management
- `GET /payroll-runs` - List payroll runs with pagination
- `POST /payroll-runs` - Create new payroll run
- `GET /payroll-runs/:id` - Get payroll run details
- `PUT /payroll-runs/:id/status` - Update payroll run status
- `DELETE /payroll-runs/:id` - Delete payroll run

### Employee Management
- `GET /employees` - List employees
- `GET /employees/:id` - Get employee details
- `POST /employees` - Create employee
- `PUT /employees/:id` - Update employee
- `DELETE /employees/:id` - Delete employee

### Payment Processing
- `GET /payments` - List payments
- `GET /payments/:id` - Get payment details
- `PUT /payments/:id` - Update payment status
- `POST /payments/process` - Process payments for payroll run

### Reporting
- `GET /reports/payroll-summary` - Payroll summary report
- `GET /reports/employee-payroll` - Employee payroll history
- `GET /reports/payment-status` - Payment processing status

### Audit
- `GET /audit/logs` - Audit log entries
- `GET /audit/logs/:entity/:entityId` - Entity-specific audit logs

## 🔐 Authentication

The API uses JWT (JSON Web Tokens) for authentication with role-based access control:

### User Roles
- **ADMIN**: Full system access
- **HR**: Employee and payroll management
- **EMPLOYEE**: Limited access to own data

### Authentication Flow
```mermaid
sequenceDiagram
    participant Client
    participant API
    participant DB

    Client->>API: POST /auth/login
    API->>DB: Validate credentials
    DB-->>API: User data
    API-->>Client: JWT token

    Client->>API: GET /protected-resource
    API->>API: Validate JWT
    API-->>Client: Protected data
```

### Authorization Headers
```bash
Authorization: Bearer <jwt_token>
```

## 📦 Installation

### Prerequisites

- Node.js 18+
- Docker and Docker Compose
- PostgreSQL 15+
- Redis 7+

### Local Development Setup

1. **Clone and Install**
```bash
git clone <repository-url>
cd payroll-api
npm install
```

2. **Environment Configuration**
```bash
cp env.example .env
# Edit .env with your configuration
```

3. **Start Infrastructure**
```bash
npm run docker:up
```

4. **Database Setup**
```bash
npm run db:migrate
npm run db:seed
```

5. **Start Development Server**
```bash
npm run dev
```

## ⚙️ Configuration

### Environment Variables

| Variable | Description | Default | Required |
|----------|-------------|---------|----------|
| `NODE_ENV` | Environment mode | `development` | No |
| `PORT` | Server port | `3000` | No |
| `JWT_SECRET` | JWT signing secret | - | Yes |
| `DATABASE_URL` | PostgreSQL connection string | - | Yes |
| `REDIS_HOST` | Redis host | `localhost` | No |
| `REDIS_PORT` | Redis port | `6379` | No |
| `REDIS_PASSWORD` | Redis password | - | No |
| `CORS_ORIGIN` | CORS allowed origins | `*` | No |
| `LOG_LEVEL` | Logging level | `info` | No |

### Sample .env File

```env
# Application
NODE_ENV=development
PORT=3000
JWT_SECRET=your-super-secret-jwt-key-here

# Database
DATABASE_URL=postgresql://payroll_user:payroll_password@localhost:5432/payroll_db?schema=public

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=

# External Services
CORS_ORIGIN=http://localhost:3000,http://localhost:3001
LOG_LEVEL=info
```

## 🚀 Usage

### Basic Usage Examples

#### 1. Register a New User
```bash
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "john.doe@company.com",
    "password": "SecurePass123!",
    "role": "EMPLOYEE"
  }'
```

#### 2. Login and Get Token
```bash
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "john.doe@company.com",
    "password": "SecurePass123!"
  }'
```

#### 3. Create a Payroll Run
```bash
curl -X POST http://localhost:3000/payroll-runs \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "periodStart": "2024-01-01",
    "periodEnd": "2024-01-31",
    "description": "January 2024 Payroll"
  }'
```

#### 4. Get Payroll Summary Report
```bash
curl -X GET "http://localhost:3000/reports/payroll-summary?periodStart=2024-01-01&periodEnd=2024-01-31" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Advanced Usage

#### Process Payments for Payroll Run
```bash
curl -X POST http://localhost:3000/payments/process \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "payrollRunId": "550e8400-e29b-41d4-a716-446655440002"
  }'
```

#### Get Audit Logs
```bash
curl -X GET "http://localhost:3000/audit/logs?entity=PayrollRun&limit=50" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

## 🧪 Testing

### Test Setup

```bash
# Run all tests
npm run test:all

# Run unit tests only
npm run test:unit

# Run integration tests only
npm run test:integration

# Run load tests only
npm run test:load

# Run tests with coverage
npm run test:coverage
```

### Test Coverage

The application maintains >70% test coverage across all services:

- **Unit Tests**: Pure function testing, RBAC guards, input validation
- **Integration Tests**: Auth flow, payroll transactions, payment workers
- **Load Tests**: Concurrent request handling, performance validation

### Test Database

Tests use a separate PostgreSQL database to avoid affecting production data:

```bash
# Start test database
npm run test:db:up

# Stop test database
npm run test:db:down
```

## 🚀 Deployment

### Docker Deployment

1. **Build the Application**
```bash
docker build -t payroll-api .
```

2. **Run with Docker Compose**
```bash
docker-compose up -d
```

3. **Scale the Application**
```bash
docker-compose up -d --scale app=3
```

### Production Considerations

- **Environment Variables**: Use production-grade secrets management
- **Database**: Configure connection pooling and read replicas
- **Redis**: Set up Redis cluster for high availability
- **Monitoring**: Implement application monitoring and alerting
- **Backups**: Regular database backups and recovery procedures

### Performance Optimization

- **Caching Strategy**: Redis caching for frequently accessed data
- **Database Indexes**: Optimized indexes for query performance
- **Connection Pooling**: Database connection pooling
- **Rate Limiting**: API rate limiting for security and performance

## 🛠️ Development

### Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start development server with hot reload |
| `npm run build` | Build production bundle |
| `npm run start` | Start production server |
| `npm run test` | Run all tests |
| `npm run test:unit` | Run unit tests only |
| `npm run test:integration` | Run integration tests only |
| `npm run test:load` | Run load tests only |
| `npm run test:all` | Run complete test suite |
| `npm run lint` | Run ESLint |
| `npm run lint:fix` | Fix ESLint issues |
| `npm run format` | Format code with Prettier |
| `npm run type-check` | Run TypeScript type checking |
| `npm run db:migrate` | Run database migrations |
| `npm run db:seed` | Seed database with test data |
| `npm run db:studio` | Open Prisma Studio |

### Code Structure

```
src/
├── app.ts                 # Application entry point
├── server.ts              # Server configuration
├── common/                # Shared utilities
│   ├── config/           # Configuration management
│   ├── database/         # Database connection
│   ├── logger/           # Logging utilities
│   ├── cache/            # Redis cache
│   ├── middleware/       # Express middleware
│   └── utils/            # Utility functions
├── auth/                  # Authentication module
├── payroll/               # Payroll management
├── payments/              # Payment processing
├── employees/             # Employee management
├── reports/               # Reporting module
├── test/                  # Test utilities
└── workers/               # Background workers
```

### Design Trade-offs

#### 1. **Database Choice: PostgreSQL vs MongoDB**
- **PostgreSQL Chosen**: ACID compliance, complex relationships, SQL ecosystem
- **Trade-off**: Less flexible schema vs better data consistency and performance

#### 2. **Authentication: JWT vs Session-based**
- **JWT Chosen**: Stateless, scalable, mobile-friendly
- **Trade-off**: Token invalidation complexity vs simpler server-side management

#### 3. **Queue System: BullMQ vs Direct Processing**
- **BullMQ Chosen**: Asynchronous processing, retry mechanisms, monitoring
- **Trade-off**: Additional complexity vs simpler synchronous processing

#### 4. **Architecture: Monolith vs Microservices**
- **Monolith Chosen**: Simpler deployment, easier testing, faster development
- **Trade-off**: Scaling limitations vs service isolation and independent deployment

#### 5. **Caching Strategy: Redis vs In-memory**
- **Redis Chosen**: Persistence, clustering support, shared cache
- **Trade-off**: Network overhead vs faster local cache

## 🤝 Contributing

### Development Workflow

1. **Fork the Repository**
2. **Create Feature Branch**: `git checkout -b feature/amazing-feature`
3. **Make Changes**: Follow the established code style
4. **Add Tests**: Ensure comprehensive test coverage
5. **Run Tests**: `npm run test:all`
6. **Update Documentation**: Keep README and docs current
7. **Submit Pull Request**: Provide clear description of changes

### Code Standards

- **TypeScript**: Strict type checking enabled
- **ESLint**: Airbnb configuration with TypeScript support
- **Prettier**: Consistent code formatting
- **Conventional Commits**: Structured commit messages

### Testing Guidelines

- **Unit Tests**: Test pure functions and business logic
- **Integration Tests**: Test API endpoints and database interactions
- **Coverage**: Maintain >70% coverage for services
- **Performance**: Include load testing for critical paths

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 📞 Support

For support and questions:

- **Documentation**: [API Docs](http://localhost:3000/docs)
- **Issues**: [GitHub Issues](https://github.com/your-org/payroll-api/issues)
- **Discussions**: [GitHub Discussions](https://github.com/your-org/payroll-api/discussions)

## 🎯 Demo Script

See [DEMO.md](./DEMO.md) for a complete walkthrough of the system functionality.

---

**Happy coding! 🚀**