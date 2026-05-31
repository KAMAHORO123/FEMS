import { Response } from 'express';
import { CustomerType } from '../generated/prisma/index.js';
import {
  AuthRequest,
  UserRole,
  errorResponse,
  getUserFromHeaders,
  successResponse,
} from '@fems/shared';
import { CustomerService } from '../services/customer.service.js';

export class CustomerController {
  constructor(private customerService: CustomerService) {}

  list = async (req: AuthRequest, res: Response) => {
    const user = req.user || getUserFromHeaders(req);
    const includeDeleted =
      user.role === UserRole.ADMIN || user.role === UserRole.STAFF
        ? req.query.includeDeleted === 'true'
        : false;

    const result = await this.customerService.list({
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
      search: req.query.search as string | undefined,
      customerType: req.query.customerType as CustomerType | undefined,
      sortBy: req.query.sortBy as string | undefined,
      sortOrder: req.query.sortOrder as 'asc' | 'desc' | undefined,
      includeDeleted,
    });

    return successResponse(res, 'Customers retrieved', result.customers, 200, result.meta);
  };

  getById = async (req: AuthRequest, res: Response) => {
    const user = req.user || getUserFromHeaders(req);
    const customer = await this.customerService.getById(req.params.id);

    if (!customer) {
      return errorResponse(res, 'Customer not found', 404);
    }

    if (
      user.role === UserRole.CUSTOMER &&
      customer.userId &&
      customer.userId !== user.userId
    ) {
      return errorResponse(res, 'Insufficient permissions', 403);
    }

    return successResponse(res, 'Customer retrieved', customer);
  };

  getMe = async (req: AuthRequest, res: Response) => {
    const user = req.user || getUserFromHeaders(req);
    if (!user.userId) {
      return errorResponse(res, 'Authentication required', 401);
    }

    const customer = await this.customerService.getByUserId(user.userId);
    if (!customer) {
      return errorResponse(res, 'Customer profile not found', 404);
    }

    return successResponse(res, 'Profile retrieved', customer);
  };

  create = async (req: AuthRequest, res: Response) => {
    try {
      const customer = await this.customerService.create(req.body);
      return successResponse(res, 'Customer created', customer, 201);
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') {
        return errorResponse(res, 'Email or national ID already exists', 409);
      }
      throw error;
    }
  };

  update = async (req: AuthRequest, res: Response) => {
    const user = req.user || getUserFromHeaders(req);
    const existing = await this.customerService.getById(req.params.id);

    if (!existing) {
      return errorResponse(res, 'Customer not found', 404);
    }

    if (
      user.role === UserRole.CUSTOMER &&
      existing.userId !== user.userId
    ) {
      return errorResponse(res, 'Insufficient permissions', 403);
    }

    try {
      const customer = await this.customerService.update(req.params.id, req.body);
      return successResponse(res, 'Customer updated', customer);
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') {
        return errorResponse(res, 'Email or national ID already exists', 409);
      }
      throw error;
    }
  };

  remove = async (req: AuthRequest, res: Response) => {
    const existing = await this.customerService.getById(req.params.id);
    if (!existing) {
      return errorResponse(res, 'Customer not found', 404);
    }

    await this.customerService.softDelete(req.params.id);
    return successResponse(res, 'Customer deleted');
  };

  restore = async (req: AuthRequest, res: Response) => {
    const customer = await this.customerService.restore(req.params.id);
    return successResponse(res, 'Customer restored', customer);
  };

  listAddresses = async (req: AuthRequest, res: Response) => {
    const customer = await this.customerService.getById(req.params.id);
    if (!customer) return errorResponse(res, 'Customer not found', 404);
    return successResponse(res, 'Addresses retrieved', customer.addresses);
  };

  addAddress = async (req: AuthRequest, res: Response) => {
    const customer = await this.customerService.getById(req.params.id);
    if (!customer) return errorResponse(res, 'Customer not found', 404);

    const address = await this.customerService.addAddress(req.params.id, req.body);
    return successResponse(res, 'Address added', address, 201);
  };

  updateAddress = async (req: AuthRequest, res: Response) => {
    try {
      const address = await this.customerService.updateAddress(
        req.params.addressId,
        req.params.id,
        req.body
      );
      return successResponse(res, 'Address updated', address);
    } catch {
      return errorResponse(res, 'Address not found', 404);
    }
  };

  deleteAddress = async (req: AuthRequest, res: Response) => {
    try {
      await this.customerService.deleteAddress(req.params.addressId, req.params.id);
      return successResponse(res, 'Address deleted');
    } catch {
      return errorResponse(res, 'Address not found', 404);
    }
  };

  listNotes = async (req: AuthRequest, res: Response) => {
    const customer = await this.customerService.getById(req.params.id);
    if (!customer) return errorResponse(res, 'Customer not found', 404);
    return successResponse(res, 'Notes retrieved', customer.customerNotes);
  };

  addNote = async (req: AuthRequest, res: Response) => {
    const user = req.user || getUserFromHeaders(req);
    const customer = await this.customerService.getById(req.params.id);
    if (!customer) return errorResponse(res, 'Customer not found', 404);

    const note = await this.customerService.addNote(
      req.params.id,
      req.body.content,
      req.body.createdBy || user.userId
    );
    return successResponse(res, 'Note added', note, 201);
  };

  deleteNote = async (req: AuthRequest, res: Response) => {
    try {
      await this.customerService.deleteNote(req.params.noteId, req.params.id);
      return successResponse(res, 'Note deleted');
    } catch {
      return errorResponse(res, 'Note not found', 404);
    }
  };
}
