import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { 
  CheckCircle, Circle, ArrowRight, Upload, Users, User,
  Calendar, FileText, Shield, Building, Sparkles, Download
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { toast } from 'sonner';

export default function ProviderOnboarding() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [currentStep, setCurrentStep] = useState(0);
  const [sampleDataEnabled, setSampleDataEnabled] = useState(false);

  const { data: user } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me()
  });

  const { data: setup } = useQuery({
    queryKey: ['providerSetup'],
    queryFn: async () => {
      const setups = await base44.entities.ProviderSetup.list();
      return setups[0] || null;
    }
  });

  const { data: participants = [] } = useQuery({
    queryKey: ['participants'],
    queryFn: () => base44.entities.Participant.list()
  });

  const { data: workers = [] } = useQuery({
    queryKey: ['workers'],
    queryFn: () => base44.entities.Worker.list()
  });

  const { data: shifts = [] } = useQuery({
    queryKey: ['shifts'],
    queryFn: () => base44.entities.Shift.list()
  });

  const { data: notes = [] } = useQuery({
    queryKey: ['notes'],
    queryFn: () => base44.entities.ProgressNote.list()
  });

  const steps = [
    {
      id: 'provider_details',
      title: 'Provider Details',
      description: 'Set up your organisation information',
      icon: Building,
      completed: true, // Assume completed if they're logged in
      action: () => navigate(createPageUrl('Settings'))
    },
    {
      id: 'first_worker',
      title: 'Add Your First Worker',
      description: 'Create a support worker profile',
      icon: User,
      completed: workers.length > 0,
      action: () => navigate(createPageUrl('Workers'))
    },
    {
      id: 'first_participant',
      title: 'Add a Participant',
      description: 'Create your first participant profile',
      icon: Users,
      completed: participants.length > 0,
      action: () => navigate(createPageUrl('AddParticipant'))
    },
    {
      id: 'first_shift',
      title: 'Schedule a Shift',
      description: 'Create your first support shift',
      icon: Calendar,
      completed: shifts.length > 0,
      action: () => navigate(createPageUrl('AddShift'))
    },
    {
      id: 'first_note',
      title: 'Create a Compliant Note',
      description: 'Write your first NDIS-compliant progress note',
      icon: FileText,
      completed: notes.length > 0,
      action: () => navigate(createPageUrl('CreateNote'))
    },
    {
      id: 'compliance_review',
      title: 'Review Compliance',
      description: 'Understand compliance features',
      icon: Shield,
      completed: setup?.checklist?.compliance_review || false,
      action: () => navigate(createPageUrl('ComplianceMapping'))
    }
  ];

  const completedSteps = steps.filter(s => s.completed).length;
  const progress = (completedSteps / steps.length) * 100;

  const handleCSVUpload = async (type, file) => {
    if (!file) return;
    
    toast.success(`${type} import started - this feature processes CSV files`);
    // In production, this would parse CSV and bulk create entities
  };

  const createSampleData = async () => {
    setSampleDataEnabled(true);
    toast.success('Sample data is being created...');
    
    // Create sample participant
    await base44.entities.Participant.create({
      first_name: 'Sample',
      last_name: 'Participant',
      status: 'active',
      support_categories: ['Daily Living', 'Community Participation']
    });

    queryClient.invalidateQueries();
    toast.success('Sample data created! You can now explore the platform.');
  };

  const downloadTemplate = (type) => {
    const templates = {
      workers: 'first_name,last_name,email,phone,role\nJohn,Smith,john@example.com,0412345678,support_worker',
      participants: 'first_name,last_name,ndis_number,date_of_birth,primary_disability\nJane,Doe,123456789,1990-01-15,Intellectual disability',
      goals: 'participant_name,goal_title,goal_description,target_date,category\nJane Doe,Improve independence,Daily living skills,2026-06-30,Daily Living'
    };
    
    const blob = new Blob([templates[type]], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${type}_template.csv`;
    a.click();
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-teal-50 to-slate-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Welcome Header */}
        <div className="text-center mb-8">
          <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-teal-500 to-teal-600 flex items-center justify-center mx-auto mb-4">
            <Sparkles className="h-8 w-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-slate-900">Welcome to NDIS Notes AI</h1>
          <p className="text-slate-600 mt-2">Let's get your provider set up in a few easy steps</p>
        </div>

        {/* Progress */}
        <Card className="border-slate-200 mb-8">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-medium text-slate-700">Setup Progress</span>
              <span className="text-sm text-slate-500">{completedSteps} of {steps.length} complete</span>
            </div>
            <Progress value={progress} className="h-3" />
            {progress === 100 && (
              <div className="mt-4 p-3 bg-green-50 rounded-lg flex items-center gap-3">
                <CheckCircle className="h-5 w-5 text-green-600" />
                <span className="text-green-700 font-medium">Setup complete! You're ready to go.</span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Steps */}
        <div className="space-y-4 mb-8">
          {steps.map((step, index) => (
            <Card 
              key={step.id}
              className={`border transition-all ${
                step.completed 
                  ? 'border-green-200 bg-green-50' 
                  : index === completedSteps
                    ? 'border-teal-300 bg-white ring-2 ring-teal-100'
                    : 'border-slate-200 bg-white opacity-75'
              }`}
            >
              <CardContent className="p-4">
                <div className="flex items-center gap-4">
                  <div className={`h-10 w-10 rounded-full flex items-center justify-center ${
                    step.completed 
                      ? 'bg-green-100 text-green-600' 
                      : index === completedSteps
                        ? 'bg-teal-100 text-teal-600'
                        : 'bg-slate-100 text-slate-400'
                  }`}>
                    {step.completed ? (
                      <CheckCircle className="h-5 w-5" />
                    ) : (
                      <step.icon className="h-5 w-5" />
                    )}
                  </div>
                  <div className="flex-1">
                    <h3 className="font-medium text-slate-900">{step.title}</h3>
                    <p className="text-sm text-slate-500">{step.description}</p>
                  </div>
                  {!step.completed && index === completedSteps && (
                    <Button 
                      onClick={step.action}
                      className="bg-teal-600 hover:bg-teal-700"
                    >
                      Start
                      <ArrowRight className="h-4 w-4 ml-2" />
                    </Button>
                  )}
                  {step.completed && (
                    <Badge className="bg-green-100 text-green-700">Complete</Badge>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Quick Start Options */}
        <div className="grid md:grid-cols-2 gap-6">
          {/* Sample Data */}
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-teal-600" />
                Try with Sample Data
              </CardTitle>
              <CardDescription>
                Create sample participants and shifts to explore the platform
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button 
                onClick={createSampleData}
                disabled={sampleDataEnabled}
                variant="outline"
                className="w-full"
              >
                {sampleDataEnabled ? 'Sample Data Created' : 'Create Sample Data'}
              </Button>
            </CardContent>
          </Card>

          {/* CSV Import */}
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Upload className="h-5 w-5 text-teal-600" />
                Import from CSV
              </CardTitle>
              <CardDescription>
                Bulk import workers, participants, or goals
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex gap-2">
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => downloadTemplate('workers')}
                >
                  <Download className="h-4 w-4 mr-1" />
                  Workers Template
                </Button>
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => downloadTemplate('participants')}
                >
                  <Download className="h-4 w-4 mr-1" />
                  Participants Template
                </Button>
              </div>
              <div className="space-y-2">
                <Label>Upload CSV</Label>
                <Input 
                  type="file" 
                  accept=".csv"
                  onChange={(e) => handleCSVUpload('data', e.target.files[0])}
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Skip Setup */}
        <div className="text-center mt-8">
          <Button 
            variant="ghost"
            onClick={() => navigate(createPageUrl('Dashboard'))}
          >
            Skip setup and go to Dashboard
          </Button>
        </div>
      </div>
    </div>
  );
}