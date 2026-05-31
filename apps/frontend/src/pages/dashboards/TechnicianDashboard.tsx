import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle } from 'lucide-react';
import { api, extractData } from '@/lib/api';
import type { ApiResponse, TechnicianDashboardAnalytics } from '@/lib/types';
import { getErrorMessage } from '@/lib/utils';
import { PageHeader } from '@/components/common/PageHeader';
import { LoadingState, ErrorState, EmptyState } from '@/components/common/States';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function TechnicianDashboard() {
  const [analytics, setAnalytics] = useState<TechnicianDashboardAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const dashRes = await api.get<ApiResponse<TechnicianDashboardAnalytics>>('/analytics/technician-dashboard');
      setAnalytics(extractData(dashRes));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchData();
  }, []);

  if (loading) return <LoadingState message="Loading technician dashboard..." />;
  if (error) return <ErrorState message={error} onRetry={fetchData} />;

  return (
    <div>
      <PageHeader title="Technician Dashboard" description="Compliance escalations and field oversight" />

      {analytics && (
        <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Card className="border-0 shadow-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Escalations Handled</CardTitle>
            </CardHeader>
            <CardContent className="flex items-center gap-3">
              <CheckCircle className="h-8 w-8 text-emerald-500" />
              <span className="text-2xl font-bold">{analytics.kpis.escalationsHandled}</span>
            </CardContent>
          </Card>
        </div>
      )}

      <Card className="border-0 shadow-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-brand" />
            Work Overview
          </CardTitle>
        </CardHeader>
        <CardContent>
          <EmptyState
            title="No active assignments"
            description="Escalation cases assigned to you will appear here when available."
          />
        </CardContent>
      </Card>
    </div>
  );
}
