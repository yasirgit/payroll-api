# Testing Strategy for Payroll API

This document outlines the comprehensive testing strategy for the Payroll API, including unit tests, integration tests, load tests, and acceptance tests.

## Test Structure

```
src/
├── test/
│   ├── setup.ts                 # Global test setup and teardown
│   └── load/
│       └── loadTest.ts          # Load testing script
├── payroll/
│   └── services/
│       └── __tests__/
│           ├── payrollCalculation.service.test.ts      # Unit tests
│           └── payroll.service.integration.test.ts    # Integration tests
├── auth/
│   ├── __tests__/
│   │   └── auth.integration.test.ts                   # Auth integration tests
│   └── middleware/
│       └── __tests__/
│           └── rbac.middleware.test.ts                # RBAC unit tests
└── payments/
    └── workers/
        └── __tests__/
            └── paymentWorker.integration.test.ts      # Payment worker tests
```

## Test Types

### 1. Unit Tests

**Purpose**: Test individual functions and components in isolation.

**Coverage**:
- Payroll calculation logic (edge cases, tax calculations, deductions)
- RBAC middleware (role-based access control)
- Input validation functions
- Pure business logic functions

**Key Test Files**:
- `payrollCalculation.service.test.ts` - Tests payroll calculation edge cases
- `rbac.middleware.test.ts` - Tests role-based access control

**Example**:
```bash
npm run test:unit
```

### 2. Integration Tests

**Purpose**: Test the interaction between different components and external systems.

**Coverage**:
- Auth flow (registration, login, token refresh, logout)
- Payroll transaction (all-or-nothing commits, rollback on failure)
- Payments worker (state updates, retries, idempotency)
- Database operations with real data

**Key Test Files**:
- `payroll.service.integration.test.ts` - Tests payroll run creation and management
- `auth.integration.test.ts` - Tests authentication flow
- `paymentWorker.integration.test.ts` - Tests payment processing

**Example**:
```bash
npm run test:integration
```

### 3. Load Tests

**Purpose**: Test system performance under concurrent load.

**Coverage**:
- Reports endpoint (most frequently accessed)
- Payroll runs endpoint
- Employee endpoint
- Concurrent request handling

**Key Test Files**:
- `loadTest.ts` - Load testing script with concurrent requests

**Example**:
```bash
npm run test:load
```

### 4. Acceptance Tests

**Purpose**: Test the complete system from a user perspective.

**Coverage**:
- End-to-end user workflows
- API contract compliance
- Error handling and edge cases

**Example**:
```bash
npm run test:all
```

## Test Database Setup

### Test Database Configuration

The test suite uses a separate PostgreSQL database to avoid affecting production data:

- **Database**: `payroll_test`
- **User**: `test_user`
- **Password**: `test_password`
- **Port**: `5433` (to avoid conflicts with production)

### Docker Compose for Testing

```yaml
# docker-compose.test.yml
services:
  postgres-test:
    image: postgres:15-alpine
    environment:
      - POSTGRES_DB=payroll_test
      - POSTGRES_USER=test_user
      - POSTGRES_PASSWORD=test_password
    ports:
      - "5433:5432"
    # ... other configuration
```

### Test Database Initialization

The test database is automatically initialized with:
- Clean schema (same as production)
- Test data seeding
- Proper indexes for performance
- Cleanup functions

## Running Tests

### Prerequisites

1. **Docker and Docker Compose**: Required for test database
2. **Node.js**: Version 18 or higher
3. **npm**: For package management

### Quick Start

```bash
# Run all tests (recommended)
npm run test:all

# Or run individual test suites
npm run test:unit
npm run test:integration
npm run test:load
```

### Manual Test Setup

```bash
# 1. Start test database
npm run test:db:up

# 2. Run database migrations
npm run db:migrate:deploy

# 3. Seed test data
npm run db:seed

# 4. Run tests
npm run test

# 5. Clean up
npm run test:db:down
```

### Test Scripts

| Script | Description |
|--------|-------------|
| `npm run test` | Run all tests |
| `npm run test:unit` | Run unit tests only |
| `npm run test:integration` | Run integration tests only |
| `npm run test:load` | Run load tests only |
| `npm run test:all` | Run complete test suite with setup |
| `npm run test:watch` | Run tests in watch mode |
| `npm run test:coverage` | Run tests with coverage report |
| `npm run test:load:script` | Run load test script directly |

## Test Coverage

### Coverage Requirements

