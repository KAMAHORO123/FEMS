import { ReportFilterInput, ReportDataSnapshot } from '../types/index.js';
import { fetchList, getUrls } from './http.client.js';

function parseDate(value: unknown): Date | null {
  if (!value) return null;
  const d = new Date(String(value));
  return Number.isNaN(d.getTime()) ? null : d;
}

function inDateRange(dateValue: unknown, filters: ReportFilterInput): boolean {
  const date = parseDate(dateValue);
  if (!date) return true;
  if (filters.dateFrom) {
    const from = new Date(filters.dateFrom);
    if (date < from) return false;
  }
  if (filters.dateTo) {
    const to = new Date(filters.dateTo);
    to.setHours(23, 59, 59, 999);
    if (date > to) return false;
  }
  return true;
}

function applyFilters(rows: Record<string, unknown>[], filters: ReportFilterInput): Record<string, unknown>[] {
  return rows.filter((row) => {
    if (filters.customerId && String(row.customerId ?? row.customer_id ?? '') !== filters.customerId) {
      return false;
    }
    if (filters.productType && String(row.productType ?? row.product_type ?? '') !== filters.productType) {
      return false;
    }
    if (filters.status && String(row.status ?? '') !== filters.status) {
      return false;
    }
    if (filters.technicianId && String(row.technicianId ?? row.technician_id ?? '') !== filters.technicianId) {
      return false;
    }
    if (filters.paymentStatus && String(row.paymentStatus ?? row.payment_status ?? '') !== filters.paymentStatus) {
      return false;
    }
    const dateField = row.createdAt ?? row.orderDate ?? row.invoiceDate ?? row.date ?? row.registeredAt;
    if (!inDateRange(dateField, filters)) return false;
    return true;
  });
}

function snapshot(columns: string[], rows: Record<string, unknown>[]): ReportDataSnapshot {
  return { columns, rows };
}

export class DataAggregator {
  constructor(private headers: Record<string, string> = {}) {}

  async fetchReportData(
    reportType: string,
    filters: ReportFilterInput = {}
  ): Promise<{ snapshot: ReportDataSnapshot; summary: Record<string, unknown> }> {
    const urls = getUrls();

    switch (reportType) {
      case 'sales':
        return this.fetchSales(urls.order, filters);
      case 'customers':
        return this.fetchCustomers(urls.customer, filters);
      case 'inventory':
        return this.fetchInventory(urls.inventory, filters);
      case 'low_stock':
        return this.fetchLowStock(urls.inventory, filters);
      case 'expired_assets':
        return this.fetchAssets(urls.asset, { ...filters, status: filters.status || 'expired' });
      case 'expiring_soon':
        return this.fetchAssets(urls.asset, { ...filters, status: filters.status || 'expiring_soon' });
      case 'service_requests':
        return this.fetchServiceRequests(urls.serviceRequest, filters);
      case 'notifications':
        return this.fetchNotifications(urls.notification, filters);
      case 'invoices':
        return this.fetchInvoices(urls.order, filters);
      case 'escalations':
        return this.fetchEscalations(urls.escalation, filters);
      default:
        return { snapshot: snapshot([], []), summary: {} };
    }
  }

  private async fetchSales(baseUrl: string, filters: ReportFilterInput) {
    const orders = await fetchList<Record<string, unknown>>(baseUrl, '/orders', {
      headers: this.headers,
      params: {
        customerId: filters.customerId,
        status: filters.status,
        dateFrom: filters.dateFrom,
        dateTo: filters.dateTo,
      },
    });

    const rows = applyFilters(
      orders.map((o) => ({
        orderNumber: o.orderNumber ?? o.order_number,
        customerId: o.customerId ?? o.customer_id,
        customerName: o.customerName ?? o.customer_name,
        status: o.status,
        totalAmount: o.totalAmount ?? o.total_amount,
        createdAt: o.createdAt ?? o.created_at,
      })),
      filters
    );

    const totalRevenue = rows.reduce((sum, r) => sum + Number(r.totalAmount ?? 0), 0);

    return {
      snapshot: snapshot(['orderNumber', 'customerName', 'status', 'totalAmount', 'createdAt'], rows),
      summary: { orderCount: rows.length, totalRevenue },
    };
  }

  private async fetchCustomers(baseUrl: string, filters: ReportFilterInput) {
    const customers = await fetchList<Record<string, unknown>>(baseUrl, '/customers', {
      headers: this.headers,
    });

    const rows = applyFilters(
      customers.map((c) => ({
        id: c.id,
        fullName: c.fullName ?? c.full_name,
        email: c.email,
        phoneNumber: c.phoneNumber ?? c.phone_number,
        customerType: c.customerType ?? c.customer_type,
        createdAt: c.createdAt ?? c.created_at,
      })),
      filters
    );

    return {
      snapshot: snapshot(['id', 'fullName', 'email', 'phoneNumber', 'customerType', 'createdAt'], rows),
      summary: { customerCount: rows.length },
    };
  }

  private async fetchInventory(baseUrl: string, filters: ReportFilterInput) {
    const products = await fetchList<Record<string, unknown>>(baseUrl, '/products', {
      headers: this.headers,
      params: { productType: filters.productType },
    });

    const rows = applyFilters(
      products.map((p) => ({
        id: p.id,
        productName: p.productName ?? p.product_name,
        productType: p.productType ?? p.product_type,
        sku: p.sku,
        quantityInStock: p.quantityInStock ?? p.quantity_in_stock,
        price: p.price,
        stockStatus: p.stockStatus ?? p.stock_status,
      })),
      filters
    );

    return {
      snapshot: snapshot(['productName', 'productType', 'sku', 'quantityInStock', 'price', 'stockStatus'], rows),
      summary: { productCount: rows.length, totalUnits: rows.reduce((s, r) => s + Number(r.quantityInStock ?? 0), 0) },
    };
  }

