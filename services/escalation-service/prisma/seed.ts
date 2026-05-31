import {
  PrismaClient,
  EscalationStatus,
  RiskLevel,
  ComplianceActionType,
} from '../src/generated/prisma/index.js';

const prisma = new PrismaClient();

export const SEED_CUSTOMER_ID = '00000000-0000-4000-8000-000000000001';
export const SEED_ESCALATION_ID = '00000000-0000-4000-8000-000000000901';

function reportNumber(suffix: string): string {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `ESC-${date}-${suffix}`;
}

async function main() {
  console.log('Seeding escalation service...');

  const expiredDate = new Date();
  expiredDate.setDate(expiredDate.getDate() - 14);

  const escalation = await prisma.escalationReport.upsert({
    where: { id: SEED_ESCALATION_ID },
    update: {},
    create: {
      id: SEED_ESCALATION_ID,
      reportNumber: reportNumber('0001'),
      assetId: '00000000-0000-4000-8000-000000000502',
      assetCode: 'FE-20002',
      customerId: SEED_CUSTOMER_ID,
      status: EscalationStatus.PendingReview,
      riskLevel: RiskLevel.High,
      reason: 'Expired fire extinguisher in high-traffic commercial area',
      description:
        'Asset FE-20002 expired 14 days ago at Safari Hotels Ltd. Requires manual compliance review. No automatic emergency services contact.',
      expirationDate: expiredDate,
      assignedTo: null,
      metadata: {
        source: 'seed',
        location: 'Safari Hotels – Main Kitchen',
        requiresHumanReview: true,
      },
    },
  });

  const noteCount = await prisma.escalationNote.count({
    where: { escalationId: escalation.id },
  });

  if (noteCount === 0) {
    await prisma.escalationNote.createMany({
      data: [
        {
          escalationId: escalation.id,
          content: 'Auto-flagged from AssetExpired event. Queued for compliance team review.',
          createdBy: 'system',
          isInternal: true,
        },
        {
          escalationId: escalation.id,
          content: 'Initial assessment: customer must be contacted within 48 hours.',
          createdBy: 'compliance-officer-1',
          isInternal: true,
        },
      ],
    });
  }

  const actionCount = await prisma.complianceAction.count({
    where: { escalationId: escalation.id },
  });

  if (actionCount === 0) {
    await prisma.complianceAction.create({
      data: {
        escalationId: escalation.id,
        actionType: ComplianceActionType.InternalReview,
        description: 'Escalation assigned to compliance queue for manual review',
        performedBy: 'system',
        performedAt: new Date(),
        outcome: 'Pending human review – no automatic external contact',
      },
    });
  }

  await prisma.escalationReport.upsert({
    where: { reportNumber: reportNumber('0002') },
    update: {},
    create: {
      reportNumber: reportNumber('0002'),
      assetId: '00000000-0000-4000-8000-000000000503',
      assetCode: 'FE-30003',
      customerId: SEED_CUSTOMER_ID,
      status: EscalationStatus.UnderReview,
      riskLevel: RiskLevel.Critical,
      reason: 'Critical risk – expired extinguisher in hospital ward',
      description: 'Nairobi General Hospital ward B – expired asset flagged for urgent review.',
      expirationDate: expiredDate,
      assignedTo: 'compliance-officer-2',
      metadata: { source: 'seed', facilityType: 'hospital' },
      notes: {
        create: {
          content: 'Critical priority – assigned to senior compliance officer.',
          createdBy: 'compliance-manager',
          isInternal: true,
        },
      },
    },
  });

  await prisma.escalationReport.upsert({
    where: { reportNumber: reportNumber('0003') },
    update: {},
    create: {
      reportNumber: reportNumber('0003'),
      assetId: '00000000-0000-4000-8000-000000000504',
      assetCode: 'FE-40004',
      customerId: SEED_CUSTOMER_ID,
      status: EscalationStatus.ContactedCustomer,
      riskLevel: RiskLevel.High,
      reason: 'Expired asset – customer contacted for replacement schedule',
      description: 'Customer acknowledged expiry and scheduled replacement.',
      expirationDate: expiredDate,
      assignedTo: 'compliance-officer-1',
      notes: {
        create: {
          content: 'Spoke with facilities manager. Replacement scheduled for next week.',
          createdBy: 'compliance-officer-1',
          isInternal: false,
        },
      },
      complianceActions: {
        create: {
          actionType: ComplianceActionType.CustomerContacted,
          description: 'Phone call to customer facilities team',
          performedBy: 'compliance-officer-1',
          performedAt: new Date(),
          outcome: 'Customer agreed to replace extinguisher within 7 days',
        },
      },
    },
  });

  console.log('Seeded escalation reports with notes and compliance actions');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
