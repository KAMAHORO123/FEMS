import { useCallback, useEffect, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { API_BASE_URL, api, extractList } from '@/lib/api';
import { formatCurrency, formatDate, getErrorMessage } from '@/lib/utils';
import { PageHeader } from '@/components/common/PageHeader';
import { Pagination } from '@/components/common/Pagination';
import { LoadingState, ErrorState, EmptyState } from '@/components/common/States';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { PaginationMeta } from '@/lib/types';

interface Invoice {
  id: string;
  invoiceNumber?: string;
  customerName?: string;
  totalAmount?: number;
  paymentStatus?: string;
  pdfUrl?: string | null;
  issueDate?: string;
  createdAt?: string;
}

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchInvoices = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get('/invoices', { params: { page, limit: 10, search: search || undefined } });
      const { items, meta: m } = extractList<Invoice>(response);
      setInvoices(items);
      setMeta(m);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => { void fetchInvoices(); }, [fetchInvoices]);

  const downloadPdf = (invoice: Invoice) => {
    if (invoice.pdfUrl) {
      const url = invoice.pdfUrl.startsWith('http') ? invoice.pdfUrl : `${API_BASE_URL.replace('/api', '')}${invoice.pdfUrl}`;
      window.open(url, '_blank');
    }
  };

  return (
    <div>
      <PageHeader title="Invoices" description="Invoice records and PDF downloads" />
      <Card className="border-0 shadow-card">
        <CardContent className="pt-6">
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Search invoices..." className="pl-9" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          </div>
          {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={fetchInvoices} /> : invoices.length === 0 ? <EmptyState title="No invoices" /> : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Invoice #</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">PDF</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoices.map((inv) => (
                    <TableRow key={inv.id}>
                      <TableCell className="font-medium">{inv.invoiceNumber ?? inv.id.slice(0, 8)}</TableCell>
                      <TableCell>{inv.customerName ?? '—'}</TableCell>
                      <TableCell>{formatCurrency(Number(inv.totalAmount ?? 0))}</TableCell>
                      <TableCell><Badge variant={inv.paymentStatus === 'Paid' ? 'success' : 'warning'}>{inv.paymentStatus ?? 'Pending'}</Badge></TableCell>
                      <TableCell>{formatDate(inv.issueDate ?? inv.createdAt ?? new Date())}</TableCell>
                      <TableCell className="text-right">
                        {inv.pdfUrl ? (
                          <Button variant="outline" size="sm" onClick={() => downloadPdf(inv)}>
                            <Download className="mr-2 h-4 w-4" /> PDF
                          </Button>
                        ) : (
                          <span className="text-sm text-muted-foreground">—</span>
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
