import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { Plus, Search, Users, Filter } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import ParticipantCard from '@/components/participants/ParticipantCard';
import PullToRefresh from '@/components/PullToRefresh';
import LoadingSpinner from '@/components/ui/LoadingSpinner';

export default function Participants() {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const { data: participants = [], isLoading } = useQuery({
    queryKey: ['participants'],
    queryFn: () => base44.entities.Participant.list('-created_date')
  });

  const { data: notes = [] } = useQuery({
    queryKey: ['allNotes'],
    queryFn: () => base44.entities.ProgressNote.list()
  });

  const getNotesCount = (participantId) => {
    return notes.filter(n => n.participant_id === participantId).length;
  };

  const filteredParticipants = participants.filter(p => {
    const matchesSearch = 
      `${p.first_name} ${p.last_name}`.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.ndis_number?.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" text="Loading participants..." />
      </div>
    );
  }

  const handleRefresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['participants'] });
    await queryClient.invalidateQueries({ queryKey: ['allNotes'] });
  };

  return (
    <PullToRefresh onRefresh={handleRefresh}>
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Participants</h1>
            <p className="text-slate-500 mt-1">
              {participants.length} participant{participants.length !== 1 ? 's' : ''} total
            </p>
          </div>
          <Link to={createPageUrl('AddParticipant')}>
            <Button className="bg-teal-600 hover:bg-teal-700 h-12 px-6">
              <Plus className="h-5 w-5 mr-2" />
              Add Participant
            </Button>
          </Link>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name or NDIS number..."
              className="pl-10 h-12"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full sm:w-40 h-12">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
              <SelectItem value="archived">Archived</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Participants List */}
        {filteredParticipants.length === 0 ? (
          <div className="text-center py-16">
            <Users className="h-16 w-16 mx-auto text-slate-300 mb-4" />
            {searchQuery || statusFilter !== 'all' ? (
              <>
                <h3 className="text-lg font-medium text-slate-900">No matching participants</h3>
                <p className="text-slate-500 mt-1">Try adjusting your search or filters</p>
              </>
            ) : (
              <>
                <h3 className="text-lg font-medium text-slate-900">No participants yet</h3>
                <p className="text-slate-500 mt-1">Add your first participant to get started</p>
                <Link to={createPageUrl('AddParticipant')}>
                  <Button className="mt-4 bg-teal-600 hover:bg-teal-700">
                    <Plus className="h-5 w-5 mr-2" />
                    Add Participant
                  </Button>
                </Link>
              </>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {filteredParticipants.map(participant => (
              <ParticipantCard 
                key={participant.id} 
                participant={participant}
                noteCount={getNotesCount(participant.id)}
              />
            ))}
          </div>
        )}
        </div>
      </div>
    </PullToRefresh>
  );
}