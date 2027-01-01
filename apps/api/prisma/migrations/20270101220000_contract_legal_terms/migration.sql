-- CreateEnum
CREATE TYPE "FixedTermReason" AS ENUM ('INCREASE', 'REPLACEMENT', 'SEASONAL');

-- CreateEnum
CREATE TYPE "PayBasis" AS ENUM ('MONTHLY', 'HOURLY');

-- CreateEnum
CREATE TYPE "ContractEndReason" AS ENUM ('TERM', 'RESIGNATION', 'DISMISSAL', 'AGREEMENT', 'TRIAL', 'RETIREMENT', 'DEATH', 'OTHER');

-- AlterTable
ALTER TABLE "employment_contracts" ADD COLUMN     "endReason" "ContractEndReason",
ADD COLUMN     "endedOn" DATE,
ADD COLUMN     "fixedTermReason" "FixedTermReason",
ADD COLUMN     "payBasis" "PayBasis" NOT NULL DEFAULT 'MONTHLY',
ADD COLUMN     "trialEndDate" DATE,
ADD COLUMN     "trialRenewedUntil" DATE;

-- The last day of the contracts already ended, as the payslips read it until now: the end that is
-- written, or the day it was closed when that came first. Nothing else changes in them, not even
-- the moment they were last written. A time zone PostgreSQL does not know is read as UTC.
UPDATE "employment_contracts" AS contract
SET "endedOn" = LEAST(
  (contract."endDate" AT TIME ZONE 'UTC' AT TIME ZONE school."zone")::date,
  (contract."updatedAt" AT TIME ZONE 'UTC' AT TIME ZONE school."zone")::date
)
FROM (
  SELECT tenant."id", COALESCE(known."name", 'UTC') AS "zone"
  FROM "tenants" AS tenant
  LEFT JOIN pg_timezone_names AS known ON known."name" = tenant."timezone"
) AS school
WHERE school."id" = contract."tenantId" AND contract."status" = 'ENDED';
