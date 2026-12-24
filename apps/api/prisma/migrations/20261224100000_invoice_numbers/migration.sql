-- Invoices get a number, payments an author, schools the contact details that
-- their documents print. Additive: nothing is dropped, every new column is
-- nullable, and the previous version of the application keeps working on it.
--
-- The second half repairs what the past left behind: the state of an invoice
-- now always follows its payments, and the instalments follow their invoice.

-- ─── New columns ─────────────────────────────────────────────────────────────

ALTER TABLE "tenants" ADD COLUMN     "address" TEXT,
ADD COLUMN     "contactEmail" TEXT,
ADD COLUMN     "phone" TEXT,
ADD COLUMN     "taxId" TEXT;

ALTER TABLE "Invoice" ADD COLUMN     "number" TEXT;

-- In two steps: with the default at once, every payment of the past would seem
-- to have been entered on the day of this migration.
ALTER TABLE "Payment" ADD COLUMN     "recordedAt" TIMESTAMP(3),
ADD COLUMN     "recordedById" TEXT;
ALTER TABLE "Payment" ALTER COLUMN "recordedAt" SET DEFAULT CURRENT_TIMESTAMP;

-- ─── The last number given, by school and calendar year ──────────────────────

CREATE TABLE "invoice_counters" (
    "tenantId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "lastNumber" INTEGER NOT NULL,

    CONSTRAINT "invoice_counters_pkey" PRIMARY KEY ("tenantId","year")
);

ALTER TABLE "invoice_counters" ADD CONSTRAINT "invoice_counters_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- The same policy as every table of a school (20260616140000_rls_generalize).
ALTER TABLE "invoice_counters" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "invoice_counters"
  USING (current_setting('app.bypass_rls', true) = 'on' OR "tenantId" = current_setting('app.current_tenant', true) OR "tenantId" IS NULL)
  WITH CHECK (current_setting('app.bypass_rls', true) = 'on' OR "tenantId" = current_setting('app.current_tenant', true) OR "tenantId" IS NULL);

-- ─── Numbers of the invoices that exist ──────────────────────────────────────
-- In the order they were created, starting again at 1 each calendar year of the
-- school. A time zone that the database does not know counts as Tunis.

WITH "dated" AS (
  SELECT
    i."id",
    i."tenantId",
    i."createdAt",
    EXTRACT(YEAR FROM i."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE COALESCE(z."name", 'Africa/Tunis'))::int AS "year"
  FROM "Invoice" i
  JOIN "tenants" t ON t."id" = i."tenantId"
  LEFT JOIN pg_timezone_names z ON z."name" = t."timezone"
), "ranked" AS (
  SELECT "id", "year", row_number() OVER (PARTITION BY "tenantId", "year" ORDER BY "createdAt", "id") AS "rank"
  FROM "dated"
)
UPDATE "Invoice" i
SET "number" = r."year" || '-' || lpad(r."rank"::text, 6, '0')
FROM "ranked" r
WHERE r."id" = i."id";

INSERT INTO "invoice_counters" ("tenantId", "year", "lastNumber")
SELECT "tenantId", split_part("number", '-', 1)::int, max(split_part("number", '-', 2)::int)
FROM "Invoice"
GROUP BY 1, 2;

CREATE UNIQUE INDEX "Invoice_tenantId_number_key" ON "Invoice"("tenantId", "number");

-- ─── The state of an invoice follows its payments ────────────────────────────
-- Two payments recorded at the same moment left a settled invoice partly paid.
-- An invoice marked paid without a payment (import, demo) stays settled, one of
-- nothing at all is, and "late" is no longer stored: it depends on the day it is read.

WITH "received" AS (
  SELECT "invoiceId", sum("amount") AS "total", max("paidAt") AS "lastPaidAt"
  FROM "Payment"
  GROUP BY "invoiceId"
), "derived" AS (
  SELECT
    i."id",
    r."lastPaidAt",
    CASE
      WHEN COALESCE(r."total", 0) >= i."amount" THEN 'PAID'
      WHEN r."total" > 0 THEN 'PARTIAL'
      ELSE 'PENDING'
    END::"InvoiceStatus" AS "status"
  FROM "Invoice" i
  LEFT JOIN "received" r ON r."invoiceId" = i."id"
  WHERE i."status" IN ('PENDING', 'PARTIAL', 'OVERDUE')
)
UPDATE "Invoice" i
SET
  "status" = d."status",
  "paidAt" = CASE WHEN d."status" = 'PAID' THEN COALESCE(i."paidAt", d."lastPaidAt") ELSE i."paidAt" END
FROM "derived" d
WHERE d."id" = i."id" AND d."status" <> i."status";

-- ─── The instalments follow their invoice, and the fee its instalments ───────

DO $$
DECLARE
  touched text[];
BEGIN
  WITH "settled" AS (
    UPDATE "fee_installments" f
    SET "status" = 'PAID'
    FROM "Invoice" i
    WHERE i."id" = f."invoiceId" AND i."tenantId" = f."tenantId"
      AND i."status" = 'PAID' AND f."status" <> 'PAID'
    RETURNING f."assignmentId"
  ), "freed" AS (
    UPDATE "fee_installments" f
    SET "status" = 'PENDING', "invoiceId" = NULL
    FROM "Invoice" i
    WHERE i."id" = f."invoiceId" AND i."tenantId" = f."tenantId" AND i."status" = 'CANCELLED'
    RETURNING f."assignmentId"
  )
  SELECT array_agg("assignmentId") INTO touched
  FROM (SELECT "assignmentId" FROM "settled" UNION SELECT "assignmentId" FROM "freed") moved;

  -- As deriveAssignmentStatus does (billing/fees/fee-installment.util.ts).
  UPDATE "fee_assignments" a
  SET "status" = CASE
    WHEN s."paid" <= 0 THEN 'DUE'
    WHEN s."paid" >= s."total" THEN 'PAID'
    ELSE 'PARTIAL'
  END::"FeeAssignmentStatus"
  FROM (
    SELECT
      "assignmentId",
      sum("amount") AS "total",
      COALESCE(sum("amount") FILTER (WHERE "status" = 'PAID'), 0) AS "paid"
    FROM "fee_installments"
    WHERE "assignmentId" = ANY (touched)
    GROUP BY "assignmentId"
  ) s
  WHERE s."assignmentId" = a."id" AND a."status" <> 'CANCELLED';
END $$;
