import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { 
  Plus, Search, FileText, Filter, Calendar,
  ChevronRight, CheckCircle, Clock, AlertCircle, Download
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import PullToRefresh from '@/components/PullToRefresh';
import { format } from 'date-fns';

export default function Notes() {
  const queryClient = useQueryClient();
  const urlParams = new URLSearchParams(window.location.search);
  const initialStatus = urlParams.get('status') || 'all';

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [dateFilter, setDateFilter] = useState('all');

  const { data: user } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me()
  });

  const { data: notes = [], isLoading } = useQuery({
    queryKey: ['allNotes'],
    queryFn: async () => {
      const allNotes = await base44.entities.ProgressNote.list('-support_date');
      // Non-admin users only see their own notes
      if (user && user.role !== 'admin' && user.user_role !== 'admin' && user.user_role !== 'coordinator') {
        return allNotes.filter(note => note.worker_email === user.email);
      }
      return allNotes;
    },
    enabled: !!user
  });

  const statusConfig = {
    draft: { color: 'bg-slate-100 text-slate-700', icon: Clock, label: 'Draft' },
    pending_review: { color: 'bg-amber-100 text-amber-700', icon: AlertCircle, label: 'Pending' },
    approved: { color: 'bg-green-100 text-green-700', icon: CheckCircle, label: 'Approved' },
    archived: { color: 'bg-slate-100 text-slate-500', icon: FileText, label: 'Archived' }
  };

  const getDateRange = () => {
    const now = new Date();
    switch (dateFilter) {
      case 'today':
        return { start: new Date(now.setHours(0,0,0,0)), end: new Date() };
      case 'week':
        const weekStart = new Date(now);
        weekStart.setDate(now.getDate() - 7);
        return { start: weekStart, end: new Date() };
      case 'month':
        const monthStart = new Date(now);
        monthStart.setMonth(now.getMonth() - 1);
        return { start: monthStart, end: new Date() };
      default:
        return null;
    }
  };

  const filteredNotes = notes.filter(note => {
    const matchesSearch = 
      note.participant_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      note.support_category?.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesStatus = statusFilter === 'all' || note.status === statusFilter;
    
    const dateRange = getDateRange();
    let matchesDate = true;
    if (dateRange && note.support_date) {
      const noteDate = new Date(note.support_date);
      matchesDate = noteDate >= dateRange.start && noteDate <= dateRange.end;
    }
    
    return matchesSearch && matchesStatus && matchesDate;
  });

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" text="Loading notes..." />
      </div>
    );
  }

  const handleRefresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['allNotes'] });
    await queryClient.invalidateQueries({ queryKey: ['currentUser'] });
  };

  return (
    <PullToRefresh onRefresh={handleRefresh}>
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Progress Notes</h1>
            <p className="text-slate-500 mt-1">
              {notes.length} note{notes.length !== 1 ? 's' : ''} total
            </p>
          </div>
          <div className="flex gap-3">
            <Link to={createPageUrl('Reports')}>
              <Button variant="outline" className="h-12">
                <Download className="h-5 w-5 mr-2" />
                Export
              </Button>
            </Link>
            <Link to={createPageUrl('CreateNote')}>
              <Button className="bg-teal-600 hover:bg-teal-700 h-12 px-6">
                <Plus className="h-5 w-5 mr-2" />
                New Note
              </Button>
            </Link>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by participant or category..."
              className="pl-10 h-12"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full sm:w-40 h-12">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="pending_review">Pending Review</SelectItem>
              <SelectItem value="approved">Approved</SelectItem>
            </SelectContent>
          </Select>
          <Select value={dateFilter} onValueChange={setDateFilter}>
            <SelectTrigger className="w-full sm:w-40 h-12">
              <SelectValue placeholder="Date" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Time</SelectItem>
              <SelectItem value="today">Today</SelectItem>
              <SelectItem value="week">This Week</SelectItem>
              <SelectItem value="month">This Month</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Notes List */}
        {filteredNotes.length === 0 ? (
          <div className="text-center py-16">
            <FileText className="h-16 w-16 mx-auto text-slate-300 mb-4" />
            {searchQuery || statusFilter !== 'all' || dateFilter !== 'all' ? (
              <>
                <h3 className="text-lg font-medium text-slate-900">No matching notes</h3>
                <p className="text-slate-500 mt-1">Try adjusting your search or filters</p>
              </>
            ) : (
              <>
                <h3 className="text-lg font-medium text-slate-900">No notes yet</h3>
                <p className="text-slate-500 mt-1">Create your first progress note to get started</p>
                <Link to={createPageUrl('CreateNote')}>
                  <Button className="mt-4 bg-teal-600 hover:bg-teal-700">
                    <Plus className="h-5 w-5 mr-2" />
                    Create Note
                  </Button>
                </Link>
              </>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredNotes.map(note => {
              const status = statusConfig[note.status] || statusConfig.draft;
              const StatusIcon = status.icon;
              
              return (
                <Link key={note.id} to={createPageUrl(`NoteDetail?id=${note.id}`)}>
                  <Card className="hover:shadow-md hover:border-teal-200 transition-all cursor-pointer">
                    <CardContent className="p-5">
                      <div className="flex items-start justify-between">
                        <div className="flex items-start gap-4">
                          <div className="h-12 w-12 rounded-lg bg-slate-100 flex items-center justify-center flex-shrink-0">
                            <FileText className="h-6 w-6 text-slate-500" />
                          </div>
                          <div>
                            <h3 className="font-semibold text-slate-900">
                              {note.participant_name || 'Unknown Participant'}
                            </h3>
                            <div className="flex flex-wrap items-center gap-3 mt-2 text-sm text-slate-500">
                              <span className="flex items-center gap-1">
                                <Calendar className="h-4 w-4" />
                                {note.support_date 
                                  ? format(new Date(note.support_date), 'dd MMM yyyy')
                                  : 'No date'}
                              </span>
                              {note.support_time_start && (
                                <span>
                                  {note.support_time_start} - {note.support_time_end}
                                </span>
                              )}
                              {note.support_category && (
                                <Badge variant="outline">{note.support_category}</Badge>
                              )}
                            </div>
                            {note.activities_performed && (
                              <p className="text-sm text-slate-600 mt-2 line-clamp-2">
                                {note.activities_performed}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <Badge className={`${status.color} flex items-center gap-1`}>
                            <StatusIcon className="h-3 w-3" />
                            {status.label}
                          </Badge>
                          <ChevronRight className="h-5 w-5 text-slate-400" />
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
        </div>
      </div>
    </PullToRefresh>
  );
}