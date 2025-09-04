-- Test database initialization script
-- This script sets up the test database with the same structure as production

-- Create test database if it doesn't exist
CREATE DATABASE IF NOT EXISTS payroll_test;

-- Use the test database
\c payroll_test;

-- Create test user if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'test_user') THEN
        CREATE ROLE test_user WITH LOGIN PASSWORD 'test_password';
    END IF;
END
$$;

-- Grant privileges to test user
GRANT ALL PRIVILEGES ON DATABASE payroll_test TO test_user;
GRANT ALL PRIVILEGES ON SCHEMA public TO test_user;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO test_user;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO test_user;

-- Set default privileges for future tables
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO test_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO test_user;

-- Create extensions if they don't exist
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Create test data cleanup function
CREATE OR REPLACE FUNCTION cleanup_test_data()
RETURNS void AS $$
BEGIN
    -- Clean up in reverse order of dependencies
    DELETE FROM payments;
    DELETE FROM payslips;
    DELETE FROM payroll_runs;
    DELETE FROM employees;
    DELETE FROM users;
    DELETE FROM bank_accounts;
    
    -- Reset sequences
    ALTER SEQUENCE IF EXISTS users_id_seq RESTART WITH 1;
    ALTER SEQUENCE IF EXISTS employees_id_seq RESTART WITH 1;
    ALTER SEQUENCE IF EXISTS payroll_runs_id_seq RESTART WITH 1;
    ALTER SEQUENCE IF EXISTS payslips_id_seq RESTART WITH 1;
    ALTER SEQUENCE IF EXISTS payments_id_seq RESTART WITH 1;
    ALTER SEQUENCE IF EXISTS bank_accounts_id_seq RESTART WITH 1;
END;
$$ LANGUAGE plpgsql;

-- Create test data seeding function
CREATE OR REPLACE FUNCTION seed_test_data()
RETURNS void AS $$
BEGIN
    -- Insert test users
    INSERT INTO users (id, email, password, role, "isActive", "createdAt", "updatedAt") VALUES
    ('test-user-1', 'admin@test.com', '$2a$10$rQZ8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K', 'ADMIN', true, NOW(), NOW()),
    ('test-user-2', 'hr@test.com', '$2a$10$rQZ8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K', 'HR', true, NOW(), NOW()),
    ('test-user-3', 'employee@test.com', '$2a$10$rQZ8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K8K', 'EMPLOYEE', true, NOW(), NOW())
    ON CONFLICT (id) DO NOTHING;

    -- Insert test employees
    INSERT INTO employees (id, "userId", name, "baseSalary", currency, "taxCode", "isActive", "createdAt", "updatedAt") VALUES
    ('test-emp-1', 'test-user-1', 'Test Admin', 8000.00, 'USD', 'SINGLE', true, NOW(), NOW()),
    ('test-emp-2', 'test-user-2', 'Test HR', 6000.00, 'USD', 'MARRIED_JOINT', true, NOW(), NOW()),
    ('test-emp-3', 'test-user-3', 'Test Employee', 5000.00, 'USD', 'SINGLE', true, NOW(), NOW())
    ON CONFLICT (id) DO NOTHING;

    -- Insert test bank accounts
    INSERT INTO bank_accounts (id, "employeeId", "bankName", "accountNumber", "routingNumber", "accountType", "isActive", "createdAt", "updatedAt") VALUES
    ('test-bank-1', 'test-emp-1', 'Test Bank', '1234567890', '123456789', 'CHECKING', true, NOW(), NOW()),
    ('test-bank-2', 'test-emp-2', 'Test Bank', '0987654321', '987654321', 'CHECKING', true, NOW(), NOW()),
    ('test-bank-3', 'test-emp-3', 'Test Bank', '1122334455', '112233445', 'CHECKING', true, NOW(), NOW())
    ON CONFLICT (id) DO NOTHING;
END;
$$ LANGUAGE plpgsql;

-- Grant execute permissions on functions
GRANT EXECUTE ON FUNCTION cleanup_test_data() TO test_user;
GRANT EXECUTE ON FUNCTION seed_test_data() TO test_user;

-- Create indexes for better test performance
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_employees_user_id ON employees("userId");
CREATE INDEX IF NOT EXISTS idx_payroll_runs_period ON payroll_runs("periodStart", "periodEnd");
CREATE INDEX IF NOT EXISTS idx_payslips_payroll_run ON payslips("payrollRunId");
CREATE INDEX IF NOT EXISTS idx_payslips_employee ON payslips("employeeId");
CREATE INDEX IF NOT EXISTS idx_payments_payslip ON payments("payslipId");
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);

-- Create test data
SELECT seed_test_data();

-- Print success message
DO $$
BEGIN
    RAISE NOTICE 'Test database initialized successfully!';
    RAISE NOTICE 'Test user: test_user';
    RAISE NOTICE 'Test database: payroll_test';
    RAISE NOTICE 'Test data seeded successfully!';
END
$$;
