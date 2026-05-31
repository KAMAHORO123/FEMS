import { PrismaClient, ProductType, StockStatus } from '../src/generated/prisma/index.js';
import { Decimal } from '@prisma/client/runtime/library';

const prisma = new PrismaClient();

const LOW_STOCK_THRESHOLD = parseInt(process.env.LOW_STOCK_THRESHOLD || '10', 10);

function stockStatus(qty: number): StockStatus {
  if (qty <= 0) return StockStatus.out_of_stock;
  if (qty <= LOW_STOCK_THRESHOLD) return StockStatus.low_stock;
  return StockStatus.available;
}

const products = [
  {
    productName: 'ABC Dry Powder 1kg',
    productType: ProductType.DRY_POWDER,
    description: 'Compact dry powder extinguisher for vehicles and small offices',
    capacity: '1kg',
    price: new Decimal('3500.00'),
    quantityInStock: 45,
    sku: 'FE-DP-1KG',
    brand: 'FireSafe',
    expirationPeriodMonths: 12,
    serviceIntervalMonths: 6,
  },
  {
    productName: 'ABC Dry Powder 6kg',
    productType: ProductType.DRY_POWDER,
    description: 'Standard multi-purpose dry powder extinguisher',
    capacity: '6kg',
    price: new Decimal('8500.00'),
    quantityInStock: 120,
    sku: 'FE-DP-6KG',
    brand: 'FireSafe',
    expirationPeriodMonths: 12,
    serviceIntervalMonths: 6,
  },
  {
    productName: 'ABC Dry Powder 9kg',
    productType: ProductType.DRY_POWDER,
    description: 'Heavy-duty dry powder for commercial premises',
    capacity: '9kg',
    price: new Decimal('12000.00'),
    quantityInStock: 8,
    sku: 'FE-DP-9KG',
    brand: 'FireSafe',
    expirationPeriodMonths: 12,
    serviceIntervalMonths: 6,
  },
  {
    productName: 'CO2 Fire Extinguisher 2kg',
    productType: ProductType.CO2,
    description: 'CO2 extinguisher for electrical fires and server rooms',
    capacity: '2kg',
    price: new Decimal('15000.00'),
    quantityInStock: 35,
    sku: 'FE-CO2-2KG',
    brand: 'Guardian',
    expirationPeriodMonths: 24,
    serviceIntervalMonths: 12,
  },
  {
    productName: 'CO2 Fire Extinguisher 5kg',
    productType: ProductType.CO2,
    description: 'Larger CO2 unit for industrial electrical equipment',
    capacity: '5kg',
    price: new Decimal('28000.00'),
    quantityInStock: 22,
    sku: 'FE-CO2-5KG',
    brand: 'Guardian',
    expirationPeriodMonths: 24,
    serviceIntervalMonths: 12,
  },
  {
    productName: 'AFFF Foam 6 Litre',
    productType: ProductType.FOAM,
    description: 'Aqueous film-forming foam for Class A and B fires',
    capacity: '6L',
    price: new Decimal('9500.00'),
    quantityInStock: 5,
    sku: 'FE-FOAM-6L',
    brand: 'AquaGuard',
    expirationPeriodMonths: 18,
    serviceIntervalMonths: 6,
  },
  {
    productName: 'Water Extinguisher 9 Litre',
    productType: ProductType.WATER,
    description: 'Water-based extinguisher for Class A combustibles',
    capacity: '9L',
    price: new Decimal('7200.00'),
    quantityInStock: 18,
    sku: 'FE-WATER-9L',
    brand: 'HydroShield',
    expirationPeriodMonths: 12,
    serviceIntervalMonths: 6,
  },
  {
    productName: 'Wet Chemical 6 Litre',
    productType: ProductType.WET_CHEMICAL,
    description: 'Kitchen-class wet chemical for cooking oil fires',
    capacity: '6L',
    price: new Decimal('18500.00'),
    quantityInStock: 14,
    sku: 'FE-WC-6L',
    brand: 'ChefSafe',
    expirationPeriodMonths: 12,
    serviceIntervalMonths: 6,
  },
  {
    productName: 'Fire Blanket 1.2m x 1.2m',
    productType: ProductType.FIRE_BLANKET,
    description: 'Fiberglass fire blanket with wall-mount case',
    capacity: '1.2m x 1.2m',
    price: new Decimal('2800.00'),
    quantityInStock: 60,
    sku: 'FE-FB-120',
    brand: 'ShieldTex',
    expirationPeriodMonths: 60,
    serviceIntervalMonths: 12,
  },
  {
    productName: 'Clean Agent FE-36 2kg',
    productType: ProductType.OTHER,
    description: 'Clean agent extinguisher for sensitive equipment areas',
    capacity: '2kg',
    price: new Decimal('32000.00'),
    quantityInStock: 0,
    sku: 'FE-CA-2KG',
    brand: 'EcoExtinguish',
    expirationPeriodMonths: 24,
    serviceIntervalMonths: 12,
  },
];

async function main() {
  console.log('Seeding inventory service...');

  for (const data of products) {
    const status = stockStatus(data.quantityInStock);
    await prisma.product.upsert({
      where: { sku: data.sku },
      update: {
        ...data,
        stockStatus: status,
      },
      create: {
        ...data,
        stockStatus: status,
      },
    });
  }

  const lowStockProducts = await prisma.product.findMany({
    where: { stockStatus: { in: [StockStatus.low_stock, StockStatus.out_of_stock] } },
  });

  for (const product of lowStockProducts) {
    const existing = await prisma.stockAlert.findFirst({
      where: { productId: product.id, resolved: false },
    });
    if (!existing) {
      await prisma.stockAlert.create({
        data: {
          productId: product.id,
          alertType: product.stockStatus,
          message: `${product.productName} (${product.sku}) is ${product.stockStatus.replace('_', ' ')}: ${product.quantityInStock} units remaining`,
        },
      });
    }
  }

  console.log(`Seeded ${products.length} products`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
