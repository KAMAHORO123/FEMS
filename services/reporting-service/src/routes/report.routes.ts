import { Router } from 'express';
import { verifyJwt, requireRoles, UserRole, EventBus } from '@fems/shared';
import { ReportController, AnalyticsController } from '../controllers/report.controller.js';
import { ReportService } from '../services/report.service.js';
import { AnalyticsService } from '../services/analytics.service.js';
import { AnalyticsCacheService } from '../services/analytics-cache.service.js';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.middleware.js';
import {
  generateReportSchema,
  listReportsQuerySchema,
  exportParamsSchema,
  customerDashboardQuerySchema,
  technicianDashboardQuerySchema,
} from '../schemas/validation.js';

export function createReportRoutes(
  reportService: ReportService,
  analyticsService: AnalyticsService,
  jwtSecret: string
): Router {
  const router = Router();
  const auth = verifyJwt(jwtSecret);
  const staffOrAdmin = requireRoles(UserRole.ADMIN, UserRole.STAFF);
  const controller = new ReportController(reportService, analyticsService);

  router.get('/', auth, staffOrAdmin, validateQuery(listReportsQuerySchema), controller.list);
  router.post('/generate', auth, staffOrAdmin, validateBody(generateReportSchema), controller.generate);
  router.get('/:id/export/:format', auth, staffOrAdmin, validateParams(exportParamsSchema), controller.export);

  return router;
}

export function createAnalyticsRoutes(analyticsService: AnalyticsService, jwtSecret: string): Router {
  const router = Router();
  const auth = verifyJwt(jwtSecret);
  const staffOrAdmin = requireRoles(UserRole.ADMIN, UserRole.STAFF);
  const customerRole = requireRoles(UserRole.CUSTOMER);
  const technicianRole = requireRoles(UserRole.TECHNICIAN);
  const controller = new AnalyticsController(analyticsService);

  router.get('/dashboard', auth, staffOrAdmin, controller.adminDashboard);
  router.get(
    '/customer-dashboard',
    auth,
    customerRole,
    validateQuery(customerDashboardQuerySchema),
    controller.customerDashboard
  );
  router.get(
    '/technician-dashboard',
    auth,
    technicianRole,
    validateQuery(technicianDashboardQuerySchema),
    controller.technicianDashboard
  );

  return router;
}

export function createReportingRoutes(
  eventBus: EventBus,
  cacheService: AnalyticsCacheService,
  jwtSecret: string
): { reportRoutes: Router; analyticsRoutes: Router } {
  const reportService = new ReportService(eventBus);
  const analyticsService = new AnalyticsService(cacheService);

  return {
    reportRoutes: createReportRoutes(reportService, analyticsService, jwtSecret),
    analyticsRoutes: createAnalyticsRoutes(analyticsService, jwtSecret),
  };
}
