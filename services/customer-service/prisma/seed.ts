import { PrismaClient, CustomerType } from '../src/generated/prisma/index.js';

const prisma = new PrismaClient();

/** Matches auth-service JWT customerId for customer@fems.local */
export const SEED_CUSTOMER_ID = '00000000-0000-4000-8000-000000000001';

const customers = [
  {
    id: SEED_CUSTOMER_ID,
    fullName: 'James Mwangi',
    nationalIdOrPassport: '12345678',
    phoneNumber: '+254700000004',
    email: 'customer@fems.local',
    physicalAddress: '14 Riverside Drive, Nairobi',
    customerType: CustomerType.individual,
    notes: 'Primary seed customer linked to auth user (customer@fems.local)',
  },
  {
    fullName: 'Safari Hotels Ltd',
    nationalIdOrPassport: 'P051234567K',
    phoneNumber: '+254720111222',
    email: 'accounts@safarihotels.co.ke',
    physicalAddress: 'Kenya Commercial Avenue, Mombasa',
    customerType: CustomerType.business,
    notes: 'Corporate account – quarterly inspections',
  },
  {
    fullName: 'Nairobi General Hospital',
    nationalIdOrPassport: 'HOSP-NGH-001',
    phoneNumber: '+254733445566',
    email: 'facilities@nairobihospital.org',
    physicalAddress: 'Hospital Road, Nairobi',
    customerType: CustomerType.institution,
    notes: 'Institution – high-volume extinguisher fleet',
  },
  {
    fullName: 'Grace Wanjiku',
    nationalIdOrPassport: '29876543',
    phoneNumber: '+254711223344',
    email: 'grace.wanjiku@example.com',
    physicalAddress: 'Westlands, Nairobi',
    customerType: CustomerType.individual,
  },
  {
    fullName: 'Kilimani Apartments HOA',
    nationalIdOrPassport: 'BUS-KAP-2024',
    phoneNumber: '+254700998877',
    email: 'hoa@kilimaniapartments.co.ke',
    physicalAddress: 'Kilimani, Nairobi',
    customerType: CustomerType.business,
    notes: 'Residential complex – common area extinguishers',
  },
];

async function main() {
  console.log('Seeding customer service...');

  for (const data of customers) {
    const { id, ...rest } = data as typeof data & { id?: string };
    const customer = await prisma.customer.upsert({
      where: id ? { id } : { email: data.email },
      update: rest,
      create: data,
    });

    const addressCount = await prisma.customerAddress.count({
      where: { customerId: customer.id },
    });

    if (addressCount === 0 && data.physicalAddress) {
      await prisma.customerAddress.create({
        data: {
          customerId: customer.id,
          label: 'Primary',
          street: data.physicalAddress,
          city: 'Nairobi',
          country: 'Kenya',
          isPrimary: true,
        },
      });
    }

    if (customer.email === 'customer@fems.local') {
      const noteCount = await prisma.customerNote.count({
        where: { customerId: customer.id },
      });
      if (noteCount === 0) {
        await prisma.customerNote.create({
          data: {
            customerId: customer.id,
            content: 'Welcome note: linked portal account active.',
            createdBy: 'system',
          },
        });
      }
    }
  }

  console.log(`Seeded ${customers.length} customers`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
