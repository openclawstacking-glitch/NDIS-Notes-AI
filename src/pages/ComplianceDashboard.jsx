import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { 
  Shield, AlertTriangle, CheckCircle, Clock, FileText, 
  Users, Calendar, TrendingUp, AlertCircle
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { differenceInDays, parseISO, addMonths, format } from 'date-fns';

export default function ComplianceDashboard() {
  const { data: workers = [], isLoading: loadingWorkers } = useQuery({
    queryKey: ['workers'],
    queryFn: () => base44.entities.Worker.list()
  });

  const { data: incidents = [], isLoading: loadingIncidents } = useQuery({
    queryKey: ['incidents'],
    queryFn: () => base44.entities.Incident.list()
  });

  const { data: notes = [], isLoading: loadingNotes } = useQuery({
    queryKey: ['notes'],
    queryFn: () => base44.entities.ProgressNote.list()
  });

  const { data: trainings = [], isLoading: loadingTrainings } = useQuery({
    queryKey: ['trainings'],
    queryFn: () => base44.entities.TrainingCompletion.list()
  });

  const { data: complianceChecks = [], isLoading: loadingChecks } = useQuery({
    queryKey: ['complianceChecks'],
    queryFn: () => base44.entities.ComplianceCheck.list('-created_date', 50)
  });

  const complianceData = useMemo(() => {
    const today = new Date();
    const thirtyDaysFromNow = addMonths(today, 1);

    // Worker compliance checks
    const workersWithIssues = workers.filter(worker => {
      const docs = worker.compliance_documents || [];
      return docs.some(doc => {
        if (!doc.expiry_date) return false;
        const expiryDate = parseISO(doc.expiry_date);
        const daysUntilExpiry = differenceInDays(expiryDate, today);
        return daysUntilExpiry < 30 && daysUntilExpiry >= 0;
      }) || docs.some(doc => {
        if (!doc.expiry_date) return false;
        const expiryDate = parseISO(doc.expiry_date);
        return expiryDate < today;
      });
    });

    // Expired documents
    const expiredDocs = workers.flatMap(worker => 
      (worker.compliance_documents || [])
        .filter(doc => doc.expiry_date && parseISO(doc.expiry_date) < today)
        .map(doc => ({ ...doc, worker_name: `${worker.first_name} ${worker.last_name}`, worker_id: worker.id }))
    );

    // Expiring soon (30 days)
    const expiringSoon = workers.flatMap(worker => 
      (worker.compliance_documents || [])
        .filter(doc => {
          if (!doc.expiry_date) return false;
          const expiryDate = parseISO(doc.expiry_date);
          const daysUntilExpiry = differenceInDays(expiryDate, today);
          return daysUntilExpiry >= 0 && daysUntilExpiry < 30;
        })
        .map(doc => ({ 
          ...doc, 
          worker_name: `${worker.first_name} ${worker.last_name}`, 
          worker_id: worker.id,
          days_until_expiry: differenceInDays(parseISO(doc.expiry_date), today)
        }))
    );

    // Incident compliance
    const openIncidents = incidents.filter(i => i.status === 'open');
    const reportableIncidents = incidents.filter(i => i.is_reportable && i.status !== 'reported_to_commission');
    const overdueIncidents = incidents.filter(i => {
      if (i.status === 'closed' || i.status === 'reported_to_commission') return false;
      const incidentDate = parseISO(i.incident_date);
      const daysSince = differenceInDays(today, incidentDate);
      return daysSince > 5 && (i.severity === 'high' || i.severity === 'critical');
    });

    // Notes compliance
    const pendingApproval = notes.filter(n => n.status === 'pending_review');
    const overdueDrafts = notes.filter(n => {
      if (n.status !== 'draft') return false;
      const noteDate = parseISO(n.support_date);
      return differenceInDays(today, noteDate) > 7;
    });

    // Training compliance
    const expiredTrainings = trainings.filter(t => 
      t.expires_at && parseISO(t.expires_at) < today && t.status === 'completed'
    );
    const expiringTrainings = trainings.filter(t => {
      if (!t.expires_at || t.status !== 'completed') return false;
      const expiryDate = parseISO(t.expires_at);
      const daysUntilExpiry = differenceInDays(expiryDate, today);
      return daysUntilExpiry >= 0 && daysUntilExpiry < 60;
    });

    // Overall compliance score (0-100)
    const totalChecks = workers.length + incidents.length + notes.length + trainings.length;
    const issues = expiredDocs.length + openIncidents.length + pendingApproval.length + expiredTrainings.length;
    const complianceScore = totalChecks > 0 ? Math.round(((totalChecks - issues) / totalChecks) * 100) : 100;

    return {
      complianceScore,
      workersWithIssues: workersWithIssues.length,
      expiredDocs,
      expiringSoon,
      openIncidents: openIncidents.length,
      reportableIncidents: reportableIncidents.length,
      overdueIncidents,
      pendingApproval: pendingApproval.length,
      overdueDrafts,
      expiredTrainings,
      expiringTrainings
    };
  }, [workers, incidents, notes, trainings]);

  if (loadingWorkers || loadingIncidents || loadingNotes || loadingTrainings || loadingChecks) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" text="Loading compliance data..." />
      </div>
    );
  }

  // Get recent compliance check failures
  const recentComplianceIssues = complianceChecks
    .filter(check => check.overall_status === 'non_compliant' || check.overall_status === 'needs_review')
    .slice(0, 5);

  const getScoreColor = (score) => {
    if (score >= 90) return 'text-green-600';
    if (score >= 70) return 'text-amber-600';
    return 'text-red-600';
  };

  const getScoreBg = (score) => {
    if (score >= 90) return 'bg-green-50 border-green-200';
    if (score >= 70) return 'bg-amber-50 border-amber-200';
    return 'bg-red-50 border-red-200';
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 flex items-center gap-3">
            <Shield className="h-8 w-8 text-teal-600" />
            Compliance Dashboard
          </h1>
          <p className="text-slate-500 mt-1">Real-time NDIS compliance monitoring and alerts</p>
        </div>

        {/* Overall Compliance Score */}
        <Card className={`mb-6 ${getScoreBg(complianceData.complianceScore)}`}>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2">
                  <Shield className="h-6 w-6 text-teal-600" />
                  <h2 className="text-xl font-bold">Overall Compliance Score</h2>
                </div>
                <p className={`text-5xl font-bold ${getScoreColor(complianceData.complianceScore)}`}>
                  {complianceData.complianceScore}%
                </p>
                <Progress value={complianceData.complianceScore} className="mt-4 h-3" />
              </div>
              {complianceData.complianceScore >= 90 ? (
                <CheckCircle className="h-16 w-16 text-green-500" />
              ) : complianceData.complianceScore >= 70 ? (
                <AlertTriangle className="h-16 w-16 text-amber-500" />
              ) : (
                <AlertCircle className="h-16 w-16 text-red-500" />
              )}
            </div>
          </CardContent>
        </Card>

        {/* Key Metrics */}
        <div className="grid sm:grid-cols-4 gap-4 mb-6">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Workers w/ Issues</p>
                  <p className="text-2xl font-bold text-slate-900">{complianceData.workersWithIssues}</p>
                </div>
                <Users className="h-8 w-8 text-slate-400" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Open Incidents</p>
                  <p className="text-2xl font-bold text-amber-600">{complianceData.openIncidents}</p>
                </div>
                <AlertTriangle className="h-8 w-8 text-amber-400" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Pending Approval</p>
                  <p className="text-2xl font-bold text-blue-600">{complianceData.pendingApproval}</p>
                </div>
                <FileText className="h-8 w-8 text-blue-400" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Expired Trainings</p>
                  <p className="text-2xl font-bold text-red-600">{complianceData.expiredTrainings.length}</p>
                </div>
                <Clock className="h-8 w-8 text-red-400" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Critical Alerts */}
        {(complianceData.expiredDocs.length > 0 || complianceData.reportableIncidents.length > 0) && (
          <Card className="mb-6 border-red-200 bg-red-50">
            <CardHeader>
              <CardTitle className="text-red-800 flex items-center gap-2">
                <AlertCircle className="h-5 w-5" />
                Critical Compliance Issues
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {complianceData.expiredDocs.slice(0, 5).map((doc, idx) => (
                <div key={idx} className="p-3 bg-white rounded-lg border border-red-200">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-semibold text-red-900">{doc.worker_name}</p>
                      <p className="text-sm text-red-700">
                        {doc.type.replace(/_/g, ' ').toUpperCase()} - Expired {format(parseISO(doc.expiry_date), 'dd MMM yyyy')}
                      </p>
                    </div>
                    <Badge className="bg-red-600 text-white">Expired</Badge>
                  </div>
                </div>
              ))}
              {complianceData.reportableIncidents.length > 0 && (
                <div className="p-3 bg-white rounded-lg border border-red-200">
                  <p className="font-semibold text-red-900">
                    {complianceData.reportableIncidents.length} Reportable Incident(s) Pending
                  </p>
                  <p className="text-sm text-red-700 mt-1">
                    Must be reported to NDIS Commission within required timeframes
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Expiring Soon */}
        {complianceData.expiringSoon.length > 0 && (
          <Card className="mb-6 border-amber-200">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5 text-amber-600" />
                Expiring Soon (Next 30 Days)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {complianceData.expiringSoon.map((doc, idx) => (
                <div key={idx} className="p-3 bg-amber-50 rounded-lg border border-amber-200 flex items-center justify-between">
                  <div>
                    <p className="font-medium text-slate-900">{doc.worker_name}</p>
                    <p className="text-sm text-slate-600">
                      {doc.type.replace(/_/g, ' ').toUpperCase()}
                    </p>
                  </div>
                  <Badge className="bg-amber-100 text-amber-800">
                    {doc.days_until_expiry} days left
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Recent Compliance Check Issues */}
        {recentComplianceIssues.length > 0 && (
          <Card className="mb-6 border-orange-200">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-orange-600" />
                Recent Compliance Check Issues
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {recentComplianceIssues.map((check) => (
                <div key={check.id} className="p-3 bg-orange-50 rounded-lg border border-orange-200">
                  <div className="flex items-start justify-between mb-2">
                    <Link 
                      to={createPageUrl(`NoteDetail?id=${check.note_id}`)}
                      className="font-medium text-slate-900 hover:text-teal-600"
                    >
                      Note Compliance Score: {check.compliance_score}/100
                    </Link>
                    <Badge className={
                      check.overall_status === 'non_compliant' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                    }>
                      {check.overall_status.replace(/_/g, ' ')}
                    </Badge>
                  </div>
                  {check.missing_fields && check.missing_fields.length > 0 && (
                    <div className="text-xs text-slate-600 mt-2">
                      <p className="font-medium mb-1">Missing Fields:</p>
                      <ul className="list-disc list-inside space-y-0.5">
                        {check.missing_fields.slice(0, 3).map((field, idx) => (
                          <li key={idx}>
                            {field.field} ({field.importance})
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {check.language_flags && check.language_flags.length > 0 && (
                    <p className="text-xs text-orange-700 mt-2">
                      {check.language_flags.length} language/wording suggestion(s)
                    </p>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Notes Requiring Action */}
        {complianceData.overdueDrafts.length > 0 && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-teal-600" />
                Overdue Draft Notes ({complianceData.overdueDrafts.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {complianceData.overdueDrafts.slice(0, 10).map((note) => (
                <Link 
                  key={note.id} 
                  to={createPageUrl(`NoteDetail?id=${note.id}`)}
                  className="block p-3 bg-slate-50 rounded-lg border border-slate-200 hover:bg-slate-100 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-slate-900">{note.participant_name}</p>
                      <p className="text-sm text-slate-600">
                        {format(parseISO(note.support_date), 'dd MMM yyyy')} - {differenceInDays(new Date(), parseISO(note.support_date))} days old
                      </p>
                    </div>
                    <Badge className="bg-slate-100 text-slate-700">Draft</Badge>
                  </div>
                </Link>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}