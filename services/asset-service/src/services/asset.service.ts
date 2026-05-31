import { AssetStatus, Prisma } from '../generated/prisma/index.js';
import {
  addMonths,
  AssetEventPayload,
  EventBus,
  EventType,
  generateAssetCode,
  OrderCompletedPayload,
  paginationMeta,
  parsePagination,
} from '@fems/shared';
import { prisma } from '../prisma/client.js';
import { notifyAssetEventHttp } from '../clients/service-notify.client.js';
import { notifyRefillBooked } from '../clients/notification.client.js';

export class AssetService {
  constructor(private eventBus: EventBus) {}

  async createFromOrder(payload: OrderCompletedPayload) {
    const createdAssets = [];

    for (const item of payload.items) {
      for (let i = 0; i < item.quantity; i++) {
        const purchaseDate = new Date();
        const expirationDate = item.expirationDate
          ? new Date(`${item.expirationDate}T00:00:00.000Z`)
          : addMonths(purchaseDate, item.expirationPeriodMonths);
        const nextServiceDate = addMonths(purchaseDate, item.serviceIntervalMonths);

        let assetCode = generateAssetCode();
        while (await prisma.fireExtinguisherAsset.findUnique({ where: { assetCode } })) {
          assetCode = generateAssetCode();
        }

        const asset = await prisma.fireExtinguisherAsset.create({
          data: {
            assetCode,
            customerId: payload.customerId,
            productId: item.productId,
            productName: item.productName,
            orderId: payload.orderId,
            invoiceId: payload.invoiceId,
            purchaseDate,
            serviceDate: purchaseDate,
            nextServiceDate,
            expirationDate,
            status: AssetStatus.Active,
            histories: {
              create: {
                eventType: 'AUTO_CREATED',
                description: `Asset auto-created from order ${payload.orderNumber}`,
                newStatus: AssetStatus.Active,
                metadata: { orderNumber: payload.orderNumber, unitIndex: i + 1 },
              },
            },
          },
        });

        await this.publishAssetCreated(asset, payload.userId);
        createdAssets.push(asset);
      }
    }

    return createdAssets;
  }

  async registerAsset(
    input: {
      customerId: string;
      productId: string;
      productName?: string;
      orderId?: string;
      invoiceId?: string;
      serialNumber?: string;
      purchaseDate?: string;
      installationLocation?: string;
      expirationPeriodMonths?: number;
      serviceIntervalMonths?: number;
      notes?: string;
    },
    createdBy?: string
  ) {
    if (input.serialNumber) {
      const existing = await prisma.fireExtinguisherAsset.findUnique({
        where: { serialNumber: input.serialNumber },
      });
      if (existing) throw new Error('Serial number already registered');
    }

    const purchaseDate = input.purchaseDate ? new Date(input.purchaseDate) : new Date();
    const expirationMonths = input.expirationPeriodMonths ?? 60;
    const serviceIntervalMonths = input.serviceIntervalMonths ?? 12;
    const expirationDate = addMonths(purchaseDate, expirationMonths);
    const nextServiceDate = addMonths(purchaseDate, serviceIntervalMonths);

    let assetCode = generateAssetCode();
    while (await prisma.fireExtinguisherAsset.findUnique({ where: { assetCode } })) {
      assetCode = generateAssetCode();
    }

    const asset = await prisma.fireExtinguisherAsset.create({
      data: {
        assetCode,
        customerId: input.customerId,
        productId: input.productId,
        productName: input.productName,
        orderId: input.orderId,
        invoiceId: input.invoiceId,
        serialNumber: input.serialNumber,
        purchaseDate,
        installationLocation: input.installationLocation,
        serviceDate: purchaseDate,
        nextServiceDate,
        expirationDate,
        status: AssetStatus.Active,
        notes: input.notes,
        histories: {
          create: {
            eventType: 'MANUAL_REGISTRATION',
            description: 'Asset manually registered',
            newStatus: AssetStatus.Active,
            createdBy,
          },
        },
      },
      include: { histories: true, serviceRecords: true },
    });

    await this.publishAssetCreated(asset);
    return asset;
  }

