import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { 
  User, Calendar, FileText, Award, Clock, CheckCircle, 
  AlertTriangle, Shield, BookOpen, ChevronRight, Download
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import { format, differenceInDays, addMonths } from 'date-fns';

export default function WorkerPortal() {
  const queryClient = useQueryClient();

  const { data: user, isLoading: userLoading } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me()
  });

  const { data: worker } = useQuery({
    queryKey: ['myWorkerProfile', user?.email],
    queryFn: () => base44.entities.Worker.filter({ user_email: user?.email }).then(r => r[0]),
    enabled: !!user?.email
  });

  const { data: shifts = [] } = useQuery({
    queryKey: ['myShifts', user?.email],
    queryFn: () => base44.entities.Shift.filter({ worker_email: user?.email }, '-date', 50),
    enabled: !!user?.email
  });

  const { data: trainings = [] } = useQuery({
    queryKey: ['allTrainings'],
    queryFn: () => base44.entities.Training.filter({ status: 'active' })
  });

  const { data: completions = [] } = useQuery({
    queryKey: ['myTrainingCompletions', user?.email],
    queryFn: () => base44.entities.TrainingCompletion.filter({ worker_email: user?.email }),
    enabled: !!user?.email
  });

  if (userLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" text="Loading portal..." />
      </div>
    );
  }

  const today = format(new Date(), 'yyyy-MM-dd');
  const todaysShifts = shifts.filter(s => s.date === today);
  const upcomingShifts = shifts.filter(s => s.date > today && s.status !== 'cancelled').slice(0, 5);
  const completedShiftsCount = shifts.filter(s => s.status === 'completed').length;

  // Compliance document status
  const complianceDocs = worker?.compliance_documents || [];
  const expiringDocs = complianceDocs.filter(doc => {
    if (!doc.expiry_date) return false;
    const daysUntil = differenceInDays(new Date(doc.expiry_date), new Date());
    return daysUntil >= 0 && daysUntil <= 30;
  });
  const expiredDocs = complianceDocs.filter(doc => {
    if (!doc.expiry_date) return false;
    return differenceInDays(new Date(doc.expiry_date), new Date()) < 0;
  });

  // Training progress
  const mandatoryTrainings = trainings.filter(t => t.is_mandatory);
  const completedTrainings = completions.filter(c => c.status === 'completed');
  const trainingProgress = mandatoryTrainings.length > 0 
    ? (completedTrainings.filter(c => mandatoryTrainings.some(t => t.id === c.training_id)).length / mandatoryTrainings.length) * 100
    : 100;

  const docTypeLabels = {
    wwcc: 'Working With Children Check',
    police_check: 'Police Check',
    ndis_screening: 'NDIS Worker Screening',
    first_aid: 'First Aid Certificate',
    cpr: 'CPR Certificate',
    manual_handling: 'Manual Handling',
    medication_competency: 'Medication Competency'
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Welcome Header */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="h-14 w-14 rounded-full bg-gradient-to-br from-teal-400 to-teal-600 flex items-center justify-center text-white font-bold text-xl">
                {user?.full_name?.split(' ').map(n => n[0]).join('') || 'U'}
              </div>
              <div>
                <h1 className="text-2xl font-bold text-slate-900">
                  Welcome back, {user?.full_name?.split(' ')[0]}!
                </h1>
                <p className="text-slate-500">Worker Portal</p>
              </div>
            </div>
            <div className="flex gap-3">
              <Link to={createPageUrl('CreateNote')}>
                <Button className="bg-teal-600 hover:bg-teal-700">
                  <FileText className="h-4 w-4 mr-2" />
                  New Note
                </Button>
              </Link>
            </div>
          </div>
        </div>

        {/* Alerts */}
        {(expiredDocs.length > 0 || expiringDocs.length > 0) && (
          <Card className={`mb-6 ${expiredDocs.length > 0 ? 'border-red-200 bg-red-50' : 'border-amber-200 bg-amber-50'}`}>
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className={`h-5 w-5 ${expiredDocs.length > 0 ? 'text-red-600' : 'text-amber-600'}`} />
                <div>
                  <p className={`font-medium ${expiredDocs.length > 0 ? 'text-red-800' : 'text-amber-800'}`}>
                    {expiredDocs.length > 0 ? 'Compliance Documents Expired' : 'Documents Expiring Soon'}
                  </p>
                  <p className={`text-sm ${expiredDocs.length > 0 ? 'text-red-700' : 'text-amber-700'}`}>
                    {expiredDocs.length > 0 
                      ? `${expiredDocs.length} document(s) have expired and need renewal.`
                      : `${expiringDocs.length} document(s) expiring within 30 days.`
                    }
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="bg-white border">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="schedule">My Schedule</TabsTrigger>
            <TabsTrigger value="compliance">Compliance</TabsTrigger>
            <TabsTrigger value="training">Training</TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card className="border-slate-200">
                <CardContent className="p-5 text-center">
                  <Calendar className="h-8 w-8 mx-auto text-teal-600 mb-2" />
                  <p className="text-3xl font-bold text-slate-900">{todaysShifts.length}</p>
                  <p className="text-sm text-slate-500">Today's Shifts</p>
                </CardContent>
              </Card>
              <Card className="border-slate-200">
                <CardContent className="p-5 text-center">
                  <Clock className="h-8 w-8 mx-auto text-blue-600 mb-2" />
                  <p className="text-3xl font-bold text-slate-900">{upcomingShifts.length}</p>
                  <p className="text-sm text-slate-500">Upcoming Shifts</p>
                </CardContent>
              </Card>
              <Card className="border-slate-200">
                <CardContent className="p-5 text-center">
                  <CheckCircle className="h-8 w-8 mx-auto text-green-600 mb-2" />
                  <p className="text-3xl font-bold text-slate-900">{completedShiftsCount}</p>
                  <p className="text-sm text-slate-500">Completed Shifts</p>
                </CardContent>
              </Card>
              <Card className="border-slate-200">
                <CardContent className="p-5 text-center">
                  <Award className="h-8 w-8 mx-auto text-purple-600 mb-2" />
                  <p className="text-3xl font-bold text-slate-900">{Math.round(trainingProgress)}%</p>
                  <p className="text-sm text-slate-500">Training Complete</p>
                </CardContent>
              </Card>
            </div>

            {/* Today's Schedule */}
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Calendar className="h-5 w-5 text-teal-600" />
                  Today's Schedule
                </CardTitle>
              </CardHeader>
              <CardContent>
                {todaysShifts.length === 0 ? (
                  <p className="text-center text-slate-500 py-6">No shifts scheduled for today</p>
                ) : (
                  <div className="space-y-3">
                    {todaysShifts.map(shift => (
                      <div key={shift.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
                        <div className="flex items-center gap-4">
                          <div className="h-10 w-10 rounded-full bg-teal-100 flex items-center justify-center text-teal-700 font-medium">
                            {shift.participant_name?.split(' ').map(n => n[0]).join('')}
                          </div>
                          <div>
                            <p className="font-medium text-slate-900">{shift.participant_name}</p>
                            <p className="text-sm text-slate-500">
                              {shift.scheduled_start} - {shift.scheduled_end} • {shift.location_type}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge className={
                            shift.status === 'completed' ? 'bg-green-100 text-green-700' :
                            shift.status === 'in_progress' ? 'bg-blue-100 text-blue-700' :
                            'bg-slate-100 text-slate-700'
                          }>
                            {shift.status}
                          </Badge>
                          <Link to={createPageUrl(`CreateNote?participant=${shift.participant_id}&shift=${shift.id}`)}>
                            <Button size="sm" variant="outline">Add Note</Button>
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Schedule Tab */}
          <TabsContent value="schedule">
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle>Upcoming Shifts</CardTitle>
              </CardHeader>
              <CardContent>
                {upcomingShifts.length === 0 ? (
                  <p className="text-center text-slate-500 py-6">No upcoming shifts</p>
                ) : (
                  <div className="space-y-3">
                    {upcomingShifts.map(shift => (
                      <div key={shift.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
                        <div>
                          <p className="font-medium text-slate-900">
                            {format(new Date(shift.date), 'EEEE, dd MMM yyyy')}
                          </p>
                          <p className="text-sm text-slate-600">
                            {shift.participant_name} • {shift.scheduled_start} - {shift.scheduled_end}
                          </p>
                          <p className="text-xs text-slate-500 mt-1">{shift.location}</p>
                        </div>
                        <Badge variant="outline">{shift.support_category}</Badge>
                      </div>
                    ))}
                  </div>
                )}
                <div className="mt-4">
                  <Link to={createPageUrl('Shifts')}>
                    <Button variant="outline" className="w-full">
                      View Full Schedule
                      <ChevronRight className="h-4 w-4 ml-2" />
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Compliance Tab */}
          <TabsContent value="compliance">
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="h-5 w-5 text-teal-600" />
                  My Compliance Documents
                </CardTitle>
              </CardHeader>
              <CardContent>
                {complianceDocs.length === 0 ? (
                  <p className="text-center text-slate-500 py-6">No compliance documents on file</p>
                ) : (
                  <div className="space-y-3">
                    {complianceDocs.map((doc, index) => {
                      const daysUntil = doc.expiry_date ? differenceInDays(new Date(doc.expiry_date), new Date()) : null;
                      const isExpired = daysUntil !== null && daysUntil < 0;
                      const isExpiring = daysUntil !== null && daysUntil >= 0 && daysUntil <= 30;
                      
                      return (
                        <div 
                          key={index} 
                          className={`p-4 rounded-lg border ${
                            isExpired ? 'bg-red-50 border-red-200' :
                            isExpiring ? 'bg-amber-50 border-amber-200' :
                            'bg-slate-50 border-slate-200'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-medium text-slate-900">
                                {docTypeLabels[doc.type] || doc.type}
                              </p>
                              <p className="text-sm text-slate-500">
                                #{doc.document_number}
                              </p>
                            </div>
                            <div className="text-right">
                              {doc.expiry_date && (
                                <>
                                  <Badge className={
                                    isExpired ? 'bg-red-100 text-red-700' :
                                    isExpiring ? 'bg-amber-100 text-amber-700' :
                                    'bg-green-100 text-green-700'
                                  }>
                                    {isExpired ? 'Expired' : isExpiring ? 'Expiring Soon' : 'Valid'}
                                  </Badge>
                                  <p className="text-xs text-slate-500 mt-1">
                                    Expires: {format(new Date(doc.expiry_date), 'dd MMM yyyy')}
                                  </p>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Training Tab */}
          <TabsContent value="training">
            <div className="space-y-6">
              {/* Training Progress */}
              <Card className="border-slate-200">
                <CardHeader>
                  <CardTitle>Training Progress</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-4 mb-4">
                    <Progress value={trainingProgress} className="flex-1 h-4" />
                    <span className="font-semibold text-lg">{Math.round(trainingProgress)}%</span>
                  </div>
                  <p className="text-sm text-slate-500">
                    {completedTrainings.length} of {mandatoryTrainings.length} mandatory trainings completed
                  </p>
                </CardContent>
              </Card>

              {/* Available Trainings */}
              <Card className="border-slate-200">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BookOpen className="h-5 w-5 text-teal-600" />
                    Available Training
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {trainings.length === 0 ? (
                    <p className="text-center text-slate-500 py-6">No training modules available</p>
                  ) : (
                    <div className="space-y-3">
                      {trainings.map(training => {
                        const completion = completions.find(c => c.training_id === training.id);
                        const isCompleted = completion?.status === 'completed';
                        
                        return (
                          <div key={training.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
                            <div className="flex items-center gap-4">
                              {isCompleted ? (
                                <CheckCircle className="h-6 w-6 text-green-600" />
                              ) : (
                                <BookOpen className="h-6 w-6 text-slate-400" />
                              )}
                              <div>
                                <div className="flex items-center gap-2">
                                  <p className="font-medium text-slate-900">{training.title}</p>
                                  {training.is_mandatory && (
                                    <Badge className="bg-red-100 text-red-700 text-xs">Mandatory</Badge>
                                  )}
                                </div>
                                <p className="text-sm text-slate-500">
                                  {training.duration_minutes} mins • {training.category}
                                </p>
                              </div>
                            </div>
                            <Badge className={isCompleted ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-700'}>
                              {isCompleted ? 'Completed' : 'Not Started'}
                            </Badge>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}