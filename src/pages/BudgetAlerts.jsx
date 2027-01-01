import React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { 
  DollarSign, AlertTriangle, TrendingDown, CheckCircle, Clock, Filter 
} from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import { toast } from 'sonner';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { format, parseISO } from 'date-fns';

export default function BudgetAlerts() {
  const queryClient = useQueryClient();
  const [sortBy, setSortBy] = useState('date');
  const [filterSeverity, setFilterSeverity] = useState('all');

  const { data: alerts = [], isLoading } = useQuery({
    queryKey: ['budgetAlerts'],
    queryFn: () => base44.entities.BudgetAlert.list('-created_date')
  });

  const { data: participants = [] } = useQuery({
    queryKey: ['participants'],
    queryFn: () => base44.entities.Participant.list()
  });

  const acknowledgeMutation = useMutation({
    mutationFn: async ({ alertId, action }) => {
      return base44.entities.BudgetAlert.update(alertId, {
        acknowledged: true,
        acknowledged_by: (await base44.auth.me()).email,
        acknowledged_at: new Date().toISOString(),
        action_taken: action
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['budgetAlerts'] });
      toast.success('Alert acknowledged');
    }
  });

  const checkAlertsMutation = useMutation({
    mutationFn: async () => {
      const response = await base44.functions.invoke('checkBudgetAlerts', {});
      return response.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['budgetAlerts'] });
      toast.success(`Created ${data.alerts_created} new alert(s)`);
    }
  });

  // Filter and sort alerts
  let filteredAlerts = alerts.filter(a => !a.acknowledged);
  
  if (filterSeverity !== 'all') {
    filteredAlerts = filteredAlerts.filter(a => a.severity === filterSeverity);
  }

  if (sortBy === 'severity') {
    const severityOrder = { critical: 3, warning: 2, info: 1 };
    filteredAlerts.sort((a, b) => (severityOrder[b.severity] || 0) - (severityOrder[a.severity] || 0));
  } else if (sortBy === 'participant') {
    filteredAlerts.sort((a, b) => (a.participant_name || '').localeCompare(b.participant_name || ''));
  }

  const criticalAlerts = alerts.filter(a => !a.acknowledged && a.severity === 'critical');
  const warningAlerts = alerts.filter(a => !a.acknowledged && a.severity === 'warning');

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" text="Loading alerts..." />
      </div>
    );
  }

  const severityConfig = {
    critical: { color: 'bg-red-100 text-red-700', icon: AlertTriangle, iconColor: 'text-red-600' },
    warning: { color: 'bg-amber-100 text-amber-700', icon: TrendingDown, iconColor: 'text-amber-600' },
    info: { color: 'bg-blue-100 text-blue-700', icon: DollarSign, iconColor: 'text-blue-600' }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 flex items-center gap-3">
              <DollarSign className="h-8 w-8 text-teal-600" />
              Budget Alerts
            </h1>
            <p className="text-slate-500 mt-1">Real-time NDIS plan budget monitoring</p>
          </div>
          <Button 
            onClick={() => checkAlertsMutation.mutate()}
            disabled={checkAlertsMutation.isPending}
            variant="outline"
          >
            <Clock className="h-4 w-4 mr-2" />
            {checkAlertsMutation.isPending ? 'Checking...' : 'Check All Budgets'}
          </Button>
        </div>

        {/* Summary Stats */}
        <div className="grid sm:grid-cols-3 gap-4 mb-6">
          <Card className="border-red-200">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Critical Alerts</p>
                  <p className="text-2xl font-bold text-red-600">{criticalAlerts.length}</p>
                </div>
                <AlertTriangle className="h-8 w-8 text-red-400" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-amber-200">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Warnings</p>
                  <p className="text-2xl font-bold text-amber-600">{warningAlerts.length}</p>
                </div>
                <TrendingDown className="h-8 w-8 text-amber-400" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-green-200">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Resolved</p>
                  <p className="text-2xl font-bold text-green-600">
                    {alerts.filter(a => a.acknowledged).length}
                  </p>
                </div>
                <CheckCircle className="h-8 w-8 text-green-400" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        {alerts.filter(a => !a.acknowledged).length > 0 && (
          <div className="flex gap-4 mb-6">
            <Select value={sortBy} onValueChange={setSortBy}>
              <SelectTrigger className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="date">Sort by Date</SelectItem>
                <SelectItem value="severity">Sort by Severity</SelectItem>
                <SelectItem value="participant">Sort by Participant</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterSeverity} onValueChange={setFilterSeverity}>
              <SelectTrigger className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Severities</SelectItem>
                <SelectItem value="critical">Critical Only</SelectItem>
                <SelectItem value="warning">Warnings Only</SelectItem>
                <SelectItem value="info">Info Only</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}

        {/* Active Alerts */}
        {filteredAlerts.length > 0 ? (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Active Alerts ({filteredAlerts.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {filteredAlerts.map(alert => {
                const config = severityConfig[alert.severity] || severityConfig.info;
                const Icon = config.icon;
                
                return (
                  <div
                    key={alert.id}
                    className={`p-4 rounded-lg border-2 ${
                      alert.severity === 'critical' ? 'border-red-300 bg-red-50' :
                      alert.severity === 'warning' ? 'border-amber-300 bg-amber-50' :
                      'border-blue-300 bg-blue-50'
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      <Icon className={`h-6 w-6 mt-1 ${config.iconColor}`} />
                      <div className="flex-1">
                        <div className="flex items-start justify-between mb-2">
                          <div>
                            <Link 
                              to={createPageUrl(`ParticipantDetail?id=${alert.participant_id}`)}
                              className="font-semibold text-slate-900 hover:text-teal-600"
                            >
                              {alert.participant_name}
                            </Link>
                            <Badge className={`${config.color} ml-2`}>
                              {alert.severity.toUpperCase()}
                            </Badge>
                          </div>
                          <span className="text-xs text-slate-500">
                            {format(parseISO(alert.created_date), 'dd MMM yyyy')}
                          </span>
                        </div>
                        
                        <p className="text-slate-700 font-medium mb-2">{alert.alert_message}</p>
                        
                        {alert.funding_category && (
                          <div className="text-sm text-slate-600 space-y-1">
                            <p>Category: {alert.funding_category.replace(/_/g, ' ')}</p>
                            {alert.budget_allocated > 0 && (
                              <>
                                <p>Allocated: ${alert.budget_allocated.toLocaleString('en-AU', { minimumFractionDigits: 2 })}</p>
                                <p>Spent: ${alert.budget_spent.toLocaleString('en-AU', { minimumFractionDigits: 2 })} ({alert.threshold_percentage}%)</p>
                                <p>Remaining: ${alert.budget_remaining.toLocaleString('en-AU', { minimumFractionDigits: 2 })}</p>
                              </>
                            )}
                          </div>
                        )}

                        <div className="mt-3 flex gap-2">
                          <Button
                            size="sm"
                            onClick={() => acknowledgeMutation.mutate({ 
                              alertId: alert.id, 
                              action: 'Reviewed and acknowledged' 
                            })}
                            disabled={acknowledgeMutation.isPending}
                          >
                            <CheckCircle className="h-4 w-4 mr-1" />
                            Acknowledge
                          </Button>
                          <Link to={createPageUrl(`ParticipantDetail?id=${alert.participant_id}`)}>
                            <Button size="sm" variant="outline">
                              View Participant
                            </Button>
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="p-12 text-center">
              <CheckCircle className="h-12 w-12 mx-auto text-green-500 mb-4" />
              <p className="text-slate-500 font-medium">No active alerts</p>
              <p className="text-sm text-slate-400 mt-1">All participant budgets are within safe thresholds</p>
            </CardContent>
          </Card>
        )}

        {/* Acknowledged Alerts */}
        {alerts.filter(a => a.acknowledged).length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Resolved Alerts</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {alerts.filter(a => a.acknowledged).slice(0, 10).map(alert => (
                <div key={alert.id} className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-medium text-slate-700">{alert.participant_name}</p>
                      <p className="text-sm text-slate-600">{alert.alert_message}</p>
                      {alert.action_taken && (
                        <p className="text-xs text-slate-500 mt-1">Action: {alert.action_taken}</p>
                      )}
                    </div>
                    <div className="text-right text-xs text-slate-500">
                      <p>Resolved by {alert.acknowledged_by}</p>
                      <p>{format(parseISO(alert.acknowledged_at), 'dd MMM yyyy')}</p>
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}