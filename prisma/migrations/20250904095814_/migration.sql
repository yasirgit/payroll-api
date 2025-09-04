-- CreateIndex
CREATE INDEX "payroll_runs_status_period_start_idx" ON "payroll_runs"("status", "period_start");

-- CreateIndex
CREATE INDEX "payroll_runs_period_start_period_end_idx" ON "payroll_runs"("period_start", "period_end");

-- CreateIndex
CREATE INDEX "payroll_runs_created_at_idx" ON "payroll_runs"("created_at");

-- CreateIndex
CREATE INDEX "payslips_employee_id_created_at_idx" ON "payslips"("employee_id", "created_at");

-- CreateIndex
CREATE INDEX "payslips_payroll_run_id_created_at_idx" ON "payslips"("payroll_run_id", "created_at");

-- CreateIndex
CREATE INDEX "payslips_created_at_idx" ON "payslips"("created_at");
