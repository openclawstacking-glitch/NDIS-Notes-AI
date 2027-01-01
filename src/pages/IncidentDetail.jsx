import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { 
  ArrowLeft, AlertTriangle, CheckCircle, Clock, Edit2, Save,
  User, Calendar, MapPin, FileWarning, Plus, X
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import { toast } from 'sonner';
import { format } from 'date-fns';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export default function IncidentDetail() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const urlParams = new URLSearchParams(window.location.search);
  const incidentId = urlParams.get('id');

  const [showActionDialog, setShowActionDialog] = useState(false);
  const [newAction, setNewAction] = useState({ action: '', assigned_to: '', due_date: '' });

  const { data: incident, isLoading } = useQuery({
    queryKey: ['incident', incidentId],
    queryFn: () => base44.entities.Incident.filter({ id: incidentId }).then(res => res[0]),
    enabled: !!incidentId
  });

  const { data: user } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me()
  });

  const updateMutation = useMutation({
    mutationFn: (data) => base44.entities.Incident.update(incidentId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['incident', incidentId] });
      queryClient.invalidateQueries({ queryKey: ['incidents'] });
      toast.success('Incident updated');
    }
  });

  const handleStatusChange = async (newStatus) => {
    const updateData = { status: newStatus };
    if (newStatus === 'closed') {
      updateData.closed_by = user?.email;
      updateData.closed_at = new Date().toISOString();
    }
    if (newStatus === 'under_review') {
      updateData.reviewed_by = user?.email;
      updateData.reviewed_at = new Date().toISOString();
    }
    
    // Log to audit trail
    await base44.entities.AuditLog.create({
      action: newStatus === 'closed' ? 'incident_closed' : 'incident_updated',
      entity_type: 'Incident',
      entity_id: incidentId,
      user_email: user?.email,
      user_name: user?.full_name,
      details: `Incident status changed to ${newStatus}`,
      previous_values: { status: incident.status },
      new_values: { status: newStatus }
    });
    
    updateMutation.mutate(updateData);
  };

  const handleAddAction = () => {
    if (!newAction.action) return;
    
    const actions = [...(incident.follow_up_actions || []), {
      ...newAction,
      completed: false
    }];
    updateMutation.mutate({ follow_up_actions: actions });
    setNewAction({ action: '', assigned_to: '', due_date: '' });
    setShowActionDialog(false);
  };

  const handleToggleAction = (index) => {
    const actions = [...(incident.follow_up_actions || [])];
    actions[index].completed = !actions[index].completed;
    if (actions[index].completed) {
      actions[index].completed_date = format(new Date(), 'yyyy-MM-dd');
    }
    updateMutation.mutate({ follow_up_actions: actions });
  };

  const severityConfig = {
    low: { color: 'bg-blue-100 text-blue-700', label: 'Low' },
    medium: { color: 'bg-amber-100 text-amber-700', label: 'Medium' },
    high: { color: 'bg-orange-100 text-orange-700', label: 'High' },
    critical: { color: 'bg-red-100 text-red-700', label: 'Critical' }
  };

  const statusConfig = {
    open: { color: 'bg-red-100 text-red-700', label: 'Open' },
    under_review: { color: 'bg-amber-100 text-amber-700', label: 'Under Review' },
    pending_action: { color: 'bg-blue-100 text-blue-700', label: 'Pending Action' },
    closed: { color: 'bg-green-100 text-green-700', label: 'Closed' },
    reported_to_commission: { color: 'bg-purple-100 text-purple-700', label: 'Reported to Commission' }
  };

  const categoryLabels = {
    injury_participant: 'Participant Injury',
    injury_worker: 'Worker Injury',
    behaviour_of_concern: 'Behaviour of Concern',
    medication_error: 'Medication Error',
    safeguarding: 'Safeguarding',
    abuse_neglect_allegation: 'Abuse/Neglect Allegation',
    restrictive_practice: 'Restrictive Practice',
    fall: 'Fall',
    health_emergency: 'Health Emergency',
    other: 'Other'
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" text="Loading incident..." />
      </div>
    );
  }

  if (!incident) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <AlertTriangle className="h-12 w-12 mx-auto text-slate-400 mb-4" />
          <h2 className="text-xl font-semibold text-slate-900">Incident not found</h2>
          <Button onClick={() => navigate(createPageUrl('Incidents'))} className="mt-4">
            Back to Incidents
          </Button>
        </div>
      </div>
    );
  }

  const severity = severityConfig[incident.severity] || severityConfig.medium;
  const status = statusConfig[incident.status] || statusConfig.open;
  const isCoordinator = user?.user_role === 'coordinator' || user?.user_role === 'provider_admin' || user?.role === 'admin';

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex items-start justify-between mb-6">
          <div className="flex items-center gap-4">
            <Button 
              variant="ghost" 
              size="icon"
              onClick={() => navigate(createPageUrl('Incidents'))}
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-bold text-slate-900">
                  {incident.incident_number || 'Incident Report'}
                </h1>
                <Badge className={severity.color}>{severity.label}</Badge>
                <Badge className={status.color}>{status.label}</Badge>
              </div>
              <p className="text-slate-500 mt-1">
                {categoryLabels[incident.category] || incident.category}
              </p>
            </div>
          </div>
          {incident.is_reportable && (
            <Badge className="bg-purple-100 text-purple-700 flex items-center gap-1">
              <FileWarning className="h-3 w-3" />
              NDIS Reportable
            </Badge>
          )}
        </div>

        {/* Reportable Warning */}
        {incident.is_reportable && incident.status !== 'reported_to_commission' && (
          <Card className="mb-6 border-purple-200 bg-purple-50">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <FileWarning className="h-5 w-5 text-purple-600 mt-0.5" />
                <div>
                  <p className="font-medium text-purple-800">This incident must be reported to NDIS Commission</p>
                  <p className="text-sm text-purple-700 mt-1">
                    Reportable incidents must be notified within 24 hours (immediate notification) or 5 business days.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="space-y-6">
          {/* Quick Info */}
          <Card className="border-slate-200">
            <CardContent className="p-5">
              <div className="grid sm:grid-cols-4 gap-4">
                <div>
                  <p className="text-sm text-slate-500">Participant</p>
                  <p className="font-medium">{incident.participant_name || '—'}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-500">Date & Time</p>
                  <p className="font-medium">
                    {incident.incident_date && format(new Date(incident.incident_date), 'dd MMM yyyy')}
                    {incident.incident_time && ` at ${incident.incident_time}`}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-slate-500">Location</p>
                  <p className="font-medium">{incident.location || '—'}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-500">Reported By</p>
                  <p className="font-medium">{incident.reported_by_name || incident.reported_by_email}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Description */}
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle>What Happened</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label className="text-slate-500">Description</Label>
                <p className="mt-1 whitespace-pre-wrap">{incident.description}</p>
              </div>
              {incident.immediate_actions_taken && (
                <div>
                  <Label className="text-slate-500">Immediate Actions Taken</Label>
                  <p className="mt-1 whitespace-pre-wrap">{incident.immediate_actions_taken}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Injuries & Medical */}
          {(incident.injuries_sustained || incident.medical_attention_required || incident.emergency_services_called) && (
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle>Injuries & Medical Response</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {incident.injuries_sustained && (
                  <div>
                    <Label className="text-slate-500">Injuries</Label>
                    <p className="mt-1">{incident.injuries_sustained}</p>
                  </div>
                )}
                {incident.medical_attention_required && (
                  <div className="p-3 bg-amber-50 rounded-lg">
                    <p className="font-medium text-amber-800">Medical Attention Required</p>
                    {incident.medical_details && (
                      <p className="text-sm text-amber-700 mt-1">{incident.medical_details}</p>
                    )}
                  </div>
                )}
                {incident.emergency_services_called && (
                  <div className="p-3 bg-red-50 rounded-lg">
                    <p className="font-medium text-red-800">Emergency Services Called</p>
                    {incident.emergency_services_details && (
                      <p className="text-sm text-red-700 mt-1">{incident.emergency_services_details}</p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Follow-up Actions */}
          <Card className="border-slate-200">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Follow-up Actions</CardTitle>
              {isCoordinator && (
                <Button 
                  size="sm" 
                  variant="outline"
                  onClick={() => setShowActionDialog(true)}
                >
                  <Plus className="h-4 w-4 mr-1" />
                  Add Action
                </Button>
              )}
            </CardHeader>
            <CardContent>
              {(!incident.follow_up_actions || incident.follow_up_actions.length === 0) ? (
                <p className="text-sm text-slate-500 text-center py-4">No follow-up actions recorded</p>
              ) : (
                <div className="space-y-3">
                  {incident.follow_up_actions.map((action, index) => (
                    <div 
                      key={index} 
                      className={`p-3 rounded-lg border ${action.completed ? 'bg-green-50 border-green-200' : 'bg-slate-50 border-slate-200'}`}
                    >
                      <div className="flex items-start gap-3">
                        <Checkbox
                          checked={action.completed}
                          onCheckedChange={() => handleToggleAction(index)}
                          disabled={!isCoordinator}
                        />
                        <div className="flex-1">
                          <p className={action.completed ? 'line-through text-slate-500' : ''}>
                            {action.action}
                          </p>
                          <div className="flex gap-4 mt-1 text-sm text-slate-500">
                            {action.assigned_to && <span>Assigned: {action.assigned_to}</span>}
                            {action.due_date && <span>Due: {format(new Date(action.due_date), 'dd MMM')}</span>}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Status Actions */}
          {isCoordinator && incident.status !== 'closed' && (
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle>Update Status</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-3">
                  {incident.status === 'open' && (
                    <Button 
                      variant="outline"
                      onClick={() => handleStatusChange('under_review')}
                    >
                      <Clock className="h-4 w-4 mr-2" />
                      Mark Under Review
                    </Button>
                  )}
                  {incident.status === 'under_review' && (
                    <Button 
                      variant="outline"
                      onClick={() => handleStatusChange('pending_action')}
                    >
                      Pending Action
                    </Button>
                  )}
                  {incident.is_reportable && incident.status !== 'reported_to_commission' && (
                    <Button 
                      variant="outline"
                      className="text-purple-600 border-purple-200"
                      onClick={() => handleStatusChange('reported_to_commission')}
                    >
                      <FileWarning className="h-4 w-4 mr-2" />
                      Mark as Reported to Commission
                    </Button>
                  )}
                  {/* Only allow closure if high/critical incidents have follow-up actions completed */}
                  {((incident.severity === 'high' || incident.severity === 'critical') && 
                    incident.follow_up_actions?.some(a => !a.completed)) ? (
                    <Button 
                      className="bg-slate-400 cursor-not-allowed"
                      disabled
                    >
                      <CheckCircle className="h-4 w-4 mr-2" />
                      Complete Actions to Close
                    </Button>
                  ) : (
                    <Button 
                      className="bg-green-600 hover:bg-green-700"
                      onClick={() => handleStatusChange('closed')}
                    >
                      <CheckCircle className="h-4 w-4 mr-2" />
                      Close Incident
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Closure Info */}
          {incident.status === 'closed' && (
            <Card className="border-green-200 bg-green-50">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <CheckCircle className="h-5 w-5 text-green-600" />
                  <div>
                    <p className="font-medium text-green-800">Incident Closed</p>
                    <p className="text-sm text-green-700">
                      Closed by {incident.closed_by} on {incident.closed_at && format(new Date(incident.closed_at), 'dd MMM yyyy HH:mm')}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Add Action Dialog */}
        <Dialog open={showActionDialog} onOpenChange={setShowActionDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Follow-up Action</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Action Required</Label>
                <Textarea
                  value={newAction.action}
                  onChange={(e) => setNewAction(prev => ({ ...prev, action: e.target.value }))}
                  placeholder="Describe the action required..."
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Assigned To</Label>
                  <Input
                    value={newAction.assigned_to}
                    onChange={(e) => setNewAction(prev => ({ ...prev, assigned_to: e.target.value }))}
                    placeholder="Name or email"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Due Date</Label>
                  <Input
                    type="date"
                    value={newAction.due_date}
                    onChange={(e) => setNewAction(prev => ({ ...prev, due_date: e.target.value }))}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3">
                <Button variant="outline" onClick={() => setShowActionDialog(false)}>Cancel</Button>
                <Button onClick={handleAddAction} className="bg-teal-600 hover:bg-teal-700">Add Action</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}