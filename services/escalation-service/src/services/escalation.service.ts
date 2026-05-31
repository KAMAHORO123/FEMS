import PDFDocument from 'pdfkit';
import {
  ComplianceActionType,
  EscalationStatus,
  Prisma,
  RiskLevel,
} from '../generated/prisma/index.js';
import {
  AssetEventPayload,
  EventBus,
  EventType,
  parsePagination,
  paginationMeta,
} from '@fems/shared';
import { prisma } from '../prisma/client.js';
import { PoliceReportService } from './police-report.service.js';

export interface EscalationListQuery {
  page?: number;
  limit?: number;
  status?: EscalationStatus;
  riskLevel?: RiskLevel;
  customerId?: string;
  assetId?: string;
  highRiskOnly?: boolean;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface CreateEscalationInput {
  assetId: string;
  assetCode?: string;
  customerId: string;
  riskLevel?: RiskLevel;
  reason: string;
  description?: string;
  expirationDate?: string;
  assignedTo?: string;
  metadata?: Record<string, unknown>;
}

export interface UpdateStatusInput {
  status: EscalationStatus;
  assignedTo?: string;
}

export interface CreateNoteInput {
  content: string;
  createdBy?: string;
  isInternal?: boolean;
}

export interface CreateComplianceActionInput {
  actionType: ComplianceActionType;
  description: string;
  performedBy?: string;
  performedAt?: string;
  outcome?: string;
  metadata?: Record<string, unknown>;
}


function generateReportNumber(): string {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
  return `ESC-${date}-${random}`;
}


export class EscalationService {
  private policeReportService = new PoliceReportService();

  constructor(private eventBus: EventBus) {}

