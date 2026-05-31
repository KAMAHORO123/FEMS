import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Box,
  ChevronLeft,
  ChevronRight,
  FileText,
  Flame,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '@/lib/auth';
import type { UserRole } from '@/lib/types';
import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

function getNavItems(role: UserRole, prefix: string): NavItem[] {
  const dashboard: NavItem = { label: 'Dashboard', href: `${prefix}/dashboard`, icon: LayoutDashboard };

  switch (role) {
    case 'Admin':
      return [
        dashboard,
        { label: 'Customers', href: `${prefix}/customers`, icon: Users },
        { label: 'Products', href: `${prefix}/products`, icon: Package },
        { label: 'Orders', href: `${prefix}/orders`, icon: ShoppingBag },
        { label: 'Invoices', href: `${prefix}/invoices`, icon: FileText },
        { label: 'Assets', href: `${prefix}/assets`, icon: Box },
        { label: 'Notifications', href: `${prefix}/notifications`, icon: Bell },
        { label: 'Reports', href: `${prefix}/reports`, icon: BarChart3 },
        { label: 'Escalations', href: `${prefix}/escalations`, icon: AlertTriangle },
        { label: 'Profile', href: `${prefix}/profile`, icon: Settings },
      ];
    case 'Staff':
      return [
        dashboard,
        { label: 'Customers', href: `${prefix}/customers`, icon: Users },
        { label: 'Products', href: `${prefix}/products`, icon: Package },
        { label: 'Orders', href: `${prefix}/orders`, icon: ShoppingBag },
        { label: 'Invoices', href: `${prefix}/invoices`, icon: FileText },
        { label: 'Assets', href: `${prefix}/assets`, icon: Box },
        { label: 'Notifications', href: `${prefix}/notifications`, icon: Bell },
        { label: 'Reports', href: `${prefix}/reports`, icon: BarChart3 },
        { label: 'Profile', href: `${prefix}/profile`, icon: Settings },
      ];
    case 'Technician':
      return [
        dashboard,
        { label: 'Profile', href: `${prefix}/profile`, icon: Settings },
      ];
    case 'Customer':
      return [
        dashboard,
        { label: 'Browse Products', href: `${prefix}/shop`, icon: ShoppingCart },
        { label: 'My Orders', href: `${prefix}/orders`, icon: ShoppingBag },
        { label: 'My Invoices', href: `${prefix}/invoices`, icon: FileText },
        { label: 'My Extinguishers', href: `${prefix}/extinguishers`, icon: Flame },
        { label: 'Notifications', href: `${prefix}/notifications`, icon: Bell },
        { label: 'Profile', href: `${prefix}/profile`, icon: Settings },
      ];
    default:
      return [dashboard];
  }
}

function getRolePrefix(role: UserRole): string {
  switch (role) {
    case 'Admin':
      return '/admin';
    case 'Staff':
      return '/staff';
    case 'Technician':
      return '/technician';
    case 'Customer':
      return '/customer';
    default:
      return '/';
  }
}

function SidebarNav({ items, collapsed }: { items: NavItem[]; collapsed?: boolean }) {
  const location = useLocation();

  return (
    <nav className="flex flex-col gap-1 p-3">
      {items.map((item) => {
        const active = location.pathname === item.href || location.pathname.startsWith(`${item.href}/`);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            to={item.href}
            className={cn(
              'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
              active ? 'bg-brand/10 text-brand' : 'text-charcoal-light hover:bg-muted hover:text-charcoal',
              collapsed && 'justify-center px-2'
            )}
            title={collapsed ? item.label : undefined}
          >
            <Icon className="h-4 w-4 shrink-0" />
            {!collapsed && <span>{item.label}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

export function DashboardLayout() {
  const { user, role, logout } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);

  if (!role || !user) return null;

  const prefix = getRolePrefix(role);
  const navItems = getNavItems(role, prefix);
  const initials = user.fullName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className={cn('flex h-16 items-center gap-2 border-b px-4', collapsed && 'justify-center px-2')}>
        <div className="flex h-9 w-9 items-center justify-center rounded-lg gradient-brand">
          <Flame className="h-5 w-5 text-white" />
        </div>
        {!collapsed && (
          <div>
            <p className="text-sm font-bold text-charcoal">FEMS</p>
            <p className="text-xs text-muted-foreground">{role}</p>
          </div>
        )}
      </div>
      <div className="flex-1 overflow-y-auto">
        <SidebarNav items={navItems} collapsed={collapsed} />
      </div>
      <div className="hidden border-t p-3 lg:block">
        <Button
          variant="ghost"
          size={collapsed ? 'icon' : 'default'}
          className="w-full justify-start"
          onClick={() => setCollapsed(!collapsed)}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          {!collapsed && <span className="ml-2">Collapse</span>}
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-secondary/30">
      <aside
        className={cn(
          'hidden shrink-0 border-r bg-background transition-all duration-300 lg:block',
          collapsed ? 'w-[72px]' : 'w-64'
        )}
      >
        {sidebar}
      </aside>

      <div className="flex flex-1 flex-col">
        <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/60 lg:px-6">
          <div className="flex items-center gap-3">
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="lg:hidden">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-64 p-0">
                {sidebar}
              </SheetContent>
            </Sheet>
            <div className="lg:hidden flex items-center gap-2">
              <Flame className="h-5 w-5 text-brand" />
              <span className="font-bold text-charcoal">FEMS</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {role === 'Customer' && (
              <Button variant="outline" size="sm" asChild>
                <Link to={`${prefix}/cart`}>
                  <ShoppingCart className="mr-2 h-4 w-4" />
                  Cart
                </Link>
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="relative h-10 w-10 rounded-full">
                  <Avatar className="h-10 w-10">
                    <AvatarFallback className="gradient-brand text-white">{initials}</AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <div className="flex flex-col">
                    <span>{user.fullName}</span>
                    <span className="text-xs font-normal text-muted-foreground">{user.email}</span>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to={`${prefix}/profile`}>Profile</Link>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleLogout}>
                  <LogOut className="mr-2 h-4 w-4" />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
