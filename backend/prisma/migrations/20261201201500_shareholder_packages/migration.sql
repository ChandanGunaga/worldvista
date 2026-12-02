-- AlterEnum
ALTER TYPE "ActivationKind" ADD VALUE 'SHAREHOLDER';

-- AlterEnum
ALTER TYPE "IncomeType" ADD VALUE 'SHAREHOLDER';
ALTER TYPE "IncomeType" ADD VALUE 'LEVEL';

-- CreateEnum
CREATE TYPE "HoldingStatus" AS ENUM ('ACTIVE', 'COMPLETED', 'CANCELLED');

-- CreateTable
CREATE TABLE "ShareholderPackage" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "monthlyRate" DECIMAL(6,3) NOT NULL,
    "monthlyReward" DECIMAL(12,2) NOT NULL,
    "durationMonths" INTEGER NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShareholderPackage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShareholderHolding" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "packageId" TEXT NOT NULL,
    "activationId" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "monthlyRate" DECIMAL(6,3) NOT NULL,
    "monthlyReward" DECIMAL(12,2) NOT NULL,
    "durationMonths" INTEGER NOT NULL,
    "monthsPaid" INTEGER NOT NULL DEFAULT 0,
    "totalPaid" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "nextPayoutAt" TIMESTAMP(3) NOT NULL,
    "status" "HoldingStatus" NOT NULL DEFAULT 'ACTIVE',
    "completedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "cancelReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShareholderHolding_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShareholderPayout" (
    "id" TEXT NOT NULL,
    "holdingId" TEXT NOT NULL,
    "monthIndex" INTEGER NOT NULL,
    "reward" DECIMAL(12,2) NOT NULL,
    "holderIncomeId" TEXT,
    "paidAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ShareholderPayout_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "PackageActivation" ADD COLUMN "shareholderPackageId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "ShareholderPackage_slug_key" ON "ShareholderPackage"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "ShareholderHolding_activationId_key" ON "ShareholderHolding"("activationId");

-- CreateIndex
CREATE INDEX "ShareholderHolding_userId_idx" ON "ShareholderHolding"("userId");

-- CreateIndex
CREATE INDEX "ShareholderHolding_status_nextPayoutAt_idx" ON "ShareholderHolding"("status", "nextPayoutAt");

-- CreateIndex
CREATE UNIQUE INDEX "ShareholderPayout_holdingId_monthIndex_key" ON "ShareholderPayout"("holdingId", "monthIndex");

-- AddForeignKey
ALTER TABLE "PackageActivation" ADD CONSTRAINT "PackageActivation_shareholderPackageId_fkey" FOREIGN KEY ("shareholderPackageId") REFERENCES "ShareholderPackage"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShareholderHolding" ADD CONSTRAINT "ShareholderHolding_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShareholderHolding" ADD CONSTRAINT "ShareholderHolding_packageId_fkey" FOREIGN KEY ("packageId") REFERENCES "ShareholderPackage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShareholderHolding" ADD CONSTRAINT "ShareholderHolding_activationId_fkey" FOREIGN KEY ("activationId") REFERENCES "PackageActivation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShareholderPayout" ADD CONSTRAINT "ShareholderPayout_holdingId_fkey" FOREIGN KEY ("holdingId") REFERENCES "ShareholderHolding"("id") ON DELETE CASCADE ON UPDATE CASCADE;
