-- What the law asks of a school and of each of its employees: the identity of the
-- employer, and the legal file of a person. Additive: two new tables, no table that
-- exists is changed, and the previous version of the application keeps working on it.

-- CreateEnum
CREATE TYPE "TaxRegime" AS ENUM ('SCALE', 'FLAT_15');

-- CreateEnum
CREATE TYPE "SalaryPaymentMode" AS ENUM ('TRANSFER', 'CHECK', 'CASH');

-- CreateTable
CREATE TABLE "employee_files" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "idCardNumber" TEXT,
    "cnssNumber" TEXT,
    "insuredName" TEXT,
    "birthDate" DATE,
    "address" TEXT,
    "hireDate" DATE,
    "jobTitle" TEXT,
    "category" TEXT,
    "isHeadOfFamily" BOOLEAN NOT NULL DEFAULT false,
    "dependentChildren" INTEGER NOT NULL DEFAULT 0,
    "studentChildren" INTEGER NOT NULL DEFAULT 0,
    "disabledChildren" INTEGER NOT NULL DEFAULT 0,
    "familyProofsOn" DATE,
    "taxRegime" "TaxRegime" NOT NULL DEFAULT 'SCALE',
    "paymentMode" "SalaryPaymentMode",
    "rib" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "employee_files_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employer_profiles" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "legalName" TEXT,
    "legalRepresentative" TEXT,
    "cnssNumber" TEXT,
    "cnssOperationCode" TEXT,
    "workAccidentRate" INTEGER,
    "weeklyHours" INTEGER,
    "sectorAgreement" TEXT,
    "owesTrainingTax" BOOLEAN,
    "owesHousingFund" BOOLEAN,
    "payDay" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "employer_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "employee_files_userId_key" ON "employee_files"("userId");

-- CreateIndex
CREATE INDEX "employee_files_tenantId_idx" ON "employee_files"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "employer_profiles_tenantId_key" ON "employer_profiles"("tenantId");

-- AddForeignKey
ALTER TABLE "employee_files" ADD CONSTRAINT "employee_files_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_files" ADD CONSTRAINT "employee_files_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employer_profiles" ADD CONSTRAINT "employer_profiles_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- The same policy as every table of a school (20260616140000_rls_generalize).
ALTER TABLE "employee_files" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "employee_files"
  USING (current_setting('app.bypass_rls', true) = 'on' OR "tenantId" = current_setting('app.current_tenant', true) OR "tenantId" IS NULL)
  WITH CHECK (current_setting('app.bypass_rls', true) = 'on' OR "tenantId" = current_setting('app.current_tenant', true) OR "tenantId" IS NULL);

ALTER TABLE "employer_profiles" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "employer_profiles"
  USING (current_setting('app.bypass_rls', true) = 'on' OR "tenantId" = current_setting('app.current_tenant', true) OR "tenantId" IS NULL)
  WITH CHECK (current_setting('app.bypass_rls', true) = 'on' OR "tenantId" = current_setting('app.current_tenant', true) OR "tenantId" IS NULL);
