# Payroll API Demo Script

This demo script provides a complete walkthrough of the Payroll Management System, demonstrating all major features from user registration to payment processing and reporting.

## 🎬 Demo Overview

We'll demonstrate:
1. **User Management**: Registration, authentication, role-based access
2. **Employee Management**: Creating and managing employee records
3. **Payroll Processing**: Creating payroll runs and calculating payslips
4. **Payment Processing**: Dispatching payments via background workers
5. **Reporting**: Generating payroll summaries and audit logs
6. **Real-time Monitoring**: Checking payment status and system health

## 📋 Prerequisites

- Node.js 18+
- Docker and Docker Compose
- API running on http://localhost:3000
- Database and Redis containers running

## 🚀 Quick Setup

```bash
# Start all services
docker-compose up -d

# Install dependencies and setup
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

## 🎭 Demo Script

### Scene 1: User Registration and Authentication

**Narrator**: "Welcome to our Payroll Management System demo. Let's start by creating some users with different roles."

```bash
# 1. Register an Admin user
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@company.com",
    "password": "AdminPass123!",
    "role": "ADMIN"
  }'

# Response:
# {
#   "success": true,
#   "data": {
#     "user": {
#       "id": "admin-user-id",
#       "email": "admin@company.com",
#       "role": "ADMIN"
#     },
#     "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
#   }
# }

# 2. Register an HR user
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "hr@company.com",
    "password": "HrPass123!",
    "role": "HR"
  }'

# 3. Register an Employee
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "john.doe@company.com",
    "password": "EmployeePass123!",
    "role": "EMPLOYEE"
  }'

# 4. Login as Admin to get token for subsequent requests
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@company.com",
    "password": "AdminPass123!"
  }'

# Store the token for use in subsequent requests
# TOKEN="your_jwt_token_here"
```

**Narrator**: "Great! We've created users with different roles. Now let's create some employee records with varying salaries and tax codes."

### Scene 2: Employee Management

```bash
# 1. Create employee records (Admin/HR only)
curl -X POST http://localhost:3000/employees \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "John Doe",
    "baseSalary": 5500.00,
    "currency": "USD",
    "taxCode": "SINGLE"
  }'

# 2. Create more employees with different tax codes
curl -X POST http://localhost:3000/employees \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Jane Smith",
    "baseSalary": 6200.00,
    "currency": "USD",
    "taxCode": "MARRIED_JOINT"
  }'

curl -X POST http://localhost:3000/employees \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Bob Johnson",
    "baseSalary": 4800.00,
    "currency": "USD",
    "taxCode": "HEAD_OF_HOUSEHOLD"
  }'

curl -X POST http://localhost:3000/employees \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Alice Brown",
    "baseSalary": 5800.00,
    "currency": "USD",
    "taxCode": "MARRIED_SEPARATE"
  }'

# 3. List all employees
curl -X GET http://localhost:3000/employees \
  -H "Authorization: Bearer $TOKEN"

# Response shows all employees with their details
```

**Narrator**: "Now we have a team of employees with different salary levels and tax codes. Let's create a payroll run for January 2024."

### Scene 3: Payroll Run Creation

```bash
# 1. Create a payroll run for January 2024
curl -X POST http://localhost:3000/payroll-runs \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "periodStart": "2024-01-01",
    "periodEnd": "2024-01-31",
    "description": "January 2024 Monthly Payroll"
  }'

# Response:
# {
#   "success": true,
#   "data": {
#     "id": "payroll-run-id",
#     "periodStart": "2024-01-01",
#     "periodEnd": "2024-01-31",
#     "status": "COMPLETED",
#     "employeeCount": 4,
#     "totalGross": 22300.00,
#     "totalTax": 4460.00,
#     "totalDeductions": 1115.00,
#     "totalNet": 16725.00
#   }
# }

# 2. Get detailed payroll run information
curl -X GET http://localhost:3000/payroll-runs/payroll-run-id \
  -H "Authorization: Bearer $TOKEN"

