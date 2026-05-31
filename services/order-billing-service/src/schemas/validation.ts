import { z } from 'zod';

export const addCartItemSchema = z.object({
  productId: z.string().min(1),
  productName: z.string().min(1),
  productType: z.string().optional(),
  quantity: z.number().int().min(1).max(100),
  unitPrice: z.number().positive(),
  expirationPeriodMonths: z.number().int().min(1).optional(),
  expirationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  serviceIntervalMonths: z.number().int().min(1).optional(),
});

export const updateCartItemSchema = z.object({
  quantity: z.number().int().min(1).max(100),
});

export const checkoutSchema = z.object({
  paymentMethod: z.enum(['Cash', 'Card', 'MobileMoney', 'BankTransfer']),
  deliveryAddress: z.string().min(3),
  deliveryCity: z.string().min(2),
  deliveryNotes: z.string().optional(),
  installationRequired: z.boolean().optional(),
  installationLocation: z.string().optional(),
  preferredDeliveryDate: z.string().datetime().optional(),
  customerName: z.string().min(2),
  customerEmail: z.string().email().optional(),
  customerPhone: z.string().optional(),
});

export const updateOrderStatusSchema = z.object({
  paymentStatus: z.enum(['Pending', 'Paid', 'Failed', 'Refunded']).optional(),
  deliveryStatus: z.enum(['Pending', 'Scheduled', 'Delivered', 'Installed', 'Cancelled']).optional(),
});

export const orderQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  search: z.string().optional(),
  paymentStatus: z.enum(['Pending', 'Paid', 'Failed', 'Refunded']).optional(),
  deliveryStatus: z.enum(['Pending', 'Scheduled', 'Delivered', 'Installed', 'Cancelled']).optional(),
  customerId: z.string().optional(),
  sortBy: z.enum(['orderDate', 'totalAmount', 'createdAt']).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});

export const invoiceQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  search: z.string().optional(),
  customerId: z.string().optional(),
  paymentStatus: z.enum(['Pending', 'Paid', 'Failed', 'Refunded']).optional(),
});
