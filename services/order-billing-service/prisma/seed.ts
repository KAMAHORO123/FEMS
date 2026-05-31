import {
  PrismaClient,
  PaymentMethod,
  PaymentStatus,
  DeliveryStatus,
  OtpVerificationStatus,
  InvoiceGeneratedStatus,
} from '../src/generated/prisma/index.js';

const prisma = new PrismaClient();

const DEMO_CUSTOMER_ID = '11111111-1111-1111-1111-111111111111';
const DEMO_USER_ID = '44444444-4444-4444-4444-444444444444';

async function main() {
  const cart = await prisma.cart.upsert({
    where: { customerId: DEMO_CUSTOMER_ID },
    update: {},
    create: {
      customerId: DEMO_CUSTOMER_ID,
      userId: DEMO_USER_ID,
      items: {
        create: [
          {
            productId: 'prod-dry-powder-6kg',
            productName: 'Dry Powder 6kg ABC',
            productType: 'Dry Powder',
            quantity: 2,
            unitPrice: 8500,
            expirationPeriodMonths: 60,
            serviceIntervalMonths: 12,
          },
          {
            productId: 'prod-co2-5kg',
            productName: 'CO2 Fire Extinguisher 5kg',
            productType: 'CO2',
            quantity: 1,
            unitPrice: 12000,
            expirationPeriodMonths: 60,
            serviceIntervalMonths: 12,
          },
        ],
      },
    },
    include: { items: true },
  });

  const subtotal = 29000;
  const taxAmount = 4640;
  const totalAmount = 33640;

  const order = await prisma.order.upsert({
    where: { orderNumber: 'ORD-20250530-0001' },
    update: {},
    create: {
      orderNumber: 'ORD-20250530-0001',
      customerId: DEMO_CUSTOMER_ID,
      userId: DEMO_USER_ID,
      subtotal,
      taxAmount,
      totalAmount,
      paymentMethod: PaymentMethod.MobileMoney,
      paymentStatus: PaymentStatus.Paid,
      deliveryStatus: DeliveryStatus.Scheduled,
      otpVerificationStatus: OtpVerificationStatus.Verified,
      invoiceGeneratedStatus: InvoiceGeneratedStatus.Generated,
      deliveryAddress: '456 Industrial Park, Westlands',
      deliveryCity: 'Nairobi',
      installationRequired: true,
      installationLocation: 'Ground floor lobby',
      confirmedAt: new Date('2025-05-28T10:00:00Z'),
      items: {
        create: [
          {
            productId: 'prod-dry-powder-6kg',
            productName: 'Dry Powder 6kg ABC',
            productType: 'Dry Powder',
            quantity: 2,
            unitPrice: 8500,
            lineTotal: 17000,
            expirationPeriodMonths: 60,
            serviceIntervalMonths: 12,
          },
          {
            productId: 'prod-co2-5kg',
            productName: 'CO2 Fire Extinguisher 5kg',
            productType: 'CO2',
            quantity: 1,
            unitPrice: 12000,
            lineTotal: 12000,
            expirationPeriodMonths: 60,
            serviceIntervalMonths: 12,
          },
        ],
      },
      payments: {
        create: {
          amount: totalAmount,
          paymentMethod: PaymentMethod.MobileMoney,
          status: PaymentStatus.Paid,
          transactionRef: 'MPESA-DEMO-001',
          paidAt: new Date('2025-05-28T10:05:00Z'),
        },
      },
      invoices: {
        create: {
          invoiceNumber: 'INV-20250530-0001',
          customerId: DEMO_CUSTOMER_ID,
          customerName: 'Jane Customer',
          customerEmail: 'customer@fems.local',
          customerPhone: '+254712345678',
          customerAddress: '456 Industrial Park, Westlands, Nairobi',
          companyName: process.env.COMPANY_NAME || 'FireSafe Solutions Ltd',
          companyAddress: process.env.COMPANY_ADDRESS || '123 Safety Avenue, Nairobi, Kenya',
          companyPhone: process.env.COMPANY_PHONE || '+254 700 000 000',
          companyEmail: process.env.COMPANY_EMAIL || 'billing@firesafe.local',
          subtotal,
          taxRate: 16,
          taxAmount,
          totalAmount,
          paymentStatus: PaymentStatus.Paid,
          paymentMethod: PaymentMethod.MobileMoney,
          dueDate: new Date('2025-06-28T00:00:00Z'),
          pdfUrl: '/invoices/INV-20250530-0001.pdf',
        },
      },
    },
  });

  console.log('Order billing seed complete:', { cartId: cart.id, orderId: order.id });
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
