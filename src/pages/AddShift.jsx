import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { ArrowLeft, Calendar, Clock, User, MapPin } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from 'sonner';
import { format, addDays } from 'date-fns';

const SUPPORT_CATEGORIES = [
  'Daily Living',
  'Community Participation',
  'Transport',
  'Therapeutic Supports',
  'Employment Support',
  'Capacity Building',
  'Core Supports'
];

export default function AddShift() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: user } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me()
  });

  const { data: participants = [] } = useQuery({
    queryKey: ['participants'],
    queryFn: () => base44.entities.Participant.filter({ status: 'active' })
  });

  const { data: workers = [] } = useQuery({
    queryKey: ['workers'],
    queryFn: () => base44.entities.Worker.filter({ status: 'active' })
  });

  const [formData, setFormData] = useState({
    participant_id: '',
    worker_email: user?.email || '',
    date: format(new Date(), 'yyyy-MM-dd'),
    scheduled_start: '09:00',
    scheduled_end: '11:00',
    support_category: '',
    funding_category: 'core_supports',
    location: '',
    location_type: 'participant_home',
    is_recurring: false,
    recurring_days: [],
    recurring_weeks: 1
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.Shift.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['shifts'] });
      toast.success('Shift created');
      navigate(createPageUrl('Shifts'));
    }
  });

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = () => {
    if (!formData.participant_id || !formData.date || !formData.scheduled_start || !formData.scheduled_end) {
      toast.error('Please fill in all required fields');
      return;
    }

    const participant = participants.find(p => p.id === formData.participant_id);
    const worker = workers.find(w => w.user_email === formData.worker_email);

    const shiftData = {
      participant_id: formData.participant_id,
      participant_name: participant ? `${participant.first_name} ${participant.last_name}` : '',
      worker_email: formData.worker_email,
      worker_name: worker ? `${worker.first_name} ${worker.last_name}` : user?.full_name,
      date: formData.date,
      scheduled_start: formData.scheduled_start,
      scheduled_end: formData.scheduled_end,
      support_category: formData.support_category,
      funding_category: formData.funding_category,
      location: formData.location,
      location_type: formData.location_type,
      status: 'scheduled'
    };

    if (formData.is_recurring && formData.recurring_days.length > 0) {
      // Create multiple shifts for recurring
      const shiftsToCreate = [];
      const recurringId = `rec_${Date.now()}`;
      
      for (let week = 0; week < formData.recurring_weeks; week++) {
        formData.recurring_days.forEach(dayOffset => {
          const shiftDate = addDays(new Date(formData.date), (week * 7) + parseInt(dayOffset));
          shiftsToCreate.push({
            ...shiftData,
            date: format(shiftDate, 'yyyy-MM-dd'),
            recurring_shift_id: recurringId
          });
        });
      }
      
      Promise.all(shiftsToCreate.map(s => base44.entities.Shift.create(s)))
        .then(() => {
          queryClient.invalidateQueries({ queryKey: ['shifts'] });
          toast.success(`Created ${shiftsToCreate.length} shifts`);
          navigate(createPageUrl('Shifts'));
        });
    } else {
      createMutation.mutate(shiftData);
    }
  };

  const daysOfWeek = [
    { value: '0', label: 'Mon' },
    { value: '1', label: 'Tue' },
    { value: '2', label: 'Wed' },
    { value: '3', label: 'Thu' },
    { value: '4', label: 'Fri' },
    { value: '5', label: 'Sat' },
    { value: '6', label: 'Sun' }
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <Button 
            variant="ghost" 
            size="icon"
            onClick={() => navigate(createPageUrl('Shifts'))}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Add New Shift</h1>
            <p className="text-slate-500">Schedule a support session</p>
          </div>
        </div>

        <Card className="border-slate-200">
          <CardContent className="p-6 space-y-6">
            {/* Participant & Worker */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Participant *</Label>
                <Select 
                  value={formData.participant_id} 
                  onValueChange={(v) => handleChange('participant_id', v)}
                >
                  <SelectTrigger>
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
              </div>
              <div className="space-y-2">
                <Label>Support Worker</Label>
                <Select 
                  value={formData.worker_email} 
                  onValueChange={(v) => handleChange('worker_email', v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select worker" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={user?.email || ''}>{user?.full_name} (Me)</SelectItem>
                    {workers.filter(w => w.user_email !== user?.email).map(w => (
                      <SelectItem key={w.id} value={w.user_email}>
                        {w.first_name} {w.last_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Date & Time */}
            <div className="grid sm:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Date *</Label>
                <Input
                  type="date"
                  value={formData.date}
                  onChange={(e) => handleChange('date', e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Start Time *</Label>
                <Input
                  type="time"
                  value={formData.scheduled_start}
                  onChange={(e) => handleChange('scheduled_start', e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>End Time *</Label>
                <Input
                  type="time"
                  value={formData.scheduled_end}
                  onChange={(e) => handleChange('scheduled_end', e.target.value)}
                />
              </div>
            </div>

            {/* Category & Funding */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Support Category</Label>
                <Select 
                  value={formData.support_category} 
                  onValueChange={(v) => handleChange('support_category', v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {SUPPORT_CATEGORIES.map(cat => (
                      <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Funding Category</Label>
                <Select 
                  value={formData.funding_category} 
                  onValueChange={(v) => handleChange('funding_category', v)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="core_supports">Core Supports</SelectItem>
                    <SelectItem value="capacity_building">Capacity Building</SelectItem>
                    <SelectItem value="capital_supports">Capital Supports</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Location */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Location Type</Label>
                <Select 
                  value={formData.location_type} 
                  onValueChange={(v) => handleChange('location_type', v)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="participant_home">Participant's Home</SelectItem>
                    <SelectItem value="community">Community</SelectItem>
                    <SelectItem value="provider_premises">Provider Premises</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Location Details</Label>
                <Input
                  value={formData.location}
                  onChange={(e) => handleChange('location', e.target.value)}
                  placeholder="Address or description"
                />
              </div>
            </div>

            {/* Recurring */}
            <div className="border-t pt-4">
              <div className="flex items-center gap-3 mb-4">
                <Checkbox
                  id="recurring"
                  checked={formData.is_recurring}
                  onCheckedChange={(v) => handleChange('is_recurring', v)}
                />
                <label htmlFor="recurring" className="text-sm font-medium cursor-pointer">
                  Create recurring shifts
                </label>
              </div>

              {formData.is_recurring && (
                <div className="space-y-4 pl-6">
                  <div className="space-y-2">
                    <Label>Repeat on days</Label>
                    <div className="flex flex-wrap gap-2">
                      {daysOfWeek.map(day => (
                        <Button
                          key={day.value}
                          type="button"
                          variant={formData.recurring_days.includes(day.value) ? 'default' : 'outline'}
                          size="sm"
                          className={formData.recurring_days.includes(day.value) ? 'bg-teal-600' : ''}
                          onClick={() => {
                            const days = formData.recurring_days.includes(day.value)
                              ? formData.recurring_days.filter(d => d !== day.value)
                              : [...formData.recurring_days, day.value];
                            handleChange('recurring_days', days);
                          }}
                        >
                          {day.label}
                        </Button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Number of weeks</Label>
                    <Select 
                      value={formData.recurring_weeks.toString()} 
                      onValueChange={(v) => handleChange('recurring_weeks', parseInt(v))}
                    >
                      <SelectTrigger className="w-32">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {[1, 2, 3, 4, 6, 8, 12].map(w => (
                          <SelectItem key={w} value={w.toString()}>{w} week{w > 1 ? 's' : ''}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}
            </div>

            {/* Submit */}
            <div className="flex justify-end gap-3 pt-4">
              <Button variant="outline" onClick={() => navigate(createPageUrl('Shifts'))}>
                Cancel
              </Button>
              <Button
                onClick={handleSubmit}
                disabled={createMutation.isPending}
                className="bg-teal-600 hover:bg-teal-700"
              >
                Create Shift
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}