import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { Link } from 'react-router-dom';
import { 
  Sparkles, Calendar, Users, MapPin, Clock, CheckCircle,
  AlertTriangle, ChevronLeft, ChevronRight, Plus, Zap
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import { toast } from 'sonner';
import { format, addDays, startOfWeek, addWeeks, subWeeks, isSameDay } from 'date-fns';

export default function SmartScheduler() {
  const queryClient = useQueryClient();
  const [currentWeek, setCurrentWeek] = useState(startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [selectedParticipant, setSelectedParticipant] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [isGenerating, setIsGenerating] = useState(false);

  const { data: participants = [] } = useQuery({
    queryKey: ['participants'],
    queryFn: () => base44.entities.Participant.filter({ status: 'active' })
  });

  const { data: workers = [] } = useQuery({
    queryKey: ['workers'],
    queryFn: () => base44.entities.Worker.filter({ status: 'active' })
  });

  const { data: shifts = [], isLoading: shiftsLoading } = useQuery({
    queryKey: ['shifts', format(currentWeek, 'yyyy-MM-dd')],
    queryFn: () => base44.entities.Shift.filter({
      date: { $gte: format(currentWeek, 'yyyy-MM-dd'), $lte: format(addDays(currentWeek, 6), 'yyyy-MM-dd') }
    })
  });

  const createShiftMutation = useMutation({
    mutationFn: (data) => base44.entities.Shift.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['shifts'] });
      toast.success('Shift created');
    }
  });

  const generateSmartSuggestions = async () => {
    setIsGenerating(true);
    
    const participant = participants.find(p => p.id === selectedParticipant);
    if (!participant) {
      toast.error('Please select a participant');
      setIsGenerating(false);
      return;
    }

    // Get assigned workers or all workers if none assigned
    const assignedWorkers = participant.assigned_workers?.length > 0
      ? workers.filter(w => participant.assigned_workers.includes(w.user_email))
      : workers;

    // Generate intelligent suggestions based on worker availability
    const newSuggestions = [];
    const weekDays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
    
    for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
      const date = addDays(currentWeek, dayOffset);
      const dayName = weekDays[dayOffset];
      
      // Check existing shifts for this date/participant
      const existingShift = shifts.find(s => 
        s.participant_id === selectedParticipant && 
        s.date === format(date, 'yyyy-MM-dd')
      );
      
      if (existingShift) continue;

      // Find available workers
      for (const worker of assignedWorkers) {
        const availability = worker.availability?.[dayName];
        if (availability?.available) {
          // Check if worker already has a shift at this time
          const workerShifts = shifts.filter(s => 
            s.worker_email === worker.user_email && 
            s.date === format(date, 'yyyy-MM-dd')
          );
          
          if (workerShifts.length < 3) { // Max 3 shifts per day
            newSuggestions.push({
              participant_id: participant.id,
              participant_name: `${participant.first_name} ${participant.last_name}`,
              worker_email: worker.user_email,
              worker_name: `${worker.first_name} ${worker.last_name}`,
              date: format(date, 'yyyy-MM-dd'),
              scheduled_start: availability.start || '09:00',
              scheduled_end: availability.end || '12:00',
              support_category: participant.support_categories?.[0] || 'Daily Living',
              location: participant.address || 'TBD',
              location_type: 'participant_home',
              status: 'scheduled',
              match_score: calculateMatchScore(worker, participant),
              match_reasons: getMatchReasons(worker, participant)
            });
          }
        }
      }
    }

    // Sort by match score and take top suggestions
    const sortedSuggestions = newSuggestions
      .sort((a, b) => b.match_score - a.match_score)
      .slice(0, 10);

    setSuggestions(sortedSuggestions);
    setShowSuggestions(true);
    setIsGenerating(false);
  };

  const calculateMatchScore = (worker, participant) => {
    let score = 50; // Base score
    
    // Check skills match
    const participantNeeds = participant.support_categories || [];
    const workerSkills = worker.skills || [];
    const skillMatch = participantNeeds.filter(n => 
      workerSkills.some(s => s.toLowerCase().includes(n.toLowerCase()))
    ).length;
    score += skillMatch * 15;

    // Check language match
    if (participant.language_spoken && worker.languages?.includes(participant.language_spoken)) {
      score += 20;
    }

    // Vehicle available if needed
    if (worker.vehicle_available) {
      score += 10;
    }

    // Primary worker bonus
    if (participant.primary_worker === worker.user_email) {
      score += 25;
    }

    return Math.min(score, 100);
  };

  const getMatchReasons = (worker, participant) => {
    const reasons = [];
    
    if (participant.primary_worker === worker.user_email) {
      reasons.push('Primary worker');
    }
    if (worker.vehicle_available) {
      reasons.push('Has vehicle');
    }
    if (participant.language_spoken && worker.languages?.includes(participant.language_spoken)) {
      reasons.push('Language match');
    }
    if (worker.skills?.length > 0) {
      reasons.push('Relevant skills');
    }
    
    return reasons.length > 0 ? reasons : ['Available'];
  };

  const acceptSuggestion = (suggestion) => {
    const { match_score, match_reasons, ...shiftData } = suggestion;
    createShiftMutation.mutate(shiftData);
    setSuggestions(prev => prev.filter(s => s !== suggestion));
  };

  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(currentWeek, i));

  if (shiftsLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" text="Loading scheduler..." />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="h-7 w-7 text-teal-600" />
              Smart Scheduler
            </h1>
            <p className="text-slate-500 mt-1">AI-powered shift scheduling with intelligent matching</p>
          </div>
          <Link to={createPageUrl('AddShift')}>
            <Button variant="outline">
              <Plus className="h-4 w-4 mr-2" />
              Manual Add
            </Button>
          </Link>
        </div>

        {/* AI Suggestion Panel */}
        <Card className="mb-8 border-teal-200 bg-gradient-to-r from-teal-50 to-slate-50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Zap className="h-5 w-5 text-teal-600" />
              AI Schedule Suggestions
            </CardTitle>
            <CardDescription>
              Select a participant to get intelligent shift recommendations based on worker availability, skills, and preferences
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col sm:flex-row gap-4">
              <Select value={selectedParticipant} onValueChange={setSelectedParticipant}>
                <SelectTrigger className="w-full sm:w-64">
                  <SelectValue placeholder="Select participant" />
                </SelectTrigger>
                <SelectContent>
                  {participants.map(p => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.first_name} {p.last_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button 
                onClick={generateSmartSuggestions}
                disabled={!selectedParticipant || isGenerating}
                className="bg-teal-600 hover:bg-teal-700"
              >
                {isGenerating ? (
                  <>
                    <LoadingSpinner size="sm" className="mr-2" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 mr-2" />
                    Generate Suggestions
                  </>
                )}
              </Button>
            </div>

            {/* Suggestions List */}
            {showSuggestions && (
              <div className="mt-6 space-y-3">
                {suggestions.length === 0 ? (
                  <p className="text-center text-slate-500 py-4">
                    No available slots found for this week. Try another participant or week.
                  </p>
                ) : (
                  suggestions.map((suggestion, index) => (
                    <div 
                      key={index}
                      className="flex items-center justify-between p-4 bg-white rounded-lg border border-slate-200 shadow-sm"
                    >
                      <div className="flex items-center gap-4">
                        <div className="h-12 w-12 rounded-full bg-teal-100 flex items-center justify-center">
                          <span className="text-lg font-bold text-teal-700">{suggestion.match_score}</span>
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-medium text-slate-900">
                              {format(new Date(suggestion.date), 'EEE, dd MMM')}
                            </p>
                            <span className="text-slate-400">•</span>
                            <p className="text-slate-600">
                              {suggestion.scheduled_start} - {suggestion.scheduled_end}
                            </p>
                          </div>
                          <p className="text-sm text-slate-500">
                            Worker: {suggestion.worker_name}
                          </p>
                          <div className="flex gap-1 mt-1">
                            {suggestion.match_reasons.map((reason, i) => (
                              <Badge key={i} variant="outline" className="text-xs">
                                {reason}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      </div>
                      <Button 
                        onClick={() => acceptSuggestion(suggestion)}
                        className="bg-green-600 hover:bg-green-700"
                      >
                        <CheckCircle className="h-4 w-4 mr-2" />
                        Accept
                      </Button>
                    </div>
                  ))
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Week Navigation */}
        <div className="flex items-center justify-between mb-6">
          <Button variant="outline" onClick={() => setCurrentWeek(subWeeks(currentWeek, 1))}>
            <ChevronLeft className="h-4 w-4 mr-1" />
            Previous
          </Button>
          <h2 className="text-lg font-semibold text-slate-900">
            {format(currentWeek, 'dd MMM')} - {format(addDays(currentWeek, 6), 'dd MMM yyyy')}
          </h2>
          <Button variant="outline" onClick={() => setCurrentWeek(addWeeks(currentWeek, 1))}>
            Next
            <ChevronRight className="h-4 w-4 ml-1" />
          </Button>
        </div>

        {/* Weekly Calendar Grid */}
        <div className="grid grid-cols-7 gap-2">
          {weekDays.map((day, index) => {
            const dayShifts = shifts.filter(s => s.date === format(day, 'yyyy-MM-dd'));
            const isToday = isSameDay(day, new Date());
            
            return (
              <div 
                key={index} 
                className={`min-h-[200px] rounded-lg border ${
                  isToday ? 'border-teal-300 bg-teal-50' : 'border-slate-200 bg-white'
                }`}
              >
                <div className={`p-2 border-b ${isToday ? 'border-teal-200' : 'border-slate-100'}`}>
                  <p className="text-xs text-slate-500">{format(day, 'EEE')}</p>
                  <p className={`text-lg font-semibold ${isToday ? 'text-teal-700' : 'text-slate-900'}`}>
                    {format(day, 'd')}
                  </p>
                </div>
                <div className="p-2 space-y-1">
                  {dayShifts.slice(0, 4).map(shift => (
                    <div 
                      key={shift.id}
                      className="p-2 bg-slate-50 rounded text-xs"
                    >
                      <p className="font-medium text-slate-900 truncate">
                        {shift.participant_name?.split(' ')[0]}
                      </p>
                      <p className="text-slate-500">
                        {shift.scheduled_start}
                      </p>
                    </div>
                  ))}
                  {dayShifts.length > 4 && (
                    <p className="text-xs text-slate-400 text-center">
                      +{dayShifts.length - 4} more
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}