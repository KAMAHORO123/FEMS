import { PrismaClient, RoleName } from '../src/generated/prisma/index.js';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();
const BCRYPT_ROUNDS = 12;
const SEED_PASSWORD = 'Password123!';

const SEED_CUSTOMER_ID = '00000000-0000-4000-8000-000000000001';

const roleDefinitions: Array<{ name: RoleName; description: string }> = [
  { name: RoleName.Admin, description: 'System administrator with full access' },
  { name: RoleName.Staff, description: 'Office staff managing customers and orders' },
  { name: RoleName.Technician, description: 'Field technician for service requests' },
  { name: RoleName.Customer, description: 'Customer portal user' },
];

const userDefinitions = [
  {
    email: 'admin@fems.local',
    fullName: 'System Administrator',
    phoneNumber: '+254700000001',
    role: RoleName.Admin,
    customerId: null as string | null,
  },
  {
    email: 'staff@fems.local',
    fullName: 'Office Staff',
    phoneNumber: '+254700000002',
    role: RoleName.Staff,
    customerId: null,
  },
  {
    email: 'tech@fems.local',
    fullName: 'Field Technician',
    phoneNumber: '+254700000003',
    role: RoleName.Technician,
    customerId: null,
  },
  {
    email: 'customer@fems.local',
    fullName: 'Demo Customer',
    phoneNumber: '+254700000004',
    role: RoleName.Customer,
    customerId: SEED_CUSTOMER_ID,
  },
];

async function main() {
  const passwordHash = await bcrypt.hash(SEED_PASSWORD, BCRYPT_ROUNDS);

  const roles = new Map<RoleName, string>();

  for (const roleDef of roleDefinitions) {
    const role = await prisma.role.upsert({
      where: { name: roleDef.name },
      update: { description: roleDef.description },
      create: roleDef,
    });
    roles.set(roleDef.name, role.id);
  }

  for (const userDef of userDefinitions) {
    const roleId = roles.get(userDef.role);
    if (!roleId) {
      throw new Error(`Role not found: ${userDef.role}`);
    }

    const user = await prisma.user.upsert({
      where: { email: userDef.email },
      update: {
        fullName: userDef.fullName,
        phoneNumber: userDef.phoneNumber,
        passwordHash,
        isEmailVerified: true,
        isActive: true,
        customerId: userDef.customerId,
      },
      create: {
        email: userDef.email,
        fullName: userDef.fullName,
        phoneNumber: userDef.phoneNumber,
        passwordHash,
        isEmailVerified: true,
        isActive: true,
        customerId: userDef.customerId,
      },
    });

    await prisma.userRole.upsert({
      where: {
        userId_roleId: { userId: user.id, roleId },
      },
      update: {},
      create: { userId: user.id, roleId },
    });
  }

  console.log('Auth service seed completed.');
  console.log('Demo users (password: Password123!):');
  for (const u of userDefinitions) {
    console.log(`  - ${u.email} (${u.role})`);
  }
}

main()
  .catch((error) => {
    console.error('Auth seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
