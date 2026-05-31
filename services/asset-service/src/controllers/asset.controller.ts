import { Response } from 'express';
import {
  AuthRequest,
  UserRole,
  successResponse,
  errorResponse,
  DomainEvent,
  OrderCompletedPayload,
  EventType,
  EventBus,
} from '@fems/shared';
import { AssetService } from '../services/asset.service.js';

function getCustomerScope(req: AuthRequest): string | undefined {
  if (req.user?.role === UserRole.CUSTOMER) {
    return req.user.customerId;
  }
  return undefined;
}

export function createAssetController(eventBus: EventBus) {
  const assetService = new AssetService(eventBus);

  return {
    async listAssets(req: AuthRequest, res: Response) {
      try {
        const scope = getCustomerScope(req);
        const result = await assetService.listAssets(req.query as Record<string, unknown>, scope);
        return successResponse(res, 'Assets retrieved', result.assets, 200, result.meta);
      } catch (error) {
        return errorResponse(res, (error as Error).message, 400);
      }
    },

    async getAsset(req: AuthRequest, res: Response) {
      try {
        const scope = getCustomerScope(req);
        const asset = await assetService.getAssetById(req.params.id, scope);
        if (!asset) return errorResponse(res, 'Asset not found', 404);
        return successResponse(res, 'Asset retrieved', asset);
      } catch (error) {
        return errorResponse(res, (error as Error).message, 400);
      }
    },

    async registerAsset(req: AuthRequest, res: Response) {
      try {
        const asset = await assetService.registerAsset(req.body, req.user?.userId);
        return successResponse(res, 'Asset registered successfully', asset, 201);
      } catch (error) {
        return errorResponse(res, (error as Error).message, 400);
      }
    },

    async updateAsset(req: AuthRequest, res: Response) {
      try {
        const asset = await assetService.updateAsset(req.params.id, req.body, req.user?.userId);
        return successResponse(res, 'Asset updated', asset);
      } catch (error) {
        return errorResponse(res, (error as Error).message, 400);
      }
    },

    async addServiceRecord(req: AuthRequest, res: Response) {
      try {
        const result = await assetService.addServiceRecord(req.params.id, req.body, req.user?.userId);
        return successResponse(res, 'Service record added', result, 201);
      } catch (error) {
        return errorResponse(res, (error as Error).message, 400);
      }
    },

    async getTimeline(req: AuthRequest, res: Response) {
      try {
        const scope = getCustomerScope(req);
        const asset = await assetService.getAssetById(req.params.id, scope);
        if (!asset) return errorResponse(res, 'Asset not found', 404);

        const timeline = await assetService.getTimeline(req.params.id);
        return successResponse(res, 'Asset timeline retrieved', timeline);
      } catch (error) {
        return errorResponse(res, (error as Error).message, 400);
      }
    },

    async bookRefill(req: AuthRequest, res: Response) {
      try {
        if (!req.user?.customerId) {
          return errorResponse(res, 'Customer profile required', 403);
        }
        const asset = await assetService.bookRefill(req.params.id, req.user.customerId);
        return successResponse(res, 'Refill booked successfully', asset);
      } catch (error) {
        return errorResponse(res, (error as Error).message, 400);
      }
    },
  };
}

export function registerOrderCompletedHandler(eventBus: EventBus) {
  eventBus.on(EventType.ORDER_COMPLETED, async (event: DomainEvent) => {
    try {
      const payload = event.payload as unknown as OrderCompletedPayload;
      const service = new AssetService(eventBus);
      const assets = await service.createFromOrder(payload);
      console.log(
        `[AssetService] Created ${assets.length} assets for order ${payload.orderNumber}`
      );
    } catch (error) {
      console.error('[AssetService] Failed to process OrderCompleted:', error);
    }
  });
}
