import { PaymentStatus, Prisma } from '../generated/prisma/index.js';
import { paginationMeta, parsePagination } from '@fems/shared';
import { prisma } from '../prisma/client.js';

export class InvoiceService {
  async listInvoices(query: Record<string, unknown>, customerIdFilter?: string) {
    const { page, limit, skip } = parsePagination(query);
    const search = query.search as string | undefined;
    const customerId = (query.customerId as string | undefined) || customerIdFilter;
    const paymentStatus = query.paymentStatus as PaymentStatus | undefined;

    const where: Prisma.InvoiceWhereInput = {};
    if (customerId) where.customerId = customerId;
    if (paymentStatus) where.paymentStatus = paymentStatus;
    if (search) {
      where.OR = [
        { invoiceNumber: { contains: search, mode: 'insensitive' } },
        { customerName: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [invoices, total] = await Promise.all([
      prisma.invoice.findMany({
        where,
        include: {
          order: {
            select: { orderNumber: true, deliveryStatus: true },
          },
        },
        orderBy: { invoiceDate: 'desc' },
        skip,
        take: limit,
      }),
      prisma.invoice.count({ where }),
    ]);

    return { invoices, meta: paginationMeta(page, limit, total) };
  }

  async getInvoiceById(id: string, customerIdFilter?: string) {
    const where: Prisma.InvoiceWhereInput = { id };
    if (customerIdFilter) where.customerId = customerIdFilter;

    return prisma.invoice.findFirst({
      where,
      include: {
        order: { include: { items: true } },
      },
    });
  }

  async getInvoiceByNumber(invoiceNumber: string) {
    return prisma.invoice.findUnique({
      where: { invoiceNumber },
      include: { order: { include: { items: true } } },
    });
  }
}
