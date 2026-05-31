import { Router } from 'express';
import { z } from 'zod';
import { CustomerType } from '../generated/prisma/index.js';
import { AuthRequest, getUserFromHeaders, JwtPayload, optionalAuth, requireRoles, successResponse, UserRole } from '@fems/shared';
import { CustomerController } from '../controllers/customer.controller.js';
import { CustomerService, UserRegisteredPayload } from '../services/customer.service.js';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.middleware.js';

const customerTypeEnum = z.nativeEnum(CustomerType);

function normalizeCustomerType(value: unknown): CustomerType | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  const normalized = String(value).trim().toLowerCase();
  if (normalized === 'individual') return CustomerType.individual;
  if (normalized === 'business') return CustomerType.business;
  if (normalized === 'institution' || normalized === 'government') return CustomerType.institution;
  return undefined;
}

const customerTypeSchema = z.preprocess(normalizeCustomerType, customerTypeEnum.optional());

const phoneNumberSchema = z
  .string()
  .optional()
  .transform((value) => {
    const trimmed = value?.trim();
    return trimmed ? trimmed : undefined;
  })
  .refine((value) => value === undefined || value.length >= 5, {
    message: 'Phone must be at least 5 characters',
  });

const listQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  search: z.string().optional(),
  customerType: customerTypeSchema,
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
  includeDeleted: z.enum(['true', 'false']).optional(),
});

const createPhoneNumberSchema = z.string().trim().min(5, 'Phone must be at least 5 characters');

const createCustomerSchema = z.object({
  fullName: z.string().min(2),
  nationalIdOrPassport: z.string().optional(),
  phoneNumber: createPhoneNumberSchema,
  email: z.string().email(),
  physicalAddress: z.string().optional(),
  customerType: customerTypeSchema,
  userId: z.string().uuid().optional().nullable(),
  notes: z.string().optional(),
});

const updateCustomerSchema = createCustomerSchema.partial().extend({
  phoneNumber: phoneNumberSchema,
});

const idParamsSchema = z.object({ id: z.string().uuid() });

const addressParamsSchema = z.object({
  id: z.string().uuid(),
  addressId: z.string().uuid(),
});

const noteParamsSchema = z.object({
  id: z.string().uuid(),
  noteId: z.string().uuid(),
});

const addressBodySchema = z.object({
  label: z.string().optional(),
  street: z.string().min(1),
  city: z.string().min(1),
  state: z.string().optional(),
  postalCode: z.string().optional(),
  country: z.string().optional(),
  isPrimary: z.boolean().optional(),
});

const noteBodySchema = z.object({
  content: z.string().min(1),
  createdBy: z.string().optional(),
});

const registerFromAuthSchema = z.object({
  userId: z.string().uuid(),
  email: z.string().email(),
  fullName: z.string().optional().nullable(),
  phoneNumber: z.string().optional().nullable(),
  role: z.string(),
});

export function createCustomerRoutes(
  customerService: CustomerService,
  jwtSecret?: string
): Router {
  const router = Router();
  const controller = new CustomerController(customerService);
  const auth = jwtSecret ? optionalAuth(jwtSecret) : (_req: unknown, _res: unknown, next: () => void) => next();

  const attachUserFromHeaders = (req: AuthRequest, _res: unknown, next: () => void) => {
    if (!req.user) {
      const headers = getUserFromHeaders(req);
      if (headers.userId && headers.role && headers.email) {
        req.user = headers as JwtPayload;
      }
    }
    next();
  };

  router.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'customer-service' });
  });

  router.post(
    '/internal/register-from-auth',
    validateBody(registerFromAuthSchema),
    async (req, res) => {
      const customer = await customerService.handleUserRegistered(
        req.body as UserRegisteredPayload
      );
      if (!customer) {
        return successResponse(res, 'No customer profile required', { customerId: null });
      }
      return successResponse(res, 'Customer registered', { customerId: customer.id }, 201);
    }
  );

  router.get('/internal/:id/contact', validateParams(idParamsSchema), async (req, res) => {
    const contact = await customerService.getContactById(req.params.id);
    if (!contact) {
      return res.status(404).json({ success: false, message: 'Customer not found' });
    }
    return successResponse(res, 'Customer contact retrieved', contact);
  });

  router.use(auth, attachUserFromHeaders);

  router.get('/me', controller.getMe);
  router.get('/', requireRoles(UserRole.ADMIN, UserRole.STAFF), validateQuery(listQuerySchema), controller.list);
  router.get('/:id', validateParams(idParamsSchema), controller.getById);
  router.post(
    '/',
    requireRoles(UserRole.ADMIN, UserRole.STAFF),
    validateBody(createCustomerSchema),
    controller.create
  );
  router.put(
    '/:id',
    requireRoles(UserRole.ADMIN, UserRole.STAFF, UserRole.CUSTOMER),
    validateParams(idParamsSchema),
    validateBody(updateCustomerSchema),
    controller.update
  );
  router.delete(
    '/:id',
    requireRoles(UserRole.ADMIN, UserRole.STAFF),
    validateParams(idParamsSchema),
    controller.remove
  );
  router.post(
    '/:id/restore',
    requireRoles(UserRole.ADMIN, UserRole.STAFF),
    validateParams(idParamsSchema),
    controller.restore
  );

  router.get('/:id/addresses', validateParams(idParamsSchema), controller.listAddresses);
  router.post(
    '/:id/addresses',
    validateParams(idParamsSchema),
    validateBody(addressBodySchema),
    controller.addAddress
  );
  router.put(
    '/:id/addresses/:addressId',
    validateParams(addressParamsSchema),
    validateBody(addressBodySchema.partial()),
    controller.updateAddress
  );
  router.delete(
    '/:id/addresses/:addressId',
    validateParams(addressParamsSchema),
    controller.deleteAddress
  );

  router.get('/:id/notes', validateParams(idParamsSchema), controller.listNotes);
  router.post(
    '/:id/notes',
    validateParams(idParamsSchema),
    validateBody(noteBodySchema),
    controller.addNote
  );
  router.delete(
    '/:id/notes/:noteId',
    validateParams(noteParamsSchema),
    controller.deleteNote
  );

  return router;
}
