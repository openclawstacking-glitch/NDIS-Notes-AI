import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { 
  ArrowLeft, User, Mail, Phone, Shield, Calendar, Edit2, Save,
  CheckCircle, AlertCircle, Clock, FileText, Plus
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import { toast } from 'sonner';
import { format, differenceInDays } from 'date-fns';

export default function WorkerDetail() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const urlParams = new URLSearchParams(window.location.search);
  const workerId = urlParams.get('id');

  const [isEditing, setIsEditing] = useState(false);
  const [editedWorker, setEditedWorker] = useState(null);

  const { data: worker, isLoading } = useQuery({
    queryKey: ['worker', workerId],
    queryFn: () => base44.entities.Worker.filter({ id: workerId }).then(res => res[0]),
    enabled: !!workerId
  });

  const { data: shifts = [] } = useQuery({
    queryKey: ['workerShifts', worker?.user_email],
    queryFn: () => base44.entities.Shift.filter({ worker_email: worker?.user_email }, '-date', 20),
    enabled: !!worker?.user_email
  });

  const { data: notes = [] } = useQuery({
    queryKey: ['workerNotes', worker?.user_email],
    queryFn: () => base44.entities.ProgressNote.filter({ worker_email: worker?.user_email }, '-created_date', 20),
    enabled: !!worker?.user_email
  });

  const updateMutation = useMutation({
    mutationFn: (data) => base44.entities.Worker.update(workerId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['worker', workerId] });
      queryClient.invalidateQueries({ queryKey: ['workers'] });
      setIsEditing(false);
      toast.success('Worker updated');
    }
  });

  const handleEdit = () => {
    setEditedWorker({ ...worker });
    setIsEditing(true);
  };

  const handleSave = () => {
    updateMutation.mutate(editedWorker);
  };

  const roleLabels = {
    support_worker: 'Support Worker',
    team_leader: 'Team Leader',
    coordinator: 'Coordinator',
    provider_admin: 'Provider Admin'
  };

  const docTypeLabels = {
    wwcc: 'Working With Children Check',
    police_check: 'Police Check',
    ndis_screening: 'NDIS Worker Screening',
    first_aid: 'First Aid',
    cpr: 'CPR',
    manual_handling: 'Manual Handling',
    medication_competency: 'Medication Competency'
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" text="Loading worker..." />
      </div>
    );
  }

  if (!worker) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <User className="h-12 w-12 mx-auto text-slate-400 mb-4" />
          <h2 className="text-xl font-semibold">Worker not found</h2>
          <Button onClick={() => navigate(createPageUrl('Workers'))} className="mt-4">
            Back to Workers
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex items-start justify-between mb-6">
          <div className="flex items-center gap-4">
            <Button 
              variant="ghost" 
              size="icon"
              onClick={() => navigate(createPageUrl('Workers'))}
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div className="flex items-center gap-4">
              <div className="h-16 w-16 rounded-full bg-gradient-to-br from-teal-400 to-teal-600 flex items-center justify-center text-white font-bold text-xl">
                {worker.first_name?.[0]}{worker.last_name?.[0]}
              </div>
              <div>
                <h1 className="text-2xl font-bold text-slate-900">
                  {worker.first_name} {worker.last_name}
                </h1>
                <div className="flex items-center gap-2 mt-1">
                  <Badge className="bg-teal-100 text-teal-700">
                    {roleLabels[worker.role] || 'Support Worker'}
                  </Badge>
                  <Badge className={
                    worker.status === 'active' ? 'bg-green-100 text-green-700' :
                    worker.status === 'on_leave' ? 'bg-amber-100 text-amber-700' :
                    'bg-slate-100 text-slate-700'
                  }>
                    {worker.status}
                  </Badge>
                </div>
              </div>
            </div>
          </div>
          {!isEditing && (
            <Button variant="outline" onClick={handleEdit}>
              <Edit2 className="h-4 w-4 mr-2" />
              Edit
            </Button>
          )}
        </div>

        <Tabs defaultValue="details" className="space-y-6">
          <TabsList className="bg-white border">
            <TabsTrigger value="details">Details</TabsTrigger>
            <TabsTrigger value="compliance">Compliance</TabsTrigger>
            <TabsTrigger value="activity">Activity</TabsTrigger>
          </TabsList>

          {/* Details Tab */}
          <TabsContent value="details" className="space-y-6">
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="text-lg">Contact Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {isEditing ? (
                  <>
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>First Name</Label>
                        <Input
                          value={editedWorker.first_name || ''}
                          onChange={(e) => setEditedWorker(prev => ({ ...prev, first_name: e.target.value }))}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Last Name</Label>
                        <Input
                          value={editedWorker.last_name || ''}
                          onChange={(e) => setEditedWorker(prev => ({ ...prev, last_name: e.target.value }))}
                        />
                      </div>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Phone</Label>
                        <Input
                          value={editedWorker.phone || ''}
                          onChange={(e) => setEditedWorker(prev => ({ ...prev, phone: e.target.value }))}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Role</Label>
                        <Select 
                          value={editedWorker.role || 'support_worker'}
                          onValueChange={(v) => setEditedWorker(prev => ({ ...prev, role: v }))}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="support_worker">Support Worker</SelectItem>
                            <SelectItem value="team_leader">Team Leader</SelectItem>
                            <SelectItem value="coordinator">Coordinator</SelectItem>
                            <SelectItem value="provider_admin">Provider Admin</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Address</Label>
                      <Input
                        value={editedWorker.address || ''}
                        onChange={(e) => setEditedWorker(prev => ({ ...prev, address: e.target.value }))}
                      />
                    </div>
                    <div className="flex gap-3">
                      <Button variant="outline" onClick={() => setIsEditing(false)}>Cancel</Button>
                      <Button onClick={handleSave} className="bg-teal-600 hover:bg-teal-700">
                        <Save className="h-4 w-4 mr-2" />
                        Save Changes
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                      <Mail className="h-5 w-5 text-slate-400" />
                      <div>
                        <p className="text-xs text-slate-500">Email</p>
                        <p className="font-medium">{worker.user_email || '—'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                      <Phone className="h-5 w-5 text-slate-400" />
                      <div>
                        <p className="text-xs text-slate-500">Phone</p>
                        <p className="font-medium">{worker.phone || '—'}</p>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Skills */}
            {worker.skills?.length > 0 && (
              <Card className="border-slate-200">
                <CardHeader>
                  <CardTitle className="text-lg">Skills & Languages</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {worker.skills.map((skill, i) => (
                      <Badge key={i} variant="outline">{skill}</Badge>
                    ))}
                  </div>
                  {worker.languages?.length > 0 && (
                    <div className="mt-4">
                      <p className="text-sm text-slate-500 mb-2">Languages</p>
                      <div className="flex flex-wrap gap-2">
                        {worker.languages.map((lang, i) => (
                          <Badge key={i} className="bg-blue-100 text-blue-700">{lang}</Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Compliance Tab */}
          <TabsContent value="compliance">
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Shield className="h-5 w-5 text-teal-600" />
                  Compliance Documents
                </CardTitle>
              </CardHeader>
              <CardContent>
                {(!worker.compliance_documents || worker.compliance_documents.length === 0) ? (
                  <p className="text-center text-slate-500 py-6">No compliance documents on file</p>
                ) : (
                  <div className="space-y-3">
                    {worker.compliance_documents.map((doc, index) => {
                      const daysUntil = doc.expiry_date ? differenceInDays(new Date(doc.expiry_date), new Date()) : null;
                      const isExpired = daysUntil !== null && daysUntil < 0;
                      const isExpiring = daysUntil !== null && daysUntil >= 0 && daysUntil <= 30;
                      
                      return (
                        <div 
                          key={index}
                          className={`p-4 rounded-lg border ${
                            isExpired ? 'border-red-200 bg-red-50' :
                            isExpiring ? 'border-amber-200 bg-amber-50' :
                            'border-green-200 bg-green-50'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-medium">{docTypeLabels[doc.type] || doc.type}</p>
                              <p className="text-sm text-slate-500">#{doc.document_number}</p>
                            </div>
                            <div className="text-right">
                              <Badge className={
                                isExpired ? 'bg-red-100 text-red-700' :
                                isExpiring ? 'bg-amber-100 text-amber-700' :
                                'bg-green-100 text-green-700'
                              }>
                                {isExpired ? 'Expired' : isExpiring ? 'Expiring Soon' : 'Valid'}
                              </Badge>
                              {doc.expiry_date && (
                                <p className="text-xs text-slate-500 mt-1">
                                  Expires: {format(new Date(doc.expiry_date), 'dd MMM yyyy')}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Activity Tab */}
          <TabsContent value="activity" className="space-y-6">
            <div className="grid sm:grid-cols-3 gap-4">
              <Card className="border-slate-200">
                <CardContent className="p-5 text-center">
                  <p className="text-3xl font-bold text-teal-600">{shifts.length}</p>
                  <p className="text-sm text-slate-500">Recent Shifts</p>
                </CardContent>
              </Card>
              <Card className="border-slate-200">
                <CardContent className="p-5 text-center">
                  <p className="text-3xl font-bold text-blue-600">{notes.length}</p>
                  <p className="text-sm text-slate-500">Notes Written</p>
                </CardContent>
              </Card>
              <Card className="border-slate-200">
                <CardContent className="p-5 text-center">
                  <p className="text-3xl font-bold text-green-600">
                    {notes.filter(n => n.status === 'approved').length}
                  </p>
                  <p className="text-sm text-slate-500">Approved Notes</p>
                </CardContent>
              </Card>
            </div>

            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="text-lg">Recent Shifts</CardTitle>
              </CardHeader>
              <CardContent>
                {shifts.length === 0 ? (
                  <p className="text-center text-slate-500 py-4">No shifts found</p>
                ) : (
                  <div className="space-y-2">
                    {shifts.slice(0, 5).map(shift => (
                      <div key={shift.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                        <div>
                          <p className="font-medium">{shift.participant_name}</p>
                          <p className="text-sm text-slate-500">
                            {format(new Date(shift.date), 'dd MMM yyyy')} • {shift.scheduled_start} - {shift.scheduled_end}
                          </p>
                        </div>
                        <Badge className={
                          shift.status === 'completed' ? 'bg-green-100 text-green-700' :
                          shift.status === 'in_progress' ? 'bg-blue-100 text-blue-700' :
                          'bg-slate-100 text-slate-700'
                        }>
                          {shift.status}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}