  async listAssets(query: Record<string, unknown>, customerIdFilter?: string) {
    const { page, limit, skip } = parsePagination(query);
    const search = query.search as string | undefined;
    const customerId = (query.customerId as string | undefined) || customerIdFilter;
    const productId = query.productId as string | undefined;
    const status = query.status as AssetStatus | undefined;
    const serialNumber = query.serialNumber as string | undefined;
    const sortBy = (query.sortBy as string) || 'createdAt';
    const sortOrder = (query.sortOrder as 'asc' | 'desc') || 'desc';

    const where: Prisma.FireExtinguisherAssetWhereInput = {};
    if (customerId) where.customerId = customerId;
    if (productId) where.productId = productId;
    if (status) where.status = status;
    if (serialNumber) where.serialNumber = { contains: serialNumber, mode: 'insensitive' };
    if (search) {
      where.OR = [
        { assetCode: { contains: search, mode: 'insensitive' } },
        { serialNumber: { contains: search, mode: 'insensitive' } },
        { productName: { contains: search, mode: 'insensitive' } },
        { installationLocation: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [assets, total] = await Promise.all([
      prisma.fireExtinguisherAsset.findMany({
        where,
        include: {
          serviceRecords: { orderBy: { serviceDate: 'desc' }, take: 3 },
        },
        orderBy: { [sortBy]: sortOrder },
        skip,
        take: limit,
      }),
      prisma.fireExtinguisherAsset.count({ where }),
    ]);

    return { assets, meta: paginationMeta(page, limit, total) };
  }

  async getAssetById(id: string, customerIdFilter?: string) {
    const where: Prisma.FireExtinguisherAssetWhereInput = { id };
    if (customerIdFilter) where.customerId = customerIdFilter;

    return prisma.fireExtinguisherAsset.findFirst({
      where,
      include: {
        histories: { orderBy: { createdAt: 'desc' } },
        serviceRecords: { orderBy: { serviceDate: 'desc' } },
      },
    });
  }

  async updateAsset(
    id: string,
    data: {
      installationLocation?: string;
      serialNumber?: string;
      status?: AssetStatus;
      notes?: string;
      serviceDate?: string;
      nextServiceDate?: string;
      expirationDate?: string;
    },
    updatedBy?: string
  ) {
    const existing = await prisma.fireExtinguisherAsset.findUnique({ where: { id } });
    if (!existing) throw new Error('Asset not found');

    if (data.serialNumber && data.serialNumber !== existing.serialNumber) {
      const duplicate = await prisma.fireExtinguisherAsset.findUnique({
        where: { serialNumber: data.serialNumber },
      });
      if (duplicate) throw new Error('Serial number already in use');
    }

    const updateData: Prisma.FireExtinguisherAssetUpdateInput = {
      installationLocation: data.installationLocation,
      serialNumber: data.serialNumber,
      status: data.status,
      notes: data.notes,
      serviceDate: data.serviceDate ? new Date(data.serviceDate) : undefined,
      nextServiceDate: data.nextServiceDate ? new Date(data.nextServiceDate) : undefined,
      expirationDate: data.expirationDate ? new Date(data.expirationDate) : undefined,
    };

    const asset = await prisma.fireExtinguisherAsset.update({
      where: { id },
      data: updateData,
    });

    if (data.status && data.status !== existing.status) {
      await prisma.assetHistory.create({
        data: {
          assetId: id,
          eventType: 'STATUS_CHANGE',
          description: `Status updated from ${existing.status} to ${data.status}`,
          oldStatus: existing.status,
          newStatus: data.status,
          createdBy: updatedBy,
        },
      });
    } else {
      await prisma.assetHistory.create({
        data: {
          assetId: id,
          eventType: 'UPDATED',
          description: 'Asset details updated',
          createdBy: updatedBy,
        },
      });
    }

    return asset;
  }

  async addServiceRecord(
    assetId: string,
    input: {
      serviceType: string;
      serviceDate?: string;
      technicianId?: string;
      technicianName?: string;
      notes?: string;
      nextServiceDate?: string;
      updateExpirationDate?: string;
    },
    createdBy?: string
  ) {
    const asset = await prisma.fireExtinguisherAsset.findUnique({ where: { id: assetId } });
    if (!asset) throw new Error('Asset not found');

    const serviceDate = input.serviceDate ? new Date(input.serviceDate) : new Date();
    const nextServiceDate = input.nextServiceDate ? new Date(input.nextServiceDate) : undefined;

    const [record, updatedAsset] = await prisma.$transaction([
      prisma.assetServiceRecord.create({
        data: {
          assetId,
          serviceType: input.serviceType,
          serviceDate,
          technicianId: input.technicianId,
          technicianName: input.technicianName,
          notes: input.notes,
          nextServiceDate,
        },
      }),
      prisma.fireExtinguisherAsset.update({
        where: { id: assetId },
        data: {
          serviceDate,
          nextServiceDate: nextServiceDate ?? asset.nextServiceDate,
          expirationDate: input.updateExpirationDate
            ? new Date(input.updateExpirationDate)
            : asset.expirationDate,
          status: AssetStatus.Serviced,
        },
      }),
      prisma.assetHistory.create({
        data: {
          assetId,
          eventType: 'SERVICE_RECORD',
          description: `${input.serviceType} service recorded`,
          oldStatus: asset.status,
          newStatus: AssetStatus.Serviced,
          createdBy,
          metadata: { serviceType: input.serviceType },
        },
      }),
    ]);

    return { record, asset: updatedAsset };
  }

  async getTimeline(assetId: string) {
    const [histories, serviceRecords] = await Promise.all([
      prisma.assetHistory.findMany({
        where: { assetId },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.assetServiceRecord.findMany({
        where: { assetId },
        orderBy: { serviceDate: 'desc' },
      }),
    ]);

    return { histories, serviceRecords };
  }

  async bookRefill(assetId: string, customerId: string) {
    const asset = await prisma.fireExtinguisherAsset.findFirst({
      where: { id: assetId, customerId },
    });
    if (!asset) throw new Error('Asset not found');
    if (asset.refillBookedAt) return asset;

    const updated = await prisma.fireExtinguisherAsset.update({
      where: { id: assetId },
      data: { refillBookedAt: new Date() },
    });

    await prisma.assetHistory.create({
      data: {
        assetId,
        eventType: 'REFILL_BOOKED',
        description: 'Customer booked an extinguisher refill',
        oldStatus: asset.status,
        newStatus: asset.status,
      },
    });

    await notifyRefillBooked(assetId, customerId);
    return updated;
  }

  private async publishAssetCreated(
    asset: {
      id: string;
      assetCode: string;
      customerId: string;
      productId: string;
      expirationDate: Date;
      status: AssetStatus;
    },
    userId?: string
  ) {
    const payload: AssetEventPayload = {
      assetId: asset.id,
      assetCode: asset.assetCode,
      customerId: asset.customerId,
      productId: asset.productId,
      expirationDate: asset.expirationDate.toISOString(),
      status: asset.status,
    };
    await this.eventBus.publish(EventType.ASSET_CREATED, payload);
    await notifyAssetEventHttp(EventType.ASSET_CREATED, { ...payload, userId });
  }
}

export class ExpiryCronService {
  constructor(private eventBus: EventBus) {}

  async runExpiryCheck(warningDays = 30) {
    const now = new Date();
    const warningDate = new Date();
    warningDate.setDate(warningDate.getDate() + warningDays);

    const expiringAssets = await prisma.fireExtinguisherAsset.findMany({
      where: {
        expirationDate: { lte: warningDate, gt: now },
        status: { in: [AssetStatus.Active, AssetStatus.Serviced] },
      },
    });

    for (const asset of expiringAssets) {
      if (asset.status === AssetStatus.ExpiringSoon) continue;

      const updated = await prisma.fireExtinguisherAsset.update({
        where: { id: asset.id },
        data: { status: AssetStatus.ExpiringSoon },
      });

      await prisma.assetHistory.create({
        data: {
          assetId: asset.id,
          eventType: 'EXPIRY_WARNING',
          description: `Asset expiring within ${warningDays} days`,
          oldStatus: asset.status,
          newStatus: AssetStatus.ExpiringSoon,
        },
      });

      const payload: AssetEventPayload = {
        assetId: updated.id,
        assetCode: updated.assetCode,
        customerId: updated.customerId,
        productId: updated.productId,
        expirationDate: updated.expirationDate.toISOString(),
        status: updated.status,
      };
      await this.eventBus.publish(EventType.ASSET_EXPIRING_SOON, payload);
      await notifyAssetEventHttp(EventType.ASSET_EXPIRING_SOON, payload);
    }

    const expiredAssets = await prisma.fireExtinguisherAsset.findMany({
      where: {
        expirationDate: { lte: now },
        status: { notIn: [AssetStatus.Expired, AssetStatus.HighRisk] },
      },
    });

    for (const asset of expiredAssets) {
      const updated = await prisma.fireExtinguisherAsset.update({
        where: { id: asset.id },
        data: { status: AssetStatus.Expired },
      });

      await prisma.assetHistory.create({
        data: {
          assetId: asset.id,
          eventType: 'EXPIRED',
          description: 'Asset has expired',
          oldStatus: asset.status,
          newStatus: AssetStatus.Expired,
        },
      });

      const payload: AssetEventPayload = {
        assetId: updated.id,
        assetCode: updated.assetCode,
        customerId: updated.customerId,
        productId: updated.productId,
        expirationDate: updated.expirationDate.toISOString(),
        status: updated.status,
      };
      await this.eventBus.publish(EventType.ASSET_EXPIRED, payload);
      await notifyAssetEventHttp(EventType.ASSET_EXPIRED, payload);
    }

    return {
      expiringSoonUpdated: expiringAssets.length,
      expiredUpdated: expiredAssets.length,
    };
  }
}

export async function handleOrderCompleted(eventBus: EventBus, payload: OrderCompletedPayload) {
  const service = new AssetService(eventBus);
  return service.createFromOrder(payload);
}
