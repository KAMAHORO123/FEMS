import {
  Prisma,
  ServiceRequestStatus,
  ServiceRequestType,
} from '../generated/prisma/index.js';
import {
  addMonths,
  EventBus,
  EventType,
  paginationMeta,
  parsePagination,
  ServiceCompletedPayload,
} from '@fems/shared';
import { prisma } from '../prisma/client.js';
import { recordAssetService } from './asset.client.js';

export interface ServiceRequestedPayload {
  serviceRequestId: string;
  requestNumber: string;
  customerId: string;
  assetId: string;
  type: string;
  status: string;
  description?: string;
}

export interface TechnicianAssignedPayload {
  serviceRequestId: string;
  requestNumber: string;
  customerId: string;
  assetId: string;
  technicianId: string;
  technicianName?: string;
  assignedBy?: string;
}

export interface ServiceRequestListQuery {
  page?: number;
  limit?: number;
  status?: ServiceRequestStatus;
  type?: ServiceRequestType;
  customerId?: string;
  assetId?: string;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

const requestInclude = {
  assignment: true,
  notes: { orderBy: { createdAt: 'desc' as const } },
  completion: true,
};

function generateRequestNumber(): string {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
  return `SR-${date}-${random}`;
}

export class ServiceRequestService {
  constructor(private eventBus: EventBus) {}

  async list(query: ServiceRequestListQuery) {
    const { page, limit, skip } = parsePagination(query as Record<string, unknown>);
    const where: Prisma.ServiceRequestWhereInput = {};

    if (query.customerId) where.customerId = query.customerId;
    if (query.assetId) where.assetId = query.assetId;
    if (query.status) where.status = query.status;
    if (query.type) where.type = query.type;

    if (query.search) {
      const term = query.search.trim();
      where.OR = [
        { requestNumber: { contains: term, mode: 'insensitive' } },
        { description: { contains: term, mode: 'insensitive' } },
      ];
    }

    const sortField = ['createdAt', 'scheduledDate', 'status', 'requestNumber'].includes(
      query.sortBy || ''
    )
      ? query.sortBy!
      : 'createdAt';
    const sortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';

    const [requests, total] = await Promise.all([
      prisma.serviceRequest.findMany({
        where,
        include: requestInclude,
        orderBy: { [sortField]: sortOrder },
        skip,
        take: limit,
      }),
      prisma.serviceRequest.count({ where }),
    ]);

    return { requests, meta: paginationMeta(page, limit, total) };
  }

  async listByCustomer(customerId: string, query: ServiceRequestListQuery) {
    return this.list({ ...query, customerId });
  }

  async listAssignedToTechnician(technicianId: string, query: ServiceRequestListQuery) {
    const { page, limit, skip } = parsePagination(query as Record<string, unknown>);
    const where: Prisma.ServiceRequestWhereInput = {
      assignment: { technicianId },
      status: { not: ServiceRequestStatus.Cancelled },
    };

    if (query.status) where.status = query.status;
    if (query.type) where.type = query.type;

    const sortField = ['createdAt', 'scheduledDate', 'status', 'requestNumber'].includes(
      query.sortBy || ''
    )
      ? query.sortBy!
      : 'scheduledDate';
    const sortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';

    const [requests, total] = await Promise.all([
      prisma.serviceRequest.findMany({
        where,
        include: requestInclude,
        orderBy: { [sortField]: sortOrder },
        skip,
        take: limit,
      }),
      prisma.serviceRequest.count({ where }),
    ]);

    return { requests, meta: paginationMeta(page, limit, total) };
  }

  async getById(id: string) {
    return prisma.serviceRequest.findUnique({
      where: { id },
      include: requestInclude,
    });
  }

  async create(
    input: {
      customerId: string;
      assetId: string;
      type: ServiceRequestType;
      description?: string;
      scheduledDate?: string;
      priority?: string;
    },
    requestedByUserId?: string
  ) {
    let requestNumber = generateRequestNumber();
    while (await prisma.serviceRequest.findUnique({ where: { requestNumber } })) {
      requestNumber = generateRequestNumber();
    }

    const request = await prisma.serviceRequest.create({
      data: {
        requestNumber,
        customerId: input.customerId,
        assetId: input.assetId,
        requestedByUserId,
        type: input.type,
        status: ServiceRequestStatus.Pending,
        description: input.description,
        scheduledDate: input.scheduledDate ? new Date(input.scheduledDate) : undefined,
        priority: input.priority ?? 'normal',
      },
      include: requestInclude,
    });

    await this.publishServiceRequested(request);
    return request;
  }

  async assignTechnician(
    id: string,
    input: {
      technicianId: string;
      technicianName?: string;
      notes?: string;
      scheduledDate?: string;
    },
    assignedBy?: string
  ) {
    const existing = await prisma.serviceRequest.findUnique({
      where: { id },
      include: { assignment: true },
    });

    if (!existing) throw new Error('Service request not found');
    if (existing.status === ServiceRequestStatus.Completed) {
      throw new Error('Cannot assign a completed service request');
    }
    if (existing.status === ServiceRequestStatus.Cancelled) {
      throw new Error('Cannot assign a cancelled service request');
    }

    const request = await prisma.serviceRequest.update({
      where: { id },
      data: {
        status: ServiceRequestStatus.Assigned,
        scheduledDate: input.scheduledDate
          ? new Date(input.scheduledDate)
          : existing.scheduledDate,
        assignment: {
          upsert: {
            create: {
              technicianId: input.technicianId,
              technicianName: input.technicianName,
              assignedBy,
              notes: input.notes,
            },
            update: {
              technicianId: input.technicianId,
              technicianName: input.technicianName,
              assignedBy,
              notes: input.notes,
              assignedAt: new Date(),
            },
          },
        },
      },
      include: requestInclude,
    });

    await this.publishTechnicianAssigned(request);
    return request;
  }

