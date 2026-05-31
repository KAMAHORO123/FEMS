import { Router } from 'express';
import { z } from 'zod';
import { InventoryTransactionType, ProductType, StockStatus } from '../generated/prisma/index.js';
import { InventoryController } from '../controllers/inventory.controller.js';
import { InventoryService } from '../services/inventory.service.js';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.middleware.js';

const productTypeEnum = z.nativeEnum(ProductType);
const stockStatusEnum = z.nativeEnum(StockStatus);
const transactionTypeEnum = z.nativeEnum(InventoryTransactionType);

const listQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  search: z.string().optional(),
  productType: productTypeEnum.optional(),
  stockStatus: stockStatusEnum.optional(),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});

const createProductSchema = z.object({
  productName: z.string().min(2),
  productType: productTypeEnum,
  description: z.string().optional(),
  capacity: z
    .string()
    .regex(/^\d+(\.\d+)?kg$/i, 'Capacity must be a number followed by kg (e.g. 5kg)'),
  price: z.coerce.number().positive(),
  quantityInStock: z.coerce.number().int().min(0).optional(),
  sku: z.string().min(2),
  brand: z.string().optional(),
  imageUrl: z.string().url().optional().or(z.literal('')),
  expirationDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expiration date must be YYYY-MM-DD')
    .optional(),
  expirationPeriodMonths: z.coerce.number().int().positive().optional(),
  serviceIntervalMonths: z.coerce.number().int().positive().optional(),
});

const updateProductSchema = createProductSchema.partial();

const adjustStockSchema = z.object({
  quantityChange: z.coerce.number().int().refine((n) => n !== 0, 'quantityChange cannot be zero'),
  type: transactionTypeEnum,
  referenceId: z.string().optional(),
  referenceType: z.string().optional(),
  notes: z.string().optional(),
  createdBy: z.string().optional(),
});

const reduceStockSchema = z.object({
  orderId: z.string().uuid(),
  orderNumber: z.string().optional(),
  userId: z.string().uuid().optional(),
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        quantity: z.coerce.number().int().positive(),
      })
    )
    .min(1),
});

const idParamsSchema = z.object({ id: z.string().uuid() });
const alertParamsSchema = z.object({ alertId: z.string().uuid() });

export function createInventoryRoutes(inventoryService: InventoryService): Router {
  const router = Router();
  const controller = new InventoryController(inventoryService);

  router.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'inventory-service' });
  });

  router.get('/products/alerts/low-stock', controller.lowStock);
  router.get('/products/alerts', controller.activeAlerts);
  router.patch(
    '/products/alerts/:alertId/resolve',
    validateParams(alertParamsSchema),
    controller.resolveAlert
  );

  router.get('/products', validateQuery(listQuerySchema), controller.listProducts);
  router.post('/products/reduce-stock', validateBody(reduceStockSchema), controller.reduceStockForOrder);
  router.get('/products/:id', validateParams(idParamsSchema), controller.getProduct);
  router.post('/products', validateBody(createProductSchema), controller.createProduct);
  router.put(
    '/products/:id',
    validateParams(idParamsSchema),
    validateBody(updateProductSchema),
    controller.updateProduct
  );
  router.delete('/products/:id', validateParams(idParamsSchema), controller.deleteProduct);
  router.post(
    '/products/:id/adjust-stock',
    validateParams(idParamsSchema),
    validateBody(adjustStockSchema),
    controller.adjustStock
  );

  return router;
}
