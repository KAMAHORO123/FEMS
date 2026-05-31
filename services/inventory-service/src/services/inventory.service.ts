import { InventoryTransactionType, Prisma, ProductType, StockStatus } from '../generated/prisma/index.js';
import { Decimal } from '@prisma/client/runtime/library';
import {
  EventBus,
  EventType,
  OrderCompletedPayload,
  parsePagination,
  paginationMeta,
} from '@fems/shared';
import { prisma } from '../prisma/client.js';

const LOW_STOCK_THRESHOLD = parseInt(process.env.LOW_STOCK_THRESHOLD || '10', 10);

function parseExpirationDate(value?: string): Date | undefined {
  if (!value) return undefined;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error('Invalid expiration date');
  }
  return parsed;
}

function monthsUntilExpiration(expirationDate: Date): number {
  const now = new Date();
  const months =
    (expirationDate.getUTCFullYear() - now.getUTCFullYear()) * 12 +
    (expirationDate.getUTCMonth() - now.getUTCMonth());
  const dayAdjusted = expirationDate.getUTCDate() < now.getUTCDate() ? months - 1 : months;
  return Math.max(1, dayAdjusted);
}

function resolveProductExpiration(input: {
  expirationDate?: string;
  expirationPeriodMonths?: number;
}): { expirationDate?: Date; expirationPeriodMonths: number } {
  const parsedDate = parseExpirationDate(input.expirationDate);
  if (parsedDate) {
    return {
      expirationDate: parsedDate,
      expirationPeriodMonths: monthsUntilExpiration(parsedDate),
    };
  }
  return {
    expirationPeriodMonths: input.expirationPeriodMonths ?? 12,
  };
}

export interface ProductListQuery {
  page?: number;
  limit?: number;
  search?: string;
  productType?: ProductType;
  stockStatus?: StockStatus;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface StockAdjustmentInput {
  quantityChange: number;
  type: InventoryTransactionType;
  referenceId?: string;
  referenceType?: string;
  notes?: string;
  createdBy?: string;
}

export class InventoryService {
  constructor(private eventBus: EventBus) {}

  computeStockStatus(quantity: number): StockStatus {
    if (quantity <= 0) return StockStatus.out_of_stock;
    if (quantity <= LOW_STOCK_THRESHOLD) return StockStatus.low_stock;
    return StockStatus.available;
  }

