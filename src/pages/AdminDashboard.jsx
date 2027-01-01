import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { 
  Users, FileText, AlertCircle, TrendingUp, Download,
  Clock, CheckCircle, BarChart3, Calendar, UserCheck, Shield
} from 'lucide-react';
import RoleGuard from '@/components/RoleGuard';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import StatsCard from '@/components/dashboard/StatsCard';
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import { format, subDays, differenceInDays } from 'date-fns';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';

export default function AdminDashboard() {
  const [dateRange, setDateRange] = useState('30');

  const { data: user } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me()
  });

  const { data: notes = [], isLoading: notesLoading } = useQuery({
    queryKey: ['allNotes'],
    queryFn: () => base44.entities.ProgressNote.list('-created_date')
  });

  const { data: participants = [] } = useQuery({
    queryKey: ['participants'],
    queryFn: () => base44.entities.Participant.list()
  });

  const { data: users = [] } = useQuery({
    queryKey: ['allUsers'],
    queryFn: () => base44.entities.User.list()
  });

  // Check if user is admin
  const isAdmin = user?.role === 'admin' || user?.user_role === 'admin' || user?.user_role === 'coordinator';

  // Filter by date range
  const cutoffDate = subDays(new Date(), parseInt(dateRange));
  const filteredNotes = notes.filter(n => new Date(n.created_date) >= cutoffDate);

  // Stats
  const approvedNotes = filteredNotes.filter(n => n.status === 'approved');
  const pendingNotes = filteredNotes.filter(n => n.status === 'draft' || n.status === 'pending_review');
  const activeParticipants = participants.filter(p => p.status === 'active');

  // Workers with notes in period
  const workerStats = filteredNotes.reduce((acc, note) => {
    const email = note.worker_email || 'Unknown';
    if (!acc[email]) {
      acc[email] = { 
        email, 
        name: note.worker_name || email,
        total: 0, 
        approved: 0, 
        pending: 0,
        lastNote: null
      };
    }
    acc[email].total++;
    if (note.status === 'approved') acc[email].approved++;
    else acc[email].pending++;
    
    const noteDate = new Date(note.created_date);
    if (!acc[email].lastNote || noteDate > new Date(acc[email].lastNote)) {
      acc[email].lastNote = note.created_date;
    }
    return acc;
  }, {});

  const workerList = Object.values(workerStats).sort((a, b) => b.total - a.total);

  // Daily note counts
  const dailyData = filteredNotes.reduce((acc, note) => {
    const date = format(new Date(note.created_date), 'dd MMM');
    acc[date] = (acc[date] || 0) + 1;
    return acc;
  }, {});

  const chartData = Object.entries(dailyData)
    .map(([date, count]) => ({ date, count }))
    .slice(-14);

  // Missing notes (participants without recent notes)
  const participantsWithoutRecentNotes = activeParticipants.filter(p => {
    const participantNotes = notes.filter(n => n.participant_id === p.id);
    if (participantNotes.length === 0) return true;
    const lastNote = participantNotes.sort((a, b) => 
      new Date(b.support_date) - new Date(a.support_date)
    )[0];
    return differenceInDays(new Date(), new Date(lastNote.support_date)) > 14;
  });

  if (notesLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" text="Loading dashboard..." />
      </div>
    );
  }

  return (
    <RoleGuard allowedRoles={['admin', 'coordinator', 'provider_admin']}>
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Provider Dashboard</h1>
            <p className="text-slate-500 mt-1">Monitor worker activity and compliance</p>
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
              </SelectContent>
            </Select>
            <Link to={createPageUrl('Reports')}>
              <Button variant="outline">
                <Download className="h-4 w-4 mr-2" />
                Export
              </Button>
            </Link>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatsCard
            title="Total Notes"
            value={filteredNotes.length}
            subtitle={`Last ${dateRange} days`}
            icon={FileText}
            color="teal"
          />
          <StatsCard
            title="Approved"
            value={approvedNotes.length}
            subtitle={`${Math.round((approvedNotes.length / (filteredNotes.length || 1)) * 100)}% approval rate`}
            icon={CheckCircle}
            color="green"
          />
          <StatsCard
            title="Pending Review"
            value={pendingNotes.length}
            icon={Clock}
            color="amber"
          />
          <StatsCard
            title="Active Workers"
            value={workerList.length}
            icon={Users}
            color="blue"
          />
        </div>

        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="bg-white border">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="workers">Workers</TabsTrigger>
            <TabsTrigger value="compliance">Compliance</TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            <div className="grid lg:grid-cols-2 gap-6">
              {/* Activity Chart */}
              <Card className="border-slate-200">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <BarChart3 className="h-5 w-5 text-teal-600" />
                    Note Activity
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                        <YAxis tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Bar dataKey="count" fill="#0d9488" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              {/* Missing Notes Alert */}
              <Card className={`border-slate-200 ${participantsWithoutRecentNotes.length > 0 ? 'border-amber-200' : ''}`}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <AlertCircle className={`h-5 w-5 ${participantsWithoutRecentNotes.length > 0 ? 'text-amber-600' : 'text-green-600'}`} />
                    Participants Needing Notes
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {participantsWithoutRecentNotes.length === 0 ? (
                    <div className="text-center py-8">
                      <CheckCircle className="h-12 w-12 mx-auto text-green-500 mb-3" />
                      <p className="text-green-700 font-medium">All participants have recent notes</p>
                    </div>
                  ) : (
                    <div className="space-y-3 max-h-64 overflow-y-auto">
                      {participantsWithoutRecentNotes.slice(0, 10).map(p => (
                        <Link 
                          key={p.id} 
                          to={createPageUrl(`ParticipantDetail?id=${p.id}`)}
                          className="flex items-center justify-between p-3 bg-amber-50 rounded-lg hover:bg-amber-100 transition-colors"
                        >
                          <div className="flex items-center gap-3">
                            <div className="h-8 w-8 rounded-full bg-amber-200 flex items-center justify-center text-amber-700 font-medium text-sm">
                              {p.first_name?.[0]}{p.last_name?.[0]}
                            </div>
                            <span className="font-medium text-slate-900">
                              {p.first_name} {p.last_name}
                            </span>
                          </div>
                          <Badge variant="outline" className="text-amber-700 border-amber-300">
                            No recent notes
                          </Badge>
                        </Link>
                      ))}
                      {participantsWithoutRecentNotes.length > 10 && (
                        <p className="text-sm text-slate-500 text-center pt-2">
                          +{participantsWithoutRecentNotes.length - 10} more
                        </p>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Workers Tab */}
          <TabsContent value="workers">
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <UserCheck className="h-5 w-5 text-teal-600" />
                  Worker Activity
                </CardTitle>
              </CardHeader>
              <CardContent>
                {workerList.length === 0 ? (
                  <div className="text-center py-8">
                    <Users className="h-12 w-12 mx-auto text-slate-300 mb-3" />
                    <p className="text-slate-500">No worker activity in this period</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {workerList.map(worker => (
                      <div 
                        key={worker.email}
                        className="flex items-center justify-between p-4 bg-slate-50 rounded-lg"
                      >
                        <div className="flex items-center gap-4">
                          <div className="h-10 w-10 rounded-full bg-teal-100 flex items-center justify-center text-teal-700 font-medium">
                            {worker.name?.split(' ').map(n => n[0]).join('') || '?'}
                          </div>
                          <div>
                            <p className="font-medium text-slate-900">{worker.name}</p>
                            <p className="text-sm text-slate-500">{worker.email}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-4 text-sm">
                          <div className="text-center">
                            <p className="font-semibold text-slate-900">{worker.total}</p>
                            <p className="text-slate-500">Total</p>
                          </div>
                          <div className="text-center">
                            <p className="font-semibold text-green-600">{worker.approved}</p>
                            <p className="text-slate-500">Approved</p>
                          </div>
                          <div className="text-center">
                            <p className="font-semibold text-amber-600">{worker.pending}</p>
                            <p className="text-slate-500">Pending</p>
                          </div>
                          <div className="text-center min-w-[80px]">
                            <p className="text-sm text-slate-600">
                              {worker.lastNote ? format(new Date(worker.lastNote), 'dd MMM') : '—'}
                            </p>
                            <p className="text-slate-500">Last Note</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Compliance Tab */}
          <TabsContent value="compliance">
            <div className="grid md:grid-cols-2 gap-6">
              <Card className="border-slate-200">
                <CardHeader>
                  <CardTitle className="text-lg">Approval Status</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600">Approved Notes</span>
                      <div className="flex items-center gap-2">
                        <div className="w-32 h-2 bg-slate-200 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-green-500 rounded-full"
                            style={{ width: `${(approvedNotes.length / (filteredNotes.length || 1)) * 100}%` }}
                          />
                        </div>
                        <span className="font-medium">{approvedNotes.length}</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600">Pending Review</span>
                      <div className="flex items-center gap-2">
                        <div className="w-32 h-2 bg-slate-200 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-amber-500 rounded-full"
                            style={{ width: `${(pendingNotes.length / (filteredNotes.length || 1)) * 100}%` }}
                          />
                        </div>
                        <span className="font-medium">{pendingNotes.length}</span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-slate-200">
                <CardHeader>
                  <CardTitle className="text-lg">Quick Actions</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Link to={createPageUrl('Notes?status=pending_review')}>
                    <Button variant="outline" className="w-full justify-start">
                      <Clock className="h-4 w-4 mr-3 text-amber-600" />
                      Review Pending Notes ({pendingNotes.length})
                    </Button>
                  </Link>
                  <Link to={createPageUrl('Reports')}>
                    <Button variant="outline" className="w-full justify-start">
                      <Download className="h-4 w-4 mr-3 text-teal-600" />
                      Generate Audit Report
                    </Button>
                  </Link>
                  <Link to={createPageUrl('Participants')}>
                    <Button variant="outline" className="w-full justify-start">
                      <Users className="h-4 w-4 mr-3 text-blue-600" />
                      Manage Participants
                    </Button>
                  </Link>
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