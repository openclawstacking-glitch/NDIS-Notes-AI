import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { 
  Plus, AlertTriangle, Search, Filter, Clock, CheckCircle,
  AlertCircle, ChevronRight, FileWarning
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import { format } from 'date-fns';

export default function Incidents() {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [severityFilter, setSeverityFilter] = useState('all');

  const { data: incidents = [], isLoading } = useQuery({
    queryKey: ['incidents'],
    queryFn: () => base44.entities.Incident.list('-incident_date')
  });

  const severityConfig = {
    low: { color: 'bg-blue-100 text-blue-700', label: 'Low' },
    medium: { color: 'bg-amber-100 text-amber-700', label: 'Medium' },
    high: { color: 'bg-orange-100 text-orange-700', label: 'High' },
    critical: { color: 'bg-red-100 text-red-700', label: 'Critical' }
  };

  const statusConfig = {
    open: { color: 'bg-red-100 text-red-700', icon: AlertCircle, label: 'Open' },
    under_review: { color: 'bg-amber-100 text-amber-700', icon: Clock, label: 'Under Review' },
    pending_action: { color: 'bg-blue-100 text-blue-700', icon: Clock, label: 'Pending Action' },
    closed: { color: 'bg-green-100 text-green-700', icon: CheckCircle, label: 'Closed' },
    reported_to_commission: { color: 'bg-purple-100 text-purple-700', icon: FileWarning, label: 'Reported' }
  };

  const categoryLabels = {
    injury_participant: 'Participant Injury',
    injury_worker: 'Worker Injury',
    injury_other: 'Other Injury',
    behaviour_of_concern: 'Behaviour of Concern',
    medication_error: 'Medication Error',
    medication_refusal: 'Medication Refusal',
    safeguarding: 'Safeguarding',
    abuse_neglect_allegation: 'Abuse/Neglect Allegation',
    restrictive_practice: 'Restrictive Practice',
    property_damage: 'Property Damage',
    theft: 'Theft',
    missing_person: 'Missing Person',
    vehicle_incident: 'Vehicle Incident',
    near_miss: 'Near Miss',
    fall: 'Fall',
    health_emergency: 'Health Emergency',
    death: 'Death',
    other: 'Other'
  };

  const filteredIncidents = incidents.filter(incident => {
    const matchesSearch = 
      incident.participant_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      incident.incident_number?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      incident.description?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'all' || incident.status === statusFilter;
    const matchesSeverity = severityFilter === 'all' || incident.severity === severityFilter;
    return matchesSearch && matchesStatus && matchesSeverity;
  });

  const openIncidents = incidents.filter(i => i.status === 'open' || i.status === 'under_review');
  const criticalIncidents = incidents.filter(i => i.severity === 'critical' || i.severity === 'high');

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" text="Loading incidents..." />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Incident Reports</h1>
            <p className="text-slate-500 mt-1">Track and manage incident reports</p>
          </div>
          <Link to={createPageUrl('ReportIncident')}>
            <Button className="bg-red-600 hover:bg-red-700">
              <Plus className="h-4 w-4 mr-2" />
              Report Incident
            </Button>
          </Link>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <Card className="border-slate-200">
            <CardContent className="p-4 text-center">
              <p className="text-2xl font-bold text-slate-900">{incidents.length}</p>
              <p className="text-sm text-slate-500">Total Incidents</p>
            </CardContent>
          </Card>
          <Card className={`border-red-200 ${openIncidents.length > 0 ? 'bg-red-50' : ''}`}>
            <CardContent className="p-4 text-center">
              <p className="text-2xl font-bold text-red-600">{openIncidents.length}</p>
              <p className="text-sm text-slate-500">Open</p>
            </CardContent>
          </Card>
          <Card className={`border-orange-200 ${criticalIncidents.length > 0 ? 'bg-orange-50' : ''}`}>
            <CardContent className="p-4 text-center">
              <p className="text-2xl font-bold text-orange-600">
                {criticalIncidents.filter(i => i.status !== 'closed').length}
              </p>
              <p className="text-sm text-slate-500">High/Critical</p>
            </CardContent>
          </Card>
          <Card className="border-purple-200">
            <CardContent className="p-4 text-center">
              <p className="text-2xl font-bold text-purple-600">
                {incidents.filter(i => i.is_reportable).length}
              </p>
              <p className="text-sm text-slate-500">Reportable</p>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search incidents..."
              className="pl-10 h-12"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full sm:w-40 h-12">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="open">Open</SelectItem>
              <SelectItem value="under_review">Under Review</SelectItem>
              <SelectItem value="pending_action">Pending Action</SelectItem>
              <SelectItem value="closed">Closed</SelectItem>
            </SelectContent>
          </Select>
          <Select value={severityFilter} onValueChange={setSeverityFilter}>
            <SelectTrigger className="w-full sm:w-40 h-12">
              <SelectValue placeholder="Severity" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Severity</SelectItem>
              <SelectItem value="critical">Critical</SelectItem>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="low">Low</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Incidents List */}
        {filteredIncidents.length === 0 ? (
          <div className="text-center py-16">
            <AlertTriangle className="h-16 w-16 mx-auto text-slate-300 mb-4" />
            {searchQuery || statusFilter !== 'all' || severityFilter !== 'all' ? (
              <>
                <h3 className="text-lg font-medium text-slate-900">No matching incidents</h3>
                <p className="text-slate-500 mt-1">Try adjusting your filters</p>
              </>
            ) : (
              <>
                <h3 className="text-lg font-medium text-slate-900">No incidents reported</h3>
                <p className="text-slate-500 mt-1">Incidents will appear here when reported</p>
              </>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredIncidents.map(incident => {
              const severity = severityConfig[incident.severity] || severityConfig.low;
              const status = statusConfig[incident.status] || statusConfig.open;
              const StatusIcon = status.icon;

              return (
                <Link key={incident.id} to={createPageUrl(`IncidentDetail?id=${incident.id}`)}>
                  <Card className="hover:shadow-md hover:border-red-200 transition-all cursor-pointer">
                    <CardContent className="p-5">
                      <div className="flex items-start justify-between">
                        <div className="flex items-start gap-4">
                          <div className={`h-12 w-12 rounded-lg flex items-center justify-center ${
                            incident.severity === 'critical' || incident.severity === 'high' 
                              ? 'bg-red-100' 
                              : 'bg-amber-100'
                          }`}>
                            <AlertTriangle className={`h-6 w-6 ${
                              incident.severity === 'critical' || incident.severity === 'high'
                                ? 'text-red-600'
                                : 'text-amber-600'
                            }`} />
                          </div>
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-sm text-slate-500">
                                {incident.incident_number || 'INC-' + incident.id?.slice(-6)}
                              </span>
                              <Badge className={severity.color}>{severity.label}</Badge>
                              {incident.is_reportable && (
                                <Badge className="bg-purple-100 text-purple-700">Reportable</Badge>
                              )}
                            </div>
                            <h3 className="font-semibold text-slate-900">
                              {categoryLabels[incident.category] || incident.category}
                            </h3>
                            <p className="text-sm text-slate-500 mt-1">
                              {incident.participant_name} • {format(new Date(incident.incident_date), 'dd MMM yyyy')}
                              {incident.incident_time && ` at ${incident.incident_time}`}
                            </p>
                            <p className="text-sm text-slate-600 mt-2 line-clamp-2">
                              {incident.description}
                            </p>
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
  );
}