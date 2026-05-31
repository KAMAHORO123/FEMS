import { AssetStatus, PrismaClient } from '../src/generated/prisma/index.js';
import { addMonths } from '@fems/shared';

const prisma = new PrismaClient();

const DEMO_CUSTOMER_ID = '11111111-1111-1111-1111-111111111111';

async function main() {
  const purchaseDate = new Date('2025-05-28T00:00:00Z');
  const expirationDate = addMonths(purchaseDate, 60);

  const asset = await prisma.fireExtinguisherAsset.upsert({
    where: { assetCode: 'FE-10001' },
    update: {},
    create: {
      assetCode: 'FE-10001',
      customerId: DEMO_CUSTOMER_ID,
      productId: 'prod-dry-powder-6kg',
      productName: 'Dry Powder 6kg ABC',
      orderId: 'seed-order-001',
      invoiceId: 'seed-invoice-001',
      serialNumber: 'SN-DP6-2025-001',
      purchaseDate,
      installationLocation: 'Ground floor lobby',
      serviceDate: purchaseDate,
      nextServiceDate: addMonths(purchaseDate, 12),
      expirationDate,
      status: AssetStatus.Active,
      notes: 'Demo asset from seed data',
      histories: {
        create: [
          {
            eventType: 'REGISTERED',
            description: 'Asset manually registered during seed',
            newStatus: AssetStatus.Active,
          },
        ],
      },
      serviceRecords: {
        create: {
          serviceType: 'Initial Inspection',
          serviceDate: purchaseDate,
          technicianName: 'Demo Technician',
          notes: 'Passed initial inspection',
          nextServiceDate: addMonths(purchaseDate, 12),
        },
      },
    },
  });

  const expiringSoonDate = addMonths(new Date(), 1);
  await prisma.fireExtinguisherAsset.upsert({
    where: { assetCode: 'FE-10002' },
    update: {},
    create: {
      assetCode: 'FE-10002',
      customerId: DEMO_CUSTOMER_ID,
      productId: 'prod-co2-5kg',
      productName: 'CO2 Fire Extinguisher 5kg',
      serialNumber: 'SN-CO2-2024-002',
      purchaseDate: addMonths(new Date(), -59),
      installationLocation: 'Server room',
      expirationDate: expiringSoonDate,
      status: AssetStatus.ExpiringSoon,
      histories: {
        create: {
          eventType: 'STATUS_CHANGE',
          description: 'Marked as expiring soon',
          oldStatus: AssetStatus.Active,
          newStatus: AssetStatus.ExpiringSoon,
        },
      },
    },
  });

  console.log('Asset seed complete:', { assetId: asset.id });
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
