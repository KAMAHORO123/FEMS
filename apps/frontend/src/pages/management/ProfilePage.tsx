import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '@/lib/auth';
import { getErrorMessage } from '@/lib/utils';
import { isValidPhone, phoneOnly } from '@/lib/input-utils';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/hooks/use-toast';

const schema = z.object({
  fullName: z.string().min(2).optional(),
  phoneNumber: z
    .string()
    .optional()
    .refine((value) => !value || isValidPhone(value), 'Phone must contain numbers only (optional leading +)'),
});

type FormData = z.infer<typeof schema>;

export default function ProfilePage() {
  const { user, updateProfile } = useAuth();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: user?.fullName ?? '',
      phoneNumber: user?.phoneNumber ?? '',
    },
  });

  const onSubmit = async (data: FormData) => {
    try {
      await updateProfile({
        fullName: data.fullName,
        phoneNumber: data.phoneNumber,
      });
      toast({ title: 'Profile updated' });
    } catch (error) {
      toast({ title: 'Update failed', description: getErrorMessage(error), variant: 'destructive' });
    }
  };

  if (!user) return null;

  return (
    <div>
      <PageHeader title="Profile" description="Manage your account settings" />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="border-0 shadow-card lg:col-span-1">
          <CardHeader className="text-center">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full gradient-brand text-2xl font-bold text-white">
              {user.fullName.split(' ').map((n) => n[0]).join('').slice(0, 2)}
            </div>
            <CardTitle className="mt-4">{user.fullName}</CardTitle>
            <CardDescription>{user.email}</CardDescription>
            <Badge className="mx-auto mt-2 w-fit">{user.role}</Badge>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>Email verified: {user.isEmailVerified ? 'Yes' : 'No'}</p>
            {user.customerId && <p>Customer ID: {user.customerId}</p>}
          </CardContent>
        </Card>

        <Card className="border-0 shadow-card lg:col-span-2">
          <CardHeader>
            <CardTitle>Edit Profile</CardTitle>
            <CardDescription>Update your personal information</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="fullName">Full Name</Label>
                <Input id="fullName" {...register('fullName')} />
                {errors.fullName && <p className="text-sm text-destructive">{errors.fullName.message}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="phoneNumber">Phone Number</Label>
                <Input
                  id="phoneNumber"
                  inputMode="tel"
                  {...register('phoneNumber', {
                    onChange: (e) => {
                      e.target.value = phoneOnly(e.target.value);
                    },
                  })}
                />
                {errors.phoneNumber && <p className="text-sm text-destructive">{errors.phoneNumber.message}</p>}
              </div>
              <Separator />
              <div className="space-y-2">
                <Label>Email</Label>
                <Input value={user.email} disabled />
              </div>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Saving...' : 'Save changes'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
