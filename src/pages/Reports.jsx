import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { 
  Download, FileText, Calendar, Filter, Users,
  BarChart3, TrendingUp, CheckCircle, Clock
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import StatsCard from '@/components/dashboard/StatsCard';
import { toast } from 'sonner';
import { format, subDays, startOfMonth, endOfMonth } from 'date-fns';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell
} from 'recharts';

const COLORS = ['#0d9488', '#14b8a6', '#2dd4bf', '#5eead4', '#99f6e4'];

export default function Reports() {
  const [dateFrom, setDateFrom] = useState(format(subDays(new Date(), 30), 'yyyy-MM-dd'));
  const [dateTo, setDateTo] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [selectedParticipant, setSelectedParticipant] = useState('all');
  const [selectedWorker, setSelectedWorker] = useState('all');
  const [includeApproved, setIncludeApproved] = useState(true);
  const [includeDraft, setIncludeDraft] = useState(true);
  const [isExporting, setIsExporting] = useState(false);

  const { data: notes = [], isLoading: notesLoading } = useQuery({
    queryKey: ['allNotes'],
    queryFn: () => base44.entities.ProgressNote.list('-support_date')
  });

  const { data: participants = [] } = useQuery({
    queryKey: ['participants'],
    queryFn: () => base44.entities.Participant.list()
  });

  const filteredNotes = notes.filter(note => {
    const noteDate = new Date(note.support_date);
    const fromDate = new Date(dateFrom);
    const toDate = new Date(dateTo);
    toDate.setHours(23, 59, 59);

    const dateMatch = noteDate >= fromDate && noteDate <= toDate;
    const participantMatch = selectedParticipant === 'all' || note.participant_id === selectedParticipant;
    const workerMatch = selectedWorker === 'all' || note.worker_email === selectedWorker;
    const statusMatch = (includeApproved && note.status === 'approved') || 
                       (includeDraft && (note.status === 'draft' || note.status === 'pending_review'));

    return dateMatch && participantMatch && workerMatch && statusMatch;
  });

  const uniqueWorkers = [...new Set(notes.map(n => n.worker_email).filter(Boolean))];

  // Stats calculations
  const approvedCount = filteredNotes.filter(n => n.status === 'approved').length;
  const pendingCount = filteredNotes.filter(n => n.status !== 'approved').length;

  // Category breakdown
  const categoryData = filteredNotes.reduce((acc, note) => {
    const cat = note.support_category || 'Uncategorised';
    acc[cat] = (acc[cat] || 0) + 1;
    return acc;
  }, {});

  const categoryChartData = Object.entries(categoryData)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);

  // Daily breakdown
  const dailyData = filteredNotes.reduce((acc, note) => {
    const date = note.support_date ? format(new Date(note.support_date), 'dd MMM') : 'Unknown';
    acc[date] = (acc[date] || 0) + 1;
    return acc;
  }, {});

  const dailyChartData = Object.entries(dailyData)
    .map(([date, count]) => ({ date, count }))
    .slice(-14);

  const handleExport = async (type) => {
    setIsExporting(true);
    
    try {
      // Generate report content
      const reportContent = filteredNotes.map(note => ({
        participant: note.participant_name,
        date: note.support_date,
        time: `${note.support_time_start || ''} - ${note.support_time_end || ''}`,
        category: note.support_category,
        worker: note.worker_name,
        status: note.status,
        activities: note.activities_performed,
        engagement: note.participant_engagement,
        outcomes: note.outcomes_goals,
        observations: note.observations,
        risks: note.risks_incidents,
        next_steps: note.next_steps,
        approved_by: note.approved_by,
        approved_at: note.approved_at
      }));

      if (type === 'csv') {
        const headers = Object.keys(reportContent[0] || {}).join(',');
        const rows = reportContent.map(row => 
          Object.values(row).map(v => `"${(v || '').toString().replace(/"/g, '""')}"`).join(',')
        );
        const csv = [headers, ...rows].join('\n');
        
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `ndis-notes-report-${format(new Date(), 'yyyy-MM-dd')}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        
        toast.success('CSV exported successfully');
      } else {
        // For PDF, we'll create a simple text-based report
        const reportText = filteredNotes.map(note => `
===========================================
PROGRESS NOTE - ${note.participant_name}
===========================================
Date: ${note.support_date}
Time: ${note.support_time_start || ''} - ${note.support_time_end || ''}
Category: ${note.support_category || 'N/A'}
Worker: ${note.worker_name || 'N/A'}
Status: ${note.status}

ACTIVITIES PERFORMED:
${note.activities_performed || 'N/A'}

PARTICIPANT ENGAGEMENT:
${note.participant_engagement || 'N/A'}

OUTCOMES & GOAL PROGRESS:
${note.outcomes_goals || 'N/A'}

OBSERVATIONS:
${note.observations || 'N/A'}

RISKS OR INCIDENTS:
${note.risks_incidents || 'N/A'}

NEXT STEPS:
${note.next_steps || 'N/A'}

${note.approved_at ? `Approved by: ${note.approved_by} on ${format(new Date(note.approved_at), 'dd/MM/yyyy HH:mm')}` : 'Status: Pending Approval'}
`).join('\n\n');

        const blob = new Blob([reportText], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `ndis-notes-report-${format(new Date(), 'yyyy-MM-dd')}.txt`;
        a.click();
        URL.revokeObjectURL(url);
        
        toast.success('Report exported successfully');
      }
    } catch (error) {
      toast.error('Failed to export report');
    } finally {
      setIsExporting(false);
    }
  };

  if (notesLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" text="Loading reports..." />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Reports & Export</h1>
          <p className="text-slate-500 mt-1">Generate reports and export progress notes</p>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Filters Panel */}
          <div className="lg:col-span-1 space-y-6">
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Filter className="h-5 w-5 text-teal-600" />
                  Report Filters
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Date From</Label>
                  <Input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Date To</Label>
                  <Input
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Participant</Label>
                  <Select value={selectedParticipant} onValueChange={setSelectedParticipant}>
                    <SelectTrigger>
                      <SelectValue placeholder="All participants" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Participants</SelectItem>
                      {participants.map(p => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.first_name} {p.last_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Support Worker</Label>
                  <Select value={selectedWorker} onValueChange={setSelectedWorker}>
                    <SelectTrigger>
                      <SelectValue placeholder="All workers" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Workers</SelectItem>
                      {uniqueWorkers.map(email => (
                        <SelectItem key={email} value={email}>{email}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-3 pt-2">
                  <Label>Include Status</Label>
                  <div className="flex items-center gap-2">
                    <Checkbox 
                      id="approved" 
                      checked={includeApproved}
                      onCheckedChange={setIncludeApproved}
                    />
                    <label htmlFor="approved" className="text-sm">Approved</label>
                  </div>
                  <div className="flex items-center gap-2">
                    <Checkbox 
                      id="draft" 
                      checked={includeDraft}
                      onCheckedChange={setIncludeDraft}
                    />
                    <label htmlFor="draft" className="text-sm">Draft / Pending</label>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Export Buttons */}
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Download className="h-5 w-5 text-teal-600" />
                  Export
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button 
                  onClick={() => handleExport('csv')}
                  disabled={isExporting || filteredNotes.length === 0}
                  className="w-full bg-teal-600 hover:bg-teal-700"
                >
                  <Download className="h-4 w-4 mr-2" />
                  Export as CSV
                </Button>
                <Button 
                  onClick={() => handleExport('txt')}
                  disabled={isExporting || filteredNotes.length === 0}
                  variant="outline"
                  className="w-full"
                >
                  <FileText className="h-4 w-4 mr-2" />
                  Export as Text Report
                </Button>
                <p className="text-xs text-slate-500 text-center">
                  {filteredNotes.length} notes will be exported
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Stats & Charts */}
          <div className="lg:col-span-2 space-y-6">
            {/* Quick Stats */}
            <div className="grid sm:grid-cols-3 gap-4">
              <StatsCard
                title="Total Notes"
                value={filteredNotes.length}
                icon={FileText}
                color="teal"
              />
              <StatsCard
                title="Approved"
                value={approvedCount}
                icon={CheckCircle}
                color="green"
              />
              <StatsCard
                title="Pending"
                value={pendingCount}
                icon={Clock}
                color="amber"
              />
            </div>

            {/* Notes Over Time Chart */}
            {dailyChartData.length > 0 && (
              <Card className="border-slate-200">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <BarChart3 className="h-5 w-5 text-teal-600" />
                    Notes Over Time
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={dailyChartData}>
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
            )}

            {/* Category Breakdown */}
            {categoryChartData.length > 0 && (
              <Card className="border-slate-200">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <TrendingUp className="h-5 w-5 text-teal-600" />
                    Notes by Category
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid md:grid-cols-2 gap-6">
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={categoryChartData}
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={80}
                            paddingAngle={5}
                            dataKey="value"
                          >
                            {categoryChartData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="flex flex-col justify-center space-y-2">
                      {categoryChartData.map((item, index) => (
                        <div key={item.name} className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div 
                              className="h-3 w-3 rounded-full" 
                              style={{ backgroundColor: COLORS[index % COLORS.length] }}
                            />
                            <span className="text-sm text-slate-700">{item.name}</span>
                          </div>
                          <span className="font-medium">{item.value}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {filteredNotes.length === 0 && (
              <Card className="border-slate-200">
                <CardContent className="py-12 text-center">
                  <FileText className="h-12 w-12 mx-auto text-slate-300 mb-3" />
                  <p className="text-slate-500">No notes match your filters</p>
                  <p className="text-sm text-slate-400 mt-1">Try adjusting the date range or filters</p>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}