  async updateStatus(id: string, status: ServiceRequestStatus) {
    const existing = await prisma.serviceRequest.findUnique({ where: { id } });
    if (!existing) throw new Error('Service request not found');

    if (existing.status === ServiceRequestStatus.Completed) {
      throw new Error('Completed service requests cannot be updated');
    }

    if (status === ServiceRequestStatus.Assigned && !existing) {
      throw new Error('Invalid status transition');
    }

    if (
      status === ServiceRequestStatus.InProgress &&
      existing.status !== ServiceRequestStatus.Assigned &&
      existing.status !== ServiceRequestStatus.InProgress
    ) {
      throw new Error('Only assigned requests can be marked in progress');
    }

    return prisma.serviceRequest.update({
      where: { id },
      data: { status },
      include: requestInclude,
    });
  }

  async addNote(
    id: string,
    content: string,
    createdBy?: string,
    authorRole?: string
  ) {
    const existing = await prisma.serviceRequest.findUnique({ where: { id } });
    if (!existing) throw new Error('Service request not found');

    const note = await prisma.serviceNote.create({
      data: {
        serviceRequestId: id,
        content,
        createdBy,
        authorRole,
      },
    });

    const request = await this.getById(id);
    return { note, request };
  }

  async complete(
    id: string,
    input: {
      summary: string;
      workPerformed?: string;
      partsUsed?: string;
      nextServiceDate?: string;
      nextExpirationDate?: string;
      serviceIntervalMonths?: number;
    },
    technicianId: string,
    technicianName?: string,
    authHeaders: Record<string, string> = {}
  ) {
    const existing = await prisma.serviceRequest.findUnique({
      where: { id },
      include: { assignment: true, completion: true },
    });

    if (!existing) throw new Error('Service request not found');
    if (existing.completion) throw new Error('Service request is already completed');
    if (!existing.assignment) throw new Error('Service request has no assigned technician');
    if (existing.assignment.technicianId !== technicianId) {
      throw new Error('Only the assigned technician can complete this request');
    }
    if (
      existing.status !== ServiceRequestStatus.Assigned &&
      existing.status !== ServiceRequestStatus.InProgress
    ) {
      throw new Error('Only assigned or in-progress requests can be completed');
    }

    const completedAt = new Date();
    const nextServiceDate = input.nextServiceDate
      ? new Date(input.nextServiceDate)
      : input.serviceIntervalMonths
        ? addMonths(completedAt, input.serviceIntervalMonths)
        : addMonths(completedAt, 12);

    const nextExpirationDate = input.nextExpirationDate
      ? new Date(input.nextExpirationDate)
      : undefined;

    const request = await prisma.serviceRequest.update({
      where: { id },
      data: {
        status: ServiceRequestStatus.Completed,
        completion: {
          create: {
            technicianId,
            completedAt,
            summary: input.summary,
            workPerformed: input.workPerformed,
            partsUsed: input.partsUsed,
            nextServiceDate,
            nextExpirationDate,
          },
        },
      },
      include: requestInclude,
    });

    await recordAssetService(
      existing.assetId,
      {
        serviceType: existing.type,
        serviceDate: completedAt.toISOString(),
        technicianId,
        technicianName,
        notes: [input.summary, input.workPerformed].filter(Boolean).join(' — '),
        nextServiceDate: nextServiceDate.toISOString(),
        updateExpirationDate: nextExpirationDate?.toISOString(),
      },
      authHeaders
    );

    const payload: ServiceCompletedPayload = {
      serviceRequestId: request.id,
      assetId: request.assetId,
      customerId: request.customerId,
      technicianId,
      serviceType: request.type,
      nextServiceDate: nextServiceDate.toISOString(),
      nextExpirationDate: nextExpirationDate?.toISOString(),
    };

    await this.eventBus.publish(EventType.SERVICE_COMPLETED, payload);

    return request;
  }

  private async publishServiceRequested(request: {
    id: string;
    requestNumber: string;
    customerId: string;
    assetId: string;
    type: ServiceRequestType;
    status: ServiceRequestStatus;
    description: string | null;
  }) {
    const payload: ServiceRequestedPayload = {
      serviceRequestId: request.id,
      requestNumber: request.requestNumber,
      customerId: request.customerId,
      assetId: request.assetId,
      type: request.type,
      status: request.status,
      description: request.description ?? undefined,
    };
    await this.eventBus.publish(EventType.SERVICE_REQUESTED, payload);
  }

  private async publishTechnicianAssigned(request: {
    id: string;
    requestNumber: string;
    customerId: string;
    assetId: string;
    assignment: {
      technicianId: string;
      technicianName: string | null;
      assignedBy: string | null;
    } | null;
  }) {
    if (!request.assignment) return;

    const payload: TechnicianAssignedPayload = {
      serviceRequestId: request.id,
      requestNumber: request.requestNumber,
      customerId: request.customerId,
      assetId: request.assetId,
      technicianId: request.assignment.technicianId,
      technicianName: request.assignment.technicianName ?? undefined,
      assignedBy: request.assignment.assignedBy ?? undefined,
    };
    await this.eventBus.publish(EventType.TECHNICIAN_ASSIGNED, payload);
  }
}
