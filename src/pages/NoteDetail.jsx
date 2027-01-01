import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { 
  ArrowLeft, Edit2, Save, CheckCircle, Clock, 
  Calendar, User, FileText, Download, Trash2,
  AlertCircle, Mic, Camera, Type, DollarSign, Check
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import AIDisclaimer from '@/components/ui/AIDisclaimer';
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import { toast } from 'sonner';
import { format } from 'date-fns';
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
import ComplianceScoreCard from '@/components/compliance/ComplianceScoreCard';
import RoleGuard, { useRoleCheck } from '@/components/RoleGuard';

export default function NoteDetail() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const urlParams = new URLSearchParams(window.location.search);
  const noteId = urlParams.get('id');

  const [isEditing, setIsEditing] = useState(false);
  const [editedNote, setEditedNote] = useState(null);
  const [approvalConfirmed, setApprovalConfirmed] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  const { data: note, isLoading } = useQuery({
    queryKey: ['note', noteId],
    queryFn: () => base44.entities.ProgressNote.filter({ id: noteId }).then(res => res[0]),
    enabled: !!noteId
  });

  const { data: user } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me()
  });

  const { isAdmin, isCoordinator } = useRoleCheck();

  const updateMutation = useMutation({
    mutationFn: (data) => base44.entities.ProgressNote.update(noteId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['note', noteId] });
      queryClient.invalidateQueries({ queryKey: ['allNotes'] });
      setIsEditing(false);
      toast.success('Note updated');
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      // Log deletion to audit trail
      await base44.entities.AuditLog.create({
        action: 'note_deleted',
        entity_type: 'ProgressNote',
        entity_id: noteId,
        user_email: user?.email,
        user_name: user?.full_name,
        user_role: user?.role,
        details: `Note archived for participant ${note?.participant_name}`
      });
      // Soft delete - archive instead of hard delete
      return base44.entities.ProgressNote.update(noteId, { 
        status: 'archived',
        archived_at: new Date().toISOString(),
        archived_by: user?.email
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['allNotes'] });
      toast.success('Note archived');
      navigate(createPageUrl('Notes'));
    }
  });

  const createInvoiceMutation = useMutation({
    mutationFn: async () => {
      const response = await base44.functions.invoke('xeroCreateInvoice', { noteId });
      return response.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['note', noteId] });
      toast.success(`Invoice ${data.invoice_number} created in Xero`);
    },
    onError: (error) => {
      toast.error(error.message || 'Failed to create invoice');
    }
  });

  const handleCreateXeroInvoice = () => {
    if (confirm('Create a GST-free invoice in Xero for this approved note?')) {
      createInvoiceMutation.mutate();
    }
  };

  const handleEdit = () => {
    setEditedNote({ ...note });
    setIsEditing(true);
  };

  const handleSave = async (status = 'draft') => {
    // Log the edit to audit trail
    base44.entities.AuditLog.create({
      action: status === 'approved' ? 'note_approved' : 'note_edited',
      entity_type: 'ProgressNote',
      entity_id: noteId,
      user_email: user?.email,
      user_name: user?.full_name,
      user_role: user?.role,
      details: `Note ${status === 'approved' ? 'approved' : 'edited'}`,
      previous_values: { status: note.status },
      new_values: { status }
    });

    const updateData = {
      ...editedNote,
      status,
      edit_history: [
        ...(note.edit_history || []),
        {
          edited_at: new Date().toISOString(),
          edited_by: user?.email,
          changes: 'Manual edit',
          version: (note.edit_history?.length || 0) + 1
        }
      ],
      edit_locked: status === 'approved' // Lock edits after approval
    };

    if (status === 'approved') {
      updateData.approved_at = new Date().toISOString();
      updateData.approved_by = user?.email;
      updateData.approval_confirmation = true;

      // Deduct budget if note has cost info
      if (note.funding_category && note.total_cost && note.participant_id) {
        try {
          const budgets = await base44.entities.PlanBudget.filter({ 
            participant_id: note.participant_id,
            status: 'active'
          });
          
          if (budgets.length > 0) {
            const budget = budgets[0];
            const spentField = `${note.funding_category}_spent`;
            const newSpent = (budget[spentField] || 0) + note.total_cost;
            
            await base44.entities.PlanBudget.update(budget.id, {
              [spentField]: newSpent,
              claims: [
                ...(budget.claims || []),
                {
                  date: note.support_date,
                  service_type: note.support_item_number || 'Support session',
                  category: note.funding_category,
                  hours: note.total_cost / (note.hourly_rate || 50),
                  rate: note.hourly_rate || 0,
                  amount: note.total_cost,
                  shift_id: note.shift_id,
                  status: 'approved',
                  claim_reference: noteId
                }
              ]
            });
          }
        } catch (error) {
          console.error('Budget update failed:', error);
        }
      }
    }

    updateMutation.mutate(updateData);
  };

  const statusConfig = {
    draft: { color: 'bg-slate-100 text-slate-700', icon: Clock, label: 'Draft' },
    pending_review: { color: 'bg-amber-100 text-amber-700', icon: AlertCircle, label: 'Pending Review' },
    approved: { color: 'bg-green-100 text-green-700', icon: CheckCircle, label: 'Approved' }
  };

  const inputMethodIcons = {
    text: Type,
    voice: Mic,
    photo: Camera
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" text="Loading note..." />
      </div>
    );
  }

  if (!note) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="h-12 w-12 mx-auto text-slate-400 mb-4" />
          <h2 className="text-xl font-semibold text-slate-900">Note not found</h2>
          <Button onClick={() => navigate(createPageUrl('Notes'))} className="mt-4">
            Back to Notes
          </Button>
        </div>
      </div>
    );
  }

  const status = statusConfig[note.status] || statusConfig.draft;
  const StatusIcon = status.icon;
  const InputIcon = inputMethodIcons[note.input_method] || FileText;

  const sections = [
    { key: 'activities_performed', label: 'Activities Performed' },
    { key: 'participant_engagement', label: 'Participant Engagement' },
    { key: 'outcomes_goals', label: 'Outcomes & Goal Progress' },
    { key: 'observations', label: 'Observations' },
    { key: 'risks_incidents', label: 'Risks or Incidents' },
    { key: 'next_steps', label: 'Next Steps' }
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex items-start justify-between mb-8">
          <div className="flex items-center gap-4">
            <Button 
              variant="ghost" 
              size="icon"
              onClick={() => navigate(createPageUrl('Notes'))}
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-bold text-slate-900">
                  {note.participant_name || 'Progress Note'}
                </h1>
                <Badge className={`${status.color} flex items-center gap-1`}>
                  <StatusIcon className="h-3 w-3" />
                  {status.label}
                </Badge>
              </div>
              <div className="flex items-center gap-3 mt-1 text-slate-500 text-sm">
                <span className="flex items-center gap-1">
                  <Calendar className="h-4 w-4" />
                  {note.support_date 
                    ? format(new Date(note.support_date), 'dd MMMM yyyy')
                    : 'No date'}
                </span>
                {note.support_time_start && (
                  <span>{note.support_time_start} - {note.support_time_end}</span>
                )}
                <span className="flex items-center gap-1">
                  <InputIcon className="h-4 w-4" />
                  {note.input_method || 'Text'}
                </span>
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            {isEditing ? (
              <>
                <Button variant="outline" onClick={() => setIsEditing(false)}>Cancel</Button>
                <Button 
                  variant="outline"
                  onClick={() => handleSave('draft')}
                  disabled={updateMutation.isPending}
                >
                  Save Draft
                </Button>
                <Button 
                  onClick={() => handleSave('approved')}
                  disabled={!approvalConfirmed || updateMutation.isPending}
                  className="bg-teal-600 hover:bg-teal-700"
                >
                  <CheckCircle className="h-4 w-4 mr-2" />
                  Approve
                </Button>
              </>
            ) : (
              <>
                {(isAdmin() || isCoordinator()) && note.status === 'approved' && !note.xero_invoice_id && (
                  <Button
                    onClick={handleCreateXeroInvoice}
                    disabled={createInvoiceMutation.isPending}
                    className="bg-teal-600 hover:bg-teal-700"
                  >
                    <DollarSign className="h-4 w-4 mr-2" />
                    {createInvoiceMutation.isPending ? 'Creating...' : 'Create Xero Invoice'}
                  </Button>
                )}
                {note.xero_invoice_id && (
                  <Badge className="bg-green-100 text-green-700 px-3 py-1">
                    <Check className="h-4 w-4 mr-1" />
                    Synced to Xero
                  </Badge>
                )}
                {!note.edit_locked && (
                  <Button variant="outline" onClick={handleEdit}>
                    <Edit2 className="h-4 w-4 mr-2" />
                    Edit
                  </Button>
                )}
                {note.edit_locked && (
                  <Badge className="bg-slate-100 text-slate-600 px-3 py-1">
                    <CheckCircle className="h-4 w-4 mr-1" />
                    Locked (Approved)
                  </Badge>
                )}
              </>
            )}
          </div>
        </div>

        <div className="space-y-6">
          {/* AI Disclaimer */}
          {note.ai_generated_draft && (
            <AIDisclaimer variant="compact" />
          )}

          {/* Meta Info */}
          <Card className="border-slate-200">
            <CardContent className="p-5">
              <div className="grid sm:grid-cols-3 gap-6">
                <div>
                  <p className="text-sm text-slate-500">Support Category</p>
                  <p className="font-medium">{note.support_category || '—'}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-500">Support Worker</p>
                  <p className="font-medium">{note.worker_name || '—'}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-500">Created</p>
                  <p className="font-medium">
                    {note.created_date 
                      ? format(new Date(note.created_date), 'dd MMM yyyy, HH:mm')
                      : '—'}
                  </p>
                </div>
              </div>
              {note.approved_at && (
                <div className="mt-4 pt-4 border-t border-slate-100">
                  <div className="flex items-center gap-2 text-green-700">
                    <CheckCircle className="h-4 w-4" />
                    <span className="text-sm">
                      Approved by {note.approved_by} on {format(new Date(note.approved_at), 'dd MMM yyyy, HH:mm')}
                    </span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Note Content */}
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle className="text-lg">Progress Note Content</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {isEditing ? (
                <>
                  {sections.map(section => (
                    <div key={section.key} className="space-y-2">
                      <Label>{section.label}</Label>
                      <Textarea
                        value={editedNote[section.key] || ''}
                        onChange={(e) => setEditedNote(prev => ({ 
                          ...prev, 
                          [section.key]: e.target.value 
                        }))}
                        className="min-h-[80px]"
                      />
                    </div>
                  ))}

                  {/* Approval Checkbox */}
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                    <div className="flex items-start gap-3">
                      <Checkbox
                        id="approval"
                        checked={approvalConfirmed}
                        onCheckedChange={setApprovalConfirmed}
                        className="mt-0.5"
                      />
                      <div>
                        <label 
                          htmlFor="approval" 
                          className="text-sm font-medium text-amber-800 cursor-pointer"
                        >
                          I have reviewed and approved this note
                        </label>
                        <p className="text-xs text-amber-700 mt-1">
                          By checking this box, you confirm that you have reviewed this content 
                          and that the information is accurate and appropriate for use.
                        </p>
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                sections.map(section => (
                  note[section.key] && (
                    <div key={section.key}>
                      <h3 className="font-semibold text-slate-900 mb-2">{section.label}</h3>
                      <p className="text-slate-600 whitespace-pre-wrap">{note[section.key]}</p>
                    </div>
                  )
                ))
              )}
            </CardContent>
          </Card>

          {/* Original Input */}
          {note.original_input && (
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <InputIcon className="h-5 w-5 text-slate-500" />
                  Original Input
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="bg-slate-50 rounded-lg p-4">
                  <p className="text-slate-600 whitespace-pre-wrap text-sm">
                    {note.original_input}
                  </p>
                </div>
                {note.original_file_url && (
                  <a 
                    href={note.original_file_url} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 mt-3 text-teal-600 hover:text-teal-700 text-sm"
                  >
                    <Download className="h-4 w-4" />
                    View original file
                  </a>
                )}
              </CardContent>
            </Card>
          )}

          {/* Edit History */}
          {note.edit_history?.length > 0 && (
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="text-lg">Edit History</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {note.edit_history.map((edit, index) => (
                    <div key={index} className="flex items-center gap-3 text-sm">
                      <div className="h-2 w-2 rounded-full bg-slate-400" />
                      <span className="text-slate-500">
                        {format(new Date(edit.edited_at), 'dd MMM yyyy, HH:mm')}
                      </span>
                      <span className="text-slate-700">{edit.edited_by}</span>
                      <span className="text-slate-500">{edit.changes}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Danger Zone - Admin/Coordinator Only */}
          {(isAdmin() || isCoordinator()) && !note.edit_locked && (
            <Card className="border-red-200">
              <CardHeader>
                <CardTitle className="text-lg text-red-700">Danger Zone</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-slate-500 mb-3">
                  Deleting notes is logged and may be subject to audit review.
                </p>
                <Button 
                  variant="outline" 
                  className="text-red-600 border-red-200 hover:bg-red-50"
                  onClick={() => setShowDeleteDialog(true)}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Archive Note
                </Button>
              </CardContent>
            </Card>
          )}

          {note.edit_locked && (
            <Card className="border-slate-200 bg-slate-50">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 text-slate-600">
                  <CheckCircle className="h-5 w-5 text-green-600" />
                  <span className="text-sm">This note is locked after approval and cannot be deleted.</span>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete this note?</AlertDialogTitle>
              <AlertDialogDescription>
                This action cannot be undone. The note and all its data will be permanently deleted.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction 
                onClick={() => deleteMutation.mutate()}
                className="bg-red-600 hover:bg-red-700"
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}