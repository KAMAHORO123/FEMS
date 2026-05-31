import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { getErrorMessage } from '@/lib/utils';
import { isValidPhone, phoneOnly } from '@/lib/input-utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from '@/hooks/use-toast';
import { OTP_PURPOSES, SIGNUP_ROLE_OPTIONS, type UserRole } from '@/lib/types';
import { AuthDivider, GoogleSignInButton, GoogleSignInSetupHint } from '@/components/auth/GoogleSignInButton';

const schema = z.object({
  fullName: z.string().min(2, 'Full name is required'),
  email: z.string().email('Valid email is required'),
  phoneNumber: z
    .string()
    .optional()
    .refine((value) => isValidPhone(value), 'Phone must contain numbers only (optional leading +)'),
  role: z.enum(['Admin', 'Staff', 'Technician', 'Customer']),
  password: z
    .string()
    .min(8, 'At least 8 characters')
    .regex(/[A-Z]/, 'Must contain uppercase')
    .regex(/[a-z]/, 'Must contain lowercase')
    .regex(/[0-9]/, 'Must contain number')
    .regex(/[^A-Za-z0-9]/, 'Must contain special character'),
  confirmPassword: z.string(),
}).refine((d) => d.password === d.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

type FormData = z.infer<typeof schema>;

export default function SignupPage() {
  const { signup } = useAuth();
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { role: 'Customer' },
  });

  const selectedRole = watch('role');
  const selectedRoleInfo = SIGNUP_ROLE_OPTIONS.find((option) => option.value === selectedRole);

  const onSubmit = async (data: FormData) => {
    try {
      await signup({
        email: data.email,
        password: data.password,
        fullName: data.fullName,
        phoneNumber: data.phoneNumber || undefined,
        role: data.role as UserRole,
      });
      toast({ title: 'Account created', description: 'Check your email for a verification code, then sign in.' });
      navigate('/verify-otp', { state: { email: data.email, purpose: OTP_PURPOSES.SIGNUP, redirect: '/login' } });
    } catch (error) {
      toast({ title: 'Signup failed', description: getErrorMessage(error), variant: 'destructive' });
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold text-charcoal">Create account</h1>
      <p className="mt-2 text-sm text-muted-foreground">Choose your role and get started with FEMS</p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-4">
        <div className="space-y-2">
          <Label htmlFor="role">Role</Label>
          <Select
            value={selectedRole}
            onValueChange={(value) => setValue('role', value as FormData['role'], { shouldValidate: true })}
          >
            <SelectTrigger id="role">
              <SelectValue placeholder="Select your role" />
            </SelectTrigger>
            <SelectContent>
              {SIGNUP_ROLE_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {selectedRoleInfo && (
            <p className="text-xs text-muted-foreground">{selectedRoleInfo.description}</p>
          )}
          {errors.role && <p className="text-sm text-destructive">{errors.role.message}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="fullName">Full name</Label>
          <Input id="fullName" placeholder="John Doe" {...register('fullName')} />
          {errors.fullName && <p className="text-sm text-destructive">{errors.fullName.message}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" placeholder="you@company.com" {...register('email')} />
          {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="phoneNumber">Phone (optional)</Label>
          <Input
            id="phoneNumber"
            inputMode="tel"
            placeholder="+250 788 000 000"
            {...register('phoneNumber', {
              onChange: (e) => {
                e.target.value = phoneOnly(e.target.value);
              },
            })}
          />
          {errors.phoneNumber && <p className="text-sm text-destructive">{errors.phoneNumber.message}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <PasswordInput id="password" autoComplete="new-password" {...register('password')} />
          {errors.password && <p className="text-sm text-destructive">{errors.password.message}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirmPassword">Confirm password</Label>
          <PasswordInput id="confirmPassword" autoComplete="new-password" {...register('confirmPassword')} />
          {errors.confirmPassword && <p className="text-sm text-destructive">{errors.confirmPassword.message}</p>}
        </div>
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? 'Creating account...' : 'Create account'}
        </Button>
      </form>

      <AuthDivider />
      <GoogleSignInButton role={selectedRole as UserRole} />
      <GoogleSignInSetupHint />

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-brand hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
