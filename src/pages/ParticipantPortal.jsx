import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { Link } from 'react-router-dom';
import { 
  User, Target, Calendar, FileText, TrendingUp, 
  DollarSign, Clock, CheckCircle, AlertCircle
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import { format, differenceInDays } from 'date-fns';

export default function ParticipantPortal() {
  const urlParams = new URLSearchParams(window.location.search);
  const participantId = urlParams.get('id');

  const { data: participant, isLoading: participantLoading } = useQuery({
    queryKey: ['participant', participantId],
    queryFn: () => base44.entities.Participant.filter({ id: participantId }).then(r => r[0]),
    enabled: !!participantId
  });

  const { data: notes = [] } = useQuery({
    queryKey: ['participantNotes', participantId],
    queryFn: () => base44.entities.ProgressNote.filter({ participant_id: participantId }, '-support_date', 10),
    enabled: !!participantId
  });

  const { data: shifts = [] } = useQuery({
    queryKey: ['participantShifts', participantId],
    queryFn: () => base44.entities.Shift.filter({ participant_id: participantId }, '-date', 20),
    enabled: !!participantId
  });

  const { data: budget } = useQuery({
    queryKey: ['participantBudget', participantId],
    queryFn: () => base44.entities.PlanBudget.filter({ participant_id: participantId, status: 'active' }).then(r => r[0]),
    enabled: !!participantId
  });

  if (participantLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" text="Loading your portal..." />
      </div>
    );
  }

  if (!participant) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card className="max-w-md mx-4">
          <CardContent className="pt-6 text-center">
            <AlertCircle className="h-12 w-12 mx-auto text-amber-500 mb-4" />
            <h2 className="text-xl font-semibold mb-2">Portal Not Found</h2>
            <p className="text-slate-500">Please contact your provider for access.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const upcomingShifts = shifts.filter(s => 
    new Date(s.date) >= new Date() && s.status !== 'cancelled'
  ).slice(0, 5);

  const completedShifts = shifts.filter(s => s.status === 'completed').length;

  const activeGoals = participant.goals?.filter(g => g.status === 'active' || g.status === 'in_progress') || [];

  // Budget calculations
  const totalBudget = budget ? 
    (budget.core_supports_budget || 0) + (budget.capacity_building_budget || 0) + (budget.capital_supports_budget || 0) : 0;
  const totalSpent = budget ? 
    (budget.core_supports_spent || 0) + (budget.capacity_building_spent || 0) + (budget.capital_supports_spent || 0) : 0;
  const budgetPercentage = totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0;

  const daysUntilPlanEnd = participant.plan_end_date ? 
    differenceInDays(new Date(participant.plan_end_date), new Date()) : null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-teal-50 to-slate-50">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Welcome Header */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 mb-8">
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 rounded-full bg-gradient-to-br from-teal-400 to-teal-600 flex items-center justify-center text-white font-bold text-xl">
              {participant.first_name?.[0]}{participant.last_name?.[0]}
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                Welcome, {participant.preferred_name || participant.first_name}!
              </h1>
              <p className="text-slate-500">Your NDIS Support Portal</p>
            </div>
          </div>
        </div>

        {/* Plan Status Alert */}
        {daysUntilPlanEnd !== null && daysUntilPlanEnd <= 60 && daysUntilPlanEnd > 0 && (
          <Card className="mb-6 border-amber-200 bg-amber-50">
            <CardContent className="p-4 flex items-center gap-3">
              <Clock className="h-5 w-5 text-amber-600" />
              <div>
                <p className="font-medium text-amber-800">Plan Review Coming Up</p>
                <p className="text-sm text-amber-700">
                  Your NDIS plan ends in {daysUntilPlanEnd} days ({format(new Date(participant.plan_end_date), 'dd MMM yyyy')})
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Left Column - Stats & Budget */}
          <div className="lg:col-span-2 space-y-6">
            {/* Budget Overview */}
            {budget && (
              <Card className="border-slate-200">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <DollarSign className="h-5 w-5 text-teal-600" />
                    Budget Overview
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <div className="flex justify-between text-sm mb-2">
                      <span className="text-slate-600">Total Used</span>
                      <span className="font-medium">
                        ${totalSpent.toLocaleString()} of ${totalBudget.toLocaleString()}
                      </span>
                    </div>
                    <Progress value={budgetPercentage} className="h-3" />
                  </div>

                  <div className="grid grid-cols-3 gap-4 pt-4">
                    <div className="text-center p-3 bg-teal-50 rounded-lg">
                      <p className="text-xs text-slate-500 mb-1">Core Supports</p>
                      <p className="font-semibold text-teal-700">
                        ${(budget.core_supports_spent || 0).toLocaleString()}
                      </p>
                      <p className="text-xs text-slate-400">
                        of ${(budget.core_supports_budget || 0).toLocaleString()}
                      </p>
                    </div>
                    <div className="text-center p-3 bg-blue-50 rounded-lg">
                      <p className="text-xs text-slate-500 mb-1">Capacity Building</p>
                      <p className="font-semibold text-blue-700">
                        ${(budget.capacity_building_spent || 0).toLocaleString()}
                      </p>
                      <p className="text-xs text-slate-400">
                        of ${(budget.capacity_building_budget || 0).toLocaleString()}
                      </p>
                    </div>
                    <div className="text-center p-3 bg-purple-50 rounded-lg">
                      <p className="text-xs text-slate-500 mb-1">Capital</p>
                      <p className="font-semibold text-purple-700">
                        ${(budget.capital_supports_spent || 0).toLocaleString()}
                      </p>
                      <p className="text-xs text-slate-400">
                        of ${(budget.capital_supports_budget || 0).toLocaleString()}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Goals Progress */}
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Target className="h-5 w-5 text-teal-600" />
                  My Goals
                </CardTitle>
              </CardHeader>
              <CardContent>
                {activeGoals.length === 0 ? (
                  <p className="text-center text-slate-500 py-6">No active goals set up yet</p>
                ) : (
                  <div className="space-y-4">
                    {activeGoals.map((goal, index) => (
                      <div key={index} className="p-4 bg-slate-50 rounded-lg">
                        <div className="flex items-start justify-between mb-2">
                          <div>
                            <h4 className="font-medium text-slate-900">{goal.title}</h4>
                            {goal.description && (
                              <p className="text-sm text-slate-500 mt-1">{goal.description}</p>
                            )}
                          </div>
                          <Badge className={
                            goal.status === 'achieved' ? 'bg-green-100 text-green-700' :
                            goal.status === 'in_progress' ? 'bg-blue-100 text-blue-700' :
                            'bg-slate-100 text-slate-700'
                          }>
                            {goal.status === 'in_progress' ? 'In Progress' : goal.status}
                          </Badge>
                        </div>
                        {goal.progress_percentage !== undefined && (
                          <div className="mt-3">
                            <div className="flex justify-between text-xs text-slate-500 mb-1">
                              <span>Progress</span>
                              <span>{goal.progress_percentage}%</span>
                            </div>
                            <Progress value={goal.progress_percentage} className="h-2" />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Recent Notes */}
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <FileText className="h-5 w-5 text-teal-600" />
                  Recent Support Notes
                </CardTitle>
              </CardHeader>
              <CardContent>
                {notes.length === 0 ? (
                  <p className="text-center text-slate-500 py-6">No notes yet</p>
                ) : (
                  <div className="space-y-3">
                    {notes.slice(0, 5).map(note => (
                      <div key={note.id} className="p-3 bg-slate-50 rounded-lg">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-medium text-slate-900">
                            {format(new Date(note.support_date), 'EEEE, dd MMM')}
                          </span>
                          <Badge variant="outline">{note.support_category}</Badge>
                        </div>
                        <p className="text-sm text-slate-600 line-clamp-2">
                          {note.activities_performed || note.final_note || 'Support provided'}
                        </p>
                        <p className="text-xs text-slate-400 mt-1">By {note.worker_name}</p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right Column - Upcoming */}
          <div className="space-y-6">
            {/* Quick Stats */}
            <div className="grid grid-cols-2 gap-3">
              <Card className="border-slate-200">
                <CardContent className="p-4 text-center">
                  <Calendar className="h-6 w-6 mx-auto text-teal-600 mb-2" />
                  <p className="text-2xl font-bold text-slate-900">{upcomingShifts.length}</p>
                  <p className="text-xs text-slate-500">Upcoming Visits</p>
                </CardContent>
              </Card>
              <Card className="border-slate-200">
                <CardContent className="p-4 text-center">
                  <CheckCircle className="h-6 w-6 mx-auto text-green-600 mb-2" />
                  <p className="text-2xl font-bold text-slate-900">{completedShifts}</p>
                  <p className="text-xs text-slate-500">Sessions Completed</p>
                </CardContent>
              </Card>
            </div>

            {/* Upcoming Visits */}
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Calendar className="h-5 w-5 text-teal-600" />
                  Upcoming Visits
                </CardTitle>
              </CardHeader>
              <CardContent>
                {upcomingShifts.length === 0 ? (
                  <p className="text-center text-slate-500 py-6">No upcoming visits scheduled</p>
                ) : (
                  <div className="space-y-3">
                    {upcomingShifts.map(shift => (
                      <div key={shift.id} className="p-3 bg-teal-50 rounded-lg border border-teal-100">
                        <p className="font-medium text-slate-900">
                          {format(new Date(shift.date), 'EEEE, dd MMM')}
                        </p>
                        <p className="text-sm text-teal-700">
                          {shift.scheduled_start} - {shift.scheduled_end}
                        </p>
                        <p className="text-xs text-slate-500 mt-1">
                          {shift.worker_name} • {shift.support_category}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Support Team */}
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <User className="h-5 w-5 text-teal-600" />
                  My Support Team
                </CardTitle>
              </CardHeader>
              <CardContent>
                {participant.primary_worker && (
                  <div className="p-3 bg-slate-50 rounded-lg mb-3">
                    <p className="text-xs text-slate-500 mb-1">Primary Worker</p>
                    <p className="font-medium">{participant.primary_worker}</p>
                  </div>
                )}
                {participant.support_coordinator_name && (
                  <div className="p-3 bg-slate-50 rounded-lg">
                    <p className="text-xs text-slate-500 mb-1">Support Coordinator</p>
                    <p className="font-medium">{participant.support_coordinator_name}</p>
                    {participant.support_coordinator_email && (
                      <p className="text-sm text-slate-500">{participant.support_coordinator_email}</p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}