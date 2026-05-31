import { Link } from 'react-router-dom';
import { ArrowRight, BarChart3, Bell, Flame, Package, Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const features = [
  {
    icon: Shield,
    title: 'Compliance Tracking',
    description: 'Monitor expiration dates, inspections, and regulatory compliance across all assets.',
  },
  {
    icon: BarChart3,
    title: 'Analytics Dashboard',
    description: 'Real-time KPIs, revenue trends, and inventory insights at a glance.',
  },
  {
    icon: Package,
    title: 'Asset Lifecycle',
    description: 'Track purchased extinguishers, expiry dates, and renewal alerts in one place.',
  },
  {
    icon: Bell,
    title: 'Smart Alerts',
    description: 'Automated notifications for low stock, expiring assets, and escalations.',
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Link to="/" className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg gradient-brand">
              <Flame className="h-5 w-5 text-white" />
            </div>
            <span className="text-lg font-bold text-charcoal">FEMS</span>
          </Link>
          <div className="flex items-center gap-3">
            <Button variant="ghost" asChild>
              <Link to="/login">Sign in</Link>
            </Button>
            <Button asChild>
              <Link to="/signup">Get started</Link>
            </Button>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-4 py-20 text-center lg:py-32">
        <div className="inline-flex items-center rounded-full border bg-muted px-4 py-1.5 text-sm text-muted-foreground">
          Premium fire safety management platform
        </div>
        <h1 className="mt-6 text-4xl font-bold tracking-tight text-charcoal sm:text-5xl lg:text-6xl">
          Manage fire extinguishers
          <span className="text-gradient-brand"> with confidence</span>
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
          End-to-end platform for inventory, orders, asset tracking, and compliance reporting.
        </p>
        <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
          <Button size="lg" asChild>
            <Link to="/signup">
              Start free trial
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <Link to="/login">Sign in to dashboard</Link>
          </Button>
        </div>
      </section>

      <section className="border-t bg-secondary/30 py-20">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-center text-3xl font-bold text-charcoal">Everything you need</h2>
          <p className="mx-auto mt-3 max-w-xl text-center text-muted-foreground">
            Built for admins, staff, technicians, and customers.
          </p>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature) => (
              <Card key={feature.title} className="border-0 shadow-card">
                <CardHeader>
                  <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-brand/10">
                    <feature.icon className="h-5 w-5 text-brand" />
                  </div>
                  <CardTitle className="text-lg">{feature.title}</CardTitle>
                  <CardDescription>{feature.description}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20">
        <div className="mx-auto max-w-4xl rounded-2xl gradient-brand px-8 py-16 text-center text-white shadow-elevated">
          <h2 className="text-3xl font-bold">Ready to streamline your fire safety operations?</h2>
          <p className="mt-4 text-white/80">Join organizations managing thousands of extinguishers with FEMS.</p>
          <Button size="lg" variant="secondary" className="mt-8" asChild>
            <Link to="/signup">Create your account</Link>
          </Button>
        </div>
      </section>

      <footer className="border-t py-8 text-center text-sm text-muted-foreground">
        © {new Date().getFullYear()} FEMS — Fire Extinguisher Management System
      </footer>
    </div>
  );
}
