import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { 
  BookOpen, Upload, CheckCircle, Clock, Award, 
  AlertCircle, Download, ExternalLink, FileText
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import { toast } from 'sonner';
import { format, parseISO, differenceInDays, addMonths } from 'date-fns';

export default function WorkerTraining() {
  const queryClient = useQueryClient();
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadFormData, setUploadFormData] = useState({
    training_title: '',
    issuing_organization: '',
    credential_number: '',
    completed_at: format(new Date(), 'yyyy-MM-dd'),
    expires_at: '',
    skills_acquired: [],
    certificate_file: null
  });

  const { data: user } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me()
  });

  const { data: trainings = [], isLoading: loadingTrainings } = useQuery({
    queryKey: ['trainings'],
    queryFn: () => base44.entities.Training.filter({ status: 'active' })
  });

  const { data: myCompletions = [], isLoading: loadingCompletions } = useQuery({
    queryKey: ['myCompletions', user?.email],
    queryFn: () => base44.entities.TrainingCompletion.filter({ worker_email: user?.email }),
    enabled: !!user
  });

  const uploadCertificateMutation = useMutation({
    mutationFn: async (data) => {
      // Upload certificate file
      const uploadResult = await base44.integrations.Core.UploadPrivateFile({
        file: data.certificate_file
      });

      // Create a new Training record for this external cert
      const training = await base44.entities.Training.create({
        title: data.training_title,
        description: `External certificate - ${data.issuing_organization}`,
        category: 'skills',
        content_type: 'external',
        status: 'active'
      });

      // Create TrainingCompletion record
      const expiryDate = data.expires_at ? addMonths(new Date(data.completed_at), parseInt(data.expires_at)) : null;

      return base44.entities.TrainingCompletion.create({
        training_id: training.id,
        training_title: data.training_title,
        worker_email: user.email,
        worker_name: user.full_name,
        completed_at: new Date(data.completed_at).toISOString(),
        expires_at: expiryDate ? expiryDate.toISOString().split('T')[0] : null,
        certificate_url: uploadResult.file_uri,
        certificate_uploaded: true,
        issuing_organization: data.issuing_organization,
        credential_number: data.credential_number,
        skills_acquired: data.skills_acquired,
        status: 'completed',
        passed: true
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['myCompletions'] });
      toast.success('Certificate uploaded successfully');
      setUploadDialogOpen(false);
      setUploadFormData({
        training_title: '',
        issuing_organization: '',
        credential_number: '',
        completed_at: format(new Date(), 'yyyy-MM-dd'),
        expires_at: '',
        skills_acquired: [],
        certificate_file: null
      });
    }
  });

  const markCompleteMutation = useMutation({
    mutationFn: (trainingId) => {
      const training = trainings.find(t => t.id === trainingId);
      const expiryDate = training.renewal_period_months 
        ? addMonths(new Date(), training.renewal_period_months).toISOString().split('T')[0]
        : null;

      return base44.entities.TrainingCompletion.create({
        training_id: trainingId,
        training_title: training.title,
        worker_email: user.email,
        worker_name: user.full_name,
        started_at: new Date().toISOString(),
        completed_at: new Date().toISOString(),
        expires_at: expiryDate,
        skills_acquired: training.skills_gained || [],
        status: 'completed',
        passed: true
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['myCompletions'] });
      toast.success('Training marked as complete');
    }
  });

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setUploadFormData(prev => ({ ...prev, certificate_file: file }));
    }
  };

  const handleUploadSubmit = () => {
    if (!uploadFormData.training_title || !uploadFormData.issuing_organization || !uploadFormData.certificate_file) {
      toast.error('Please fill required fields and upload certificate');
      return;
    }
    uploadCertificateMutation.mutate(uploadFormData);
  };

  if (loadingTrainings || loadingCompletions) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" text="Loading your training..." />
      </div>
    );
  }

  const completedIds = myCompletions.map(c => c.training_id);
  const mandatoryTrainings = trainings.filter(t => t.is_mandatory);
  const ndisCore = trainings.filter(t => t.ndis_worker_orientation);
  const completedMandatory = mandatoryTrainings.filter(t => completedIds.includes(t.id));
  const completedNDIS = ndisCore.filter(t => completedIds.includes(t.id));
  const expiringCerts = myCompletions.filter(c => {
    if (!c.expires_at || c.status !== 'completed') return false;
    const daysUntilExpiry = differenceInDays(parseISO(c.expires_at), new Date());
    return daysUntilExpiry > 0 && daysUntilExpiry < 60;
  });
  const expiredCerts = myCompletions.filter(c => 
    c.expires_at && parseISO(c.expires_at) < new Date() && c.status === 'completed'
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 flex items-center gap-3">
              <BookOpen className="h-8 w-8 text-teal-600" />
              My Training & Certificates
            </h1>
            <p className="text-slate-500 mt-1">Track your training progress and upload certificates</p>
          </div>
          <Button onClick={() => setUploadDialogOpen(true)} className="bg-teal-600 hover:bg-teal-700">
            <Upload className="h-4 w-4 mr-2" />
            Upload Certificate
          </Button>
        </div>

        {/* Progress Summary */}
        <div className="grid sm:grid-cols-4 gap-4 mb-6">
          <Card className="border-purple-200">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">NDIS Orientation</p>
                  <p className="text-2xl font-bold text-purple-600">{completedNDIS.length}/{ndisCore.length}</p>
                </div>
                <Award className="h-8 w-8 text-purple-400" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-red-200">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Mandatory</p>
                  <p className="text-2xl font-bold text-red-600">{completedMandatory.length}/{mandatoryTrainings.length}</p>
                </div>
                <AlertCircle className="h-8 w-8 text-red-400" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-amber-200">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Expiring Soon</p>
                  <p className="text-2xl font-bold text-amber-600">{expiringCerts.length}</p>
                </div>
                <Clock className="h-8 w-8 text-amber-400" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-green-200">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Total Completed</p>
                  <p className="text-2xl font-bold text-green-600">{myCompletions.filter(c => c.status === 'completed').length}</p>
                </div>
                <CheckCircle className="h-8 w-8 text-green-400" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Expiring/Expired Warnings */}
        {(expiringCerts.length > 0 || expiredCerts.length > 0) && (
          <Card className="mb-6 border-amber-200 bg-amber-50">
            <CardHeader>
              <CardTitle className="text-amber-800 flex items-center gap-2">
                <AlertCircle className="h-5 w-5" />
                Certificates Requiring Attention
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {expiredCerts.map(cert => (
                <div key={cert.id} className="p-3 bg-white rounded-lg border border-red-200">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-semibold text-red-900">{cert.training_title}</p>
                      <p className="text-sm text-red-700">Expired {format(parseISO(cert.expires_at), 'dd MMM yyyy')}</p>
                    </div>
                    <Badge className="bg-red-600 text-white">Expired</Badge>
                  </div>
                </div>
              ))}
              {expiringCerts.map(cert => {
                const daysLeft = differenceInDays(parseISO(cert.expires_at), new Date());
                return (
                  <div key={cert.id} className="p-3 bg-white rounded-lg border border-amber-200">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-slate-900">{cert.training_title}</p>
                        <p className="text-sm text-amber-700">Expires {format(parseISO(cert.expires_at), 'dd MMM yyyy')}</p>
                      </div>
                      <Badge className="bg-amber-100 text-amber-800">{daysLeft} days left</Badge>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}

        {/* Training Tabs */}
        <Tabs defaultValue="required" className="space-y-4">
          <TabsList>
            <TabsTrigger value="required">Required Training</TabsTrigger>
            <TabsTrigger value="completed">My Certificates</TabsTrigger>
            <TabsTrigger value="available">Available Training</TabsTrigger>
          </TabsList>

          {/* Required Training */}
          <TabsContent value="required">
            <Card>
              <CardHeader>
                <CardTitle>Required Training</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {/* NDIS Core Modules */}
                {ndisCore.length > 0 && (
                  <div className="mb-6">
                    <h3 className="font-semibold text-slate-900 mb-3 flex items-center gap-2">
                      <Award className="h-5 w-5 text-purple-600" />
                      NDIS Worker Orientation Modules
                    </h3>
                    <div className="space-y-2">
                      {ndisCore.map(training => {
                        const completed = myCompletions.find(c => c.training_id === training.id && c.status === 'completed');
                        return (
                          <div key={training.id} className={`p-4 rounded-lg border ${
                            completed ? 'bg-green-50 border-green-200' : 'bg-purple-50 border-purple-200'
                          }`}>
                            <div className="flex items-start justify-between">
                              <div className="flex-1">
                                <div className="flex items-center gap-2 mb-1">
                                  <h4 className="font-semibold text-slate-900">{training.title}</h4>
                                  {training.core_module_number && (
                                    <Badge className="bg-purple-600 text-white">
                                      {training.core_module_number}
                                    </Badge>
                                  )}
                                </div>
                                <p className="text-sm text-slate-600 mb-2">{training.description}</p>
                                <div className="flex items-center gap-3 text-xs text-slate-500">
                                  <span>{training.duration_minutes} min</span>
                                  {training.content_type !== 'external' && (
                                    <a href={training.content_url} target="_blank" rel="noopener noreferrer" className="text-teal-600 hover:underline flex items-center gap-1">
                                      <ExternalLink className="h-3 w-3" />
                                      Access training
                                    </a>
                                  )}
                                </div>
                              </div>
                              {completed ? (
                                <Badge className="bg-green-600 text-white">
                                  <CheckCircle className="h-3 w-3 mr-1" />
                                  Completed
                                </Badge>
                              ) : (
                                <Button
                                  size="sm"
                                  onClick={() => markCompleteMutation.mutate(training.id)}
                                  className="bg-purple-600 hover:bg-purple-700"
                                >
                                  Mark Complete
                                </Button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Other Mandatory Training */}
                {mandatoryTrainings.filter(t => !t.ndis_worker_orientation).map(training => {
                  const completed = myCompletions.find(c => c.training_id === training.id && c.status === 'completed');
                  return (
                    <div key={training.id} className={`p-4 rounded-lg border ${
                      completed ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'
                    }`}>
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <h4 className="font-semibold text-slate-900">{training.title}</h4>
                            <Badge className="bg-red-100 text-red-700">Mandatory</Badge>
                          </div>
                          <p className="text-sm text-slate-600 mb-2">{training.description}</p>
                          {training.content_type !== 'external' && training.content_url && (
                            <a href={training.content_url} target="_blank" rel="noopener noreferrer" className="text-sm text-teal-600 hover:underline flex items-center gap-1">
                              <ExternalLink className="h-4 w-4" />
                              Start training
                            </a>
                          )}
                        </div>
                        {completed ? (
                          <Badge className="bg-green-600 text-white">
                            <CheckCircle className="h-3 w-3 mr-1" />
                            Completed
                          </Badge>
                        ) : (
                          <Badge className="bg-red-600 text-white">
                            <Clock className="h-3 w-3 mr-1" />
                            Required
                          </Badge>
                        )}
                      </div>
                    </div>
                  );
                })}

                {mandatoryTrainings.length === 0 && ndisCore.length === 0 && (
                  <div className="text-center py-8">
                    <CheckCircle className="h-12 w-12 mx-auto text-green-500 mb-4" />
                    <p className="text-slate-500">No required training at this time</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* My Certificates */}
          <TabsContent value="completed">
            <Card>
              <CardHeader>
                <CardTitle>My Certificates</CardTitle>
              </CardHeader>
              <CardContent>
                {myCompletions.filter(c => c.status === 'completed').length === 0 ? (
                  <div className="text-center py-12">
                    <Award className="h-12 w-12 mx-auto text-slate-300 mb-4" />
                    <p className="text-slate-500">No certificates yet</p>
                    <p className="text-sm text-slate-400 mt-1">Complete training or upload external certificates</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {myCompletions
                      .filter(c => c.status === 'completed')
                      .sort((a, b) => new Date(b.completed_at) - new Date(a.completed_at))
                      .map(cert => (
                        <div key={cert.id} className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                          <div className="flex items-start justify-between mb-2">
                            <div className="flex-1">
                              <h4 className="font-semibold text-slate-900">{cert.training_title}</h4>
                              {cert.issuing_organization && (
                                <p className="text-sm text-slate-600">{cert.issuing_organization}</p>
                              )}
                              {cert.credential_number && (
                                <p className="text-xs text-slate-500">Credential: {cert.credential_number}</p>
                              )}
                            </div>
                            {cert.expires_at ? (
                              parseISO(cert.expires_at) < new Date() ? (
                                <Badge className="bg-red-100 text-red-700">Expired</Badge>
                              ) : differenceInDays(parseISO(cert.expires_at), new Date()) < 60 ? (
                                <Badge className="bg-amber-100 text-amber-700">
                                  Expires {format(parseISO(cert.expires_at), 'dd MMM yyyy')}
                                </Badge>
                              ) : (
                                <Badge className="bg-green-100 text-green-700">Valid</Badge>
                              )
                            ) : (
                              <Badge className="bg-blue-100 text-blue-700">No Expiry</Badge>
                            )}
                          </div>

                          {cert.skills_acquired && cert.skills_acquired.length > 0 && (
                            <div className="flex flex-wrap gap-1 mb-2">
                              {cert.skills_acquired.map((skill, idx) => (
                                <Badge key={idx} variant="outline" className="text-xs">
                                  {skill}
                                </Badge>
                              ))}
                            </div>
                          )}

                          <div className="flex items-center gap-3 text-xs text-slate-500">
                            <span>Completed: {format(parseISO(cert.completed_at), 'dd MMM yyyy')}</span>
                            {cert.certificate_url && (
                              <Button size="sm" variant="link" className="h-auto p-0 text-xs" asChild>
                                <a href={cert.certificate_url} target="_blank" rel="noopener noreferrer">
                                  <Download className="h-3 w-3 mr-1" />
                                  View Certificate
                                </a>
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Available Training */}
          <TabsContent value="available">
            <Card>
              <CardHeader>
                <CardTitle>Available Training</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {trainings.filter(t => !t.is_mandatory && !t.ndis_worker_orientation && !completedIds.includes(t.id)).map(training => (
                  <div key={training.id} className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h4 className="font-semibold text-slate-900 mb-1">{training.title}</h4>
                        <p className="text-sm text-slate-600 mb-2">{training.description}</p>
                        
                        {training.skills_gained && training.skills_gained.length > 0 && (
                          <div className="flex flex-wrap gap-1 mb-2">
                            <span className="text-xs text-slate-500">Skills:</span>
                            {training.skills_gained.map((skill, idx) => (
                              <Badge key={idx} variant="outline" className="text-xs">
                                {skill}
                              </Badge>
                            ))}
                          </div>
                        )}

                        <div className="flex items-center gap-3 text-xs text-slate-500">
                          <span>{training.duration_minutes} min</span>
                          {training.content_url && (
                            <a href={training.content_url} target="_blank" rel="noopener noreferrer" className="text-teal-600 hover:underline flex items-center gap-1">
                              <ExternalLink className="h-3 w-3" />
                              Access
                            </a>
                          )}
                        </div>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => markCompleteMutation.mutate(training.id)}
                        variant="outline"
                      >
                        Mark Complete
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Upload Certificate Dialog */}
      <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Upload External Certificate</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Certificate Name *</Label>
              <Input
                value={uploadFormData.training_title}
                onChange={(e) => setUploadFormData(prev => ({ ...prev, training_title: e.target.value }))}
                placeholder="e.g., First Aid Certificate, Manual Handling"
              />
            </div>

            <div className="space-y-2">
              <Label>Issuing Organization *</Label>
              <Input
                value={uploadFormData.issuing_organization}
                onChange={(e) => setUploadFormData(prev => ({ ...prev, issuing_organization: e.target.value }))}
                placeholder="e.g., St John Ambulance, Red Cross"
              />
            </div>

            <div className="space-y-2">
              <Label>Credential Number</Label>
              <Input
                value={uploadFormData.credential_number}
                onChange={(e) => setUploadFormData(prev => ({ ...prev, credential_number: e.target.value }))}
                placeholder="Certificate ID or reference number"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Completion Date *</Label>
                <Input
                  type="date"
                  value={uploadFormData.completed_at}
                  onChange={(e) => setUploadFormData(prev => ({ ...prev, completed_at: e.target.value }))}
                />
              </div>

              <div className="space-y-2">
                <Label>Valid For (months)</Label>
                <Input
                  type="number"
                  value={uploadFormData.expires_at}
                  onChange={(e) => setUploadFormData(prev => ({ ...prev, expires_at: e.target.value }))}
                  placeholder="e.g., 12, 24"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Upload Certificate File *</Label>
              <Input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={handleFileChange}
              />
              <p className="text-xs text-slate-500">PDF, JPG, or PNG format</p>
            </div>

            <div className="flex gap-3 justify-end pt-4">
              <Button variant="outline" onClick={() => setUploadDialogOpen(false)}>
                Cancel
              </Button>
              <Button 
                onClick={handleUploadSubmit}
                disabled={uploadCertificateMutation.isPending}
                className="bg-teal-600 hover:bg-teal-700"
              >
                <Upload className="h-4 w-4 mr-2" />
                {uploadCertificateMutation.isPending ? 'Uploading...' : 'Upload Certificate'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}