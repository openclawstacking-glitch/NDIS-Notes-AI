import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { 
  Plus, FileText, Users, Target, Clock, 
  Mic, Camera, Type, TrendingUp, Calendar, 
  AlertTriangle, Play, ChevronRight
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import StatsCard from '@/components/dashboard/StatsCard';
import RecentNotesList from '@/components/dashboard/RecentNotesList';
import PullToRefresh from '@/components/PullToRefresh';
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import { format, isSameDay, parseISO } from 'date-fns';

export default function Dashboard() {
  const queryClient = useQueryClient();
  const { data: user } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me()
  });

  const { data: notes = [], isLoading: notesLoading } = useQuery({
    queryKey: ['recentNotes'],
    queryFn: () => base44.entities.ProgressNote.list('-created_date', 10)
  });

  const { data: participants = [], isLoading: participantsLoading } = useQuery({
    queryKey: ['participants'],
    queryFn: () => base44.entities.Participant.filter({ status: 'active' })
  });

  const { data: shifts = [] } = useQuery({
    queryKey: ['shifts'],
    queryFn: () => base44.entities.Shift.list('-date')
  });

  const { data: incidents = [] } = useQuery({
    queryKey: ['incidents'],
    queryFn: () => base44.entities.Incident.filter({ status: 'open' })
  });

  const pendingNotes = notes.filter(n => n.status === 'draft' || n.status === 'pending_review');
  
  // Today's shifts for current user
  const todayShifts = shifts.filter(s => {
    const isToday = isSameDay(parseISO(s.date), new Date());
    const isMine = s.worker_email === user?.email;
    return isToday && isMine;
  });

  const activeShift = todayShifts.find(s => s.status === 'in_progress');
  const upcomingShifts = todayShifts.filter(s => s.status === 'scheduled');
  const approvedNotes = notes.filter(n => n.status === 'approved');
  const todayNotes = notes.filter(n => {
    const noteDate = new Date(n.support_date);
    const today = new Date();
    return noteDate.toDateString() === today.toDateString();
  });

  const isLoading = notesLoading || participantsLoading;

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" text="Loading dashboard..." />
      </div>
    );
  }

  const handleRefresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['currentUser'] }),
      queryClient.invalidateQueries({ queryKey: ['recentNotes'] }),
      queryClient.invalidateQueries({ queryKey: ['participants'] }),
      queryClient.invalidateQueries({ queryKey: ['shifts'] }),
      queryClient.invalidateQueries({ queryKey: ['incidents'] })
    ]);
  };

  return (
    <PullToRefresh onRefresh={handleRefresh}>
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Welcome back{user?.full_name ? `, ${user.full_name.split(' ')[0]}` : ''}
          </h1>
          <p className="text-slate-500 mt-1">
            Manage your NDIS progress notes and participants
          </p>
        </div>

        {/* Active/Upcoming Shift Banner */}
        {activeShift && (
          <Card className="mb-6 bg-gradient-to-br from-green-500 to-green-600 border-0 text-white">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="h-12 w-12 rounded-full bg-white/20 flex items-center justify-center">
                    <Play className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="text-green-100 text-sm">Shift In Progress</p>
                    <p className="text-xl font-semibold">{activeShift.participant_name}</p>
                    <p className="text-green-100 text-sm">
                      {activeShift.scheduled_start} - {activeShift.scheduled_end} • {activeShift.support_category}
                    </p>
                  </div>
                </div>
                <Link to={createPageUrl(`CreateNote?shift=${activeShift.id}&participant=${activeShift.participant_id}`)}>
                  <Button className="bg-white text-green-600 hover:bg-green-50">
                    <FileText className="h-4 w-4 mr-2" />
                    Add Note
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Quick Actions */}
        <Card className="mb-6 bg-gradient-to-br from-teal-500 to-teal-600 border-0 text-white overflow-hidden">
          <CardContent className="p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold mb-1">Create New Note</h2>
                <p className="text-teal-100 text-sm">
                  Choose how you'd like to capture your notes
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link to={createPageUrl('CreateNote?method=text')}>
                  <Button size="lg" variant="secondary" className="h-12 px-5 bg-white/10 hover:bg-white/20 text-white border-white/20">
                    <Type className="h-5 w-5 mr-2" />
                    Type
                  </Button>
                </Link>
                <Link to={createPageUrl('CreateNote?method=voice')}>
                  <Button size="lg" variant="secondary" className="h-12 px-5 bg-white/10 hover:bg-white/20 text-white border-white/20">
                    <Mic className="h-5 w-5 mr-2" />
                    Voice
                  </Button>
                </Link>
                <Link to={createPageUrl('CreateNote?method=photo')}>
                  <Button size="lg" variant="secondary" className="h-12 px-5 bg-white/10 hover:bg-white/20 text-white border-white/20">
                    <Camera className="h-5 w-5 mr-2" />
                    Photo
                  </Button>
                </Link>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <StatsCard
            title="Today's Shifts"
            value={todayShifts.length}
            icon={Calendar}
            color="teal"
          />
          <StatsCard
            title="Pending Notes"
            value={pendingNotes.length}
            icon={Clock}
            color="amber"
          />
          <StatsCard
            title="Open Incidents"
            value={incidents.length}
            icon={AlertTriangle}
            color={incidents.length > 0 ? "red" : "green"}
          />
          <StatsCard
            title="Participants"
            value={participants.length}
            icon={Users}
            color="blue"
          />
        </div>

        {/* Main Content Grid */}
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Recent Notes */}
          <div className="lg:col-span-2">
            <RecentNotesList notes={notes.slice(0, 5)} />
            {notes.length > 5 && (
              <div className="mt-4 text-center">
                <Link to={createPageUrl('Notes')}>
                  <Button variant="outline">View All Notes</Button>
                </Link>
              </div>
            )}
          </div>

          {/* Today's Schedule & Actions */}
          <div className="space-y-4">
            {/* Upcoming Shifts */}
            <Card className="border-slate-200">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Calendar className="h-5 w-5 text-teal-600" />
                  Today's Schedule
                </CardTitle>
              </CardHeader>
              <CardContent>
                {todayShifts.length === 0 ? (
                  <p className="text-sm text-slate-500 text-center py-4">No shifts scheduled today</p>
                ) : (
                  <div className="space-y-2">
                    {todayShifts.slice(0, 4).map(shift => (
                      <Link key={shift.id} to={createPageUrl('Shifts')}>
                        <div className="p-3 bg-slate-50 rounded-lg hover:bg-slate-100 transition-colors">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-medium text-sm">{shift.participant_name}</p>
                              <p className="text-xs text-slate-500">
                                {shift.scheduled_start} - {shift.scheduled_end}
                              </p>
                            </div>
                            <Badge className={
                              shift.status === 'in_progress' ? 'bg-green-100 text-green-700' :
                              shift.status === 'completed' ? 'bg-teal-100 text-teal-700' :
                              'bg-slate-100 text-slate-700'
                            }>
                              {shift.status === 'in_progress' ? 'Active' : 
                               shift.status === 'completed' ? 'Done' : 'Scheduled'}
                            </Badge>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
                <Link to={createPageUrl('Shifts')}>
                  <Button variant="ghost" className="w-full mt-2 text-teal-600">
                    View Full Roster
                    <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                </Link>
              </CardContent>
            </Card>

            {/* Shifts Needing Notes */}
            {(() => {
              const shiftsNeedingNotes = shifts.filter(s => 
                s.status === 'completed' && !s.notes_completed && s.worker_email === user?.email
              );
              if (shiftsNeedingNotes.length === 0) return null;
              return (
                <Card className="border-teal-200 bg-teal-50">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg text-teal-800 flex items-center gap-2">
                      <FileText className="h-5 w-5" />
                      Complete Your Notes
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-teal-700 mb-3">
                      {shiftsNeedingNotes.length} completed shift{shiftsNeedingNotes.length > 1 ? 's' : ''} need notes
                    </p>
                    {shiftsNeedingNotes.slice(0, 2).map(s => (
                      <Link key={s.id} to={createPageUrl(`CreateNote?shift=${s.id}&participant=${s.participant_id}`)}>
                        <div className="p-2 mb-2 bg-white rounded-lg border border-teal-200 hover:border-teal-400 transition-colors">
                          <p className="text-sm font-medium">{s.participant_name}</p>
                          <p className="text-xs text-slate-500">{format(parseISO(s.date), 'dd MMM')} • {s.scheduled_start}</p>
                        </div>
                      </Link>
                    ))}
                  </CardContent>
                </Card>
              );
            })()}

            {/* Open Incidents Alert */}
            {incidents.length > 0 && (
              <Card className="border-red-200 bg-red-50">
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg text-red-800 flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5" />
                    Open Incidents
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-red-700 mb-3">
                    {incidents.length} incident{incidents.length > 1 ? 's' : ''} requiring attention
                  </p>
                  <Link to={createPageUrl('Incidents')}>
                    <Button className="w-full bg-red-600 hover:bg-red-700">
                      View Incidents
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            )}

            {/* Pending Notes */}
            {pendingNotes.length > 0 && (
              <Card className="border-amber-200 bg-amber-50">
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg text-amber-800 flex items-center gap-2">
                    <Clock className="h-5 w-5" />
                    Pending Review
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-amber-700 mb-3">
                    {pendingNotes.length} note{pendingNotes.length > 1 ? 's' : ''} awaiting review
                  </p>
                  <Link to={createPageUrl('Notes?status=pending_review')}>
                    <Button className="w-full bg-amber-600 hover:bg-amber-700">
                      Review Notes
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            )}

            {/* Quick Actions */}
            <Card className="border-slate-200">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Quick Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Link to={createPageUrl('ReportIncident')}>
                  <Button variant="outline" className="w-full justify-start h-11 text-red-600 border-red-200 hover:bg-red-50">
                    <AlertTriangle className="h-5 w-5 mr-3" />
                    Report Incident
                  </Button>
                </Link>
                <Link to={createPageUrl('AddShift')}>
                  <Button variant="ghost" className="w-full justify-start h-11">
                    <Plus className="h-5 w-5 mr-3 text-teal-600" />
                    Add Shift
                  </Button>
                </Link>
                <Link to={createPageUrl('Participants')}>
                  <Button variant="ghost" className="w-full justify-start h-11">
                    <Users className="h-5 w-5 mr-3 text-teal-600" />
                    Manage Participants
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>
        </div>
        </div>
      </div>
    </PullToRefresh>
  );
}