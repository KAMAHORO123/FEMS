import { Router } from 'express';
import { z } from 'zod';
import { EscalationStatus, RiskLevel, ComplianceActionType } from '../generated/prisma/index.js';
import { EscalationController } from '../controllers/escalation.controller.js';
import { EscalationService } from '../services/escalation.service.js';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.middleware.js';

const statusEnum = z.nativeEnum(EscalationStatus);
const riskLevelEnum = z.nativeEnum(RiskLevel);
const actionTypeEnum = z.nativeEnum(ComplianceActionType);

const idParamsSchema = z.object({ id: z.string().uuid() });

const listQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  status: statusEnum.optional(),
  riskLevel: riskLevelEnum.optional(),
  customerId: z.string().uuid().optional(),
  assetId: z.string().uuid().optional(),
  highRiskOnly: z.enum(['true', 'false']).optional(),
  search: z.string().optional(),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});

const createEscalationSchema = z.object({
  assetId: z.string().uuid(),
  assetCode: z.string().optional(),
  customerId: z.string().uuid(),
  riskLevel: riskLevelEnum.optional(),
  reason: z.string().min(5),
  description: z.string().optional(),
  expirationDate: z.string().datetime().optional(),
  assignedTo: z.string().optional(),
  metadata: z.record(z.unknown()).optional(),
});

const updateStatusSchema = z.object({
  status: statusEnum,
  assignedTo: z.string().optional(),
});

const createNoteSchema = z.object({
  content: z.string().min(1),
  createdBy: z.string().optional(),
  isInternal: z.boolean().optional(),
});

const createComplianceActionSchema = z.object({
  actionType: actionTypeEnum,
  description: z.string().min(1),
  performedBy: z.string().optional(),
  performedAt: z.string().datetime().optional(),
  outcome: z.string().optional(),
  metadata: z.record(z.unknown()).optional(),
});

export function createEscalationRoutes(escalationService: EscalationService): Router {
  const router = Router();
  const controller = new EscalationController(escalationService);

  router.get('/export/csv', validateQuery(listQuerySchema), controller.exportCsv);
  router.get('/queue/high-risk', validateQuery(listQuerySchema), controller.highRiskQueue);
  router.get('/', validateQuery(listQuerySchema), controller.list);
  router.get('/:id/export/pdf', validateParams(idParamsSchema), controller.exportPdf);
  router.get('/:id', validateParams(idParamsSchema), controller.getById);
  router.post('/', validateBody(createEscalationSchema), controller.create);
  router.patch('/:id/status', validateParams(idParamsSchema), validateBody(updateStatusSchema), controller.updateStatus);
  router.post('/:id/notes', validateParams(idParamsSchema), validateBody(createNoteSchema), controller.addNote);
  router.post(
    '/:id/compliance-actions',
    validateParams(idParamsSchema),
    validateBody(createComplianceActionSchema),
    controller.addComplianceAction
  );

  return router;
}
