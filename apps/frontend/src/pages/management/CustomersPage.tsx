import { useCallback, useEffect, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { api, extractData, extractList } from '@/lib/api';
import { formatDate, getErrorMessage } from '@/lib/utils';
import { isValidPhone, phoneOnly } from '@/lib/input-utils';
import { PageHeader } from '@/components/common/PageHeader';
import { Pagination } from '@/components/common/Pagination';
import { LoadingState, ErrorState, EmptyState } from '@/components/common/States';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from '@/hooks/use-toast';
import type { ApiResponse, PaginationMeta } from '@/lib/types';

type CustomerTypeValue = 'individual' | 'business' | 'institution';

interface Customer {
  id: string;
  fullName: string;
  email: string;
  phoneNumber?: string;
  physicalAddress?: string;
  customerType?: CustomerTypeValue | string;
  createdAt?: string;
}

const CUSTOMER_TYPE_OPTIONS: { value: CustomerTypeValue; label: string }[] = [
  { value: 'individual', label: 'Individual' },
  { value: 'business', label: 'Business' },
  { value: 'institution', label: 'Institution' },
];

const emptyForm = {
  fullName: '',
  email: '',
  phoneNumber: '',
  physicalAddress: '',
  customerType: 'individual' as CustomerTypeValue,
};

function normalizeCustomerType(value?: string | null): CustomerTypeValue {
  const normalized = (value ?? 'individual').toLowerCase();
  if (normalized === 'business') return 'business';
  if (normalized === 'institution' || normalized === 'government') return 'institution';
  return 'individual';
}

function formatCustomerType(value?: string | null): string {
  const option = CUSTOMER_TYPE_OPTIONS.find((item) => item.value === normalizeCustomerType(value));
  return option?.label ?? 'Individual';
}

function buildCustomerPayload(form: typeof emptyForm, isEdit: boolean) {
  const payload: Record<string, string> = {
    fullName: form.fullName.trim(),
    email: form.email.trim(),
    customerType: form.customerType,
  };

  if (form.phoneNumber.trim()) {
    payload.phoneNumber = form.phoneNumber.trim();
  } else if (!isEdit) {
    payload.phoneNumber = form.phoneNumber.trim();
  }

  if (form.physicalAddress.trim()) {
    payload.physicalAddress = form.physicalAddress.trim();
  }

  return payload;
}

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [loadingEdit, setLoadingEdit] = useState(false);

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get('/customers', { params: { page, limit: 10, search: search || undefined } });
      const { items, meta: m } = extractList<Customer>(response);
      setCustomers(items);
      setMeta(m);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    void fetchCustomers();
  }, [fetchCustomers]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const openEdit = async (customer: Customer) => {
    setEditing(customer);
    setDialogOpen(true);
    setLoadingEdit(true);
    try {
      const response = await api.get<ApiResponse<Customer>>(`/customers/${customer.id}`);
      const full = extractData(response);
      setForm({
        fullName: full.fullName,
        email: full.email,
        phoneNumber: full.phoneNumber ?? '',
        physicalAddress: full.physicalAddress ?? '',
        customerType: normalizeCustomerType(full.customerType),
      });
    } catch (err) {
      toast({ title: 'Could not load customer', description: getErrorMessage(err), variant: 'destructive' });
      setForm({
        fullName: customer.fullName,
        email: customer.email,
        phoneNumber: customer.phoneNumber ?? '',
        physicalAddress: '',
        customerType: normalizeCustomerType(customer.customerType),
      });
    } finally {
      setLoadingEdit(false);
    }
  };

  const handleSave = async () => {
    if (!form.fullName.trim() || !form.email.trim()) {
      toast({ title: 'Missing fields', description: 'Name and email are required.', variant: 'destructive' });
      return;
    }
    if (!editing && !form.phoneNumber.trim()) {
      toast({ title: 'Missing phone', description: 'Phone number is required for new customers.', variant: 'destructive' });
      return;
    }
    if (form.phoneNumber && !isValidPhone(form.phoneNumber)) {
      toast({ title: 'Invalid phone', description: 'Phone must contain numbers only (optional leading +).', variant: 'destructive' });
      return;
    }

    setSaving(true);
    try {
      const payload = buildCustomerPayload(form, Boolean(editing));
      if (editing) {
        await api.put(`/customers/${editing.id}`, payload);
        toast({ title: 'Customer updated' });
      } else {
        await api.post('/customers', payload);
        toast({ title: 'Customer created' });
      }
      setDialogOpen(false);
      void fetchCustomers();
    } catch (err) {
      toast({ title: 'Error', description: getErrorMessage(err), variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this customer?')) return;
    try {
      await api.delete(`/customers/${id}`);
      toast({ title: 'Customer deleted' });
      void fetchCustomers();
    } catch (err) {
      toast({ title: 'Error', description: getErrorMessage(err), variant: 'destructive' });
    }
  };

  return (
    <div>
      <PageHeader
        title="Customers"
        description="Manage customer records"
        actions={
          <Button onClick={openCreate}>
            <Plus className="mr-2 h-4 w-4" /> Add Customer
          </Button>
        }
      />

      <Card className="border-0 shadow-card">
        <CardContent className="pt-6">
          <div className="mb-4 flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search customers..."
                className="pl-9"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              />
            </div>
          </div>

          {loading ? (
            <LoadingState />
          ) : error ? (
            <ErrorState message={error} onRetry={fetchCustomers} />
          ) : customers.length === 0 ? (
            <EmptyState title="No customers found" />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {customers.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium">{c.fullName}</TableCell>
                      <TableCell>{c.email}</TableCell>
                      <TableCell>{c.phoneNumber ?? '—'}</TableCell>
                      <TableCell><Badge variant="secondary">{formatCustomerType(c.customerType)}</Badge></TableCell>
                      <TableCell>{c.createdAt ? formatDate(c.createdAt) : '—'}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" onClick={() => void openEdit(c)}>Edit</Button>
                        <Button variant="ghost" size="sm" className="text-destructive" onClick={() => handleDelete(c.id)}>Delete</Button>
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

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Customer' : 'Add Customer'}</DialogTitle>
          </DialogHeader>
          {loadingEdit ? (
            <LoadingState message="Loading customer..." />
          ) : (
            <div className="space-y-4">
              <div><Label>Full Name</Label><Input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></div>
              <div><Label>Email</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
              <div><Label>Phone</Label><Input inputMode="tel" value={form.phoneNumber} onChange={(e) => setForm({ ...form, phoneNumber: phoneOnly(e.target.value) })} placeholder="+250788000000" /></div>
              <div><Label>Address</Label><Input value={form.physicalAddress} onChange={(e) => setForm({ ...form, physicalAddress: e.target.value })} /></div>
              <div>
                <Label>Type</Label>
                <Select value={form.customerType} onValueChange={(v) => setForm({ ...form, customerType: v as CustomerTypeValue })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CUSTOMER_TYPE_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving || loadingEdit}>{saving ? 'Saving...' : 'Save'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