  async list(query: EscalationListQuery) {
    const { page, limit, skip } = parsePagination(query as Record<string, unknown>);
    const where: Prisma.EscalationReportWhereInput = {};

    if (query.status) where.status = query.status;
    if (query.riskLevel) where.riskLevel = query.riskLevel;
    if (query.customerId) where.customerId = query.customerId;
    if (query.assetId) where.assetId = query.assetId;

    if (query.highRiskOnly) {
      where.riskLevel = { in: [RiskLevel.High, RiskLevel.Critical] };
      where.status = {
        notIn: [EscalationStatus.Resolved, EscalationStatus.Closed],
      };
    }

    if (query.search) {
      const term = query.search.trim();
      where.OR = [
        { reportNumber: { contains: term, mode: 'insensitive' } },
        { assetCode: { contains: term, mode: 'insensitive' } },
        { reason: { contains: term, mode: 'insensitive' } },
        { description: { contains: term, mode: 'insensitive' } },
      ];
    }

    const sortField = ['createdAt', 'status', 'riskLevel', 'reportNumber'].includes(query.sortBy || '')
      ? query.sortBy!
      : 'createdAt';
    const sortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';

    const [escalations, total] = await Promise.all([
      prisma.escalationReport.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortField]: sortOrder },
        include: {
          _count: { select: { notes: true, complianceActions: true } },
        },
      }),
      prisma.escalationReport.count({ where }),
    ]);

    return { escalations, meta: paginationMeta(page, limit, total) };
  }

  async getHighRiskQueue(query: EscalationListQuery) {
    return this.list({ ...query, highRiskOnly: true });
  }

  async getById(id: string) {
    return prisma.escalationReport.findUnique({
      where: { id },
      include: {
        notes: { orderBy: { createdAt: 'desc' } },
        complianceActions: { orderBy: { createdAt: 'desc' } },
      },
    });
  }

  async create(input: CreateEscalationInput) {
    let reportNumber = generateReportNumber();
    while (await prisma.escalationReport.findUnique({ where: { reportNumber } })) {
      reportNumber = generateReportNumber();
    }

    const escalation = await prisma.escalationReport.create({
      data: {
        reportNumber,
        assetId: input.assetId,
        assetCode: input.assetCode,
        customerId: input.customerId,
        riskLevel: input.riskLevel || RiskLevel.High,
        reason: input.reason,
        description: input.description,
        expirationDate: input.expirationDate ? new Date(input.expirationDate) : undefined,
        assignedTo: input.assignedTo,
        metadata: input.metadata as Prisma.InputJsonValue,
        status: EscalationStatus.PendingReview,
        notes: {
          create: {
            content: 'Escalation created – compliance review opened.',
            createdBy: 'system',
            isInternal: true,
          },
        },
      },
      include: { notes: true },
    });

    await this.publishEscalationCreated(escalation);
    return escalation;
  }

  async updateStatus(id: string, input: UpdateStatusInput) {
    const existing = await prisma.escalationReport.findUnique({ where: { id } });
    if (!existing) return null;

    const data: Prisma.EscalationReportUpdateInput = {
      status: input.status,
      assignedTo: input.assignedTo ?? existing.assignedTo,
    };

    if (input.status === EscalationStatus.Resolved) {
      data.resolvedAt = new Date();
    }
    if (input.status === EscalationStatus.Closed) {
      data.closedAt = new Date();
      if (!existing.resolvedAt) data.resolvedAt = new Date();
    }

    const updated = await prisma.escalationReport.update({
      where: { id },
      data,
    });

    await prisma.escalationNote.create({
      data: {
        escalationId: id,
        content: `Status changed to ${input.status}`,
        createdBy: input.assignedTo || 'system',
        isInternal: true,
      },
    });

    return updated;
  }

  async addNote(escalationId: string, input: CreateNoteInput) {
    const escalation = await prisma.escalationReport.findUnique({ where: { id: escalationId } });
    if (!escalation) return null;

    return prisma.escalationNote.create({
      data: {
        escalationId,
        content: input.content,
        createdBy: input.createdBy,
        isInternal: input.isInternal ?? true,
      },
    });
  }

  async addComplianceAction(escalationId: string, input: CreateComplianceActionInput) {
    const escalation = await prisma.escalationReport.findUnique({ where: { id: escalationId } });
    if (!escalation) return null;

    const action = await prisma.complianceAction.create({
      data: {
        escalationId,
        actionType: input.actionType,
        description: input.description,
        performedBy: input.performedBy,
        performedAt: input.performedAt ? new Date(input.performedAt) : new Date(),
        outcome: input.outcome,
        metadata: input.metadata as Prisma.InputJsonValue,
      },
    });

    if (input.actionType === ComplianceActionType.CustomerContacted) {
      await this.updateStatus(escalationId, {
        status: EscalationStatus.ContactedCustomer,
        assignedTo: input.performedBy,
      });
    }

    return action;
  }

  async handleAssetExpired(payload: AssetEventPayload) {
    const existing = await prisma.escalationReport.findFirst({
      where: {
        assetId: payload.assetId,
        status: { notIn: [EscalationStatus.Resolved, EscalationStatus.Closed] },
      },
    });

    let escalation = existing;
    if (!escalation) {
      escalation = await this.create({
        assetId: payload.assetId,
        assetCode: payload.assetCode,
        customerId: payload.customerId,
        riskLevel: RiskLevel.High,
        reason: `Expired fire extinguisher: ${payload.assetCode}`,
        description: `Asset ${payload.assetCode} expired on ${payload.expirationDate}. Automated compliance escalation.`,
        expirationDate: payload.expirationDate,
        metadata: {
          sourceEvent: EventType.ASSET_EXPIRED,
          assetStatus: payload.status,
          autoExternalContact: true,
        },
      });
    }

    await this.sendPoliceReportIfNeeded(escalation, payload);
    return escalation;
  }

  private async sendPoliceReportIfNeeded(
    escalation: { id: string; reportNumber: string },
    payload: AssetEventPayload
  ) {
    const alreadyReported = await prisma.complianceAction.findFirst({
      where: {
        escalationId: escalation.id,
        actionType: ComplianceActionType.RegulatoryReport,
      },
    });
    if (alreadyReported) return;

    const now = new Date();
    const expiration = new Date(payload.expirationDate);
    const overdueDays = Math.ceil((now.getTime() - expiration.getTime()) / (24 * 60 * 60 * 1000));
    if (overdueDays < 1) {
      console.log(
        `[escalation-service] Police report deferred for ${payload.assetCode} (${overdueDays} day(s) overdue)`
      );
      return;
    }

    const result = await this.policeReportService.sendExpiredAssetReport({
      assetId: payload.assetId,
      assetCode: payload.assetCode,
      customerId: payload.customerId,
      expirationDate: payload.expirationDate.slice(0, 10),
      reportNumber: escalation.reportNumber,
      escalationId: escalation.id,
    });

    if (!result.sent) return;

    await this.addComplianceAction(escalation.id, {
      actionType: ComplianceActionType.RegulatoryReport,
      description: `Automated police compliance report sent for expired asset ${payload.assetCode}`,
      performedBy: 'system',
      outcome: result.messageId,
      metadata: {
        channel: 'email',
        target: process.env.POLICE_EMAIL ?? null,
      },
    });

    await this.updateStatus(escalation.id, {
      status: EscalationStatus.Escalated,
    });
  }

  private async publishEscalationCreated(escalation: {
    id: string;
    assetId: string;
    customerId: string;
    reason: string;
    riskLevel: RiskLevel;
  }) {
    await this.eventBus.publish(EventType.ESCALATION_CREATED, {
      escalationId: escalation.id,
      assetId: escalation.assetId,
      customerId: escalation.customerId,
      reason: escalation.reason,
      riskLevel: escalation.riskLevel,
    });
  }

  async listForExport(query: EscalationListQuery) {
    const where: Prisma.EscalationReportWhereInput = {};
    if (query.status) where.status = query.status;
    if (query.riskLevel) where.riskLevel = query.riskLevel;
    if (query.customerId) where.customerId = query.customerId;
    if (query.highRiskOnly) {
      where.riskLevel = { in: [RiskLevel.High, RiskLevel.Critical] };
    }

    return prisma.escalationReport.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        notes: true,
        complianceActions: true,
      },
    });
  }
}
