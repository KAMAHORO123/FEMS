import { Response } from 'express';
import { EscalationStatus, RiskLevel, ComplianceActionType } from '../generated/prisma/index.js';
import { errorResponse, successResponse } from '@fems/shared';
import { EscalationService } from '../services/escalation.service.js';
import { ExportService } from '../services/export.service.js';

export class EscalationController {
  private exportService = new ExportService();

  constructor(private escalationService: EscalationService) {}

  list = async (req: { query: Record<string, unknown> }, res: Response) => {
    const result = await this.escalationService.list({
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      status: req.query.status as EscalationStatus | undefined,
      riskLevel: req.query.riskLevel as RiskLevel | undefined,
      customerId: req.query.customerId as string | undefined,
      assetId: req.query.assetId as string | undefined,
      highRiskOnly: req.query.highRiskOnly === 'true',
      search: req.query.search as string | undefined,
      sortBy: req.query.sortBy as string | undefined,
      sortOrder: req.query.sortOrder as 'asc' | 'desc' | undefined,
    });
    return successResponse(res, 'Escalations retrieved', result.escalations, 200, result.meta);
  };

  highRiskQueue = async (req: { query: Record<string, unknown> }, res: Response) => {
    const result = await this.escalationService.getHighRiskQueue({
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      search: req.query.search as string | undefined,
    });
    return successResponse(res, 'High-risk queue retrieved', result.escalations, 200, result.meta);
  };

  getById = async (req: { params: { id: string } }, res: Response) => {
    const escalation = await this.escalationService.getById(req.params.id);
    if (!escalation) return errorResponse(res, 'Escalation not found', 404);
    return successResponse(res, 'Escalation retrieved', escalation);
  };

  create = async (req: { body: Parameters<EscalationService['create']>[0] }, res: Response) => {
    const escalation = await this.escalationService.create(req.body);
    return successResponse(res, 'Escalation created', escalation, 201);
  };

  updateStatus = async (
    req: { params: { id: string }; body: Parameters<EscalationService['updateStatus']>[1] },
    res: Response
  ) => {
    const escalation = await this.escalationService.updateStatus(req.params.id, req.body);
    if (!escalation) return errorResponse(res, 'Escalation not found', 404);
    return successResponse(res, 'Escalation status updated', escalation);
  };

  addNote = async (
    req: { params: { id: string }; body: Parameters<EscalationService['addNote']>[1] },
    res: Response
  ) => {
    const note = await this.escalationService.addNote(req.params.id, req.body);
    if (!note) return errorResponse(res, 'Escalation not found', 404);
    return successResponse(res, 'Note added', note, 201);
  };

  addComplianceAction = async (
    req: { params: { id: string }; body: Parameters<EscalationService['addComplianceAction']>[1] },
    res: Response
  ) => {
    const action = await this.escalationService.addComplianceAction(req.params.id, req.body);
    if (!action) return errorResponse(res, 'Escalation not found', 404);
    return successResponse(res, 'Compliance action recorded', action, 201);
  };

  exportPdf = async (req: { params: { id: string } }, res: Response) => {
    const escalation = await this.escalationService.getById(req.params.id);
    if (!escalation) return errorResponse(res, 'Escalation not found', 404);

    const pdf = await this.exportService.generatePdf(escalation);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${escalation.reportNumber}.pdf"`
    );
    return res.send(pdf);
  };

  exportCsv = async (req: { query: Record<string, unknown> }, res: Response) => {
    const escalations = await this.escalationService.listForExport({
      status: req.query.status as EscalationStatus | undefined,
      riskLevel: req.query.riskLevel as RiskLevel | undefined,
      customerId: req.query.customerId as string | undefined,
      highRiskOnly: req.query.highRiskOnly === 'true',
    });

    const csv = this.exportService.generateCsv(escalations);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="escalations-export.csv"');
    return res.send(csv);
  };
}
