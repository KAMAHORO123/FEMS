import fs from 'fs';
import { Response } from 'express';
import { AuthRequest, errorResponse, forwardUserHeaders, successResponse } from '@fems/shared';
import { ExportFormat } from '../prisma/types.js';
import { ReportService } from '../services/report.service.js';
import { AnalyticsService } from '../services/analytics.service.js';

export class ReportController {
  constructor(
    private reportService: ReportService,
    private analyticsService: AnalyticsService
  ) {}

  list = async (req: AuthRequest, res: Response) => {
    const result = await this.reportService.listReports(req.query as Record<string, unknown>);
    return successResponse(res, 'Reports retrieved', result.reports, 200, result.meta);
  };

  generate = async (req: AuthRequest, res: Response) => {
    try {
      const report = await this.reportService.generateReport({
        reportType: req.body.reportType,
        title: req.body.title,
        filters: req.body.filters,
        generatedBy: req.user?.userId,
        headers: forwardUserHeaders(req),
      });
      return successResponse(res, 'Report generated', report, 201);
    } catch (error) {
      const err = error as Error & { report?: unknown };
      if (err.report) {
        return errorResponse(res, err.message, 500);
      }
      throw error;
    }
  };

  export = async (req: AuthRequest, res: Response) => {
    const format = req.params.format as ExportFormat;
    const result = await this.reportService.exportReport(req.params.id, format);

    if (!result) {
      return errorResponse(res, 'Report not found', 404);
    }

    const { exportRecord } = result;

    if (!fs.existsSync(exportRecord.filePath)) {
      return errorResponse(res, 'Export file not found on disk', 404);
    }

    res.setHeader('Content-Type', exportRecord.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${exportRecord.fileName}"`);
    res.setHeader('Content-Length', exportRecord.fileSize);

    const stream = fs.createReadStream(exportRecord.filePath);
    stream.pipe(res);
  };
}

export class AnalyticsController {
  constructor(private analyticsService: AnalyticsService) {}

  adminDashboard = async (req: AuthRequest, res: Response) => {
    const service = this.analyticsService.withHeaders(forwardUserHeaders(req));
    const refresh = req.query.refresh === 'true';
    const data = await service.getAdminDashboard(refresh);
    return successResponse(res, 'Dashboard analytics retrieved', data);
  };

  customerDashboard = async (req: AuthRequest, res: Response) => {
    const customerId = (req.query.customerId as string) || req.user?.customerId;
    if (!customerId) {
      return errorResponse(res, 'customerId is required', 400);
    }

    const service = this.analyticsService.withHeaders(forwardUserHeaders(req));
    const refresh = req.query.refresh === 'true';
    const data = await service.getCustomerDashboard(customerId, refresh);
    return successResponse(res, 'Customer dashboard analytics retrieved', data);
  };

  technicianDashboard = async (req: AuthRequest, res: Response) => {
    const technicianId = (req.query.technicianId as string) || req.user?.userId;
    if (!technicianId) {
      return errorResponse(res, 'technicianId is required', 400);
    }

    const service = this.analyticsService.withHeaders(forwardUserHeaders(req));
    const refresh = req.query.refresh === 'true';
    const data = await service.getTechnicianDashboard(technicianId, refresh);
    return successResponse(res, 'Technician dashboard analytics retrieved', data);
  };
}