# This shows individual payslips for each employee
```

**Narrator**: "Excellent! The payroll run was processed successfully with automatic tax calculations and deductions. Each employee has a payslip with their individual breakdown. Now let's process the payments."

### Scene 4: Payment Processing

```bash
# 1. Check payment status for the payroll run
curl -X GET "http://localhost:3000/payments?payrollRunId=payroll-run-id" \
  -H "Authorization: Bearer $TOKEN"

# Initially shows pending payments

# 2. Process payments (this triggers background workers)
curl -X POST http://localhost:3000/payments/process \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "payrollRunId": "payroll-run-id"
  }'

# 3. Monitor payment status (check multiple times)
curl -X GET "http://localhost:3000/payments?payrollRunId=payroll-run-id" \
  -H "Authorization: Bearer $TOKEN"

# Response shows payments progressing through states:
# PENDING -> PROCESSING -> COMPLETED/FAILED
```

**Narrator**: "The payment processing is handled asynchronously by background workers. This ensures the API remains responsive while payments are processed in the background. Let's check the real-time status."

### Scene 5: Real-time Monitoring

```bash
# 1. Check payment processing status
curl -X GET "http://localhost:3000/payments?status=PROCESSING" \
  -H "Authorization: Bearer $TOKEN"

# 2. Get completed payments
curl -X GET "http://localhost:3000/payments?status=COMPLETED" \
  -H "Authorization: Bearer $TOKEN"

# Response shows successful payments with provider references

# 3. Check for any failed payments
curl -X GET "http://localhost:3000/payments?status=FAILED" \
  -H "Authorization: Bearer $TOKEN"

# Shows failed payments with error messages
```

### Scene 6: Reporting and Analytics

```bash
# 1. Get payroll summary report
curl -X GET "http://localhost:3000/reports/payroll-summary?periodStart=2024-01-01&periodEnd=2024-01-31" \
  -H "Authorization: Bearer $TOKEN"

# Response:
# {
#   "success": true,
#   "data": {
#     "period": {
#       "start": "2024-01-01",
#       "end": "2024-01-31"
#     },
#     "totals": {
#       "totalGross": 22300.00,
#       "totalTax": 4460.00,
#       "totalDeductions": 1115.00,
#       "totalNet": 16725.00,
#       "employeeCount": 4,
#       "payrollRunCount": 1
#     },
#     "breakdown": [
#       {
#         "employeeId": "emp-1",
#         "employeeName": "John Doe",
#         "gross": 5500.00,
#         "tax": 1100.00,
#         "deductions": 275.00,
#         "net": 4125.00
#       },
#       // ... other employees
#     ]
#   }
# }

# 2. Get employee-specific payroll history
curl -X GET "http://localhost:3000/reports/employee-payroll?employeeId=emp-1" \
  -H "Authorization: Bearer $TOKEN"

# 3. Get payment processing status report
curl -X GET http://localhost:3000/reports/payment-status \
  -H "Authorization: Bearer $TOKEN"
```

**Narrator**: "The reporting system provides comprehensive analytics with caching for performance. Now let's check the audit logs to see all the activities that were recorded."

### Scene 7: Audit Logging and Compliance

```bash
# 1. Get all audit logs
curl -X GET "http://localhost:3000/audit/logs?limit=20" \
  -H "Authorization: Bearer $TOKEN"

# Shows chronological audit trail of all actions

# 2. Get audit logs for specific entity
curl -X GET "http://localhost:3000/audit/logs/PayrollRun/payroll-run-id" \
  -H "Authorization: Bearer $TOKEN"

# Shows all actions related to the specific payroll run

# 3. Get audit logs for current user
curl -X GET "http://localhost:3000/audit/logs?actorUserId=current-user-id" \
  -H "Authorization: Bearer $TOKEN"
```

**Narrator**: "The audit logging provides complete traceability of all system activities, crucial for compliance and debugging. Let's demonstrate role-based access control."

### Scene 8: Role-Based Access Control

```bash
# 1. Login as Employee
EMPLOYEE_TOKEN=$(curl -s -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "john.doe@company.com",
    "password": "EmployeePass123!"
  }' | jq -r '.data.token')

# 2. Try to access admin-only endpoint (should fail)
curl -X GET http://localhost:3000/employees \
  -H "Authorization: Bearer $EMPLOYEE_TOKEN"

