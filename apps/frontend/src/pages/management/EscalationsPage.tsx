import { useCallback, useEffect, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { api, extractList } from '@/lib/api';
import { formatDate, getErrorMessage } from '@/lib/utils';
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

interface Escalation {
  id: string;
  assetCode?: string;
  riskLevel?: string;
  status?: string;
  reason?: string;
  createdAt?: string;
}

export default function EscalationsPage() {
  const [escalations, setEscalations] = useState<Escalation[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchEscalations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get('/escalations', {
        params: { page, limit: 10, search: search || undefined, status: status || undefined },
      });
      const { items, meta: m } = extractList<Escalation>(response);
      setEscalations(items);
      setMeta(m);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, search, status]);

  useEffect(() => { void fetchEscalations(); }, [fetchEscalations]);

  const updateStatus = async (id: string, newStatus: string) => {
    try {
      await api.patch(`/escalations/${id}/status`, { status: newStatus });
      toast({ title: 'Status updated' });
      void fetchEscalations();
    } catch (err) {
      toast({ title: 'Error', description: getErrorMessage(err), variant: 'destructive' });
    }
  };

  const exportPdf = async (id: string) => {
    try {
      const response = await api.get(`/escalations/${id}/export/pdf`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.download = `escalation-${id}.pdf`;
      link.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast({ title: 'Export failed', description: getErrorMessage(err), variant: 'destructive' });
    }
  };

  const riskVariant = (level?: string) => {
    if (level === 'Critical' || level === 'High') return 'destructive';
    if (level === 'Medium') return 'warning';
    return 'secondary';
  };

  return (
    <div>
      <PageHeader title="Escalations" description="High-risk compliance escalations" />
      <Card className="border-0 shadow-card">
        <CardContent className="pt-6">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Search..." className="pl-9" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
            </div>
            <Select value={status || 'all'} onValueChange={(v) => { setStatus(v === 'all' ? '' : v); setPage(1); }}>
              <SelectTrigger className="w-full sm:w-40"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="Open">Open</SelectItem>
                <SelectItem value="InProgress">In Progress</SelectItem>
                <SelectItem value="Resolved">Resolved</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={fetchEscalations} /> : escalations.length === 0 ? <EmptyState title="No escalations" /> : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Asset</TableHead>
                    <TableHead>Risk</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {escalations.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell className="font-medium">{e.assetCode ?? e.id.slice(0, 8)}</TableCell>
                      <TableCell><Badge variant={riskVariant(e.riskLevel)}>{e.riskLevel ?? '—'}</Badge></TableCell>
                      <TableCell className="max-w-xs truncate">{e.reason ?? '—'}</TableCell>
                      <TableCell><Badge variant="secondary">{e.status ?? 'Open'}</Badge></TableCell>
                      <TableCell>{e.createdAt ? formatDate(e.createdAt) : '—'}</TableCell>
                      <TableCell className="text-right space-x-1">
                        {e.status !== 'Resolved' && (
                          <Button variant="ghost" size="sm" onClick={() => updateStatus(e.id, 'Resolved')}>Resolve</Button>
                        )}
                        <Button variant="outline" size="sm" onClick={() => exportPdf(e.id)}><Download className="h-4 w-4" /></Button>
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