  async listProducts(query: ProductListQuery) {
    const { page, limit, skip } = parsePagination(query as Record<string, unknown>);
    const where: Prisma.ProductWhereInput = { deletedAt: null };

    if (query.productType) where.productType = query.productType;
    if (query.stockStatus) where.stockStatus = query.stockStatus;

    if (query.search) {
      const term = query.search.trim();
      where.OR = [
        { productName: { contains: term, mode: 'insensitive' } },
        { sku: { contains: term, mode: 'insensitive' } },
        { brand: { contains: term, mode: 'insensitive' } },
        { description: { contains: term, mode: 'insensitive' } },
      ];
    }

    const sortField = ['productName', 'price', 'quantityInStock', 'createdAt', 'sku'].includes(
      query.sortBy || ''
    )
      ? query.sortBy!
      : 'productName';
    const sortOrder = query.sortOrder === 'desc' ? 'desc' : 'asc';

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortField]: sortOrder },
      }),
      prisma.product.count({ where }),
    ]);

    return {
      products: products.map((p) => this.serializeProduct(p)),
      meta: paginationMeta(page, limit, total),
    };
  }

  async getProductById(id: string) {
    const product = await prisma.product.findFirst({
      where: { id, deletedAt: null },
      include: {
        transactions: { orderBy: { createdAt: 'desc' }, take: 20 },
        stockAlerts: { where: { resolved: false }, orderBy: { createdAt: 'desc' } },
      },
    });
    return product ? this.serializeProduct({ ...product, price: product.price }) : null;
  }

  async createProduct(data: {
    productName: string;
    productType: ProductType;
    description?: string;
    capacity: string;
    price: number;
    quantityInStock?: number;
    sku: string;
    brand?: string;
    imageUrl?: string;
    expirationDate?: string;
    expirationPeriodMonths?: number;
    serviceIntervalMonths?: number;
  }) {
    const qty = data.quantityInStock ?? 0;
    const stockStatus = this.computeStockStatus(qty);
    const expiration = resolveProductExpiration(data);

    const product = await prisma.product.create({
      data: {
        productName: data.productName,
        productType: data.productType,
        description: data.description,
        capacity: data.capacity,
        price: new Decimal(data.price),
        quantityInStock: qty,
        sku: data.sku,
        brand: data.brand,
        imageUrl: data.imageUrl,
        expirationDate: expiration.expirationDate,
        expirationPeriodMonths: expiration.expirationPeriodMonths,
        serviceIntervalMonths: data.serviceIntervalMonths,
        stockStatus,
      },
    });

    if (stockStatus !== StockStatus.available) {
      await this.createStockAlert(product.id, product.productName, product.sku, qty, stockStatus);
      await this.publishLowStock(product);
    }

    return this.serializeProduct(product);
  }

  async updateProduct(
    id: string,
    data: Partial<{
      productName: string;
      productType: ProductType;
      description: string | null;
      capacity: string;
      price: number;
      sku: string;
      brand: string | null;
      imageUrl: string | null;
      expirationDate?: string;
      expirationPeriodMonths: number;
      serviceIntervalMonths: number;
    }>
  ) {
    const { expirationDate: expirationDateInput, expirationPeriodMonths, ...rest } = data;
    const updateData: Prisma.ProductUpdateInput = { ...rest };
    if (data.price !== undefined) {
      updateData.price = new Decimal(data.price);
    }
    if (expirationDateInput !== undefined) {
      const expiration = resolveProductExpiration({
        expirationDate: expirationDateInput,
        expirationPeriodMonths,
      });
      updateData.expirationDate = expiration.expirationDate ?? null;
      updateData.expirationPeriodMonths = expiration.expirationPeriodMonths;
    } else if (expirationPeriodMonths !== undefined) {
      updateData.expirationPeriodMonths = expirationPeriodMonths;
    }

    const product = await prisma.product.update({
      where: { id },
      data: updateData,
    });

    return this.serializeProduct(product);
  }

  async deleteProduct(id: string) {
    return prisma.product.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async adjustStock(productId: string, input: StockAdjustmentInput) {
    return prisma.$transaction(async (tx) => {
      const product = await tx.product.findFirst({
        where: { id: productId, deletedAt: null },
      });
      if (!product) return null;

      const quantityBefore = product.quantityInStock;
      const quantityAfter = quantityBefore + input.quantityChange;
      if (quantityAfter < 0) {
        throw new Error('Insufficient stock');
      }

      const stockStatus = this.computeStockStatus(quantityAfter);
      const previousStatus = product.stockStatus;

      const updated = await tx.product.update({
        where: { id: productId },
        data: { quantityInStock: quantityAfter, stockStatus },
      });

      await tx.inventoryTransaction.create({
        data: {
          productId,
          type: input.type,
          quantityChange: input.quantityChange,
          quantityBefore,
          quantityAfter,
          referenceId: input.referenceId,
          referenceType: input.referenceType,
          notes: input.notes,
          createdBy: input.createdBy,
        },
      });

      if (
        stockStatus === StockStatus.low_stock ||
        stockStatus === StockStatus.out_of_stock
      ) {
        if (previousStatus === StockStatus.available || previousStatus !== stockStatus) {
          await tx.stockAlert.create({
            data: {
              productId,
              alertType: stockStatus,
              message: `${updated.productName} (${updated.sku}) is ${stockStatus.replace('_', ' ')}: ${quantityAfter} units remaining`,
            },
          });
        }
      }

      const serialized = { product: this.serializeProduct(updated), stockStatus, quantityAfter };

      if (
        stockStatus === StockStatus.low_stock ||
        stockStatus === StockStatus.out_of_stock
      ) {
        await this.publishLowStock(updated);
      }

      return serialized;
    });
  }

  async reduceStockForOrder(input: {
    orderId: string;
    orderNumber?: string;
    userId?: string;
    items: Array<{ productId: string; quantity: number }>;
  }) {
    const results = [];

    for (const item of input.items) {
      const existing = await prisma.inventoryTransaction.findFirst({
        where: {
          productId: item.productId,
          referenceId: input.orderId,
          referenceType: 'order',
          type: InventoryTransactionType.sale,
        },
      });

      if (existing) {
        const product = await prisma.product.findFirst({
          where: { id: item.productId, deletedAt: null },
        });
        if (product) {
          results.push({ product: this.serializeProduct(product), skipped: true });
        }
        continue;
      }

      const result = await this.adjustStock(item.productId, {
        quantityChange: -item.quantity,
        type: InventoryTransactionType.sale,
        referenceId: input.orderId,
        referenceType: 'order',
        notes: input.orderNumber ? `Order ${input.orderNumber}` : `Order ${input.orderId}`,
        createdBy: input.userId,
      });

      if (result) {
        results.push(result);
      }
    }

    return results;
  }

  async handleOrderCompleted(payload: OrderCompletedPayload) {
    return this.reduceStockForOrder({
      orderId: payload.orderId,
      orderNumber: payload.orderNumber,
      userId: payload.userId,
      items: payload.items.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
      })),
    });
  }

  async getLowStockProducts() {
    const products = await prisma.product.findMany({
      where: {
        deletedAt: null,
        stockStatus: { in: [StockStatus.low_stock, StockStatus.out_of_stock] },
      },
      orderBy: { quantityInStock: 'asc' },
    });
    return products.map((p) => this.serializeProduct(p));
  }

  async getActiveAlerts() {
    return prisma.stockAlert.findMany({
      where: { resolved: false },
      include: {
        product: {
          select: {
            id: true,
            productName: true,
            sku: true,
            quantityInStock: true,
            stockStatus: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async resolveAlert(alertId: string) {
    return prisma.stockAlert.update({
      where: { id: alertId },
      data: { resolved: true, resolvedAt: new Date() },
    });
  }

  private async createStockAlert(
    productId: string,
    productName: string,
    sku: string,
    quantity: number,
    status: StockStatus
  ) {
    const existing = await prisma.stockAlert.findFirst({
      where: { productId, resolved: false, alertType: status },
    });
    if (existing) return existing;

    return prisma.stockAlert.create({
      data: {
        productId,
        alertType: status,
        message: `${productName} (${sku}) is ${status.replace('_', ' ')}: ${quantity} units remaining`,
      },
    });
  }

  private async publishLowStock(product: {
    id: string;
    productName: string;
    sku: string;
    quantityInStock: number;
    stockStatus: StockStatus;
    productType: ProductType;
  }) {
    await this.eventBus.publish(EventType.PRODUCT_LOW_STOCK, {
      productId: product.id,
      productName: product.productName,
      sku: product.sku,
      quantityInStock: product.quantityInStock,
      stockStatus: product.stockStatus,
      productType: product.productType,
      threshold: LOW_STOCK_THRESHOLD,
    });
  }

  private serializeProduct<T extends { price: Decimal; expirationDate?: Date | null }>(product: T) {
    return {
      ...product,
      price: product.price.toNumber(),
      expirationDate: product.expirationDate
        ? product.expirationDate.toISOString().slice(0, 10)
        : null,
    };
  }
}