- **Services**: >70% coverage required
- **Controllers**: >60% coverage required
- **Middleware**: >80% coverage required
- **Utilities**: >90% coverage required

### Coverage Reports

Coverage reports are generated in multiple formats:
- **HTML**: `coverage/lcov-report/index.html`
- **LCOV**: `coverage/lcov.info`
- **Text**: Console output

### Viewing Coverage

```bash
# Generate coverage report
npm run test:coverage

# Open HTML report
open coverage/lcov-report/index.html
```

## Test Data Management

### Test Data Seeding

Test data is automatically seeded before each test run:

```typescript
// Example test data
const testUser = {
  email: 'test@example.com',
  password: 'hashedpassword',
  role: 'HR',
  isActive: true
};
```

### Data Cleanup

Each test cleans up its data to ensure isolation:

```typescript
beforeEach(async () => {
  // Clean up in reverse order of dependencies
  await prisma.payment.deleteMany();
  await prisma.payslip.deleteMany();
  await prisma.payrollRun.deleteMany();
  await prisma.employee.deleteMany();
  await prisma.user.deleteMany();
  await prisma.bankAccount.deleteMany();
});
```

## Test Environment Configuration

### Environment Variables

```bash
# Test environment variables
NODE_ENV=test
JWT_SECRET=test-secret
DATABASE_HOST=localhost
DATABASE_PORT=5433
DATABASE_NAME=payroll_test
DATABASE_USER=test_user
DATABASE_PASSWORD=test_password
REDIS_HOST=localhost
REDIS_PORT=6380
```

### Jest Configuration

```javascript
// jest.config.js
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  setupFilesAfterEnv: ['<rootDir>/src/test/setup.ts'],
  coverageThreshold: {
    global: {
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80,
    },
  },
  // ... other configuration
};
```

## Best Practices

### Test Organization

1. **Group related tests**: Use `describe` blocks for logical grouping
2. **Clear test names**: Use descriptive test names that explain the scenario
3. **Arrange-Act-Assert**: Structure tests with clear setup, execution, and verification
4. **One assertion per test**: Focus each test on a single behavior

### Test Data

1. **Use factories**: Create test data using factory functions
2. **Clean up**: Always clean up test data after each test
3. **Isolation**: Ensure tests don't depend on each other
4. **Realistic data**: Use realistic test data that matches production

### Error Testing

1. **Test error cases**: Include tests for error scenarios
2. **Edge cases**: Test boundary conditions and edge cases
3. **Validation**: Test input validation thoroughly
4. **Error messages**: Verify error messages are helpful

### Performance Testing

1. **Load testing**: Test system under concurrent load
2. **Response times**: Monitor and assert response time limits
3. **Resource usage**: Monitor memory and CPU usage
4. **Scalability**: Test system behavior under increasing load

## Troubleshooting

### Common Issues

1. **Database connection errors**: Ensure test database is running
2. **Port conflicts**: Check if ports 5433 and 6380 are available
3. **Test timeouts**: Increase timeout for slow tests
4. **Memory issues**: Clean up test data properly

### Debug Mode

```bash
# Run tests with debug output
DEBUG=* npm run test

# Run specific test with debug
npm run test -- --testNamePattern="specific test"
```

### Test Logs

Test logs are available in:
- Console output during test execution
- Jest test results
- Coverage reports
- Load test results

## Continuous Integration

### CI/CD Pipeline

The test suite is designed to run in CI/CD pipelines:

1. **Setup**: Install dependencies and start test database
2. **Test**: Run all test suites
3. **Coverage**: Generate and upload coverage reports
4. **Cleanup**: Clean up test resources

### GitHub Actions Example

```yaml
name: Tests
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - uses: actions/setup-node@v2
        with:
          node-version: '18'
      - run: npm ci
      - run: npm run test:all
```

## Monitoring and Metrics

### Test Metrics

- **Test execution time**: Monitor test suite performance
- **Coverage percentage**: Track code coverage over time
- **Flaky tests**: Identify and fix unstable tests
- **Test failures**: Monitor test failure rates

### Performance Benchmarks

- **Unit tests**: < 5 seconds
- **Integration tests**: < 30 seconds
- **Load tests**: < 60 seconds
- **Full test suite**: < 2 minutes

## Conclusion

This testing strategy ensures the Payroll API is robust, reliable, and maintainable. The comprehensive test suite covers all critical functionality and provides confidence in the system's behavior under various conditions.

For questions or issues with testing, please refer to the test files or contact the development team.
