import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { Link } from 'react-router-dom';
import { 
  Clock, FileText, AlertTriangle, Target, Camera, Calendar,
  Filter, ChevronDown, User, CheckCircle, Shield
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import { format, parseISO } from 'date-fns';

export default function EvidenceTimeline() {
  const urlParams = new URLSearchParams(window.location.search);
  const participantIdParam = urlParams.get('participant');

  const [selectedParticipant, setSelectedParticipant] = useState(participantIdParam || '');
  const [typeFilter, setTypeFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const { data: participants = [] } = useQuery({
    queryKey: ['participants'],
    queryFn: () => base44.entities.Participant.list()
  });

  const { data: notes = [], isLoading: notesLoading } = useQuery({
    queryKey: ['participantNotes', selectedParticipant],
    queryFn: () => selectedParticipant 
      ? base44.entities.ProgressNote.filter({ participant_id: selectedParticipant }, '-support_date')
      : base44.entities.ProgressNote.list('-support_date', 100),
    enabled: true
  });

  const { data: incidents = [] } = useQuery({
    queryKey: ['participantIncidents', selectedParticipant],
    queryFn: () => selectedParticipant
      ? base44.entities.Incident.filter({ participant_id: selectedParticipant }, '-incident_date')
      : base44.entities.Incident.list('-incident_date', 50)
  });

  const { data: shifts = [] } = useQuery({
    queryKey: ['participantShifts', selectedParticipant],
    queryFn: () => selectedParticipant
      ? base44.entities.Shift.filter({ participant_id: selectedParticipant }, '-date')
      : []
  });

  // Combine all events into a timeline
  const buildTimeline = () => {
    const events = [];

    // Add notes
    if (typeFilter === 'all' || typeFilter === 'notes') {
      notes.forEach(note => {
        events.push({
          type: 'note',
          date: note.support_date,
          time: note.support_time_start,
          data: note,
          icon: FileText,
          color: 'bg-teal-100 text-teal-700 border-teal-200'
        });
      });
    }

    // Add incidents
    if (typeFilter === 'all' || typeFilter === 'incidents') {
      incidents.forEach(inc => {
        events.push({
          type: 'incident',
          date: inc.incident_date,
          time: inc.incident_time,
          data: inc,
          icon: AlertTriangle,
          color: inc.severity === 'high' || inc.severity === 'critical'
            ? 'bg-red-100 text-red-700 border-red-200'
            : 'bg-amber-100 text-amber-700 border-amber-200'
        });
      });
    }

    // Add shifts
    if ((typeFilter === 'all' || typeFilter === 'shifts') && selectedParticipant) {
      shifts.forEach(shift => {
        events.push({
          type: 'shift',
          date: shift.date,
          time: shift.scheduled_start,
          data: shift,
          icon: Calendar,
          color: shift.status === 'completed'
            ? 'bg-green-100 text-green-700 border-green-200'
            : 'bg-blue-100 text-blue-700 border-blue-200'
        });
      });
    }

    // Filter by date range
    let filtered = events;
    if (dateFrom) {
      filtered = filtered.filter(e => e.date >= dateFrom);
    }
    if (dateTo) {
      filtered = filtered.filter(e => e.date <= dateTo);
    }

    // Sort by date descending
    return filtered.sort((a, b) => {
      const dateA = new Date(`${a.date}T${a.time || '00:00'}`);
      const dateB = new Date(`${b.date}T${b.time || '00:00'}`);
      return dateB - dateA;
    });
  };

  const timeline = buildTimeline();

  const participant = participants.find(p => p.id === selectedParticipant);

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 flex items-center gap-2">
            <Clock className="h-7 w-7 text-teal-600" />
            Evidence Timeline
          </h1>
          <p className="text-slate-500 mt-1">Chronological view of all participant evidence</p>
        </div>

        {/* Filters */}
        <Card className="border-slate-200 mb-6">
          <CardContent className="p-4">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1">
                <Select value={selectedParticipant} onValueChange={setSelectedParticipant}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select participant" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={null}>All Participants</SelectItem>
                    {participants.map(p => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.first_name} {p.last_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="notes">Notes Only</SelectItem>
                  <SelectItem value="incidents">Incidents Only</SelectItem>
                  <SelectItem value="shifts">Shifts Only</SelectItem>
                </SelectContent>
              </Select>
              <Input 
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="w-40"
                placeholder="From"
              />
              <Input 
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-40"
                placeholder="To"
              />
            </div>
          </CardContent>
        </Card>

        {/* Participant Header */}
        {participant && (
          <Card className="border-teal-200 bg-teal-50 mb-6">
            <CardContent className="p-4">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-full bg-teal-600 flex items-center justify-center text-white font-bold">
                  {participant.first_name?.[0]}{participant.last_name?.[0]}
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    {participant.first_name} {participant.last_name}
                  </h2>
                  <p className="text-sm text-slate-600">
                    {timeline.length} events in timeline
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Timeline */}
        {notesLoading ? (
          <div className="flex justify-center py-12">
            <LoadingSpinner size="lg" text="Loading timeline..." />
          </div>
        ) : timeline.length === 0 ? (
          <Card className="border-slate-200">
            <CardContent className="py-12 text-center">
              <Clock className="h-12 w-12 mx-auto text-slate-300 mb-4" />
              <h3 className="text-lg font-medium text-slate-900">No events found</h3>
              <p className="text-slate-500 mt-1">
                {selectedParticipant ? 'No records for this participant' : 'Select a participant to view their timeline'}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="relative">
            {/* Timeline line */}
            <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-slate-200" />

            <div className="space-y-4">
              {timeline.map((event, index) => {
                const Icon = event.icon;
                
                return (
                  <div key={`${event.type}-${event.data.id}`} className="relative pl-16">
                    {/* Icon */}
                    <div className={`absolute left-3 w-7 h-7 rounded-full flex items-center justify-center border ${event.color}`}>
                      <Icon className="h-4 w-4" />
                    </div>

                    {/* Content Card */}
                    <Card className="border-slate-200 hover:border-slate-300 transition-colors">
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between mb-2">
                          <div>
                            <Badge variant="outline" className="mb-1 capitalize">
                              {event.type}
                            </Badge>
                            <p className="text-sm text-slate-500">
                              {format(new Date(event.date), 'EEEE, dd MMMM yyyy')}
                              {event.time && ` at ${event.time}`}
                            </p>
                          </div>
                          {event.type === 'note' && (
                            <Link to={createPageUrl(`NoteDetail?id=${event.data.id}`)}>
                              <Button size="sm" variant="outline">View</Button>
                            </Link>
                          )}
                          {event.type === 'incident' && (
                            <Link to={createPageUrl(`IncidentDetail?id=${event.data.id}`)}>
                              <Button size="sm" variant="outline">View</Button>
                            </Link>
                          )}
                        </div>

                        {/* Event-specific content */}
                        {event.type === 'note' && (
                          <div>
                            <p className="font-medium text-slate-900">
                              {event.data.participant_name}
                            </p>
                            <p className="text-sm text-slate-600 mt-1 line-clamp-2">
                              {event.data.activities_performed || event.data.final_note || 'Support provided'}
                            </p>
                            <div className="flex gap-2 mt-2">
                              <Badge variant="outline">{event.data.support_category}</Badge>
                              <Badge className={
                                event.data.status === 'approved' ? 'bg-green-100 text-green-700' :
                                event.data.status === 'pending_review' ? 'bg-amber-100 text-amber-700' :
                                'bg-slate-100 text-slate-700'
                              }>
                                {event.data.status}
                              </Badge>
                            </div>
                            <p className="text-xs text-slate-400 mt-2">
                              By {event.data.worker_name}
                            </p>
                          </div>
                        )}

                        {event.type === 'incident' && (
                          <div>
                            <p className="font-medium text-slate-900">
                              {event.data.category?.replace(/_/g, ' ')}
                            </p>
                            <p className="text-sm text-slate-600 mt-1 line-clamp-2">
                              {event.data.description}
                            </p>
                            <div className="flex gap-2 mt-2">
                              <Badge className={
                                event.data.severity === 'critical' ? 'bg-red-100 text-red-700' :
                                event.data.severity === 'high' ? 'bg-orange-100 text-orange-700' :
                                event.data.severity === 'medium' ? 'bg-amber-100 text-amber-700' :
                                'bg-blue-100 text-blue-700'
                              }>
                                {event.data.severity}
                              </Badge>
                              <Badge className={
                                event.data.status === 'closed' ? 'bg-green-100 text-green-700' :
                                'bg-red-100 text-red-700'
                              }>
                                {event.data.status}
                              </Badge>
                            </div>
                          </div>
                        )}

                        {event.type === 'shift' && (
                          <div>
                            <p className="font-medium text-slate-900">
                              {event.data.support_category} - {event.data.worker_name}
                            </p>
                            <p className="text-sm text-slate-600">
                              {event.data.scheduled_start} - {event.data.scheduled_end}
                            </p>
                            <Badge className={
                              event.data.status === 'completed' ? 'bg-green-100 text-green-700' :
                              'bg-blue-100 text-blue-700'
                            }>
                              {event.data.status}
                            </Badge>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Audit Notice */}
        <div className="mt-8 p-4 bg-slate-100 rounded-lg text-center">
          <p className="text-sm text-slate-600">
            <Shield className="h-4 w-4 inline mr-1" />
            This timeline is audit-ready and maintains chronological ordering for compliance review
          </p>
        </div>
      </div>
    </div>
  );
}