  private async fetchLowStock(baseUrl: string, filters: ReportFilterInput) {
    const alerts = await fetchList<Record<string, unknown>>(baseUrl, '/products/alerts/low-stock', {
      headers: this.headers,
    });

    const rows = applyFilters(
      alerts.map((a) => ({
        productId: a.productId ?? a.product_id,
        productName: a.productName ?? a.product_name,
        currentStock: a.currentStock ?? a.current_stock,
        threshold: a.threshold ?? a.reorderLevel,
        status: a.status ?? 'low_stock',
        createdAt: a.createdAt ?? a.created_at,
      })),
      filters
    );

    return {
      snapshot: snapshot(['productName', 'currentStock', 'threshold', 'status'], rows),
      summary: { alertCount: rows.length },
    };
  }

  private async fetchAssets(baseUrl: string, filters: ReportFilterInput) {
    const assets = await fetchList<Record<string, unknown>>(baseUrl, '/assets', {
      headers: this.headers,
      params: {
        customerId: filters.customerId,
        status: filters.status,
      },
    });

    const rows = applyFilters(
      assets.map((a) => ({
        assetCode: a.assetCode ?? a.asset_code,
        customerId: a.customerId ?? a.customer_id,
        productName: a.productName ?? a.product_name,
        status: a.status,
        expirationDate: a.expirationDate ?? a.expiration_date,
        location: a.location,
        registeredAt: a.registeredAt ?? a.registered_at,
      })),
      filters
    );

    return {
      snapshot: snapshot(['assetCode', 'productName', 'status', 'expirationDate', 'location'], rows),
      summary: { assetCount: rows.length },
    };
  }

  private async fetchServiceRequests(baseUrl: string, filters: ReportFilterInput) {
    const requests = await fetchList<Record<string, unknown>>(baseUrl, '/services/requests', {
      headers: this.headers,
      params: {
        customerId: filters.customerId,
        status: filters.status,
        technicianId: filters.technicianId,
      },
    });

    const rows = applyFilters(
      requests.map((r) => ({
        id: r.id,
        requestNumber: r.requestNumber ?? r.request_number,
        customerId: r.customerId ?? r.customer_id,
        status: r.status,
        serviceType: r.serviceType ?? r.service_type,
        technicianId: r.technicianId ?? r.technician_id,
        createdAt: r.createdAt ?? r.created_at,
      })),
      filters
    );

    return {
      snapshot: snapshot(['requestNumber', 'status', 'serviceType', 'technicianId', 'createdAt'], rows),
      summary: { requestCount: rows.length },
    };
  }

  private async fetchNotifications(baseUrl: string, filters: ReportFilterInput) {
    const notifications = await fetchList<Record<string, unknown>>(baseUrl, '/notifications', {
      headers: this.headers,
      params: { customerId: filters.customerId, status: filters.status },
    });

    const rows = applyFilters(
      notifications.map((n) => ({
        id: n.id,
        title: n.title,
        channel: n.channel,
        status: n.status,
        customerId: n.customerId ?? n.customer_id,
        createdAt: n.createdAt ?? n.created_at,
      })),
      filters
    );

    return {
      snapshot: snapshot(['title', 'channel', 'status', 'createdAt'], rows),
      summary: { notificationCount: rows.length },
    };
  }

  private async fetchInvoices(baseUrl: string, filters: ReportFilterInput) {
    const invoices = await fetchList<Record<string, unknown>>(baseUrl, '/invoices', {
      headers: this.headers,
      params: {
        customerId: filters.customerId,
        paymentStatus: filters.paymentStatus,
        dateFrom: filters.dateFrom,
        dateTo: filters.dateTo,
      },
    });

    const rows = applyFilters(
      invoices.map((inv) => ({
        invoiceNumber: inv.invoiceNumber ?? inv.invoice_number,
        customerName: inv.customerName ?? inv.customer_name,
        totalAmount: inv.totalAmount ?? inv.total_amount,
        paymentStatus: inv.paymentStatus ?? inv.payment_status,
        invoiceDate: inv.invoiceDate ?? inv.invoice_date,
        dueDate: inv.dueDate ?? inv.due_date,
      })),
      filters
    );

    const unpaid = rows.filter((r) => String(r.paymentStatus).toLowerCase() !== 'paid').length;

    return {
      snapshot: snapshot(['invoiceNumber', 'customerName', 'totalAmount', 'paymentStatus', 'invoiceDate', 'dueDate'], rows),
      summary: { invoiceCount: rows.length, unpaidCount: unpaid },
    };
  }

  private async fetchEscalations(baseUrl: string, filters: ReportFilterInput) {
    const escalations = await fetchList<Record<string, unknown>>(baseUrl, '/escalations', {
      headers: this.headers,
      params: {
        customerId: filters.customerId,
        status: filters.status,
      },
    });

    const rows = applyFilters(
      escalations.map((e) => ({
        id: e.id,
        assetId: e.assetId ?? e.asset_id,
        customerId: e.customerId ?? e.customer_id,
        reason: e.reason,
        riskLevel: e.riskLevel ?? e.risk_level,
        status: e.status,
        createdAt: e.createdAt ?? e.created_at,
      })),
      filters
    );

    return {
      snapshot: snapshot(['reason', 'riskLevel', 'status', 'createdAt'], rows),
      summary: { escalationCount: rows.length },
    };
  }
}