# Response: 403 Forbidden - Insufficient permissions

# 3. Access employee-specific data (should succeed)
curl -X GET http://localhost:3000/employees/current-user-employee-id \
  -H "Authorization: Bearer $EMPLOYEE_TOKEN"

# Response: Employee data accessible
```

**Narrator**: "Perfect! The role-based access control is working correctly. Employees can only access their own data, while admins have full system access."

### Scene 9: Error Handling and Edge Cases

```bash
# 1. Try to create duplicate payroll run (should fail)
curl -X POST http://localhost:3000/payroll-runs \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "periodStart": "2024-01-01",
    "periodEnd": "2024-01-31",
    "description": "Duplicate Payroll Run"
  }'

# Response: 409 Conflict - Payroll run already exists

# 2. Try invalid date range
curl -X POST http://localhost:3000/payroll-runs \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "periodStart": "2024-01-31",
    "periodEnd": "2024-01-01",
    "description": "Invalid Date Range"
  }'

# Response: 400 Bad Request - Period end must be after period start

# 3. Try to access non-existent resource
curl -X GET http://localhost:3000/payroll-runs/non-existent-id \
  -H "Authorization: Bearer $TOKEN"

# Response: 404 Not Found - Payroll run not found
```

### Scene 10: System Health and Performance

```bash
# 1. Check system health
curl -X GET http://localhost:3000/health \
  -H "Authorization: Bearer $TOKEN"

# 2. Get system metrics
curl -X GET http://localhost:3000/metrics \
  -H "Authorization: Bearer $TOKEN"

# 3. Performance test - multiple concurrent requests
for i in {1..10}; do
  curl -X GET http://localhost:3000/reports/payroll-summary \
    -H "Authorization: Bearer $TOKEN" &
done
wait

# Check response times and success rates
```

## 🎯 Key Features Demonstrated

### ✅ Core Functionality
- **Multi-user authentication** with JWT tokens
- **Role-based access control** (Admin, HR, Employee)
- **Automated payroll calculation** with tax computation
- **Background payment processing** with worker queues
- **Real-time reporting** with Redis caching
- **Comprehensive audit logging** for compliance

### ✅ Technical Features
- **ACID transactions** for data consistency
- **Asynchronous processing** for scalability
- **Input validation** with Joi schemas
- **Error handling** with custom error types
- **Rate limiting** for security
- **Database indexing** for performance

### ✅ Business Logic
- **Tax calculation** based on filing status
- **Deductions processing** (Social Security, Medicare, etc.)
- **Payroll period validation** and overlap prevention
- **Payment idempotency** to prevent double-processing
- **Financial accuracy** with decimal precision

## 📊 Demo Metrics

After running the demo, you should see:

- **4 employees** created with different tax codes
- **1 payroll run** processed successfully
- **4 payslips** generated with accurate calculations
- **4 payments** processed (mix of success/failure for demo)
- **Multiple audit log entries** tracking all activities
- **Real-time reports** showing payroll summary
- **Role-based permissions** enforced correctly

## 🔄 Demo Cleanup

```bash
# Clean up demo data (optional)
curl -X DELETE http://localhost:3000/payroll-runs/payroll-run-id \
  -H "Authorization: Bearer $TOKEN"

# Or reset the entire database
npm run db:migrate:reset
npm run db:seed
```

## 🎬 Demo Video/Screen Recording

For the best experience, record this demo showing:

1. **Terminal windows** with API calls and responses
2. **Browser tabs** with Swagger documentation
3. **Database viewer** showing data changes
4. **Redis monitor** showing cache operations
5. **Background worker logs** showing payment processing

## 📝 Interview Talking Points

When presenting this demo, highlight:

- **Scalability**: Background workers, caching, database optimization
- **Reliability**: ACID transactions, error handling, audit logging
- **Security**: JWT auth, RBAC, input validation, encrypted data
- **Performance**: Redis caching, database indexing, async processing
- **Maintainability**: TypeScript, comprehensive testing, clean architecture
- **Compliance**: Audit logging, data integrity, financial accuracy

---

**Demo completed! 🎉**

This comprehensive demo showcases a production-ready payroll system with enterprise-grade features, security, and performance characteristics.
