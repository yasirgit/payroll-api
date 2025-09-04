import { PrismaClient, UserRole, PayrollRunStatus, PaymentStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed...');

  // Create admin user
  const adminPasswordHash = await bcrypt.hash('admin123', 12);
  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@payroll.com' },
    update: {},
    create: {
      email: 'admin@payroll.com',
      passwordHash: adminPasswordHash,
      role: UserRole.ADMIN,
    },
  });

  // Create HR user
  const hrPasswordHash = await bcrypt.hash('hr123', 12);
  const hrUser = await prisma.user.upsert({
    where: { email: 'hr@payroll.com' },
    update: {},
    create: {
      email: 'hr@payroll.com',
      passwordHash: hrPasswordHash,
      role: UserRole.HR,
    },
  });

  // Create employee users
  const employeePasswordHash = await bcrypt.hash('employee123', 12);
  const employee1User = await prisma.user.upsert({
    where: { email: 'john.doe@company.com' },
    update: {},
    create: {
      email: 'john.doe@company.com',
      passwordHash: employeePasswordHash,
      role: UserRole.EMPLOYEE,
    },
  });

  const employee2User = await prisma.user.upsert({
    where: { email: 'jane.smith@company.com' },
    update: {},
    create: {
      email: 'jane.smith@company.com',
      passwordHash: employeePasswordHash,
      role: UserRole.EMPLOYEE,
    },
  });

  const employee3User = await prisma.user.upsert({
    where: { email: 'mike.johnson@company.com' },
    update: {},
    create: {
      email: 'mike.johnson@company.com',
      passwordHash: employeePasswordHash,
      role: UserRole.EMPLOYEE,
    },
  });

  // Create employees
  const employee1 = await prisma.employee.upsert({
    where: { userId: employee1User.id },
    update: {},
    create: {
      userId: employee1User.id,
      name: 'John Doe',
      currency: 'USD',
      baseSalary: 75000.00,
      taxCode: 'SINGLE',
    },
  });

  const employee2 = await prisma.employee.upsert({
    where: { userId: employee2User.id },
    update: {},
    create: {
      userId: employee2User.id,
      name: 'Jane Smith',
      currency: 'USD',
      baseSalary: 85000.00,
      taxCode: 'MARRIED_JOINT',
    },
  });

  const employee3 = await prisma.employee.upsert({
    where: { userId: employee3User.id },
    update: {},
    create: {
      userId: employee3User.id,
      name: 'Mike Johnson',
      currency: 'USD',
      baseSalary: 65000.00,
      taxCode: 'SINGLE',
    },
  });

  // Create bank accounts for employees (with mock encryption data)
  await prisma.bankAccount.upsert({
    where: { id: 'bank-1' },
    update: {},
    create: {
      id: 'bank-1',
      employeeId: employee1.id,
      ibanEncrypted: 'encrypted_iban_123456789',
      ibanIv: 'mock_iv_1234567890123456',
      ibanTag: 'mock_tag_1234567890123456',
      last4: '1234',
    },
  });

  await prisma.bankAccount.upsert({
    where: { id: 'bank-2' },
    update: {},
    create: {
      id: 'bank-2',
      employeeId: employee2.id,
      ibanEncrypted: 'encrypted_iban_987654321',
      ibanIv: 'mock_iv_9876543210987654',
      ibanTag: 'mock_tag_9876543210987654',
      last4: '5678',
    },
  });

  await prisma.bankAccount.upsert({
    where: { id: 'bank-3' },
    update: {},
    create: {
      id: 'bank-3',
      employeeId: employee3.id,
      ibanEncrypted: 'encrypted_iban_456789123',
      ibanIv: 'mock_iv_4567891234567890',
      ibanTag: 'mock_tag_4567891234567890',
      last4: '9012',
    },
  });

  // Create payroll runs
  const currentDate = new Date();
  const lastMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1);
  const lastMonthEnd = new Date(currentDate.getFullYear(), currentDate.getMonth(), 0);

  const payrollRun1 = await prisma.payrollRun.upsert({
    where: { id: 'payroll-run-1' },
    update: {},
    create: {
      id: 'payroll-run-1',
      periodStart: lastMonth,
      periodEnd: lastMonthEnd,
      status: PayrollRunStatus.COMPLETED,
    },
  });

  const thisMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
  const thisMonthEnd = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0);

  await prisma.payrollRun.upsert({
    where: { id: 'payroll-run-2' },
    update: {},
    create: {
      id: 'payroll-run-2',
      periodStart: thisMonth,
      periodEnd: thisMonthEnd,
      status: PayrollRunStatus.PENDING,
    },
  });

  // Create payslips for completed payroll run
  const payslip1 = await prisma.payslip.upsert({
    where: { 
      payrollRunId_employeeId: {
        payrollRunId: payrollRun1.id,
        employeeId: employee1.id,
      }
    },
    update: {},
    create: {
      payrollRunId: payrollRun1.id,
      employeeId: employee1.id,
      gross: 6250.00, // 75000 / 12
      tax: 1250.00,
      deductions: 500.00,
      net: 4500.00,
    },
  });

  const payslip2 = await prisma.payslip.upsert({
    where: { 
      payrollRunId_employeeId: {
        payrollRunId: payrollRun1.id,
        employeeId: employee2.id,
      }
    },
    update: {},
    create: {
      payrollRunId: payrollRun1.id,
      employeeId: employee2.id,
      gross: 7083.33, // 85000 / 12
      tax: 1416.67,
      deductions: 600.00,
      net: 5066.66,
    },
  });

  const payslip3 = await prisma.payslip.upsert({
    where: { 
      payrollRunId_employeeId: {
        payrollRunId: payrollRun1.id,
        employeeId: employee3.id,
      }
    },
    update: {},
    create: {
      payrollRunId: payrollRun1.id,
      employeeId: employee3.id,
      gross: 5416.67, // 65000 / 12
      tax: 1083.33,
      deductions: 400.00,
      net: 3933.34,
    },
  });

  // Create payments for completed payslips
  await prisma.payment.upsert({
    where: { id: 'payment-1' },
    update: {},
    create: {
      id: 'payment-1',
      payslipId: payslip1.id,
      status: PaymentStatus.COMPLETED,
      providerRef: 'PAY_001_2024',
      amount: payslip1.net,
      attemptedAt: new Date(),
      completedAt: new Date(),
      retryCount: 0,
    },
  });

  await prisma.payment.upsert({
    where: { id: 'payment-2' },
    update: {},
    create: {
      id: 'payment-2',
      payslipId: payslip2.id,
      status: PaymentStatus.COMPLETED,
      providerRef: 'PAY_002_2024',
      amount: payslip2.net,
      attemptedAt: new Date(),
      completedAt: new Date(),
      retryCount: 0,
    },
  });

  await prisma.payment.upsert({
    where: { id: 'payment-3' },
    update: {},
    create: {
      id: 'payment-3',
      payslipId: payslip3.id,
      status: PaymentStatus.COMPLETED,
      providerRef: 'PAY_003_2024',
      amount: payslip3.net,
      attemptedAt: new Date(),
      completedAt: new Date(),
      retryCount: 0,
    },
  });

  // Create audit logs
  await prisma.auditLog.createMany({
    data: [
      {
        actorUserId: adminUser.id,
        action: 'CREATE',
        entity: 'User',
        entityId: employee1User.id,
        metadata: { email: employee1User.email, role: 'EMPLOYEE' },
      },
      {
        actorUserId: adminUser.id,
        action: 'CREATE',
        entity: 'Employee',
        entityId: employee1.id,
        metadata: { name: employee1.name, salary: employee1.baseSalary },
      },
      {
        actorUserId: hrUser.id,
        action: 'PROCESS',
        entity: 'PayrollRun',
        entityId: payrollRun1.id,
        metadata: { status: 'COMPLETED', period: `${lastMonth.toISOString()} - ${lastMonthEnd.toISOString()}` },
      },
    ],
  });

  console.log('✅ Database seeded successfully!');
  console.log('👤 Created users:', { admin: adminUser.email, hr: hrUser.email, employees: 3 });
  console.log('👥 Created employees:', 3);
  console.log('💰 Created payroll runs:', 2);
  console.log('📄 Created payslips:', 3);
  console.log('💳 Created payments:', 3);
  console.log('🏦 Created bank accounts:', 3);
  console.log('📝 Created audit logs:', 3);
}

main()
  .catch((e) => {
    console.error('❌ Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

