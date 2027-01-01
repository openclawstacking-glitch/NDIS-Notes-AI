import React, { useState } from 'react';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { format, addDays, startOfWeek, isSameDay, parseISO } from 'date-fns';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Clock, User, MapPin, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';

export default function DragDropCalendar({ 
  currentWeekStart, 
  shifts, 
  onShiftUpdate, 
  viewFilter, 
  currentUser 
}) {
  const [draggedShift, setDraggedShift] = useState(null);

  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(currentWeekStart, i));

  const getShiftsForDay = (date) => {
    return shifts.filter(shift => {
      const shiftDate = parseISO(shift.date);
      const dayMatch = isSameDay(shiftDate, date);
      const workerMatch = viewFilter === 'all' || shift.worker_email === currentUser?.email;
      return dayMatch && workerMatch;
    }).sort((a, b) => a.scheduled_start.localeCompare(b.scheduled_start));
  };

  const checkConflicts = (shift, newDate) => {
    const dayShifts = getShiftsForDay(newDate);
    
    return dayShifts.some(existingShift => {
      if (existingShift.id === shift.id) return false;
      if (existingShift.worker_email !== shift.worker_email) return false;

      const start1 = existingShift.scheduled_start;
      const end1 = existingShift.scheduled_end;
      const start2 = shift.scheduled_start;
      const end2 = shift.scheduled_end;

      return (start2 >= start1 && start2 < end1) || 
             (end2 > start1 && end2 <= end1) ||
             (start2 <= start1 && end2 >= end1);
    });
  };

  const handleDragEnd = (result) => {
    if (!result.destination) {
      setDraggedShift(null);
      return;
    }

    const sourceDay = weekDays[parseInt(result.source.droppableId)];
    const destDay = weekDays[parseInt(result.destination.droppableId)];

    if (isSameDay(sourceDay, destDay)) {
      setDraggedShift(null);
      return;
    }

    const shift = shifts.find(s => s.id === result.draggableId);
    const newDate = format(destDay, 'yyyy-MM-dd');

    // Check for conflicts
    if (checkConflicts(shift, destDay)) {
      toast.error('Shift conflict detected! Worker already has a shift at this time.');
      setDraggedShift(null);
      return;
    }

    onShiftUpdate(shift.id, { date: newDate });
    setDraggedShift(null);
  };

  const handleDragStart = (result) => {
    const shift = shifts.find(s => s.id === result.draggableId);
    setDraggedShift(shift);
  };

  const statusColors = {
    scheduled: 'bg-slate-100 text-slate-700 border-slate-300',
    confirmed: 'bg-blue-100 text-blue-700 border-blue-300',
    in_progress: 'bg-green-100 text-green-700 border-green-300',
    completed: 'bg-teal-100 text-teal-700 border-teal-300',
    cancelled: 'bg-red-100 text-red-700 border-red-300'
  };

  return (
    <DragDropContext onDragEnd={handleDragEnd} onDragStart={handleDragStart}>
      <div className="grid grid-cols-1 md:grid-cols-7 gap-4">
        {weekDays.map((day, dayIndex) => {
          const dayShifts = getShiftsForDay(day);
          const isToday = isSameDay(day, new Date());

          return (
            <Card 
              key={day.toISOString()} 
              className={`border-slate-200 ${isToday ? 'ring-2 ring-teal-500' : ''}`}
            >
              <CardHeader className={`p-3 ${isToday ? 'bg-teal-50' : 'bg-slate-50'}`}>
                <div className="text-center">
                  <p className="text-xs text-slate-500 uppercase font-medium">
                    {format(day, 'EEE')}
                  </p>
                  <p className={`text-lg font-bold ${isToday ? 'text-teal-600' : 'text-slate-900'}`}>
                    {format(day, 'd')}
                  </p>
                </div>
              </CardHeader>

              <Droppable droppableId={dayIndex.toString()}>
                {(provided, snapshot) => (
                  <CardContent
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className={`p-2 min-h-[250px] transition-colors ${
                      snapshot.isDraggingOver ? 'bg-teal-50' : ''
                    }`}
                  >
                    {dayShifts.length === 0 ? (
                      <p className="text-xs text-slate-400 text-center py-8">
                        {snapshot.isDraggingOver ? 'Drop here' : 'No shifts'}
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {dayShifts.map((shift, index) => {
                          const hasConflict = draggedShift && 
                            draggedShift.id !== shift.id && 
                            checkConflicts(draggedShift, day);

                          return (
                            <Draggable 
                              key={shift.id} 
                              draggableId={shift.id} 
                              index={index}
                              isDragDisabled={shift.status !== 'scheduled'}
                            >
                              {(provided, snapshot) => (
                                <div
                                  ref={provided.innerRef}
                                  {...provided.draggableProps}
                                  {...provided.dragHandleProps}
                                  className={`p-3 bg-white border-2 rounded-lg transition-all ${
                                    statusColors[shift.status] || statusColors.scheduled
                                  } ${
                                    snapshot.isDragging ? 'shadow-lg rotate-2' : 'hover:shadow-md'
                                  } ${
                                    hasConflict ? 'ring-2 ring-red-500 opacity-50' : ''
                                  } ${
                                    shift.status === 'scheduled' ? 'cursor-move' : 'cursor-default'
                                  }`}
                                >
                                  <div className="flex items-center justify-between mb-2">
                                    <div className="flex items-center gap-1 text-xs font-semibold">
                                      <Clock className="h-3 w-3" />
                                      <span>{shift.scheduled_start}</span>
                                      <span className="text-slate-400">-</span>
                                      <span>{shift.scheduled_end}</span>
                                    </div>
                                    {hasConflict && (
                                      <AlertTriangle className="h-4 w-4 text-red-500" />
                                    )}
                                  </div>
                                  
                                  <p className="text-sm font-bold text-slate-900 mb-1 truncate">
                                    {shift.participant_name}
                                  </p>
                                  
                                  {shift.worker_name && viewFilter === 'all' && (
                                    <div className="flex items-center gap-1 text-xs text-slate-600 mb-1">
                                      <User className="h-3 w-3" />
                                      <span className="truncate">{shift.worker_name}</span>
                                    </div>
                                  )}
                                  
                                  {shift.location && (
                                    <div className="flex items-center gap-1 text-xs text-slate-500">
                                      <MapPin className="h-3 w-3" />
                                      <span className="truncate">{shift.location}</span>
                                    </div>
                                  )}
                                  
                                  <Badge className={`mt-2 text-xs ${statusColors[shift.status]}`}>
                                    {shift.status.replace('_', ' ')}
                                  </Badge>
                                </div>
                              )}
                            </Draggable>
                          );
                        })}
                      </div>
                    )}
                    {provided.placeholder}
                  </CardContent>
                )}
              </Droppable>
            </Card>
          );
        })}
      </div>
    </DragDropContext>
  );
}