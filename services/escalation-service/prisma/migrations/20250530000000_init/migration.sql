-- CreateEnum
CREATE TYPE "EscalationStatus" AS ENUM ('PendingReview', 'UnderReview', 'ContactedCustomer', 'Resolved', 'Escalated', 'Closed');

-- CreateEnum
CREATE TYPE "RiskLevel" AS ENUM ('Low', 'Medium', 'High', 'Critical');

-- CreateEnum
CREATE TYPE "ComplianceActionType" AS ENUM ('CustomerContacted', 'InspectionScheduled', 'AssetReplacement', 'LegalNotice', 'RegulatoryReport', 'InternalReview', 'Other');

-- CreateTable
CREATE TABLE "escalation_reports" (
    "id" TEXT NOT NULL,
    "reportNumber" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "assetCode" TEXT,
    "customerId" TEXT NOT NULL,
    "status" "EscalationStatus" NOT NULL DEFAULT 'PendingReview',
    "riskLevel" "RiskLevel" NOT NULL DEFAULT 'High',
    "reason" TEXT NOT NULL,
    "description" TEXT,
    "expirationDate" TIMESTAMP(3),
    "assignedTo" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "closedAt" TIMESTAMP(3),
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "escalation_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "escalation_notes" (
    "id" TEXT NOT NULL,
    "escalationId" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "createdBy" TEXT,
    "isInternal" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "escalation_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compliance_actions" (
    "id" TEXT NOT NULL,
    "escalationId" TEXT NOT NULL,
    "actionType" "ComplianceActionType" NOT NULL,
    "description" TEXT NOT NULL,
    "performedBy" TEXT,
    "performedAt" TIMESTAMP(3),
    "outcome" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "compliance_actions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "escalation_reports_reportNumber_key" ON "escalation_reports"("reportNumber");

-- CreateIndex
CREATE INDEX "escalation_reports_status_idx" ON "escalation_reports"("status");

-- CreateIndex
CREATE INDEX "escalation_reports_riskLevel_idx" ON "escalation_reports"("riskLevel");

-- CreateIndex
CREATE INDEX "escalation_reports_customerId_idx" ON "escalation_reports"("customerId");

-- CreateIndex
CREATE INDEX "escalation_reports_assetId_idx" ON "escalation_reports"("assetId");

-- CreateIndex
CREATE INDEX "escalation_reports_reportNumber_idx" ON "escalation_reports"("reportNumber");

-- CreateIndex
CREATE INDEX "escalation_notes_escalationId_idx" ON "escalation_notes"("escalationId");

-- CreateIndex
CREATE INDEX "compliance_actions_escalationId_idx" ON "compliance_actions"("escalationId");

-- CreateIndex
CREATE INDEX "compliance_actions_actionType_idx" ON "compliance_actions"("actionType");

-- AddForeignKey
ALTER TABLE "escalation_notes" ADD CONSTRAINT "escalation_notes_escalationId_fkey" FOREIGN KEY ("escalationId") REFERENCES "escalation_reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compliance_actions" ADD CONSTRAINT "compliance_actions_escalationId_fkey" FOREIGN KEY ("escalationId") REFERENCES "escalation_reports"("id") ON DELETE CASCADE ON UPDATE CASCADE;
