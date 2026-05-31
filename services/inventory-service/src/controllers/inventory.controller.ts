import { Response } from 'express';
import { InventoryTransactionType, ProductType, StockStatus } from '../generated/prisma/index.js';
import { errorResponse, successResponse } from '@fems/shared';
import { InventoryService } from '../services/inventory.service.js';

export class InventoryController {
  constructor(private inventoryService: InventoryService) {}

  listProducts = async (req: import('express').Request, res: Response) => {
    const result = await this.inventoryService.listProducts({
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      search: req.query.search as string | undefined,
      productType: req.query.productType as ProductType | undefined,
      stockStatus: req.query.stockStatus as StockStatus | undefined,
      sortBy: req.query.sortBy as string | undefined,
      sortOrder: req.query.sortOrder as 'asc' | 'desc' | undefined,
    });
    return successResponse(res, 'Products retrieved', result.products, 200, result.meta);
  };

  getProduct = async (req: import('express').Request, res: Response) => {
    const product = await this.inventoryService.getProductById(req.params.id);
    if (!product) return errorResponse(res, 'Product not found', 404);
    return successResponse(res, 'Product retrieved', product);
  };

  createProduct = async (req: import('express').Request, res: Response) => {
    try {
      const product = await this.inventoryService.createProduct(req.body);
      return successResponse(res, 'Product created', product, 201);
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') {
        return errorResponse(res, 'SKU already exists', 409);
      }
      throw error;
    }
  };

  updateProduct = async (req: import('express').Request, res: Response) => {
    try {
      const product = await this.inventoryService.updateProduct(req.params.id, req.body);
      return successResponse(res, 'Product updated', product);
    } catch (error) {
      if ((error as { code?: string }).code === 'P2025') {
        return errorResponse(res, 'Product not found', 404);
      }
      if ((error as { code?: string }).code === 'P2002') {
        return errorResponse(res, 'SKU already exists', 409);
      }
      throw error;
    }
  };

  deleteProduct = async (req: import('express').Request, res: Response) => {
    try {
      await this.inventoryService.deleteProduct(req.params.id);
      return successResponse(res, 'Product deleted');
    } catch {
      return errorResponse(res, 'Product not found', 404);
    }
  };

  adjustStock = async (req: import('express').Request, res: Response) => {
    try {
      const result = await this.inventoryService.adjustStock(req.params.id, {
        quantityChange: req.body.quantityChange,
        type: req.body.type as InventoryTransactionType,
        referenceId: req.body.referenceId,
        referenceType: req.body.referenceType,
        notes: req.body.notes,
        createdBy: req.body.createdBy,
      });

      if (!result) return errorResponse(res, 'Product not found', 404);
      return successResponse(res, 'Stock adjusted', result);
    } catch (error) {
      if ((error as Error).message === 'Insufficient stock') {
        return errorResponse(res, 'Insufficient stock', 400);
      }
      throw error;
    }
  };

  reduceStockForOrder = async (req: import('express').Request, res: Response) => {
    try {
      const results = await this.inventoryService.reduceStockForOrder(req.body);
      return successResponse(res, 'Stock reduced for order', results);
    } catch (error) {
      if ((error as Error).message === 'Insufficient stock') {
        return errorResponse(res, 'Insufficient stock', 400);
      }
      throw error;
    }
  };

  lowStock = async (_req: import('express').Request, res: Response) => {
    const products = await this.inventoryService.getLowStockProducts();
    return successResponse(res, 'Low stock products retrieved', products);
  };

  activeAlerts = async (_req: import('express').Request, res: Response) => {
    const alerts = await this.inventoryService.getActiveAlerts();
    return successResponse(res, 'Stock alerts retrieved', alerts);
  };

  resolveAlert = async (req: import('express').Request, res: Response) => {
    try {
      const alert = await this.inventoryService.resolveAlert(req.params.alertId);
      return successResponse(res, 'Alert resolved', alert);
    } catch {
      return errorResponse(res, 'Alert not found', 404);
    }
  };
}
