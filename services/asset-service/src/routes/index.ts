import { Router } from 'express';
import { verifyJwt, requireRoles, UserRole, EventBus } from '@fems/shared';
import { createAssetController } from '../controllers/asset.controller.js';
import { validateBody, validateQuery } from '../middleware/validate.middleware.js';
import {
  registerAssetSchema,
  updateAssetSchema,
  serviceRecordSchema,
  assetQuerySchema,
} from '../schemas/validation.js';

export function createRoutes(eventBus: EventBus): Router {
  const router = Router();
  const jwtSecret = process.env.JWT_SECRET || '';
  const auth = verifyJwt(jwtSecret);
  const staffOrAdmin = requireRoles(UserRole.ADMIN, UserRole.STAFF, UserRole.TECHNICIAN);
  const customerOnly = requireRoles(UserRole.CUSTOMER);
  const controller = createAssetController(eventBus);

  router.get('/assets', auth, validateQuery(assetQuerySchema), controller.listAssets);
  router.get('/assets/:id', auth, controller.getAsset);
  router.get('/assets/:id/timeline', auth, controller.getTimeline);

  router.post('/assets', auth, staffOrAdmin, validateBody(registerAssetSchema), controller.registerAsset);
  router.patch('/assets/:id', auth, staffOrAdmin, validateBody(updateAssetSchema), controller.updateAsset);
  router.post(
    '/assets/:id/service-records',
    auth,
    staffOrAdmin,
    validateBody(serviceRecordSchema),
    controller.addServiceRecord
  );
  router.post('/assets/:id/book-refill', auth, customerOnly, controller.bookRefill);

  return router;
}
