import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import { toast } from 'sonner';
import { Calendar, Clock, Save } from 'lucide-react';

export default function WorkerAvailability() {
  const queryClient = useQueryClient();

  const { data: user } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me()
  });

  const { data: worker, isLoading } = useQuery({
    queryKey: ['myWorker', user?.email],
    queryFn: async () => {
      const workers = await base44.entities.Worker.filter({ user_email: user?.email });
      return workers[0];
    },
    enabled: !!user
  });

  const [availability, setAvailability] = useState({
    monday: { available: false, start: '09:00', end: '17:00' },
    tuesday: { available: false, start: '09:00', end: '17:00' },
    wednesday: { available: false, start: '09:00', end: '17:00' },
    thursday: { available: false, start: '09:00', end: '17:00' },
    friday: { available: false, start: '09:00', end: '17:00' },
    saturday: { available: false, start: '09:00', end: '17:00' },
    sunday: { available: false, start: '09:00', end: '17:00' }
  });

  React.useEffect(() => {
    if (worker?.availability) {
      setAvailability(worker.availability);
    }
  }, [worker]);

  const updateWorkerMutation = useMutation({
    mutationFn: (data) => base44.entities.Worker.update(worker.id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['myWorker'] });
      toast.success('Availability updated');
    }
  });

  const handleSave = () => {
    updateWorkerMutation.mutate({ availability });
  };

  const handleDayToggle = (day, checked) => {
    setAvailability(prev => ({
      ...prev,
      [day]: { ...prev[day], available: checked }
    }));
  };

  const handleTimeChange = (day, field, value) => {
    setAvailability(prev => ({
      ...prev,
      [day]: { ...prev[day], [field]: value }
    }));
  };

  const days = [
    { key: 'monday', label: 'Monday' },
    { key: 'tuesday', label: 'Tuesday' },
    { key: 'wednesday', label: 'Wednesday' },
    { key: 'thursday', label: 'Thursday' },
    { key: 'friday', label: 'Friday' },
    { key: 'saturday', label: 'Saturday' },
    { key: 'sunday', label: 'Sunday' }
  ];

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" text="Loading..." />
      </div>
    );
  }

  if (!worker) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card className="max-w-md">
          <CardContent className="p-8 text-center">
            <p className="text-slate-600">Worker profile not found. Please contact admin.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">My Availability</h1>
            <p className="text-slate-500 mt-1">Set your available hours for rostering</p>
          </div>
          <Button 
            onClick={handleSave} 
            disabled={updateWorkerMutation.isPending}
            className="bg-teal-600 hover:bg-teal-700"
          >
            <Save className="h-4 w-4 mr-2" />
            {updateWorkerMutation.isPending ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-teal-600" />
              Weekly Schedule
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {days.map(({ key, label }) => {
              const dayData = availability[key];
              return (
                <div 
                  key={key}
                  className={`p-4 rounded-lg border-2 transition-colors ${
                    dayData.available ? 'border-teal-200 bg-teal-50' : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                    <div className="flex items-center justify-between sm:w-1/4">
                      <Label className="text-base font-semibold">{label}</Label>
                      <Switch
                        checked={dayData.available}
                        onCheckedChange={(checked) => handleDayToggle(key, checked)}
                      />
                    </div>

                    {dayData.available && (
                      <div className="flex items-center gap-3 flex-1">
                        <div className="flex items-center gap-2 flex-1">
                          <Clock className="h-4 w-4 text-slate-500" />
                          <Label className="text-sm text-slate-600">From</Label>
                          <Input
                            type="time"
                            value={dayData.start}
                            onChange={(e) => handleTimeChange(key, 'start', e.target.value)}
                            className="w-32"
                          />
                        </div>
                        <div className="flex items-center gap-2 flex-1">
                          <Label className="text-sm text-slate-600">To</Label>
                          <Input
                            type="time"
                            value={dayData.end}
                            onChange={(e) => handleTimeChange(key, 'end', e.target.value)}
                            className="w-32"
                          />
                        </div>
                      </div>
                    )}

                    {!dayData.available && (
                      <Badge variant="outline" className="text-slate-500">
                        Not Available
                      </Badge>
                    )}
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Tips</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-600 space-y-2">
            <p>• Your availability helps admins schedule shifts efficiently</p>
            <p>• You'll be prioritized for shifts during your available hours</p>
            <p>• You can still be rostered outside these times if you agree</p>
            <p>• Update this regularly if your availability changes</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}