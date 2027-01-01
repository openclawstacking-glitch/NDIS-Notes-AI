import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { 
  DollarSign, Calendar, Download, CheckCircle, Clock, 
  AlertCircle, FileText, TrendingUp, Users
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import { toast } from 'sonner';
import { format, startOfWeek, endOfWeek, subWeeks } from 'date-fns';

export default function Payroll() {
  const queryClient = useQueryClient();
  
  const [periodStart, setPeriodStart] = useState(
    format(startOfWeek(subWeeks(new Date(), 1), { weekStartsOn: 1 }), 'yyyy-MM-dd')
  );
  const [periodEnd, setPeriodEnd] = useState(
    format(endOfWeek(subWeeks(new Date(), 1), { weekStartsOn: 1 }), 'yyyy-MM-dd')
  );

  const { data: user } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me()
  });

  const { data: timesheets = [], isLoading } = useQuery({
    queryKey: ['timesheets'],
    queryFn: () => base44.entities.Timesheet.list('-created_date')
  });

  const { data: xeroConnection } = useQuery({
    queryKey: ['xeroConnection'],
    queryFn: async () => {
      const connections = await base44.entities.XeroConnection.filter({ provider_id: 'default' });
      return connections[0] || null;
    }
  });

  const generateMutation = useMutation({
    mutationFn: async () => {
      const response = await base44.functions.invoke('generateTimesheets', {
        pay_period_start: periodStart,
        pay_period_end: periodEnd
      });
      return response.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['timesheets'] });
      toast.success(`Generated ${data.timesheets_generated} timesheet(s)`);
    },
    onError: (error) => {
      toast.error(error.message || 'Failed to generate timesheets');
    }
  });

  const approveMutation = useMutation({
    mutationFn: async (timesheetId) => {
      return base44.entities.Timesheet.update(timesheetId, {
        status: 'approved',
        approved_by: user?.email,
        approved_at: new Date().toISOString()
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['timesheets'] });
      toast.success('Timesheet approved');
    }
  });

  const exportMutation = useMutation({
    mutationFn: async (timesheetIds) => {
      const response = await base44.functions.invoke('exportToXeroPayroll', {
        timesheet_ids: timesheetIds
      });
      return response.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['timesheets'] });
      if (data.failed > 0) {
        toast.warning(`Exported ${data.exported} timesheet(s), ${data.failed} failed`);
      } else {
        toast.success(`Exported ${data.exported} timesheet(s) to Xero Payroll`);
      }
    },
    onError: (error) => {
      toast.error(error.message || 'Failed to export to Xero');
    }
  });

  const handleGenerateTimesheets = () => {
    if (!periodStart || !periodEnd) {
      toast.error('Please select pay period dates');
      return;
    }
    generateMutation.mutate();
  };

  const handleExportSelected = () => {
    const approvedTimesheets = timesheets.filter(t => t.status === 'approved');
    if (approvedTimesheets.length === 0) {
      toast.error('No approved timesheets to export');
      return;
    }
    exportMutation.mutate(approvedTimesheets.map(t => t.id));
  };

  const handleQuickPeriod = (type) => {
    const now = new Date();
    let start, end;
    
    if (type === 'last_week') {
      start = startOfWeek(subWeeks(now, 1), { weekStartsOn: 1 });
      end = endOfWeek(subWeeks(now, 1), { weekStartsOn: 1 });
    } else if (type === 'this_week') {
      start = startOfWeek(now, { weekStartsOn: 1 });
      end = endOfWeek(now, { weekStartsOn: 1 });
    }
    
    setPeriodStart(format(start, 'yyyy-MM-dd'));
    setPeriodEnd(format(end, 'yyyy-MM-dd'));
  };

  const statusConfig = {
    draft: { color: 'bg-slate-100 text-slate-700', label: 'Draft' },
    approved: { color: 'bg-green-100 text-green-700', label: 'Approved' },
    exported: { color: 'bg-blue-100 text-blue-700', label: 'Exported' },
    paid: { color: 'bg-purple-100 text-purple-700', label: 'Paid' }
  };

  const isAdmin = user?.role === 'admin' || user?.user_role === 'admin' || user?.user_role === 'coordinator';

  // Calculate summary stats
  const draftTimesheets = timesheets.filter(t => t.status === 'draft');
  const approvedTimesheets = timesheets.filter(t => t.status === 'approved');
  const totalPayrollThisPeriod = approvedTimesheets.reduce((sum, t) => sum + (t.total_gross_pay || 0), 0);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" text="Loading payroll..." />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Payroll & Timesheets</h1>
          <p className="text-slate-500 mt-1">SCHADS Award compliant payroll processing</p>
        </div>

        {/* Xero Connection Status */}
        {!xeroConnection?.connected && (
          <Card className="mb-6 border-amber-200 bg-amber-50">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-amber-600 mt-0.5" />
                <div>
                  <p className="font-medium text-amber-800">Xero not connected</p>
                  <p className="text-sm text-amber-700 mt-1">
                    Connect Xero in Settings to export timesheets to Xero Payroll
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Summary Stats */}
        <div className="grid sm:grid-cols-4 gap-4 mb-6">
          <Card className="border-slate-200">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Draft Timesheets</p>
                  <p className="text-2xl font-bold text-slate-900">{draftTimesheets.length}</p>
                </div>
                <Clock className="h-8 w-8 text-slate-400" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Approved</p>
                  <p className="text-2xl font-bold text-green-600">{approvedTimesheets.length}</p>
                </div>
                <CheckCircle className="h-8 w-8 text-green-400" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Total Payroll</p>
                  <p className="text-2xl font-bold text-slate-900">
                    ${totalPayrollThisPeriod.toLocaleString('en-AU', { minimumFractionDigits: 2 })}
                  </p>
                </div>
                <DollarSign className="h-8 w-8 text-teal-400" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Workers</p>
                  <p className="text-2xl font-bold text-slate-900">
                    {new Set(timesheets.map(t => t.worker_email)).size}
                  </p>
                </div>
                <Users className="h-8 w-8 text-blue-400" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Generate Timesheets */}
        {isAdmin && (
          <Card className="mb-6 border-slate-200">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5 text-teal-600" />
                Generate Timesheets
              </CardTitle>
              <CardDescription>
                Generate SCHADS-compliant timesheets from completed shifts
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleQuickPeriod('last_week')}
                >
                  Last Week
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleQuickPeriod('this_week')}
                >
                  This Week
                </Button>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label>Pay Period Start</Label>
                  <Input
                    type="date"
                    value={periodStart}
                    onChange={(e) => setPeriodStart(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Pay Period End</Label>
                  <Input
                    type="date"
                    value={periodEnd}
                    onChange={(e) => setPeriodEnd(e.target.value)}
                  />
                </div>
                <div className="flex items-end">
                  <Button
                    onClick={handleGenerateTimesheets}
                    disabled={generateMutation.isPending}
                    className="w-full bg-teal-600 hover:bg-teal-700"
                  >
                    <TrendingUp className="h-4 w-4 mr-2" />
                    {generateMutation.isPending ? 'Generating...' : 'Generate Timesheets'}
                  </Button>
                </div>
              </div>

              <div className="p-3 bg-blue-50 rounded-lg text-sm">
                <p className="text-blue-800">
                  <strong>SCHADS Award Rates:</strong> Automatically calculates weekend penalties (150% Sat, 175% Sun), 
                  public holiday penalties (250%), and evening loadings (115% after 6pm)
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Export to Xero */}
        {isAdmin && approvedTimesheets.length > 0 && (
          <Card className="mb-6 border-green-200 bg-green-50">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-green-800">
                    {approvedTimesheets.length} timesheet(s) ready to export
                  </p>
                  <p className="text-sm text-green-700 mt-1">
                    Export approved timesheets to Xero Payroll for processing
                  </p>
                </div>
                <Button
                  onClick={handleExportSelected}
                  disabled={!xeroConnection?.connected || exportMutation.isPending}
                  className="bg-green-600 hover:bg-green-700"
                >
                  <Download className="h-4 w-4 mr-2" />
                  {exportMutation.isPending ? 'Exporting...' : 'Export to Xero'}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Timesheets List */}
        <Card className="border-slate-200">
          <CardHeader>
            <CardTitle>Timesheets</CardTitle>
          </CardHeader>
          <CardContent>
            {timesheets.length === 0 ? (
              <div className="text-center py-12">
                <FileText className="h-12 w-12 mx-auto text-slate-300 mb-4" />
                <p className="text-slate-500 mb-4">No timesheets generated yet</p>
                <p className="text-sm text-slate-400">
                  Generate timesheets from completed shifts to start payroll processing
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {timesheets.map((timesheet) => {
                  const statusBadge = statusConfig[timesheet.status] || statusConfig.draft;
                  
                  return (
                    <div
                      key={timesheet.id}
                      className="p-4 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <h3 className="font-semibold text-slate-900">
                              {timesheet.worker_name}
                            </h3>
                            <Badge className={statusBadge.color}>
                              {statusBadge.label}
                            </Badge>
                          </div>
                          
                          <div className="grid sm:grid-cols-4 gap-4 text-sm">
                            <div>
                              <p className="text-slate-500">Pay Period</p>
                              <p className="font-medium">
                                {format(new Date(timesheet.pay_period_start), 'dd MMM')} - {format(new Date(timesheet.pay_period_end), 'dd MMM yyyy')}
                              </p>
                            </div>
                            <div>
                              <p className="text-slate-500">Total Hours</p>
                              <p className="font-medium">
                                {(timesheet.total_ordinary_hours + timesheet.total_weekend_hours + 
                                  timesheet.total_public_holiday_hours + timesheet.total_evening_hours).toFixed(2)}h
                              </p>
                            </div>
                            <div>
                              <p className="text-slate-500">Gross Pay</p>
                              <p className="font-medium text-teal-700">
                                ${timesheet.total_gross_pay?.toLocaleString('en-AU', { minimumFractionDigits: 2 })}
                              </p>
                            </div>
                            <div>
                              <p className="text-slate-500">Shifts</p>
                              <p className="font-medium">{timesheet.shift_ids?.length || 0}</p>
                            </div>
                          </div>

                          {/* Breakdown */}
                          <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-600">
                            {timesheet.total_ordinary_hours > 0 && (
                              <span>Ordinary: {timesheet.total_ordinary_hours.toFixed(1)}h</span>
                            )}
                            {timesheet.total_weekend_hours > 0 && (
                              <span className="text-amber-600">
                                Weekend: {timesheet.total_weekend_hours.toFixed(1)}h (+${timesheet.weekend_penalty.toFixed(2)})
                              </span>
                            )}
                            {timesheet.total_public_holiday_hours > 0 && (
                              <span className="text-red-600">
                                Public Holiday: {timesheet.total_public_holiday_hours.toFixed(1)}h (+${timesheet.public_holiday_penalty.toFixed(2)})
                              </span>
                            )}
                            {timesheet.total_evening_hours > 0 && (
                              <span className="text-blue-600">
                                Evening: {timesheet.total_evening_hours.toFixed(1)}h (+${timesheet.evening_penalty.toFixed(2)})
                              </span>
                            )}
                          </div>
                        </div>

                        {isAdmin && timesheet.status === 'draft' && (
                          <Button
                            size="sm"
                            onClick={() => approveMutation.mutate(timesheet.id)}
                            disabled={approveMutation.isPending}
                            className="ml-4"
                          >
                            <CheckCircle className="h-4 w-4 mr-1" />
                            Approve
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}