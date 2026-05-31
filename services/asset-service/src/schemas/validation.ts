import { z } from 'zod';

export const registerAssetSchema = z.object({
  customerId: z.string().min(1),
  productId: z.string().min(1),
  productName: z.string().optional(),
  orderId: z.string().optional(),
  invoiceId: z.string().optional(),
  serialNumber: z.string().optional(),
  purchaseDate: z.string().datetime().optional(),
  installationLocation: z.string().optional(),
  expirationPeriodMonths: z.number().int().min(1).optional(),
  serviceIntervalMonths: z.number().int().min(1).optional(),
  notes: z.string().optional(),
});

export const updateAssetSchema = z.object({
  installationLocation: z.string().optional(),
  serialNumber: z.string().optional(),
  status: z.enum(['Active', 'ExpiringSoon', 'Expired', 'Serviced', 'NeedsReplacement', 'HighRisk']).optional(),
  notes: z.string().optional(),
  serviceDate: z.string().datetime().optional(),
  nextServiceDate: z.string().datetime().optional(),
  expirationDate: z.string().datetime().optional(),
});

export const serviceRecordSchema = z.object({
  serviceType: z.string().min(1),
  serviceDate: z.string().datetime().optional(),
  technicianId: z.string().optional(),
  technicianName: z.string().optional(),
  notes: z.string().optional(),
  nextServiceDate: z.string().datetime().optional(),
  updateExpirationDate: z.string().datetime().optional(),
});

export const assetQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  search: z.string().optional(),
  customerId: z.string().optional(),
  productId: z.string().optional(),
  status: z.enum(['Active', 'ExpiringSoon', 'Expired', 'Serviced', 'NeedsReplacement', 'HighRisk']).optional(),
  serialNumber: z.string().optional(),
  sortBy: z.enum(['createdAt', 'expirationDate', 'purchaseDate', 'assetCode']).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});
