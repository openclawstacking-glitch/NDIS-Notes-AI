import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { 
  Target, TrendingUp, CheckCircle, Clock, Calendar, 
  Download, BarChart3, Award, Users, Filter
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { format, parseISO, differenceInDays } from 'date-fns';

export default function GoalTracking() {
  const [selectedParticipant, setSelectedParticipant] = useState('all');
  const [sortBy, setSortBy] = useState('category');
  const [filterStatus, setFilterStatus] = useState('all');

  const { data: participants = [], isLoading: loadingParticipants } = useQuery({
    queryKey: ['participants'],
    queryFn: () => base44.entities.Participant.list()
  });

  const { data: notes = [], isLoading: loadingNotes } = useQuery({
    queryKey: ['notes'],
    queryFn: () => base44.entities.ProgressNote.list()
  });

  const goalData = useMemo(() => {
    const filteredParticipants = selectedParticipant === 'all' 
      ? participants 
      : participants.filter(p => p.id === selectedParticipant);

    let allGoals = filteredParticipants.flatMap(participant => 
      (participant.goals || []).map(goal => ({
        ...goal,
        participant_id: participant.id,
        participant_name: `${participant.first_name} ${participant.last_name}`,
        participant
      }))
    );

    // Apply status filter
    if (filterStatus !== 'all') {
      allGoals = allGoals.filter(g => g.status === filterStatus);
    }

    // Calculate goal statistics
    const activeGoals = allGoals.filter(g => g.status === 'active' || g.status === 'in_progress');
    const achievedGoals = allGoals.filter(g => g.status === 'achieved');
    const onTrackGoals = allGoals.filter(g => 
      (g.status === 'in_progress' || g.status === 'active') && 
      (g.progress_percentage || 0) >= 50
    );
    const atRiskGoals = allGoals.filter(g => {
      if (g.status !== 'active' && g.status !== 'in_progress') return false;
      if (!g.target_date) return false;
      const daysUntilTarget = differenceInDays(parseISO(g.target_date), new Date());
      const progress = g.progress_percentage || 0;
      return daysUntilTarget < 30 && progress < 70;
    });

    // Calculate notes linked to goals
    const notesWithGoals = notes.filter(n => n.linked_goal_ids && n.linked_goal_ids.length > 0);
    const goalActivity = allGoals.map(goal => ({
      ...goal,
      activity_count: notesWithGoals.filter(n => n.linked_goal_ids?.includes(goal.id)).length,
      recent_notes: notesWithGoals
        .filter(n => n.linked_goal_ids?.includes(goal.id))
        .sort((a, b) => new Date(b.support_date) - new Date(a.support_date))
        .slice(0, 3)
    }));

    // Sort goals
    if (sortBy === 'progress') {
      allGoals.sort((a, b) => (b.progress_percentage || 0) - (a.progress_percentage || 0));
    } else if (sortBy === 'target_date') {
      allGoals.sort((a, b) => {
        if (!a.target_date) return 1;
        if (!b.target_date) return -1;
        return new Date(a.target_date) - new Date(b.target_date);
      });
    }

    // Group by category
    const goalsByCategory = allGoals.reduce((acc, goal) => {
      const category = goal.category || 'Uncategorized';
      if (!acc[category]) acc[category] = [];
      acc[category].push(goal);
      return acc;
    }, {});

    return {
      allGoals,
      activeGoals,
      achievedGoals,
      onTrackGoals,
      atRiskGoals,
      goalActivity,
      goalsByCategory,
      averageProgress: allGoals.length > 0 
        ? Math.round(allGoals.reduce((sum, g) => sum + (g.progress_percentage || 0), 0) / allGoals.length)
        : 0
    };
  }, [participants, notes, selectedParticipant, filterStatus, sortBy]);

  const handleDownloadReport = () => {
    // Generate CSV report
    const csvContent = [
      ['Participant', 'Goal', 'Category', 'Status', 'Progress %', 'Target Date', 'Activity Count'],
      ...goalData.goalActivity.map(g => [
        g.participant_name,
        g.title,
        g.category || '',
        g.status || '',
        g.progress_percentage || 0,
        g.target_date || '',
        g.activity_count
      ])
    ].map(row => row.join(',')).join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `goal-progress-report-${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
  };

  if (loadingParticipants || loadingNotes) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" text="Loading goal data..." />
      </div>
    );
  }

  const getStatusColor = (status) => {
    switch (status) {
      case 'achieved': return 'bg-green-100 text-green-700';
      case 'in_progress': return 'bg-blue-100 text-blue-700';
      case 'active': return 'bg-teal-100 text-teal-700';
      case 'on_hold': return 'bg-amber-100 text-amber-700';
      case 'discontinued': return 'bg-slate-100 text-slate-700';
      default: return 'bg-slate-100 text-slate-700';
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 flex items-center gap-3">
              <Target className="h-8 w-8 text-teal-600" />
              Goal Progress & Outcomes
            </h1>
            <p className="text-slate-500 mt-1">Track participant goals and demonstrate outcomes</p>
          </div>
          <Button onClick={handleDownloadReport} variant="outline">
            <Download className="h-4 w-4 mr-2" />
            Export Report
          </Button>
        </div>

        {/* Filters */}
        <div className="mb-6 flex flex-wrap gap-4">
          <Select value={selectedParticipant} onValueChange={setSelectedParticipant}>
            <SelectTrigger className="w-64">
              <SelectValue placeholder="Select participant" />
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

          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="in_progress">In Progress</SelectItem>
              <SelectItem value="achieved">Achieved</SelectItem>
              <SelectItem value="on_hold">On Hold</SelectItem>
            </SelectContent>
          </Select>

          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="category">Sort by Category</SelectItem>
              <SelectItem value="progress">Sort by Progress</SelectItem>
              <SelectItem value="target_date">Sort by Target Date</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Summary Stats */}
        <div className="grid sm:grid-cols-4 gap-4 mb-6">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Active Goals</p>
                  <p className="text-2xl font-bold text-teal-600">{goalData.activeGoals.length}</p>
                </div>
                <Target className="h-8 w-8 text-teal-400" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Achieved</p>
                  <p className="text-2xl font-bold text-green-600">{goalData.achievedGoals.length}</p>
                </div>
                <CheckCircle className="h-8 w-8 text-green-400" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">At Risk</p>
                  <p className="text-2xl font-bold text-amber-600">{goalData.atRiskGoals.length}</p>
                </div>
                <Clock className="h-8 w-8 text-amber-400" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Avg Progress</p>
                  <p className="text-2xl font-bold text-blue-600">{goalData.averageProgress}%</p>
                </div>
                <TrendingUp className="h-8 w-8 text-blue-400" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Goals by Category */}
        {Object.entries(goalData.goalsByCategory).map(([category, goals]) => (
          <Card key={category} className="mb-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Award className="h-5 w-5 text-teal-600" />
                {category} ({goals.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {goals.map(goal => {
                const activity = goalData.goalActivity.find(g => g.id === goal.id);
                return (
                  <div key={goal.id} className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <Link 
                          to={createPageUrl(`ParticipantDetail?id=${goal.participant_id}`)}
                          className="font-semibold text-slate-900 hover:text-teal-600"
                        >
                          {goal.participant_name}
                        </Link>
                        <h4 className="font-medium text-slate-700 mt-1">{goal.title}</h4>
                        {goal.description && (
                          <p className="text-sm text-slate-600 mt-1">{goal.description}</p>
                        )}
                      </div>
                      <Badge className={getStatusColor(goal.status)}>
                        {goal.status?.replace(/_/g, ' ')}
                      </Badge>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-slate-600">Progress</span>
                        <span className="font-medium">{goal.progress_percentage || 0}%</span>
                      </div>
                      <Progress value={goal.progress_percentage || 0} className="h-2" />
                    </div>

                    <div className="mt-3 flex items-center gap-4 text-sm text-slate-600">
                      {goal.target_date && (
                        <div className="flex items-center gap-1">
                          <Calendar className="h-4 w-4" />
                          Target: {format(parseISO(goal.target_date), 'dd MMM yyyy')}
                        </div>
                      )}
                      <div className="flex items-center gap-1">
                        <BarChart3 className="h-4 w-4" />
                        {activity?.activity_count || 0} activity notes
                      </div>
                    </div>

                    {activity?.recent_notes && activity.recent_notes.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-slate-200">
                        <p className="text-xs font-medium text-slate-500 mb-2">Recent Activity:</p>
                        <div className="space-y-1">
                          {activity.recent_notes.map(note => (
                            <Link
                              key={note.id}
                              to={createPageUrl(`NoteDetail?id=${note.id}`)}
                              className="block text-xs text-slate-600 hover:text-teal-600"
                            >
                              • {format(parseISO(note.support_date), 'dd MMM yyyy')} - {note.activities_performed?.substring(0, 60)}...
                            </Link>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </CardContent>
          </Card>
        ))}

        {goalData.allGoals.length === 0 && (
          <Card>
            <CardContent className="p-12 text-center">
              <Target className="h-12 w-12 mx-auto text-slate-300 mb-4" />
              <p className="text-slate-500">No goals found</p>
              <p className="text-sm text-slate-400 mt-1">Add goals to participants to start tracking progress</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}