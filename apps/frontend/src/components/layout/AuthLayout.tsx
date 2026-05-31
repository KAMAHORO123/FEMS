import { Link, Outlet } from 'react-router-dom';
import { Flame } from 'lucide-react';

/** 4K fire extinguisher — firefighter training (6000×4000, Unsplash) */
const AUTH_IMAGE = '/images/auth-fire-safety.jpg';

export function AuthLayout() {
  return (
    <div className="flex min-h-screen">
      <div className="relative hidden w-1/2 lg:block">
        <img
          src={AUTH_IMAGE}
          alt="Firefighter carrying a red fire extinguisher during safety training"
          className="h-full w-full object-cover object-[center_40%]"
          loading="eager"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-charcoal/85 via-charcoal/60 to-brand/30" />
        <div className="absolute inset-0 flex flex-col justify-between p-12 text-white">
          <Link to="/" className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl gradient-brand">
              <Flame className="h-6 w-6" />
            </div>
            <span className="text-xl font-bold">FEMS</span>
          </Link>
          <div>
            <h2 className="text-3xl font-bold leading-tight">Protect what matters most</h2>
            <p className="mt-4 max-w-md text-lg text-white/80">
              Enterprise fire extinguisher management — inventory, compliance, service tracking, and more.
            </p>
          </div>
          <p className="text-sm text-white/60">© {new Date().getFullYear()} Fire Extinguisher Management System</p>
        </div>
      </div>
      <div className="flex w-full flex-col justify-center px-6 py-12 lg:w-1/2 lg:px-16">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg gradient-brand">
              <Flame className="h-5 w-5 text-white" />
            </div>
            <span className="text-xl font-bold text-charcoal">FEMS</span>
          </div>
          <Outlet />
        </div>
      </div>
    </div>
  );
}
