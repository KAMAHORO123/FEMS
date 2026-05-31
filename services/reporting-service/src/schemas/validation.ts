import { z } from 'zod';
import { ExportFormat, ReportType } from '../prisma/types.js';

export const reportFilterSchema = z.object({
  dateFrom: z.string().datetime().optional().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()),
  dateTo: z.string().datetime().optional().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()),
  customerId: z.string().uuid().optional(),
  productType: z.string().optional(),
  status: z.string().optional(),
  technicianId: z.string().uuid().optional(),
  paymentStatus: z.string().optional(),
});

export const generateReportSchema = z.object({
  reportType: z.nativeEnum(ReportType),
  title: z.string().min(3).max(200).optional(),
  filters: reportFilterSchema.optional(),
});

export const listReportsQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  reportType: z.nativeEnum(ReportType).optional(),
  status: z.enum(['pending', 'completed', 'failed']).optional(),
});

export const reportIdParamsSchema = z.object({
  id: z.string().uuid(),
});

export const exportParamsSchema = z.object({
  id: z.string().uuid(),
  format: z.enum(['pdf', 'csv', 'xlsx']),
});

export const customerDashboardQuerySchema = z.object({
  customerId: z.string().uuid().optional(),
});

export const technicianDashboardQuerySchema = z.object({
  technicianId: z.string().uuid().optional(),
});

export const exportFormatEnum = z.nativeEnum(ExportFormat);
