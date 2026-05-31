import { DeliveryStatus, PaymentStatus, Prisma } from '../generated/prisma/index.js';
import { paginationMeta, parsePagination } from '@fems/shared';
import { prisma } from '../prisma/client.js';

export class OrderService {
  async listOrders(query: Record<string, unknown>, customerIdFilter?: string) {
    const { page, limit, skip } = parsePagination(query);
    const search = query.search as string | undefined;
    const paymentStatus = query.paymentStatus as PaymentStatus | undefined;
    const deliveryStatus = query.deliveryStatus as DeliveryStatus | undefined;
    const customerId = (query.customerId as string | undefined) || customerIdFilter;
    const sortBy = (query.sortBy as string) || 'orderDate';
    const sortOrder = (query.sortOrder as 'asc' | 'desc') || 'desc';

    const where: Prisma.OrderWhereInput = {};
    if (customerId) where.customerId = customerId;
    if (paymentStatus) where.paymentStatus = paymentStatus;
    if (deliveryStatus) where.deliveryStatus = deliveryStatus;
    if (search) {
      where.OR = [
        { orderNumber: { contains: search, mode: 'insensitive' } },
        { deliveryAddress: { contains: search, mode: 'insensitive' } },
        { deliveryCity: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: {
          items: true,
          payments: true,
          invoices: { select: { id: true, invoiceNumber: true, pdfUrl: true } },
        },
        orderBy: { [sortBy]: sortOrder },
        skip,
        take: limit,
      }),
      prisma.order.count({ where }),
    ]);

    return { orders, meta: paginationMeta(page, limit, total) };
  }

  async getOrderById(id: string, customerIdFilter?: string) {
    const where: Prisma.OrderWhereInput = { id };
    if (customerIdFilter) where.customerId = customerIdFilter;

    return prisma.order.findFirst({
      where,
      include: {
        items: true,
        payments: true,
        invoices: true,
      },
    });
  }

  async updateOrderStatus(
    id: string,
    data: { paymentStatus?: PaymentStatus; deliveryStatus?: DeliveryStatus }
  ) {
    return prisma.order.update({
      where: { id },
      data,
      include: { items: true, payments: true, invoices: true },
    });
  }
}
