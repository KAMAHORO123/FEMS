import { useCallback, useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { api, extractList } from '@/lib/api';
import { formatCurrency, formatDate, getErrorMessage } from '@/lib/utils';
import { PageHeader } from '@/components/common/PageHeader';
import { Pagination } from '@/components/common/Pagination';
import { LoadingState, ErrorState, EmptyState } from '@/components/common/States';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from '@/hooks/use-toast';
import type { PaginationMeta } from '@/lib/types';

interface Order {
  id: string;
  orderNumber?: string;
  customerName?: string;
  totalAmount?: number;
  paymentStatus?: string;
  deliveryStatus?: string;
  orderDate?: string;
  createdAt?: string;
}

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>();
  const [search, setSearch] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<string>('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get('/orders', {
        params: { page, limit: 10, search: search || undefined, paymentStatus: paymentStatus || undefined },
      });
      const { items, meta: m } = extractList<Order>(response);
      setOrders(items);
      setMeta(m);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, search, paymentStatus]);

  useEffect(() => { void fetchOrders(); }, [fetchOrders]);

  const updateStatus = async (id: string, field: 'paymentStatus' | 'deliveryStatus', value: string) => {
    try {
      await api.patch(`/orders/${id}/status`, { [field]: value });
      toast({ title: 'Order updated' });
      void fetchOrders();
    } catch (err) {
      toast({ title: 'Error', description: getErrorMessage(err), variant: 'destructive' });
    }
  };

  return (
    <div>
      <PageHeader title="Orders" description="View and manage customer orders" />
      <Card className="border-0 shadow-card">
        <CardContent className="pt-6">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Search orders..." className="pl-9" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
            </div>
            <Select value={paymentStatus || 'all'} onValueChange={(v) => { setPaymentStatus(v === 'all' ? '' : v); setPage(1); }}>
              <SelectTrigger className="w-full sm:w-40"><SelectValue placeholder="Payment" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="Pending">Pending</SelectItem>
                <SelectItem value="Paid">Paid</SelectItem>
                <SelectItem value="Failed">Failed</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={fetchOrders} /> : orders.length === 0 ? <EmptyState title="No orders" /> : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order #</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Payment</TableHead>
                    <TableHead>Delivery</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orders.map((o) => (
                    <TableRow key={o.id}>
                      <TableCell className="font-medium">{o.orderNumber ?? o.id.slice(0, 8)}</TableCell>
                      <TableCell>{o.customerName ?? '—'}</TableCell>
                      <TableCell>{formatCurrency(Number(o.totalAmount ?? 0))}</TableCell>
                      <TableCell><Badge variant={o.paymentStatus === 'Paid' ? 'success' : 'warning'}>{o.paymentStatus ?? 'Pending'}</Badge></TableCell>
                      <TableCell><Badge variant="secondary">{o.deliveryStatus ?? 'Pending'}</Badge></TableCell>
                      <TableCell>{formatDate(o.orderDate ?? o.createdAt ?? new Date())}</TableCell>
                      <TableCell className="text-right space-x-1">
                        {o.paymentStatus !== 'Paid' && (
                          <Button variant="ghost" size="sm" onClick={() => updateStatus(o.id, 'paymentStatus', 'Paid')}>Mark Paid</Button>
                        )}
                        {o.deliveryStatus !== 'Delivered' && (
                          <Button variant="ghost" size="sm" onClick={() => updateStatus(o.id, 'deliveryStatus', 'Delivered')}>Delivered</Button>
                        )}
                      </TableCell>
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
