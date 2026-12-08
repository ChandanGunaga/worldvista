ALTER TYPE "LedgerType" ADD VALUE 'TRANSFER_IN';
ALTER TYPE "LedgerType" ADD VALUE 'TRANSFER_OUT';
ALTER TABLE "CreditLedgerEntry" ADD COLUMN "transferKey" TEXT;
CREATE UNIQUE INDEX "CreditLedgerEntry_transferKey_key" ON "CreditLedgerEntry"("transferKey");
