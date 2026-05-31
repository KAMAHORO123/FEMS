import { useCallback, useEffect, useState } from 'react';
import { api, extractList } from '@/lib/api';
import { formatCurrency, formatDate, getErrorMessage } from '@/lib/utils';
import { PageHeader } from '@/components/common/PageHeader';
import { Pagination } from '@/components/common/Pagination';
import { LoadingState, ErrorState, EmptyState } from '@/components/common/States';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { PaginationMeta } from '@/lib/types';

interface Order {
  id: string;
  orderNumber?: string;
  totalAmount?: number;
  paymentStatus?: string;
  deliveryStatus?: string;
  orderDate?: string;
  createdAt?: string;
}

export default function MyOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>();
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get('/orders', { params: { page, limit: 10 } });
      const { items, meta: m } = extractList<Order>(response);
      setOrders(items);
      setMeta(m);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => { void fetchOrders(); }, [fetchOrders]);

  return (
    <div>
      <PageHeader title="My Orders" description="Track your order history" />
      <Card className="border-0 shadow-card">
        <CardContent className="pt-6">
          {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={fetchOrders} /> : orders.length === 0 ? <EmptyState title="No orders yet" /> : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order #</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Payment</TableHead>
                    <TableHead>Delivery</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orders.map((o) => (
                    <TableRow key={o.id}>
                      <TableCell className="font-medium">{o.orderNumber ?? o.id.slice(0, 8)}</TableCell>
                      <TableCell>{formatCurrency(Number(o.totalAmount ?? 0))}</TableCell>
                      <TableCell><Badge variant={o.paymentStatus === 'Paid' ? 'success' : 'warning'}>{o.paymentStatus ?? 'Pending'}</Badge></TableCell>
                      <TableCell><Badge variant="secondary">{o.deliveryStatus ?? 'Pending'}</Badge></TableCell>
                      <TableCell>{formatDate(o.orderDate ?? o.createdAt ?? new Date())}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Pagination meta={meta} onPageChange={setPage} />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
