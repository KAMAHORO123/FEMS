import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { api, extractData } from '@/lib/api';
import type { ApiResponse } from '@/lib/types';
import { formatCurrency, getErrorMessage } from '@/lib/utils';
import { OrderTotalsBreakdown } from '@/components/common/OrderTotalsBreakdown';
import { PageHeader } from '@/components/common/PageHeader';
import { LoadingState, ErrorState, EmptyState } from '@/components/common/States';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from '@/hooks/use-toast';

interface CartItem {
  id: string;
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
}

interface Cart {
  items: CartItem[];
}

export default function CartPage() {
  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchCart = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get<ApiResponse<Cart>>('/cart');
      setCart(extractData(response));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void fetchCart(); }, [fetchCart]);

  const updateQuantity = async (itemId: string, quantity: number) => {
    try {
      await api.put(`/cart/items/${itemId}`, { quantity });
      void fetchCart();
    } catch (err) {
      toast({ title: 'Error', description: getErrorMessage(err), variant: 'destructive' });
    }
  };

  const removeItem = async (itemId: string) => {
    try {
      await api.delete(`/cart/items/${itemId}`);
      toast({ title: 'Item removed' });
      void fetchCart();
    } catch (err) {
      toast({ title: 'Error', description: getErrorMessage(err), variant: 'destructive' });
    }
  };

  const total = cart?.items.reduce((sum, i) => sum + i.quantity * Number(i.unitPrice), 0) ?? 0;

  return (
    <div>
      <PageHeader title="Shopping Cart" description="Review items before checkout" />
      {loading ? <LoadingState /> : error ? <ErrorState message={error} onRetry={fetchCart} /> : !cart?.items.length ? (
        <EmptyState title="Your cart is empty" action={<Button asChild><Link to="/customer/shop">Browse products</Link></Button>} />
      ) : (
        <Card className="border-0 shadow-card">
          <CardContent className="pt-6">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead>Quantity</TableHead>
                  <TableHead>Subtotal</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {cart.items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">{item.productName}</TableCell>
                    <TableCell>{formatCurrency(Number(item.unitPrice))}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => updateQuantity(item.id, Math.max(1, item.quantity - 1))}>-</Button>
                        <span>{item.quantity}</span>
                        <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => updateQuantity(item.id, item.quantity + 1)}>+</Button>
                      </div>
                    </TableCell>
                    <TableCell>{formatCurrency(item.quantity * Number(item.unitPrice))}</TableCell>
                    <TableCell>
                      <Button variant="ghost" size="icon" onClick={() => removeItem(item.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
          <CardFooter className="flex flex-col gap-4 border-t p-6 sm:flex-row sm:items-end sm:justify-between">
            <OrderTotalsBreakdown subtotal={total} className="w-full max-w-xs" />
            <Button asChild size="lg" className="shrink-0">
              <Link to="/customer/checkout">Proceed to Checkout</Link>
            </Button>
          </CardFooter>
        </Card>
      )}
    </div>
  );
}
