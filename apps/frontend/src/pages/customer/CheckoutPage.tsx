import { useCallback, useEffect, useState } from 'react';

import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';

import { z } from 'zod';

import { useNavigate } from 'react-router-dom';

import { useAuth } from '@/lib/auth';

import { api, extractData } from '@/lib/api';

import type { ApiResponse } from '@/lib/types';

import { getErrorMessage } from '@/lib/utils';

import { isValidPhone, phoneOnly } from '@/lib/input-utils';

import { OrderTotalsBreakdown } from '@/components/common/OrderTotalsBreakdown';

import { PageHeader } from '@/components/common/PageHeader';

import { LoadingState } from '@/components/common/States';

import { Button } from '@/components/ui/button';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

import { Input } from '@/components/ui/input';

import { Label } from '@/components/ui/label';

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

import { toast } from '@/hooks/use-toast';



const schema = z.object({

  paymentMethod: z.enum(['Cash', 'Card', 'MobileMoney', 'BankTransfer']),

  deliveryAddress: z.string().min(3),

  deliveryCity: z.string().min(2),

  deliveryNotes: z.string().optional(),

  customerName: z.string().min(2),

  customerEmail: z.string().email().optional().or(z.literal('')),

  customerPhone: z

    .string()

    .optional()

    .refine((value) => isValidPhone(value), 'Phone must contain numbers only (optional leading +)'),

  installationRequired: z.boolean().optional(),

});



type FormData = z.infer<typeof schema>;



interface CartItem {

  id: string;

  productName: string;

  quantity: number;

  unitPrice: number;

}



interface Cart {

  items: CartItem[];

}



export default function CheckoutPage() {

  const { user } = useAuth();

  const navigate = useNavigate();

  const [cart, setCart] = useState<Cart | null>(null);

  const [cartLoading, setCartLoading] = useState(true);



  const fetchCart = useCallback(async () => {

    setCartLoading(true);

    try {

      const response = await api.get<ApiResponse<Cart>>('/cart');

      setCart(extractData(response));

    } catch (err) {

      toast({ title: 'Could not load cart', description: getErrorMessage(err), variant: 'destructive' });

    } finally {

      setCartLoading(false);

    }

  }, []);



  useEffect(() => {

    void fetchCart();

  }, [fetchCart]);



  const {

    register,

    handleSubmit,

    setValue,

    watch,

    formState: { errors, isSubmitting },

  } = useForm<FormData>({

    resolver: zodResolver(schema),

    defaultValues: {

      paymentMethod: 'Card',

      customerName: user?.fullName ?? '',

      customerEmail: user?.email ?? '',

      customerPhone: user?.phoneNumber ?? '',

      installationRequired: false,

    },

  });



  const subtotal = cart?.items.reduce((sum, i) => sum + i.quantity * Number(i.unitPrice), 0) ?? 0;



  const onSubmit = async (data: FormData) => {

    try {

      await api.post('/checkout', {

        ...data,

        customerEmail: data.customerEmail || undefined,

      });

      toast({ title: 'Order placed', description: 'Your purchase was completed successfully.' });

      navigate('/customer/orders');

    } catch (error) {

      toast({ title: 'Checkout failed', description: getErrorMessage(error), variant: 'destructive' });

    }

  };



  if (cartLoading) return <LoadingState message="Loading checkout..." />;



  return (

    <div>

      <PageHeader title="Checkout" description="Complete your purchase" />

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">

        <Card className="border-0 shadow-card">

          <CardContent className="pt-6">

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">

              <div className="grid gap-4 sm:grid-cols-2">

                <div className="space-y-2">

                  <Label>Full Name</Label>

                  <Input {...register('customerName')} />

                  {errors.customerName && <p className="text-sm text-destructive">{errors.customerName.message}</p>}

                </div>

                <div className="space-y-2">

                  <Label>Email</Label>

                  <Input type="email" {...register('customerEmail')} />

                </div>

                <div className="space-y-2">

                  <Label>Phone</Label>

                  <Input

                    inputMode="tel"

                    {...register('customerPhone', {

                      onChange: (e) => {

                        e.target.value = phoneOnly(e.target.value);

                      },

                    })}

                  />

                  {errors.customerPhone && <p className="text-sm text-destructive">{errors.customerPhone.message}</p>}

                </div>

                <div className="space-y-2">

                  <Label>Payment Method</Label>

                  <Select value={watch('paymentMethod')} onValueChange={(v) => setValue('paymentMethod', v as FormData['paymentMethod'])}>

                    <SelectTrigger><SelectValue /></SelectTrigger>

                    <SelectContent>

                      <SelectItem value="Card">Card</SelectItem>

                      <SelectItem value="Cash">Cash</SelectItem>

                      <SelectItem value="MobileMoney">Mobile Money</SelectItem>

                      <SelectItem value="BankTransfer">Bank Transfer</SelectItem>

                    </SelectContent>

                  </Select>

                </div>

              </div>

              <div className="space-y-2">

                <Label>Delivery Address</Label>

                <Input {...register('deliveryAddress')} />

                {errors.deliveryAddress && <p className="text-sm text-destructive">{errors.deliveryAddress.message}</p>}

              </div>

              <div className="space-y-2">

                <Label>City</Label>

                <Input {...register('deliveryCity')} />

                {errors.deliveryCity && <p className="text-sm text-destructive">{errors.deliveryCity.message}</p>}

              </div>

              <div className="space-y-2">

                <Label>Delivery Notes (optional)</Label>

                <Input {...register('deliveryNotes')} />

              </div>

              <Button type="submit" className="w-full" size="lg" disabled={isSubmitting || !cart?.items.length}>

                {isSubmitting ? 'Processing...' : 'Place Order'}

              </Button>

            </form>

          </CardContent>

        </Card>



        <Card className="border-0 shadow-card h-fit">

          <CardHeader>

            <CardTitle className="text-base">Order Summary</CardTitle>

          </CardHeader>

          <CardContent className="space-y-4">

            {cart?.items.map((item) => (

              <div key={item.id} className="flex justify-between text-sm">

                <span className="text-muted-foreground">

                  {item.productName} × {item.quantity}

                </span>

              </div>

            ))}

            <OrderTotalsBreakdown subtotal={subtotal} />

          </CardContent>

        </Card>

      </div>

    </div>

  );

}


