import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { 
  ArrowLeft, AlertTriangle, Upload, Camera, Save, Send
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import { toast } from 'sonner';
import { format } from 'date-fns';

const INCIDENT_CATEGORIES = [
  { value: 'injury_participant', label: 'Injury - Participant' },
  { value: 'injury_worker', label: 'Injury - Worker' },
  { value: 'injury_other', label: 'Injury - Other Person' },
  { value: 'fall', label: 'Fall' },
  { value: 'behaviour_of_concern', label: 'Behaviour of Concern' },
  { value: 'medication_error', label: 'Medication Error' },
  { value: 'medication_refusal', label: 'Medication Refusal' },
  { value: 'safeguarding', label: 'Safeguarding Concern' },
  { value: 'abuse_neglect_allegation', label: 'Abuse/Neglect Allegation' },
  { value: 'restrictive_practice', label: 'Restrictive Practice Used' },
  { value: 'property_damage', label: 'Property Damage' },
  { value: 'theft', label: 'Theft' },
  { value: 'missing_person', label: 'Missing Person' },
  { value: 'vehicle_incident', label: 'Vehicle Incident' },
  { value: 'near_miss', label: 'Near Miss' },
  { value: 'health_emergency', label: 'Health Emergency' },
  { value: 'death', label: 'Death' },
  { value: 'other', label: 'Other' }
];

const REPORTABLE_CATEGORIES = [
  'death', 'abuse_neglect_allegation', 'safeguarding', 'restrictive_practice'
];

export default function ReportIncident() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const urlParams = new URLSearchParams(window.location.search);
  const shiftId = urlParams.get('shift');
  const preselectedParticipant = urlParams.get('participant');

  const { data: user } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me()
  });

  const { data: participants = [] } = useQuery({
    queryKey: ['participants'],
    queryFn: () => base44.entities.Participant.filter({ status: 'active' })
  });

  const [formData, setFormData] = useState({
    participant_id: preselectedParticipant || '',
    shift_id: shiftId || '',
    incident_date: format(new Date(), 'yyyy-MM-dd'),
    incident_time: format(new Date(), 'HH:mm'),
    location: '',
    category: '',
    severity: '',
    description: '',
    immediate_actions_taken: '',
    injuries_sustained: '',
    medical_attention_required: false,
    medical_details: '',
    emergency_services_called: false,
    emergency_services_details: '',
    family_notified: false,
    family_notification_details: '',
    witnesses: [],
    photos: []
  });

  const [newWitness, setNewWitness] = useState({ name: '', contact: '' });
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const createMutation = useMutation({
    mutationFn: async (data) => {
      // Create incident
      const incident = await base44.entities.Incident.create(data);

      // Send notifications to admins
      try {
        await base44.functions.invoke('notifyIncident', { incidentId: incident.id });
      } catch (error) {
        console.error('Failed to send notifications:', error);
        // Don't fail the whole operation if notifications fail
      }

      // Log incident creation to audit trail
      await base44.entities.AuditLog.create({
        action: 'incident_created',
        entity_type: 'Incident',
        entity_id: incident.id,
        user_email: user?.email,
        user_name: user?.full_name,
        user_role: user?.role,
        details: `Incident reported: ${data.category} - ${data.severity} severity`,
        new_values: { 
          category: data.category, 
          severity: data.severity,
          is_reportable: data.is_reportable
        }
      });

      return incident;
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['incidents'] });
      toast.success('Incident reported and administrators notified');
      navigate(createPageUrl(`IncidentDetail?id=${result.id}`));
    }
  });

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleAddWitness = () => {
    if (newWitness.name) {
      setFormData(prev => ({
        ...prev,
        witnesses: [...prev.witnesses, { ...newWitness }]
      }));
      setNewWitness({ name: '', contact: '' });
    }
  };

  const handlePhotoUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    setUploadingPhoto(true);
    try {
      const uploadPromises = files.map(async (file) => {
        // Use private storage for sensitive incident photos
        const result = await base44.integrations.Core.UploadPrivateFile({ file });
        return {
          url: result.file_uri, // Store private URI, not public URL
          description: '',
          uploaded_at: new Date().toISOString(),
          uploaded_by: user?.email
        };
      });

      const uploadedPhotos = await Promise.all(uploadPromises);
      setFormData(prev => ({
        ...prev,
        photos: [...prev.photos, ...uploadedPhotos]
      }));
      toast.success(`${uploadedPhotos.length} photo(s) uploaded securely`);
    } catch (error) {
      toast.error('Failed to upload photos');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = (index) => {
    setFormData(prev => ({
      ...prev,
      photos: prev.photos.filter((_, i) => i !== index)
    }));
  };

  const handleSubmit = () => {
    if (!formData.participant_id || !formData.category || !formData.severity || !formData.description) {
      toast.error('Please complete all required fields');
      return;
    }

    const participant = participants.find(p => p.id === formData.participant_id);
    const isReportable = REPORTABLE_CATEGORIES.includes(formData.category) || 
                        formData.severity === 'critical';

    createMutation.mutate({
      ...formData,
      participant_name: participant ? `${participant.first_name} ${participant.last_name}` : '',
      reported_by_email: user?.email,
      reported_by_name: user?.full_name,
      incident_number: `INC-${Date.now().toString().slice(-8)}`,
      is_reportable: isReportable,
      status: 'open'
    });
  };

  const selectedParticipant = participants.find(p => p.id === formData.participant_id);

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <Button 
            variant="ghost" 
            size="icon"
            onClick={() => navigate(createPageUrl('Incidents'))}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Report Incident</h1>
            <p className="text-slate-500">Complete all fields accurately</p>
          </div>
        </div>

        <div className="space-y-6">
          {/* Warning Banner */}
          <Card className="border-amber-200 bg-amber-50">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-amber-600 mt-0.5" />
                <div className="text-sm">
                  <p className="font-medium text-amber-800">Important Reporting Guidelines</p>
                  <ul className="mt-1 text-amber-700 space-y-1">
                    <li>• Report facts only - avoid opinions or assumptions</li>
                    <li>• Include all relevant details and times</li>
                    <li>• Critical/High severity or reportable incidents require immediate manager notification</li>
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Basic Details */}
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle>Incident Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Participant *</Label>
                  <Select 
                    value={formData.participant_id} 
                    onValueChange={(v) => handleChange('participant_id', v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select participant" />
                    </SelectTrigger>
                    <SelectContent>
                      {participants.map(p => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.first_name} {p.last_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Location</Label>
                  <Input
                    value={formData.location}
                    onChange={(e) => handleChange('location', e.target.value)}
                    placeholder="Where did this occur?"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Date *</Label>
                  <Input
                    type="date"
                    value={formData.incident_date}
                    onChange={(e) => handleChange('incident_date', e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Time *</Label>
                  <Input
                    type="time"
                    value={formData.incident_time}
                    onChange={(e) => handleChange('incident_time', e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Incident Category *</Label>
                <Select 
                  value={formData.category} 
                  onValueChange={(v) => handleChange('category', v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {INCIDENT_CATEGORIES.map(cat => (
                      <SelectItem key={cat.value} value={cat.value}>
                        {cat.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {REPORTABLE_CATEGORIES.includes(formData.category) && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-lg mt-2">
                    <p className="text-sm text-red-800 font-medium">
                      ⚠️ NDIS Reportable Incident
                    </p>
                    <p className="text-xs text-red-700 mt-1">
                      This category requires reporting to the NDIS Quality & Safeguards Commission. 
                      A manager must review this incident before closure.
                    </p>
                  </div>
                )}
                {formData.severity === 'critical' && !REPORTABLE_CATEGORIES.includes(formData.category) && (
                  <div className="p-3 bg-orange-50 border border-orange-200 rounded-lg mt-2">
                    <p className="text-sm text-orange-800 font-medium">
                      ⚠️ Critical Severity - Manager Review Required
                    </p>
                    <p className="text-xs text-orange-700 mt-1">
                      This incident will be flagged for immediate manager review.
                    </p>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label>Severity *</Label>
                <RadioGroup
                  value={formData.severity}
                  onValueChange={(v) => handleChange('severity', v)}
                  className="grid grid-cols-2 sm:grid-cols-4 gap-3"
                >
                  {[
                    { value: 'low', label: 'Low', desc: 'Minor, no harm', color: 'border-blue-500' },
                    { value: 'medium', label: 'Medium', desc: 'Needs follow-up', color: 'border-amber-500' },
                    { value: 'high', label: 'High', desc: 'Significant', color: 'border-orange-500' },
                    { value: 'critical', label: 'Critical', desc: 'Immediate action', color: 'border-red-500' }
                  ].map(sev => (
                    <div key={sev.value}>
                      <RadioGroupItem
                        value={sev.value}
                        id={sev.value}
                        className="peer sr-only"
                      />
                      <Label
                        htmlFor={sev.value}
                        className={`flex flex-col items-center p-3 border-2 rounded-lg cursor-pointer hover:bg-slate-50 peer-data-[state=checked]:${sev.color} peer-data-[state=checked]:bg-slate-50`}
                      >
                        <span className="font-medium">{sev.label}</span>
                        <span className="text-xs text-slate-500">{sev.desc}</span>
                      </Label>
                    </div>
                  ))}
                </RadioGroup>
              </div>
            </CardContent>
          </Card>

          {/* Description */}
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle>What Happened</CardTitle>
              <CardDescription>
                Describe the incident in detail - who, what, when, where
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Description of Incident *</Label>
                <Textarea
                  value={formData.description}
                  onChange={(e) => handleChange('description', e.target.value)}
                  placeholder="Describe exactly what happened, in chronological order..."
                  className="min-h-[150px]"
                />
              </div>

              <div className="space-y-2">
                <Label>Immediate Actions Taken</Label>
                <Textarea
                  value={formData.immediate_actions_taken}
                  onChange={(e) => handleChange('immediate_actions_taken', e.target.value)}
                  placeholder="What did you do immediately after the incident?"
                  className="min-h-[100px]"
                />
              </div>
            </CardContent>
          </Card>

          {/* Injuries & Medical */}
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle>Injuries & Medical Response</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Injuries Sustained</Label>
                <Textarea
                  value={formData.injuries_sustained}
                  onChange={(e) => handleChange('injuries_sustained', e.target.value)}
                  placeholder="Describe any injuries (type, location, severity)..."
                />
              </div>

              <div className="flex items-start gap-3">
                <Checkbox
                  id="medical"
                  checked={formData.medical_attention_required}
                  onCheckedChange={(v) => handleChange('medical_attention_required', v)}
                />
                <div>
                  <Label htmlFor="medical">Medical attention required</Label>
                  <p className="text-xs text-slate-500">First aid, GP, hospital, ambulance</p>
                </div>
              </div>

              {formData.medical_attention_required && (
                <Textarea
                  value={formData.medical_details}
                  onChange={(e) => handleChange('medical_details', e.target.value)}
                  placeholder="Describe medical treatment provided..."
                />
              )}

              <div className="flex items-start gap-3">
                <Checkbox
                  id="emergency"
                  checked={formData.emergency_services_called}
                  onCheckedChange={(v) => handleChange('emergency_services_called', v)}
                />
                <div>
                  <Label htmlFor="emergency">Emergency services called (000)</Label>
                </div>
              </div>

              {formData.emergency_services_called && (
                <Textarea
                  value={formData.emergency_services_details}
                  onChange={(e) => handleChange('emergency_services_details', e.target.value)}
                  placeholder="Which service? Reference number? Outcome?"
                />
              )}
            </CardContent>
          </Card>

          {/* Notifications */}
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle>Notifications</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-start gap-3">
                <Checkbox
                  id="family"
                  checked={formData.family_notified}
                  onCheckedChange={(v) => handleChange('family_notified', v)}
                />
                <div>
                  <Label htmlFor="family">Family/Guardian notified</Label>
                </div>
              </div>

              {formData.family_notified && (
                <Textarea
                  value={formData.family_notification_details}
                  onChange={(e) => handleChange('family_notification_details', e.target.value)}
                  placeholder="Who was contacted? When? What was discussed?"
                />
              )}
            </CardContent>
          </Card>

          {/* Witnesses */}
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle>Witnesses</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {formData.witnesses.length > 0 && (
                <div className="space-y-2">
                  {formData.witnesses.map((w, i) => (
                    <div key={i} className="p-3 bg-slate-50 rounded-lg text-sm">
                      <p className="font-medium">{w.name}</p>
                      {w.contact && <p className="text-slate-500">{w.contact}</p>}
                    </div>
                  ))}
                </div>
              )}
              <div className="grid sm:grid-cols-2 gap-3">
                <Input
                  value={newWitness.name}
                  onChange={(e) => setNewWitness(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="Witness name"
                />
                <div className="flex gap-2">
                  <Input
                    value={newWitness.contact}
                    onChange={(e) => setNewWitness(prev => ({ ...prev, contact: e.target.value }))}
                    placeholder="Contact details"
                  />
                  <Button type="button" variant="outline" onClick={handleAddWitness}>
                    Add
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Evidence & Photos */}
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Camera className="h-5 w-5 text-teal-600" />
                Evidence & Photos
              </CardTitle>
              <CardDescription>
                Upload photos of injuries, property damage, or other evidence
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {formData.photos.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {formData.photos.map((photo, index) => (
                    <div key={index} className="relative group">
                      <img 
                        src={photo.url} 
                        alt={`Evidence ${index + 1}`}
                        className="w-full h-32 object-cover rounded-lg border"
                      />
                      <Button
                        size="icon"
                        variant="destructive"
                        className="absolute top-2 right-2 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                        onClick={() => handleRemovePhoto(index)}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
              <div>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handlePhotoUpload}
                  className="hidden"
                  id="photo-upload"
                  disabled={uploadingPhoto}
                />
                <label htmlFor="photo-upload">
                  <Button 
                    type="button" 
                    variant="outline" 
                    disabled={uploadingPhoto}
                    className="cursor-pointer"
                    asChild
                  >
                    <span>
                      <Upload className="h-4 w-4 mr-2" />
                      {uploadingPhoto ? 'Uploading...' : 'Upload Photos'}
                    </span>
                  </Button>
                </label>
              </div>
            </CardContent>
          </Card>

          {/* Submit */}
          <div className="flex gap-3 justify-end">
            <Button 
              variant="outline" 
              onClick={() => navigate(createPageUrl('Incidents'))}
            >
              Cancel
            </Button>
            <Button 
              onClick={handleSubmit}
              disabled={createMutation.isPending}
              className="bg-red-600 hover:bg-red-700"
            >
              <Send className="h-4 w-4 mr-2" />
              {createMutation.isPending ? 'Submitting...' : 'Submit Incident Report'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}