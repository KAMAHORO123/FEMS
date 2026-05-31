import { Router } from 'express';
import { verifyJwt, requireRoles, UserRole } from '@fems/shared';
import { EventBus } from '@fems/shared';
import { createCartController } from '../controllers/order.controller.js';
import { validateBody, validateQuery } from '../middleware/validate.middleware.js';
import {
  addCartItemSchema,
  updateCartItemSchema,
  checkoutSchema,
  updateOrderStatusSchema,
  orderQuerySchema,
  invoiceQuerySchema,
} from '../schemas/validation.js';

export function createRoutes(eventBus: EventBus): Router {
  const router = Router();
  const jwtSecret = process.env.JWT_SECRET || '';
  const auth = verifyJwt(jwtSecret);
  const staffOrAdmin = requireRoles(UserRole.ADMIN, UserRole.STAFF);
  const controller = createCartController(eventBus);

  router.get('/cart', auth, controller.getCart);
  router.post('/cart/items', auth, validateBody(addCartItemSchema), controller.addItem);
  router.put('/cart/items/:itemId', auth, validateBody(updateCartItemSchema), controller.updateItem);
  router.delete('/cart/items/:itemId', auth, controller.removeItem);
  router.delete('/cart', auth, controller.clearCart);

  router.post('/checkout', auth, validateBody(checkoutSchema), controller.checkout);

  router.get('/orders', auth, validateQuery(orderQuerySchema), controller.listOrders);
  router.get('/orders/:id', auth, controller.getOrder);
  router.patch('/orders/:id/status', auth, staffOrAdmin, validateBody(updateOrderStatusSchema), controller.updateOrderStatus);

  router.get('/invoices', auth, validateQuery(invoiceQuerySchema), controller.listInvoices);
  router.get('/invoices/:id', auth, controller.getInvoice);

  return router;
}
