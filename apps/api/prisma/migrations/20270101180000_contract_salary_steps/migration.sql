-- CreateTable
CREATE TABLE "contract_salary_steps" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "contractId" TEXT NOT NULL,
    "effectiveOn" DATE NOT NULL,
    "baseSalary" DECIMAL(10,3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "contract_salary_steps_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "contract_salary_steps_tenantId_idx" ON "contract_salary_steps"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "contract_salary_steps_contractId_effectiveOn_key" ON "contract_salary_steps"("contractId", "effectiveOn");

-- AddForeignKey
ALTER TABLE "contract_salary_steps" ADD CONSTRAINT "contract_salary_steps_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_salary_steps" ADD CONSTRAINT "contract_salary_steps_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "employment_contracts"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- The same policy as every table of a school (20260616140000_rls_generalize).
ALTER TABLE "contract_salary_steps" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "contract_salary_steps"
  USING (current_setting('app.bypass_rls', true) = 'on' OR "tenantId" = current_setting('app.current_tenant', true) OR "tenantId" IS NULL)
  WITH CHECK (current_setting('app.bypass_rls', true) = 'on' OR "tenantId" = current_setting('app.current_tenant', true) OR "tenantId" IS NULL);
