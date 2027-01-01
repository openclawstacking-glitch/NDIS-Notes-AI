import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { 
  Plus, Search, User, Phone, Mail, Shield, 
  CheckCircle, AlertCircle, Clock, ChevronRight
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import { format, differenceInDays } from 'date-fns';

export default function Workers() {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('active');
  const [roleFilter, setRoleFilter] = useState('all');

  const { data: workers = [], isLoading } = useQuery({
    queryKey: ['workers'],
    queryFn: () => base44.entities.Worker.list()
  });

  const { data: user } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me()
  });

  const roleLabels = {
    support_worker: 'Support Worker',
    team_leader: 'Team Leader',
    coordinator: 'Coordinator',
    provider_admin: 'Admin'
  };

  const getComplianceStatus = (worker) => {
    if (!worker.compliance_documents || worker.compliance_documents.length === 0) {
      return { status: 'missing', label: 'Missing Docs', color: 'bg-red-100 text-red-700' };
    }

    const hasExpired = worker.compliance_documents.some(doc => {
      if (!doc.expiry_date) return false;
      return differenceInDays(new Date(doc.expiry_date), new Date()) < 0;
    });

    const hasExpiringSoon = worker.compliance_documents.some(doc => {
      if (!doc.expiry_date) return false;
      const daysUntil = differenceInDays(new Date(doc.expiry_date), new Date());
      return daysUntil >= 0 && daysUntil <= 30;
    });

    if (hasExpired) return { status: 'expired', label: 'Expired', color: 'bg-red-100 text-red-700' };
    if (hasExpiringSoon) return { status: 'expiring', label: 'Expiring Soon', color: 'bg-amber-100 text-amber-700' };
    return { status: 'valid', label: 'Compliant', color: 'bg-green-100 text-green-700' };
  };

  const filteredWorkers = workers.filter(worker => {
    const matchesSearch = 
      `${worker.first_name} ${worker.last_name}`.toLowerCase().includes(searchQuery.toLowerCase()) ||
      worker.user_email?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'all' || worker.status === statusFilter;
    const matchesRole = roleFilter === 'all' || worker.role === roleFilter;
    return matchesSearch && matchesStatus && matchesRole;
  });

  const isAdmin = user?.role === 'admin' || user?.user_role === 'provider_admin' || user?.user_role === 'coordinator';

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" text="Loading workers..." />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Support Workers</h1>
            <p className="text-slate-500 mt-1">{workers.length} workers registered</p>
          </div>
          {isAdmin && (
            <Link to={createPageUrl('AddWorker')}>
              <Button className="bg-teal-600 hover:bg-teal-700">
                <Plus className="h-4 w-4 mr-2" />
                Add Worker
              </Button>
            </Link>
          )}
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search workers..."
              className="pl-10 h-12"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full sm:w-36 h-12">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
              <SelectItem value="on_leave">On Leave</SelectItem>
            </SelectContent>
          </Select>
          <Select value={roleFilter} onValueChange={setRoleFilter}>
            <SelectTrigger className="w-full sm:w-40 h-12">
              <SelectValue placeholder="Role" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Roles</SelectItem>
              <SelectItem value="support_worker">Support Worker</SelectItem>
              <SelectItem value="team_leader">Team Leader</SelectItem>
              <SelectItem value="coordinator">Coordinator</SelectItem>
              <SelectItem value="provider_admin">Admin</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Workers List */}
        {filteredWorkers.length === 0 ? (
          <div className="text-center py-16">
            <User className="h-16 w-16 mx-auto text-slate-300 mb-4" />
            {searchQuery ? (
              <>
                <h3 className="text-lg font-medium text-slate-900">No matching workers</h3>
                <p className="text-slate-500 mt-1">Try adjusting your search</p>
              </>
            ) : (
              <>
                <h3 className="text-lg font-medium text-slate-900">No workers yet</h3>
                <p className="text-slate-500 mt-1">Add your first support worker to get started</p>
              </>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredWorkers.map(worker => {
              const compliance = getComplianceStatus(worker);
              
              return (
                <Link key={worker.id} to={createPageUrl(`WorkerDetail?id=${worker.id}`)}>
                  <Card className="hover:shadow-md hover:border-teal-200 transition-all cursor-pointer">
                    <CardContent className="p-5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div className="h-14 w-14 rounded-full bg-gradient-to-br from-teal-400 to-teal-600 flex items-center justify-center text-white font-bold text-lg">
                            {worker.first_name?.[0]}{worker.last_name?.[0]}
                          </div>
                          <div>
                            <h3 className="font-semibold text-slate-900">
                              {worker.first_name} {worker.last_name}
                            </h3>
                            <div className="flex items-center gap-3 mt-1 text-sm text-slate-500">
                              <span className="flex items-center gap-1">
                                <Shield className="h-3 w-3" />
                                {roleLabels[worker.role] || 'Support Worker'}
                              </span>
                              {worker.user_email && (
                                <span className="flex items-center gap-1">
                                  <Mail className="h-3 w-3" />
                                  {worker.user_email}
                                </span>
                              )}
                            </div>
                            {worker.qualifications?.length > 0 && (
                              <div className="flex gap-1 mt-2">
                                {worker.qualifications.slice(0, 2).map((q, i) => (
                                  <Badge key={i} variant="outline" className="text-xs">
                                    {q.name}
                                  </Badge>
                                ))}
                                {worker.qualifications.length > 2 && (
                                  <Badge variant="outline" className="text-xs">
                                    +{worker.qualifications.length - 2}
                                  </Badge>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <Badge className={compliance.color}>
                            {compliance.status === 'valid' && <CheckCircle className="h-3 w-3 mr-1" />}
                            {compliance.status === 'expiring' && <Clock className="h-3 w-3 mr-1" />}
                            {(compliance.status === 'expired' || compliance.status === 'missing') && <AlertCircle className="h-3 w-3 mr-1" />}
                            {compliance.label}
                          </Badge>
                          <Badge className={
                            worker.status === 'active' ? 'bg-green-100 text-green-700' :
                            worker.status === 'on_leave' ? 'bg-amber-100 text-amber-700' :
                            'bg-slate-100 text-slate-700'
                          }>
                            {worker.status === 'active' ? 'Active' : 
                             worker.status === 'on_leave' ? 'On Leave' : 'Inactive'}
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