import { CustomerType, Prisma } from '../generated/prisma/index.js';
import { EventBus, EventType, parsePagination, paginationMeta } from '@fems/shared';
import { prisma } from '../prisma/client.js';

export interface UserRegisteredPayload {
  userId: string;
  email: string;
  fullName?: string;
  phoneNumber?: string;
  role: string;
}

export interface CustomerListQuery {
  page?: number;
  limit?: number;
  search?: string;
  customerType?: CustomerType;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  includeDeleted?: boolean;
}

export class CustomerService {
  constructor(private eventBus: EventBus) {}

  async handleUserRegistered(payload: UserRegisteredPayload) {
    if (payload.role !== 'Customer') return null;

    const existing = await prisma.customer.findFirst({
      where: {
        OR: [{ userId: payload.userId }, { email: payload.email }],
        deletedAt: null,
      },
    });
    if (existing) {
      if (!existing.userId && payload.userId) {
        return prisma.customer.update({
          where: { id: existing.id },
          data: { userId: payload.userId },
        });
      }
      return existing;
    }

    const customer = await prisma.customer.create({
      data: {
        fullName: payload.fullName || payload.email.split('@')[0],
        email: payload.email,
        phoneNumber: payload.phoneNumber || 'N/A',
        customerType: CustomerType.individual,
        userId: payload.userId,
      },
    });

    await this.publishCustomerCreated(customer);
    return customer;
  }

  async list(query: CustomerListQuery) {
    const { page, limit, skip } = parsePagination(query as Record<string, unknown>);
    const where: Prisma.CustomerWhereInput = {};

    if (!query.includeDeleted) {
      where.deletedAt = null;
    }

    if (query.customerType) {
      where.customerType = query.customerType;
    }

    if (query.search) {
      const term = query.search.trim();
      where.OR = [
        { fullName: { contains: term, mode: 'insensitive' } },
        { email: { contains: term, mode: 'insensitive' } },
        { phoneNumber: { contains: term, mode: 'insensitive' } },
        { nationalIdOrPassport: { contains: term, mode: 'insensitive' } },
      ];
    }

    const sortField = ['fullName', 'email', 'createdAt', 'customerType'].includes(query.sortBy || '')
      ? query.sortBy!
      : 'createdAt';
    const sortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';

    const [customers, total] = await Promise.all([
      prisma.customer.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortField]: sortOrder },
        include: {
          addresses: { where: { isPrimary: true }, take: 1 },
          _count: { select: { customerNotes: true, addresses: true } },
        },
      }),
      prisma.customer.count({ where }),
    ]);

    return { customers, meta: paginationMeta(page, limit, total) };
  }

  async getById(id: string, includeDeleted = false) {
    return prisma.customer.findFirst({
      where: { id, ...(includeDeleted ? {} : { deletedAt: null }) },
      include: {
        addresses: { orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }] },
        customerNotes: { orderBy: { createdAt: 'desc' } },
      },
    });
  }

  async getContactById(id: string) {
    return prisma.customer.findFirst({
      where: { id, deletedAt: null },
      select: {
        id: true,
        fullName: true,
        email: true,
        phoneNumber: true,
        userId: true,
      },
    });
  }

  async getByUserId(userId: string) {
    return prisma.customer.findFirst({
      where: { userId, deletedAt: null },
      include: {
        addresses: { orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }] },
        customerNotes: { orderBy: { createdAt: 'desc' }, take: 10 },
      },
    });
  }

  async create(data: Prisma.CustomerCreateInput) {
    const customer = await prisma.customer.create({ data });
    await this.publishCustomerCreated(customer);
    return customer;
  }

  async update(id: string, data: Prisma.CustomerUpdateInput) {
    return prisma.customer.update({
      where: { id },
      data,
    });
  }

  async softDelete(id: string) {
    return prisma.customer.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async restore(id: string) {
    return prisma.customer.update({
      where: { id },
      data: { deletedAt: null },
    });
  }

  async addAddress(customerId: string, data: Omit<Prisma.CustomerAddressCreateInput, 'customer'>) {
    if (data.isPrimary) {
      await prisma.customerAddress.updateMany({
        where: { customerId },
        data: { isPrimary: false },
      });
    }
    return prisma.customerAddress.create({
      data: { ...data, customer: { connect: { id: customerId } } },
    });
  }

  async updateAddress(addressId: string, customerId: string, data: Prisma.CustomerAddressUpdateInput) {
    if (data.isPrimary === true) {
      await prisma.customerAddress.updateMany({
        where: { customerId },
        data: { isPrimary: false },
      });
    }
    return prisma.customerAddress.update({
      where: { id: addressId, customerId },
      data,
    });
  }

  async deleteAddress(addressId: string, customerId: string) {
    return prisma.customerAddress.delete({
      where: { id: addressId, customerId },
    });
  }

  async addNote(customerId: string, content: string, createdBy?: string) {
    return prisma.customerNote.create({
      data: { customerId, content, createdBy },
    });
  }

  async deleteNote(noteId: string, customerId: string) {
    return prisma.customerNote.delete({
      where: { id: noteId, customerId },
    });
  }

  private async publishCustomerCreated(customer: {
    id: string;
    userId: string | null;
    fullName: string;
    email: string;
    phoneNumber: string;
    customerType: CustomerType;
  }) {
    await this.eventBus.publish(EventType.CUSTOMER_CREATED, {
      customerId: customer.id,
      userId: customer.userId,
      fullName: customer.fullName,
      email: customer.email,
      phoneNumber: customer.phoneNumber,
      customerType: customer.customerType,
    });
  }
}
