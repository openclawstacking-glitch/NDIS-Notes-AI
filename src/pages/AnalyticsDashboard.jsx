import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { Link } from 'react-router-dom';
import { 
  BarChart3, TrendingUp, Users, DollarSign, Clock, 
  CheckCircle, AlertTriangle, Calendar, Target, Download
} from 'lucide-react';
import RoleGuard from '@/components/RoleGuard';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import { format, subDays, startOfMonth, endOfMonth, differenceInDays } from 'date-fns';
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, 
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend, AreaChart, Area
} from 'recharts';

const COLORS = ['#0d9488', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6'];

export default function AnalyticsDashboard() {
  const [dateRange, setDateRange] = useState('30');

  const { data: notes = [], isLoading: notesLoading } = useQuery({
    queryKey: ['allNotes'],
    queryFn: () => base44.entities.ProgressNote.list('-created_date', 500)
  });

  const { data: shifts = [] } = useQuery({
    queryKey: ['allShifts'],
    queryFn: () => base44.entities.Shift.list('-date', 500)
  });

  const { data: participants = [] } = useQuery({
    queryKey: ['participants'],
    queryFn: () => base44.entities.Participant.list()
  });

  const { data: workers = [] } = useQuery({
    queryKey: ['workers'],
    queryFn: () => base44.entities.Worker.list()
  });

  const { data: incidents = [] } = useQuery({
    queryKey: ['incidents'],
    queryFn: () => base44.entities.Incident.list()
  });

  const { data: budgets = [] } = useQuery({
    queryKey: ['budgets'],
    queryFn: () => base44.entities.PlanBudget.list()
  });

  if (notesLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" text="Loading analytics..." />
      </div>
    );
  }

  const cutoffDate = subDays(new Date(), parseInt(dateRange));
  const filteredNotes = notes.filter(n => new Date(n.created_date) >= cutoffDate);
  const filteredShifts = shifts.filter(s => new Date(s.date) >= cutoffDate);
  const filteredIncidents = incidents.filter(i => new Date(i.incident_date) >= cutoffDate);

  // KPIs
  const totalServiceHours = filteredShifts
    .filter(s => s.status === 'completed')
    .reduce((acc, s) => acc + (s.billable_hours || 0), 0);

  const approvalRate = filteredNotes.length > 0
    ? (filteredNotes.filter(n => n.status === 'approved').length / filteredNotes.length) * 100
    : 0;

  const avgNotesPerWorker = workers.length > 0
    ? filteredNotes.length / workers.filter(w => w.status === 'active').length
    : 0;

  // Trend data - notes per day
  const dailyNotes = filteredNotes.reduce((acc, note) => {
    const date = format(new Date(note.created_date), 'MM/dd');
    acc[date] = (acc[date] || 0) + 1;
    return acc;
  }, {});

  const trendData = Object.entries(dailyNotes)
    .map(([date, count]) => ({ date, notes: count }))
    .slice(-14);

  // Worker performance
  const workerPerformance = filteredNotes.reduce((acc, note) => {
    const email = note.worker_email || 'Unknown';
    if (!acc[email]) {
      acc[email] = { 
        name: note.worker_name || email, 
        notes: 0, 
        approved: 0,
        avgTime: 0
      };
    }
    acc[email].notes++;
    if (note.status === 'approved') acc[email].approved++;
    return acc;
  }, {});

  const workerData = Object.values(workerPerformance)
    .sort((a, b) => b.notes - a.notes)
    .slice(0, 10);

  // Category distribution
  const categoryData = filteredNotes.reduce((acc, note) => {
    const cat = note.support_category || 'Other';
    acc[cat] = (acc[cat] || 0) + 1;
    return acc;
  }, {});

  const pieData = Object.entries(categoryData)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);

  // Incident trends
  const incidentSeverity = filteredIncidents.reduce((acc, inc) => {
    acc[inc.severity] = (acc[inc.severity] || 0) + 1;
    return acc;
  }, {});

  const incidentData = Object.entries(incidentSeverity)
    .map(([name, value]) => ({ name: name.charAt(0).toUpperCase() + name.slice(1), value }));

  // Budget utilization
  const totalBudget = budgets.reduce((acc, b) => 
    acc + (b.core_supports_budget || 0) + (b.capacity_building_budget || 0) + (b.capital_supports_budget || 0), 0);
  const totalSpent = budgets.reduce((acc, b) => 
    acc + (b.core_supports_spent || 0) + (b.capacity_building_spent || 0) + (b.capital_supports_spent || 0), 0);

  // Participant engagement
  const engagementData = participants.map(p => {
    const pNotes = notes.filter(n => n.participant_id === p.id);
    const pShifts = shifts.filter(s => s.participant_id === p.id);
    return {
      name: `${p.first_name} ${p.last_name?.[0] || ''}`,
      notes: pNotes.length,
      shifts: pShifts.length
    };
  }).sort((a, b) => b.shifts - a.shifts).slice(0, 10);

  return (
    <RoleGuard allowedRoles={['admin', 'coordinator', 'provider_admin']}>
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 flex items-center gap-2">
              <BarChart3 className="h-7 w-7 text-teal-600" />
              Analytics & Insights
            </h1>
            <p className="text-slate-500 mt-1">Business intelligence and performance metrics</p>
          </div>
          <div className="flex gap-3">
            <Select value={dateRange} onValueChange={setDateRange}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7">Last 7 days</SelectItem>
                <SelectItem value="30">Last 30 days</SelectItem>
                <SelectItem value="90">Last 90 days</SelectItem>
                <SelectItem value="365">Last year</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline">
              <Download className="h-4 w-4 mr-2" />
              Export
            </Button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <Card className="border-slate-200 bg-gradient-to-br from-teal-50 to-white">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Total Notes</p>
                  <p className="text-3xl font-bold text-slate-900">{filteredNotes.length}</p>
                  <p className="text-xs text-teal-600 mt-1">
                    {Math.round(filteredNotes.length / parseInt(dateRange) * 7)} per week avg
                  </p>
                </div>
                <div className="h-12 w-12 rounded-full bg-teal-100 flex items-center justify-center">
                  <TrendingUp className="h-6 w-6 text-teal-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200 bg-gradient-to-br from-blue-50 to-white">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Service Hours</p>
                  <p className="text-3xl font-bold text-slate-900">{totalServiceHours.toFixed(0)}</p>
                  <p className="text-xs text-blue-600 mt-1">
                    From {filteredShifts.filter(s => s.status === 'completed').length} shifts
                  </p>
                </div>
                <div className="h-12 w-12 rounded-full bg-blue-100 flex items-center justify-center">
                  <Clock className="h-6 w-6 text-blue-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200 bg-gradient-to-br from-green-50 to-white">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Approval Rate</p>
                  <p className="text-3xl font-bold text-slate-900">{approvalRate.toFixed(0)}%</p>
                  <p className="text-xs text-green-600 mt-1">
                    {filteredNotes.filter(n => n.status === 'approved').length} approved
                  </p>
                </div>
                <div className="h-12 w-12 rounded-full bg-green-100 flex items-center justify-center">
                  <CheckCircle className="h-6 w-6 text-green-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200 bg-gradient-to-br from-amber-50 to-white">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Open Incidents</p>
                  <p className="text-3xl font-bold text-slate-900">
                    {filteredIncidents.filter(i => i.status === 'open').length}
                  </p>
                  <p className="text-xs text-amber-600 mt-1">
                    {filteredIncidents.filter(i => i.severity === 'critical' || i.severity === 'high').length} high priority
                  </p>
                </div>
                <div className="h-12 w-12 rounded-full bg-amber-100 flex items-center justify-center">
                  <AlertTriangle className="h-6 w-6 text-amber-600" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="activity" className="space-y-6">
          <TabsList className="bg-white border">
            <TabsTrigger value="activity">Activity Trends</TabsTrigger>
            <TabsTrigger value="workers">Worker Performance</TabsTrigger>
            <TabsTrigger value="participants">Participant Insights</TabsTrigger>
            <TabsTrigger value="financial">Financial</TabsTrigger>
          </TabsList>

          {/* Activity Tab */}
          <TabsContent value="activity" className="space-y-6">
            <div className="grid lg:grid-cols-2 gap-6">
              <Card className="border-slate-200">
                <CardHeader>
                  <CardTitle className="text-lg">Notes Over Time</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={trendData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                        <YAxis tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Area 
                          type="monotone" 
                          dataKey="notes" 
                          stroke="#0d9488" 
                          fill="#ccfbf1" 
                          strokeWidth={2}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-slate-200">
                <CardHeader>
                  <CardTitle className="text-lg">Support Categories</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={90}
                          paddingAngle={2}
                          dataKey="value"
                        >
                          {pieData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Incident Severity */}
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="text-lg">Incident Distribution</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={incidentData} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis type="number" tick={{ fontSize: 12 }} />
                      <YAxis dataKey="name" type="category" tick={{ fontSize: 12 }} width={80} />
                      <Tooltip />
                      <Bar dataKey="value" fill="#f59e0b" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Workers Tab */}
          <TabsContent value="workers">
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="text-lg">Worker Note Activity</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={workerData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} angle={-45} textAnchor="end" height={80} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="notes" name="Total Notes" fill="#0d9488" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="approved" name="Approved" fill="#22c55e" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Participants Tab */}
          <TabsContent value="participants">
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="text-lg">Participant Engagement</CardTitle>
                <CardDescription>Notes and shifts by participant</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={engagementData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} angle={-45} textAnchor="end" height={80} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="shifts" name="Shifts" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="notes" name="Notes" fill="#0d9488" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Financial Tab */}
          <TabsContent value="financial">
            <div className="grid lg:grid-cols-2 gap-6">
              <Card className="border-slate-200">
                <CardHeader>
                  <CardTitle className="text-lg">Budget Utilization</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-6">
                    <div className="text-center">
                      <p className="text-4xl font-bold text-slate-900">
                        {totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0}%
                      </p>
                      <p className="text-slate-500">of total budget used</p>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-4 bg-green-50 rounded-lg text-center">
                        <p className="text-2xl font-bold text-green-700">
                          ${totalSpent.toLocaleString()}
                        </p>
                        <p className="text-sm text-green-600">Spent</p>
                      </div>
                      <div className="p-4 bg-slate-50 rounded-lg text-center">
                        <p className="text-2xl font-bold text-slate-700">
                          ${(totalBudget - totalSpent).toLocaleString()}
                        </p>
                        <p className="text-sm text-slate-600">Remaining</p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-slate-200">
                <CardHeader>
                  <CardTitle className="text-lg">Key Financial Metrics</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex justify-between items-center p-3 bg-slate-50 rounded-lg">
                    <span className="text-slate-600">Active Budgets</span>
                    <span className="font-semibold">{budgets.filter(b => b.status === 'active').length}</span>
                  </div>
                  <div className="flex justify-between items-center p-3 bg-slate-50 rounded-lg">
                    <span className="text-slate-600">Avg Budget per Participant</span>
                    <span className="font-semibold">
                      ${budgets.length > 0 ? Math.round(totalBudget / budgets.length).toLocaleString() : 0}
                    </span>
                  </div>
                  <div className="flex justify-between items-center p-3 bg-slate-50 rounded-lg">
                    <span className="text-slate-600">Billable Hours (Period)</span>
                    <span className="font-semibold">{totalServiceHours.toFixed(1)} hrs</span>
                  </div>
                  <div className="flex justify-between items-center p-3 bg-slate-50 rounded-lg">
                    <span className="text-slate-600">Completed Shifts</span>
                    <span className="font-semibold">{filteredShifts.filter(s => s.status === 'completed').length}</span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
    </RoleGuard>
  );
}