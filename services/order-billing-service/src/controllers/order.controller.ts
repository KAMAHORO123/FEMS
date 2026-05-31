import { Response } from 'express';
import { AuthRequest, UserRole, successResponse, errorResponse } from '@fems/shared';
import { CartService } from '../services/cart.service.js';
import { CheckoutService } from '../services/checkout.service.js';
import { OrderService } from '../services/order.service.js';
import { InvoiceService } from '../services/invoice.service.js';
import { EventBus } from '@fems/shared';

const cartService = new CartService();
const orderService = new OrderService();
const invoiceService = new InvoiceService();

function getCustomerScope(req: AuthRequest): string | undefined {
  if (req.user?.role === UserRole.CUSTOMER) {
    return req.user.customerId;
  }
  return undefined;
}

function requireCustomer(req: AuthRequest, res: Response): string | null {
  if (!req.user?.customerId) {
    errorResponse(res, 'Customer profile required', 403);
    return null;
  }
  return req.user.customerId;
}

export function createCartController(eventBus: EventBus) {
  const checkoutService = new CheckoutService(eventBus);

  return {
    async getCart(req: AuthRequest, res: Response) {
      try {
        const customerId = requireCustomer(req, res);
        if (!customerId) return;

        let cart = await cartService.getCart(customerId);
        if (!cart) {
          cart = await cartService.getOrCreateCart(customerId, req.user!.userId);
        }
        return successResponse(res, 'Cart retrieved', cart);
      } catch (error) {
        return errorResponse(res, (error as Error).message, 400);
      }
    },

    async addItem(req: AuthRequest, res: Response) {
      try {
        const customerId = requireCustomer(req, res);
        if (!customerId) return;

        const item = await cartService.addItem(customerId, req.user!.userId, req.body);
        return successResponse(res, 'Item added to cart', item, 201);
      } catch (error) {
        return errorResponse(res, (error as Error).message, 400);
      }
    },

    async updateItem(req: AuthRequest, res: Response) {
      try {
        const customerId = requireCustomer(req, res);
        if (!customerId) return;

        const item = await cartService.updateItemQuantity(customerId, req.params.itemId, req.body.quantity);
        return successResponse(res, 'Cart item updated', item);
      } catch (error) {
        return errorResponse(res, (error as Error).message, 400);
      }
    },

    async removeItem(req: AuthRequest, res: Response) {
      try {
        const customerId = requireCustomer(req, res);
        if (!customerId) return;

        await cartService.removeItem(customerId, req.params.itemId);
        return successResponse(res, 'Item removed from cart');
      } catch (error) {
        return errorResponse(res, (error as Error).message, 400);
      }
    },

    async clearCart(req: AuthRequest, res: Response) {
      try {
        const customerId = requireCustomer(req, res);
        if (!customerId) return;

        await cartService.clearCart(customerId);
        return successResponse(res, 'Cart cleared');
      } catch (error) {
        return errorResponse(res, (error as Error).message, 400);
      }
    },

    async checkout(req: AuthRequest, res: Response) {
      try {
        const customerId = requireCustomer(req, res);
        if (!customerId) return;

        const result = await checkoutService.checkout(customerId, req.user!.userId, req.body);
        return successResponse(res, 'Order placed successfully', result, 201);
      } catch (error) {
        return errorResponse(res, (error as Error).message, 400);
      }
    },

    async listOrders(req: AuthRequest, res: Response) {
      try {
        const scope = getCustomerScope(req);
        const result = await orderService.listOrders(req.query as Record<string, unknown>, scope);
        return successResponse(res, 'Orders retrieved', result.orders, 200, result.meta);
      } catch (error) {
        return errorResponse(res, (error as Error).message, 400);
      }
    },

    async getOrder(req: AuthRequest, res: Response) {
      try {
        const scope = getCustomerScope(req);
        const order = await orderService.getOrderById(req.params.id, scope);
        if (!order) return errorResponse(res, 'Order not found', 404);
        return successResponse(res, 'Order retrieved', order);
      } catch (error) {
        return errorResponse(res, (error as Error).message, 400);
      }
    },

    async updateOrderStatus(req: AuthRequest, res: Response) {
      try {
        const order = await orderService.updateOrderStatus(req.params.id, req.body);
        return successResponse(res, 'Order updated', order);
      } catch (error) {
        return errorResponse(res, (error as Error).message, 400);
      }
    },

    async listInvoices(req: AuthRequest, res: Response) {
      try {
        const scope = getCustomerScope(req);
        const result = await invoiceService.listInvoices(req.query as Record<string, unknown>, scope);
        return successResponse(res, 'Invoices retrieved', result.invoices, 200, result.meta);
      } catch (error) {
        return errorResponse(res, (error as Error).message, 400);
      }
    },

    async getInvoice(req: AuthRequest, res: Response) {
      try {
        const scope = getCustomerScope(req);
        const invoice = await invoiceService.getInvoiceById(req.params.id, scope);
        if (!invoice) return errorResponse(res, 'Invoice not found', 404);
        return successResponse(res, 'Invoice retrieved', invoice);
      } catch (error) {
        return errorResponse(res, (error as Error).message, 400);
      }
    },
  };
}
