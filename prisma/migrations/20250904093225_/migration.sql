/*
  Warnings:

  - Added the required column `iban_iv` to the `bank_accounts` table without a default value. This is not possible if the table is not empty.
  - Added the required column `iban_tag` to the `bank_accounts` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "bank_accounts" ADD COLUMN     "iban_iv" TEXT NOT NULL,
ADD COLUMN     "iban_tag" TEXT NOT NULL;
