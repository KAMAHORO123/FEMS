import { prisma } from '../prisma/client.js';
import { fetchProduct } from './inventory.client.js';

export class CartService {
  async getOrCreateCart(customerId: string, userId: string) {
    return prisma.cart.upsert({
      where: { customerId },
      update: {},
      create: { customerId, userId },
      include: { items: { orderBy: { createdAt: 'asc' } } },
    });
  }

  async getCart(customerId: string) {
    return prisma.cart.findUnique({
      where: { customerId },
      include: { items: { orderBy: { createdAt: 'asc' } } },
    });
  }

  async addItem(
    customerId: string,
    userId: string,
    item: {
      productId: string;
      productName: string;
      productType?: string;
      quantity: number;
      unitPrice: number;
      expirationDate?: string;
      expirationPeriodMonths?: number;
      serviceIntervalMonths?: number;
    }
  ) {
    const product = await fetchProduct(item.productId);
    if (product && product.quantityInStock < item.quantity) {
      throw new Error(`Insufficient stock for ${product.productName}`);
    }

    const expirationDate = item.expirationDate ?? product?.expirationDate ?? undefined;
    const expirationPeriodMonths =
      item.expirationPeriodMonths ?? product?.expirationPeriodMonths ?? 12;
    const serviceIntervalMonths =
      item.serviceIntervalMonths ?? product?.serviceIntervalMonths ?? 6;
    const expirationDateValue = expirationDate ? new Date(`${expirationDate}T00:00:00.000Z`) : null;

    const cart = await this.getOrCreateCart(customerId, userId);

    return prisma.cartItem.upsert({
      where: {
        cartId_productId: { cartId: cart.id, productId: item.productId },
      },
      update: {
        quantity: { increment: item.quantity },
        unitPrice: item.unitPrice,
        productName: item.productName,
        productType: item.productType ?? product?.productType,
        expirationDate: expirationDateValue,
        expirationPeriodMonths,
        serviceIntervalMonths,
      },
      create: {
        cartId: cart.id,
        productId: item.productId,
        productName: item.productName,
        productType: item.productType ?? product?.productType,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        expirationDate: expirationDateValue,
        expirationPeriodMonths,
        serviceIntervalMonths,
      },
    });
  }

  async updateItemQuantity(customerId: string, itemId: string, quantity: number) {
    const cart = await this.getCart(customerId);
    if (!cart) throw new Error('Cart not found');

    const item = cart.items.find((i) => i.id === itemId);
    if (!item) throw new Error('Cart item not found');

    const product = await fetchProduct(item.productId);
    if (product && product.quantityInStock < quantity) {
      throw new Error(`Insufficient stock for ${product.productName}`);
    }

    return prisma.cartItem.update({
      where: { id: itemId },
      data: { quantity },
    });
  }

  async removeItem(customerId: string, itemId: string) {
    const cart = await this.getCart(customerId);
    if (!cart) throw new Error('Cart not found');

    const item = cart.items.find((i) => i.id === itemId);
    if (!item) throw new Error('Cart item not found');

    await prisma.cartItem.delete({ where: { id: itemId } });
  }

  async clearCart(customerId: string) {
    const cart = await this.getCart(customerId);
    if (!cart) return;
    await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
  }
}
