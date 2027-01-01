import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { 
  Plus, Calendar, Clock, User, MapPin, ChevronLeft, ChevronRight,
  Play, Square, FileText, AlertTriangle, Check
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import PullToRefresh from '@/components/PullToRefresh';
import DragDropCalendar from '@/components/rostering/DragDropCalendar';
import { toast } from 'sonner';
import { format, addDays, startOfWeek, endOfWeek, isSameDay, parseISO } from 'date-fns';

export default function Shifts() {
  const queryClient = useQueryClient();
  const [currentWeekStart, setCurrentWeekStart] = useState(startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [viewFilter, setViewFilter] = useState('all');
  const [useDragDrop, setUseDragDrop] = useState(true);

  const { data: user } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me()
  });

  const { data: shifts = [], isLoading } = useQuery({
    queryKey: ['shifts'],
    queryFn: async () => {
      const allShifts = await base44.entities.Shift.list('-date');
      // Non-admin users only see their own shifts
      if (user && user.role !== 'admin' && user.user_role !== 'admin' && user.user_role !== 'coordinator') {
        return allShifts.filter(shift => shift.worker_email === user.email);
      }
      return allShifts;
    },
    enabled: !!user
  });

  const { data: participants = [] } = useQuery({
    queryKey: ['participants'],
    queryFn: () => base44.entities.Participant.list()
  });

  const updateShiftMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Shift.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['shifts'] });
      toast.success('Shift updated');
    }
  });

  const handleShiftUpdate = (id, data) => {
    updateShiftMutation.mutate({ id, data });
  };

  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(currentWeekStart, i));
  const weekEnd = endOfWeek(currentWeekStart, { weekStartsOn: 1 });

  const getShiftsForDay = (date) => {
    return shifts.filter(shift => {
      const shiftDate = parseISO(shift.date);
      const dayMatch = isSameDay(shiftDate, date);
      const workerMatch = viewFilter === 'all' || shift.worker_email === user?.email;
      return dayMatch && workerMatch;
    });
  };

  const handleStartShift = (shift) => {
    updateShiftMutation.mutate({
      id: shift.id,
      data: {
        status: 'in_progress',
        actual_start: format(new Date(), 'HH:mm'),
        check_in_time: new Date().toISOString()
      }
    });
  };

  const handleEndShift = (shift) => {
    updateShiftMutation.mutate({
      id: shift.id,
      data: {
        status: 'completed',
        actual_end: format(new Date(), 'HH:mm'),
        check_out_time: new Date().toISOString()
      }
    });
  };

  const statusConfig = {
    scheduled: { color: 'bg-slate-100 text-slate-700', label: 'Scheduled' },
    confirmed: { color: 'bg-blue-100 text-blue-700', label: 'Confirmed' },
    in_progress: { color: 'bg-green-100 text-green-700', label: 'In Progress' },
    completed: { color: 'bg-teal-100 text-teal-700', label: 'Completed' },
    cancelled: { color: 'bg-red-100 text-red-700', label: 'Cancelled' },
    missed: { color: 'bg-amber-100 text-amber-700', label: 'Missed' }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" text="Loading shifts..." />
      </div>
    );
  }

  const handleRefresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['shifts'] });
    await queryClient.invalidateQueries({ queryKey: ['participants'] });
  };

  return (
    <PullToRefresh onRefresh={handleRefresh}>
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Roster & Shifts</h1>
            <p className="text-slate-500 mt-1">Manage your shifts and check in/out</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Select value={viewFilter} onValueChange={setViewFilter}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Shifts</SelectItem>
                <SelectItem value="mine">My Shifts</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex items-center gap-2 px-3 py-2 bg-white rounded-lg border">
              <Label htmlFor="drag-mode" className="text-sm cursor-pointer">
                Drag & Drop
              </Label>
              <Switch
                id="drag-mode"
                checked={useDragDrop}
                onCheckedChange={setUseDragDrop}
              />
            </div>
            <Link to={createPageUrl('WorkerAvailability')}>
              <Button variant="outline">
                <Calendar className="h-4 w-4 mr-2" />
                My Availability
              </Button>
            </Link>
            <Link to={createPageUrl('AddShift')}>
              <Button className="bg-teal-600 hover:bg-teal-700">
                <Plus className="h-4 w-4 mr-2" />
                New Shift
              </Button>
            </Link>
          </div>
        </div>

        {/* Week Navigation */}
        <Card className="mb-6 border-slate-200">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setCurrentWeekStart(addDays(currentWeekStart, -7))}
              >
                <ChevronLeft className="h-5 w-5" />
              </Button>
              <div className="text-center">
                <h2 className="text-lg font-semibold">
                  {format(currentWeekStart, 'd MMM')} - {format(weekEnd, 'd MMM yyyy')}
                </h2>
                <Button
                  variant="link"
                  size="sm"
                  onClick={() => setCurrentWeekStart(startOfWeek(new Date(), { weekStartsOn: 1 }))}
                  className="text-teal-600"
                >
                  Go to Today
                </Button>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setCurrentWeekStart(addDays(currentWeekStart, 7))}
              >
                <ChevronRight className="h-5 w-5" />
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Week View */}
        {useDragDrop ? (
          <DragDropCalendar
            currentWeekStart={currentWeekStart}
            shifts={shifts}
            onShiftUpdate={handleShiftUpdate}
            viewFilter={viewFilter}
            currentUser={user}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-7 gap-4">
            {weekDays.map((day) => {
              const dayShifts = getShiftsForDay(day);
              const isToday = isSameDay(day, new Date());

              return (
                <Card 
                  key={day.toISOString()} 
                  className={`border-slate-200 ${isToday ? 'ring-2 ring-teal-500' : ''}`}
                >
                  <CardHeader className={`p-3 ${isToday ? 'bg-teal-50' : 'bg-slate-50'}`}>
                    <div className="text-center">
                      <p className="text-xs text-slate-500 uppercase">
                        {format(day, 'EEE')}
                      </p>
                      <p className={`text-lg font-bold ${isToday ? 'text-teal-600' : 'text-slate-900'}`}>
                        {format(day, 'd')}
                      </p>
                    </div>
                  </CardHeader>
                  <CardContent className="p-2 min-h-[200px]">
                    {dayShifts.length === 0 ? (
                      <p className="text-xs text-slate-400 text-center py-4">No shifts</p>
                    ) : (
                      <div className="space-y-2">
                        {dayShifts.map(shift => {
                          const status = statusConfig[shift.status] || statusConfig.scheduled;
                          return (
                            <div
                              key={shift.id}
                              className="p-2 bg-white border rounded-lg hover:shadow-md transition-shadow cursor-pointer"
                              onClick={() => {
                                // Navigate to shift detail or expand
                              }}
                            >
                              <div className="flex items-center justify-between mb-1">
                                <span className="text-xs font-medium">
                                  {shift.scheduled_start} - {shift.scheduled_end}
                                </span>
                                <Badge className={`text-xs ${status.color}`}>
                                  {status.label}
                                </Badge>
                              </div>
                              <p className="text-sm font-semibold truncate">
                                {shift.participant_name}
                              </p>
                              {shift.worker_name && viewFilter === 'all' && (
                                <p className="text-xs text-slate-500 truncate">
                                  {shift.worker_name}
                                </p>
                              )}
                              
                              {/* Quick Actions */}
                              {isToday && shift.worker_email === user?.email && (
                                <div className="mt-2 flex gap-1">
                                  {shift.status === 'scheduled' && (
                                    <Button
                                      size="sm"
                                      className="h-7 text-xs flex-1 bg-green-600 hover:bg-green-700"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleStartShift(shift);
                                      }}
                                    >
                                      <Play className="h-3 w-3 mr-1" />
                                      Start
                                    </Button>
                                  )}
                                  {shift.status === 'in_progress' && (
                                    <>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        className="h-7 text-xs flex-1"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleEndShift(shift);
                                        }}
                                      >
                                        <Square className="h-3 w-3 mr-1" />
                                        End
                                      </Button>
                                      <Link to={createPageUrl(`CreateNote?shift=${shift.id}&participant=${shift.participant_id}`)}>
                                        <Button
                                          size="sm"
                                          className="h-7 text-xs bg-teal-600 hover:bg-teal-700"
                                        >
                                          <FileText className="h-3 w-3" />
                                        </Button>
                                      </Link>
                                    </>
                                  )}
                                  {shift.status === 'completed' && !shift.notes_completed && (
                                    <Link to={createPageUrl(`CreateNote?shift=${shift.id}&participant=${shift.participant_id}`)}>
                                      <Button
                                        size="sm"
                                        className="h-7 text-xs flex-1 bg-amber-600 hover:bg-amber-700"
                                      >
                                        <FileText className="h-3 w-3 mr-1" />
                                        Add Note
                                      </Button>
                                    </Link>
                                  )}
                                  {shift.status === 'completed' && shift.notes_completed && (
                                    <Link to={createPageUrl(`Notes?shift=${shift.id}`)}>
                                      <Badge className="bg-green-100 text-green-700 text-xs cursor-pointer hover:bg-green-200">
                                        <Check className="h-3 w-3 mr-1" />
                                        View Note
                                      </Badge>
                                    </Link>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Today's Shifts Summary */}
        <Card className="mt-6 border-slate-200">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Calendar className="h-5 w-5 text-teal-600" />
              Today's Summary
            </CardTitle>
          </CardHeader>
          <CardContent>
            {(() => {
              const todayShifts = shifts.filter(s => isSameDay(parseISO(s.date), new Date()));
              const myTodayShifts = todayShifts.filter(s => s.worker_email === user?.email);
              const incompleteNotes = myTodayShifts.filter(s => s.status === 'completed' && !s.notes_completed);

              return (
                <div className="grid sm:grid-cols-4 gap-4">
                  <div className="text-center p-4 bg-slate-50 rounded-lg">
                    <p className="text-2xl font-bold text-slate-900">{todayShifts.length}</p>
                    <p className="text-sm text-slate-500">Total Shifts</p>
                  </div>
                  <div className="text-center p-4 bg-blue-50 rounded-lg">
                    <p className="text-2xl font-bold text-blue-600">{myTodayShifts.length}</p>
                    <p className="text-sm text-slate-500">My Shifts</p>
                  </div>
                  <div className="text-center p-4 bg-green-50 rounded-lg">
                    <p className="text-2xl font-bold text-green-600">
                      {myTodayShifts.filter(s => s.status === 'in_progress').length}
                    </p>
                    <p className="text-sm text-slate-500">In Progress</p>
                  </div>
                  <div className="text-center p-4 bg-amber-50 rounded-lg">
                    <p className="text-2xl font-bold text-amber-600">{incompleteNotes.length}</p>
                    <p className="text-sm text-slate-500">Notes Pending</p>
                  </div>
                </div>
              );
            })()}
          </CardContent>
        </Card>
        </div>
      </div>
    </PullToRefresh>
  );
}