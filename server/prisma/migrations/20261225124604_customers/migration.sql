/*
  Warnings:

  - Added the required column `requester_id` to the `tickets` table without a default value. This is not possible if the table is not empty.

*/
-- Added by hand: citext for companies.name
CREATE EXTENSION IF NOT EXISTS citext;

-- AlterTable
ALTER TABLE "tickets" ADD COLUMN     "requester_id" UUID NOT NULL;

-- CreateTable
CREATE TABLE "companies" (
    "id" UUID NOT NULL,
    "name" CITEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "companies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customers" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "company_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "companies_name_key" ON "companies"("name");

-- CreateIndex
CREATE UNIQUE INDEX "customers_email_key" ON "customers"("email");

-- CreateIndex
CREATE INDEX "customers_company_id_idx" ON "customers"("company_id");

-- CreateIndex
CREATE INDEX "tickets_requester_id_idx" ON "tickets"("requester_id");

-- AddForeignKey
ALTER TABLE "customers" ADD CONSTRAINT "customers_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_requester_id_fkey" FOREIGN KEY ("requester_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Added by hand: CHECK constraints
ALTER TABLE "companies"
  ADD CONSTRAINT "companies_name_not_blank_chk" CHECK (btrim(name::text) <> '');

ALTER TABLE "customers"
  ADD CONSTRAINT "customers_name_not_blank_chk"   CHECK (btrim(name) <> ''),
  ADD CONSTRAINT "customers_email_lowercase_chk"  CHECK (email = lower(email)),
  ADD CONSTRAINT "customers_contact_required_chk" CHECK (email IS NOT NULL OR phone IS NOT NULL);
