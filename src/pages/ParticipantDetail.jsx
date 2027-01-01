import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { 
  ArrowLeft, User, Edit2, Save, FileText, Plus, 
  Calendar, Phone, AlertCircle, Trash2 
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import GoalManager from '@/components/participants/GoalManager';
import RecentNotesList from '@/components/dashboard/RecentNotesList';
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Link } from 'react-router-dom';

export default function ParticipantDetail() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const urlParams = new URLSearchParams(window.location.search);
  const participantId = urlParams.get('id');

  const [isEditing, setIsEditing] = useState(false);
  const [editedData, setEditedData] = useState(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  const { data: participant, isLoading } = useQuery({
    queryKey: ['participant', participantId],
    queryFn: () => base44.entities.Participant.filter({ id: participantId }).then(res => res[0]),
    enabled: !!participantId
  });

  const { data: notes = [] } = useQuery({
    queryKey: ['participantNotes', participantId],
    queryFn: () => base44.entities.ProgressNote.filter({ participant_id: participantId }, '-support_date'),
    enabled: !!participantId
  });

  const updateMutation = useMutation({
    mutationFn: (data) => base44.entities.Participant.update(participantId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['participant', participantId] });
      queryClient.invalidateQueries({ queryKey: ['participants'] });
      setIsEditing(false);
      toast.success('Participant updated');
    }
  });

  const archiveMutation = useMutation({
    mutationFn: async () => {
      // Soft delete - set status to 'exited' instead of hard delete
      await base44.entities.Participant.update(participantId, { 
        status: 'exited',
        status_reason: 'Archived by user'
      });
      // Log to audit
      await base44.entities.AuditLog.create({
        action: 'participant_archived',
        entity_type: 'Participant',
        entity_id: participantId,
        user_email: user?.email,
        details: `Participant ${participant?.first_name} ${participant?.last_name} archived`
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['participants'] });
      toast.success('Participant archived');
      navigate(createPageUrl('Participants'));
    }
  });

  const { data: user } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me()
  });

  const handleEdit = () => {
    setEditedData({ ...participant });
    setIsEditing(true);
  };

  const handleSave = () => {
    updateMutation.mutate(editedData);
  };

  const handleCancel = () => {
    setEditedData(null);
    setIsEditing(false);
  };

  const handleGoalsChange = (goals) => {
    if (isEditing) {
      setEditedData(prev => ({ ...prev, goals }));
    } else {
      updateMutation.mutate({ ...participant, goals });
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" text="Loading participant..." />
      </div>
    );
  }

  if (!participant) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="h-12 w-12 mx-auto text-slate-400 mb-4" />
          <h2 className="text-xl font-semibold text-slate-900">Participant not found</h2>
          <Button onClick={() => navigate(createPageUrl('Participants'))} className="mt-4">
            Back to Participants
          </Button>
        </div>
      </div>
    );
  }

  const data = isEditing ? editedData : participant;

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex items-start justify-between mb-8">
          <div className="flex items-center gap-4">
            <Button 
              variant="ghost" 
              size="icon"
              onClick={() => navigate(createPageUrl('Participants'))}
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div className="flex items-center gap-4">
              <div className="h-16 w-16 rounded-full bg-gradient-to-br from-teal-400 to-teal-600 flex items-center justify-center text-white font-bold text-xl">
                {participant.first_name?.[0]}{participant.last_name?.[0]}
              </div>
              <div>
                <h1 className="text-2xl font-bold text-slate-900">
                  {participant.first_name} {participant.last_name}
                </h1>
                {participant.ndis_number && (
                  <p className="text-slate-500">NDIS: {participant.ndis_number}</p>
                )}
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            {isEditing ? (
              <>
                <Button variant="outline" onClick={handleCancel}>Cancel</Button>
                <Button 
                  onClick={handleSave} 
                  disabled={updateMutation.isPending}
                  className="bg-teal-600 hover:bg-teal-700"
                >
                  <Save className="h-4 w-4 mr-2" />
                  Save
                </Button>
              </>
            ) : (
              <>
                <Button variant="outline" onClick={handleEdit}>
                  <Edit2 className="h-4 w-4 mr-2" />
                  Edit
                </Button>
                <Link to={createPageUrl(`CreateNote?participant=${participantId}`)}>
                  <Button className="bg-teal-600 hover:bg-teal-700">
                    <Plus className="h-4 w-4 mr-2" />
                    New Note
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>

        <Tabs defaultValue="details" className="space-y-6">
          <TabsList className="bg-white border">
            <TabsTrigger value="details">Details</TabsTrigger>
            <TabsTrigger value="goals">Goals ({data.goals?.length || 0})</TabsTrigger>
            <TabsTrigger value="notes">Notes ({notes.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="details" className="space-y-6">
            {/* Basic Info */}
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="text-lg">Personal Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {isEditing ? (
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>First Name</Label>
                      <Input
                        value={editedData.first_name}
                        onChange={(e) => setEditedData(prev => ({ ...prev, first_name: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Last Name</Label>
                      <Input
                        value={editedData.last_name}
                        onChange={(e) => setEditedData(prev => ({ ...prev, last_name: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>NDIS Number</Label>
                      <Input
                        value={editedData.ndis_number || ''}
                        onChange={(e) => setEditedData(prev => ({ ...prev, ndis_number: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Date of Birth</Label>
                      <Input
                        type="date"
                        value={editedData.date_of_birth || ''}
                        onChange={(e) => setEditedData(prev => ({ ...prev, date_of_birth: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-2 sm:col-span-2">
                      <Label>Primary Disability</Label>
                      <Input
                        value={editedData.primary_disability || ''}
                        onChange={(e) => setEditedData(prev => ({ ...prev, primary_disability: e.target.value }))}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-6">
                    <div>
                      <p className="text-sm text-slate-500">Full Name</p>
                      <p className="font-medium">{participant.first_name} {participant.last_name}</p>
                    </div>
                    <div>
                      <p className="text-sm text-slate-500">NDIS Number</p>
                      <p className="font-medium">{participant.ndis_number || '—'}</p>
                    </div>
                    <div>
                      <p className="text-sm text-slate-500">Date of Birth</p>
                      <p className="font-medium">
                        {participant.date_of_birth 
                          ? new Date(participant.date_of_birth).toLocaleDateString('en-AU')
                          : '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-slate-500">Primary Disability</p>
                      <p className="font-medium">{participant.primary_disability || '—'}</p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Risk Profile Warning */}
            {data.risk_profile?.overall_level && data.risk_profile.overall_level !== 'low' && (
              <Card className={`border-2 ${
                data.risk_profile.overall_level === 'critical' ? 'border-red-400 bg-red-50' :
                data.risk_profile.overall_level === 'high' ? 'border-orange-400 bg-orange-50' :
                'border-amber-400 bg-amber-50'
              }`}>
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <AlertCircle className={`h-5 w-5 mt-0.5 ${
                      data.risk_profile.overall_level === 'critical' ? 'text-red-600' :
                      data.risk_profile.overall_level === 'high' ? 'text-orange-600' :
                      'text-amber-600'
                    }`} />
                    <div>
                      <p className="font-medium capitalize">{data.risk_profile.overall_level} Risk Participant</p>
                      <p className="text-sm text-slate-600 mt-1">{data.risk_profile.risk_notes || 'Review support instructions before each shift.'}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Support Categories */}
            {data.support_categories?.length > 0 && (
              <Card className="border-slate-200">
                <CardHeader>
                  <CardTitle className="text-lg">Support Categories</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {data.support_categories.map(cat => (
                      <Badge key={cat} variant="secondary" className="bg-teal-100 text-teal-700">
                        {cat}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Emergency Contact */}
            {(data.emergency_contact_name || data.emergency_contact_phone) && (
              <Card className="border-slate-200">
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Phone className="h-5 w-5 text-teal-600" />
                    Emergency Contact
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="font-medium">{data.emergency_contact_name || '—'}</p>
                  <p className="text-slate-600">{data.emergency_contact_phone || '—'}</p>
                </CardContent>
              </Card>
            )}

            {/* Notes */}
            {data.notes && (
              <Card className="border-slate-200">
                <CardHeader>
                  <CardTitle className="text-lg">Additional Notes</CardTitle>
                </CardHeader>
                <CardContent>
                  {isEditing ? (
                    <Textarea
                      value={editedData.notes || ''}
                      onChange={(e) => setEditedData(prev => ({ ...prev, notes: e.target.value }))}
                    />
                  ) : (
                    <p className="text-slate-600 whitespace-pre-wrap">{data.notes}</p>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Danger Zone */}
            <Card className="border-red-200">
              <CardHeader>
                <CardTitle className="text-lg text-red-700">Danger Zone</CardTitle>
              </CardHeader>
              <CardContent>
                <Button 
                  variant="outline" 
                  className="text-red-600 border-red-200 hover:bg-red-50"
                  onClick={() => setShowDeleteDialog(true)}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Archive Participant
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="goals">
            <GoalManager 
              goals={data.goals || []}
              onGoalsChange={handleGoalsChange}
            />
          </TabsContent>

          <TabsContent value="notes">
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h2 className="text-lg font-semibold">Progress Notes</h2>
                <Link to={createPageUrl(`CreateNote?participant=${participantId}`)}>
                  <Button className="bg-teal-600 hover:bg-teal-700">
                    <Plus className="h-4 w-4 mr-2" />
                    New Note
                  </Button>
                </Link>
              </div>
              <RecentNotesList notes={notes} />
            </div>
          </TabsContent>
        </Tabs>

        <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Archive this participant?</AlertDialogTitle>
              <AlertDialogDescription>
                This will archive the participant and their associated notes. 
                This action can be undone by an administrator.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction 
                onClick={() => archiveMutation.mutate()}
                className="bg-red-600 hover:bg-red-700"
              >
                Archive
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}