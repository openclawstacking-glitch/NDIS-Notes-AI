import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { 
  FileText, Download, Calendar, Users, Shield, CheckCircle,
  AlertTriangle, Loader2, Filter, Package, Clock
} from 'lucide-react';
import RoleGuard from '@/components/RoleGuard';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import { toast } from 'sonner';
import { format, subMonths } from 'date-fns';

export default function AuditExportPage() {
  const queryClient = useQueryClient();
  
  const [exportConfig, setExportConfig] = useState({
    export_type: 'full_audit',
    participant_ids: [],
    date_range_start: format(subMonths(new Date(), 3), 'yyyy-MM-dd'),
    date_range_end: format(new Date(), 'yyyy-MM-dd'),
    included_data: {
      progress_notes: true,
      incidents: true,
      photos: false,
      goals: true,
      consent_records: true,
      shifts: false,
      compliance_checks: true
    },
    purpose: ''
  });
  const [isGenerating, setIsGenerating] = useState(false);

  const { data: user } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me()
  });

  const { data: participants = [] } = useQuery({
    queryKey: ['participants'],
    queryFn: () => base44.entities.Participant.list()
  });

  const { data: exportHistory = [], isLoading: historyLoading } = useQuery({
    queryKey: ['auditExports'],
    queryFn: () => base44.entities.AuditExport.list('-created_date', 20)
  });

  const { data: notes = [] } = useQuery({
    queryKey: ['allNotes'],
    queryFn: () => base44.entities.ProgressNote.list()
  });

  const { data: incidents = [] } = useQuery({
    queryKey: ['incidents'],
    queryFn: () => base44.entities.Incident.list()
  });

  const createExportMutation = useMutation({
    mutationFn: async (config) => {
      // Filter data based on config
      const filteredNotes = notes.filter(n => {
        const noteDate = new Date(n.support_date);
        const inDateRange = noteDate >= new Date(config.date_range_start) && noteDate <= new Date(config.date_range_end);
        const matchesParticipant = config.participant_ids.length === 0 || config.participant_ids.includes(n.participant_id);
        return inDateRange && matchesParticipant;
      });

      const filteredIncidents = incidents.filter(i => {
        const incDate = new Date(i.incident_date);
        const inDateRange = incDate >= new Date(config.date_range_start) && incDate <= new Date(config.date_range_end);
        const matchesParticipant = config.participant_ids.length === 0 || config.participant_ids.includes(i.participant_id);
        return inDateRange && matchesParticipant;
      });

      // Create export record
      const exportData = {
        export_name: `Audit Export - ${format(new Date(), 'dd MMM yyyy HH:mm')}`,
        exported_by_email: user?.email,
        exported_by_name: user?.full_name,
        export_type: config.export_type,
        participant_ids: config.participant_ids,
        participant_names: config.participant_ids.map(id => {
          const p = participants.find(p => p.id === id);
          return p ? `${p.first_name} ${p.last_name}` : '';
        }).filter(Boolean),
        date_range_start: config.date_range_start,
        date_range_end: config.date_range_end,
        included_data: config.included_data,
        record_counts: {
          notes: config.included_data.progress_notes ? filteredNotes.length : 0,
          incidents: config.included_data.incidents ? filteredIncidents.length : 0,
          photos: 0,
          goals: 0
        },
        purpose: config.purpose,
        status: 'completed'
      };

      return base44.entities.AuditExport.create(exportData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['auditExports'] });
      toast.success('Audit pack generated successfully');
      setIsGenerating(false);
    },
    onError: () => {
      toast.error('Failed to generate export');
      setIsGenerating(false);
    }
  });

  const handleGenerate = () => {
    if (!exportConfig.purpose) {
      toast.error('Please provide a purpose for this export');
      return;
    }
    setIsGenerating(true);
    createExportMutation.mutate(exportConfig);
  };

  const toggleParticipant = (id) => {
    setExportConfig(prev => ({
      ...prev,
      participant_ids: prev.participant_ids.includes(id)
        ? prev.participant_ids.filter(p => p !== id)
        : [...prev.participant_ids, id]
    }));
  };

  const toggleDataType = (key) => {
    setExportConfig(prev => ({
      ...prev,
      included_data: {
        ...prev.included_data,
        [key]: !prev.included_data[key]
      }
    }));
  };

  const isAdmin = user?.role === 'admin' || user?.user_role === 'coordinator' || user?.user_role === 'provider_admin';

  return (
    <RoleGuard allowedRoles={['admin', 'coordinator', 'provider_admin']}>
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 flex items-center gap-2">
            <Package className="h-7 w-7 text-teal-600" />
            Audit Pack Generator
          </h1>
          <p className="text-slate-500 mt-1">Generate NDIS audit-ready documentation packages</p>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Configuration Panel */}
          <div className="lg:col-span-2 space-y-6">
            {/* Export Type */}
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="text-lg">Export Configuration</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Export Type</Label>
                  <Select 
                    value={exportConfig.export_type}
                    onValueChange={(v) => setExportConfig(prev => ({ ...prev, export_type: v }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="full_audit">Full Audit Pack</SelectItem>
                      <SelectItem value="participant_pack">Participant Pack</SelectItem>
                      <SelectItem value="incident_report">Incident Report</SelectItem>
                      <SelectItem value="compliance_report">Compliance Report</SelectItem>
                      <SelectItem value="custom">Custom Selection</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Date Range */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>From Date</Label>
                    <Input 
                      type="date"
                      value={exportConfig.date_range_start}
                      onChange={(e) => setExportConfig(prev => ({ ...prev, date_range_start: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>To Date</Label>
                    <Input 
                      type="date"
                      value={exportConfig.date_range_end}
                      onChange={(e) => setExportConfig(prev => ({ ...prev, date_range_end: e.target.value }))}
                    />
                  </div>
                </div>

                {/* Purpose */}
                <div className="space-y-2">
                  <Label>Purpose of Export *</Label>
                  <Textarea
                    value={exportConfig.purpose}
                    onChange={(e) => setExportConfig(prev => ({ ...prev, purpose: e.target.value }))}
                    placeholder="e.g., NDIS Quality & Safeguards Commission audit, Internal compliance review..."
                    className="h-20"
                  />
                  <p className="text-xs text-slate-500">Required for audit trail</p>
                </div>
              </CardContent>
            </Card>

            {/* Participant Selection */}
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Users className="h-5 w-5 text-teal-600" />
                  Participants
                </CardTitle>
                <CardDescription>
                  Select specific participants or leave empty for all
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto">
                  {participants.map(p => (
                    <button
                      key={p.id}
                      onClick={() => toggleParticipant(p.id)}
                      className={`px-3 py-2 rounded-lg text-sm border transition-all ${
                        exportConfig.participant_ids.includes(p.id)
                          ? 'bg-teal-100 border-teal-300 text-teal-700'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {p.first_name} {p.last_name}
                    </button>
                  ))}
                </div>
                {exportConfig.participant_ids.length === 0 && (
                  <p className="text-sm text-slate-500 mt-2">All participants will be included</p>
                )}
              </CardContent>
            </Card>

            {/* Data Types */}
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="text-lg">Include Data Types</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid sm:grid-cols-2 gap-4">
                  {[
                    { key: 'progress_notes', label: 'Progress Notes', icon: FileText },
                    { key: 'incidents', label: 'Incident Reports', icon: AlertTriangle },
                    { key: 'goals', label: 'Goals & Progress', icon: CheckCircle },
                    { key: 'consent_records', label: 'Consent Records', icon: Shield },
                    { key: 'shifts', label: 'Shift Records', icon: Clock },
                    { key: 'compliance_checks', label: 'Compliance Checks', icon: Shield },
                    { key: 'photos', label: 'Evidence Photos', icon: FileText }
                  ].map(({ key, label, icon: Icon }) => (
                    <div 
                      key={key}
                      className="flex items-center gap-3 p-3 rounded-lg border border-slate-200"
                    >
                      <Checkbox
                        checked={exportConfig.included_data[key]}
                        onCheckedChange={() => toggleDataType(key)}
                      />
                      <Icon className="h-4 w-4 text-slate-500" />
                      <span className="text-sm">{label}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Generate Button */}
            <Button 
              onClick={handleGenerate}
              disabled={isGenerating || !exportConfig.purpose}
              className="w-full h-14 bg-teal-600 hover:bg-teal-700 text-lg"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                  Generating Audit Pack...
                </>
              ) : (
                <>
                  <Package className="h-5 w-5 mr-2" />
                  Generate Audit Pack
                </>
              )}
            </Button>
          </div>

          {/* Export History */}
          <div>
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="text-lg">Export History</CardTitle>
                <CardDescription>Previous audit exports</CardDescription>
              </CardHeader>
              <CardContent>
                {historyLoading ? (
                  <LoadingSpinner size="sm" />
                ) : exportHistory.length === 0 ? (
                  <p className="text-center text-slate-500 py-6">No exports yet</p>
                ) : (
                  <div className="space-y-3">
                    {exportHistory.slice(0, 10).map(exp => (
                      <div 
                        key={exp.id}
                        className="p-3 bg-slate-50 rounded-lg"
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-medium text-slate-900">
                            {exp.export_type.replace('_', ' ')}
                          </span>
                          <Badge className={
                            exp.status === 'completed' ? 'bg-green-100 text-green-700' :
                            exp.status === 'generating' ? 'bg-blue-100 text-blue-700' :
                            'bg-red-100 text-red-700'
                          }>
                            {exp.status}
                          </Badge>
                        </div>
                        <p className="text-xs text-slate-500">
                          {format(new Date(exp.created_date), 'dd MMM yyyy HH:mm')}
                        </p>
                        <p className="text-xs text-slate-500">
                          By {exp.exported_by_name}
                        </p>
                        {exp.record_counts && (
                          <div className="flex gap-2 mt-2">
                            <Badge variant="outline" className="text-xs">
                              {exp.record_counts.notes} notes
                            </Badge>
                            <Badge variant="outline" className="text-xs">
                              {exp.record_counts.incidents} incidents
                            </Badge>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
    </RoleGuard>
  );
}