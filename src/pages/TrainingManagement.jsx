import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { 
  BookOpen, Plus, Edit2, Trash2, Users, CheckCircle, 
  Clock, Award, AlertCircle
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import { toast } from 'sonner';

export default function TrainingManagement() {
  const queryClient = useQueryClient();
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [editingTraining, setEditingTraining] = useState(null);

  const { data: trainings = [], isLoading } = useQuery({
    queryKey: ['trainings'],
    queryFn: () => base44.entities.Training.list()
  });

  const { data: completions = [] } = useQuery({
    queryKey: ['trainingCompletions'],
    queryFn: () => base44.entities.TrainingCompletion.list()
  });

  const { data: workers = [] } = useQuery({
    queryKey: ['workers'],
    queryFn: () => base44.entities.Worker.list()
  });

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: 'skills',
    content_type: 'document',
    content_url: '',
    duration_minutes: 30,
    is_mandatory: false,
    ndis_worker_orientation: false,
    core_module_number: '',
    renewal_period_months: null,
    passing_score: 80,
    skills_gained: [],
    related_disability_types: [],
    status: 'active'
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.Training.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trainings'] });
      toast.success('Training created');
      setShowCreateDialog(false);
      resetForm();
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Training.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trainings'] });
      toast.success('Training updated');
      setShowCreateDialog(false);
      setEditingTraining(null);
      resetForm();
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Training.update(id, { status: 'archived' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trainings'] });
      toast.success('Training archived');
    }
  });

  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      category: 'skills',
      content_type: 'document',
      content_url: '',
      duration_minutes: 30,
      is_mandatory: false,
      ndis_worker_orientation: false,
      core_module_number: '',
      renewal_period_months: null,
      passing_score: 80,
      skills_gained: [],
      related_disability_types: [],
      status: 'active'
    });
  };

  const handleEdit = (training) => {
    setEditingTraining(training);
    setFormData(training);
    setShowCreateDialog(true);
  };

  const handleSubmit = () => {
    if (!formData.title) {
      toast.error('Title required');
      return;
    }

    if (editingTraining) {
      updateMutation.mutate({ id: editingTraining.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const getCompletionRate = (trainingId) => {
    const completed = completions.filter(c => 
      c.training_id === trainingId && c.status === 'completed'
    ).length;
    return workers.length > 0 ? Math.round((completed / workers.length) * 100) : 0;
  };

  const activeTrainings = trainings.filter(t => t.status === 'active');
  const ndisOrientation = activeTrainings.filter(t => t.ndis_worker_orientation);
  const mandatoryTrainings = activeTrainings.filter(t => t.is_mandatory);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" text="Loading trainings..." />
      </div>
    );
  }

  const categoryConfig = {
    ndis_core: { label: 'NDIS Core', color: 'bg-purple-100 text-purple-700' },
    compliance: { label: 'Compliance', color: 'bg-red-100 text-red-700' },
    skills: { label: 'Skills', color: 'bg-blue-100 text-blue-700' },
    safety: { label: 'Safety', color: 'bg-amber-100 text-amber-700' },
    onboarding: { label: 'Onboarding', color: 'bg-green-100 text-green-700' },
    professional_development: { label: 'Professional Dev', color: 'bg-teal-100 text-teal-700' }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 flex items-center gap-3">
              <BookOpen className="h-8 w-8 text-teal-600" />
              Training Management
            </h1>
            <p className="text-slate-500 mt-1">Manage worker training and certifications</p>
          </div>
          <Button onClick={() => setShowCreateDialog(true)} className="bg-teal-600 hover:bg-teal-700">
            <Plus className="h-4 w-4 mr-2" />
            New Training
          </Button>
        </div>

        {/* Summary Stats */}
        <div className="grid sm:grid-cols-4 gap-4 mb-6">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Active Trainings</p>
                  <p className="text-2xl font-bold text-teal-600">{activeTrainings.length}</p>
                </div>
                <BookOpen className="h-8 w-8 text-teal-400" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">NDIS Core Modules</p>
                  <p className="text-2xl font-bold text-purple-600">{ndisOrientation.length}</p>
                </div>
                <Award className="h-8 w-8 text-purple-400" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Mandatory</p>
                  <p className="text-2xl font-bold text-red-600">{mandatoryTrainings.length}</p>
                </div>
                <AlertCircle className="h-8 w-8 text-red-400" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Workers</p>
                  <p className="text-2xl font-bold text-slate-900">{workers.length}</p>
                </div>
                <Users className="h-8 w-8 text-slate-400" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* NDIS Core Modules */}
        {ndisOrientation.length > 0 && (
          <Card className="mb-6 border-purple-200">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Award className="h-5 w-5 text-purple-600" />
                NDIS Worker Orientation Modules
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {ndisOrientation.map(training => {
                const completionRate = getCompletionRate(training.id);
                return (
                  <div key={training.id} className="p-4 bg-purple-50 rounded-lg border border-purple-200">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <h3 className="font-semibold text-slate-900">{training.title}</h3>
                        {training.core_module_number && (
                          <Badge className="bg-purple-600 text-white mt-1">
                            {training.core_module_number}
                          </Badge>
                        )}
                        <p className="text-sm text-slate-600 mt-2">{training.description}</p>
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" variant="ghost" onClick={() => handleEdit(training)}>
                          <Edit2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center gap-4 text-sm">
                      <span className="text-slate-600">
                        {completionRate}% workers completed ({completions.filter(c => c.training_id === training.id && c.status === 'completed').length}/{workers.length})
                      </span>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}

        {/* Training List by Category */}
        {Object.entries(categoryConfig).filter(([key]) => key !== 'ndis_core').map(([category, config]) => {
          const categoryTrainings = activeTrainings.filter(t => t.category === category);
          if (categoryTrainings.length === 0) return null;

          return (
            <Card key={category} className="mb-6">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BookOpen className="h-5 w-5 text-teal-600" />
                  {config.label} ({categoryTrainings.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {categoryTrainings.map(training => {
                  const completionRate = getCompletionRate(training.id);
                  const completedCount = completions.filter(c => c.training_id === training.id && c.status === 'completed').length;

                  return (
                    <div key={training.id} className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-semibold text-slate-900">{training.title}</h3>
                            <Badge className={config.color}>{config.label}</Badge>
                            {training.is_mandatory && (
                              <Badge className="bg-red-100 text-red-700">Mandatory</Badge>
                            )}
                          </div>
                          <p className="text-sm text-slate-600 mb-3">{training.description}</p>
                          
                          {training.skills_gained && training.skills_gained.length > 0 && (
                            <div className="flex flex-wrap gap-1 mb-2">
                              {training.skills_gained.map((skill, idx) => (
                                <Badge key={idx} variant="outline" className="text-xs">
                                  {skill}
                                </Badge>
                              ))}
                            </div>
                          )}

                          <div className="flex items-center gap-4 text-xs text-slate-500">
                            <span>{training.duration_minutes} min</span>
                            {training.renewal_period_months && (
                              <span>Renews every {training.renewal_period_months} months</span>
                            )}
                            <span className="flex items-center gap-1">
                              <Users className="h-3 w-3" />
                              {completedCount}/{workers.length} completed ({completionRate}%)
                            </span>
                          </div>
                        </div>

                        <div className="flex gap-2">
                          <Button size="sm" variant="ghost" onClick={() => handleEdit(training)}>
                            <Edit2 className="h-4 w-4" />
                          </Button>
                          <Button 
                            size="sm" 
                            variant="ghost" 
                            onClick={() => {
                              if (confirm('Archive this training?')) {
                                deleteMutation.mutate(training.id);
                              }
                            }}
                          >
                            <Trash2 className="h-4 w-4 text-red-600" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          );
        })}

        {activeTrainings.length === 0 && (
          <Card>
            <CardContent className="p-12 text-center">
              <BookOpen className="h-12 w-12 mx-auto text-slate-300 mb-4" />
              <p className="text-slate-500">No trainings created yet</p>
              <p className="text-sm text-slate-400 mt-1">Create trainings to track worker development</p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Create/Edit Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={(open) => {
        setShowCreateDialog(open);
        if (!open) {
          setEditingTraining(null);
          resetForm();
        }
      }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingTraining ? 'Edit Training' : 'Create New Training'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Title *</Label>
              <Input
                value={formData.title}
                onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                placeholder="e.g., First Aid Certificate"
              />
            </div>

            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                value={formData.description}
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                placeholder="What does this training cover?"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Category</Label>
                <Select 
                  value={formData.category} 
                  onValueChange={(v) => setFormData(prev => ({ ...prev, category: v }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ndis_core">NDIS Core Module</SelectItem>
                    <SelectItem value="compliance">Compliance</SelectItem>
                    <SelectItem value="skills">Skills</SelectItem>
                    <SelectItem value="safety">Safety</SelectItem>
                    <SelectItem value="onboarding">Onboarding</SelectItem>
                    <SelectItem value="professional_development">Professional Development</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Content Type</Label>
                <Select 
                  value={formData.content_type} 
                  onValueChange={(v) => setFormData(prev => ({ ...prev, content_type: v }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="video">Video</SelectItem>
                    <SelectItem value="document">Document</SelectItem>
                    <SelectItem value="quiz">Quiz</SelectItem>
                    <SelectItem value="interactive">Interactive</SelectItem>
                    <SelectItem value="external">External Certificate</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {formData.category === 'ndis_core' && (
              <div className="space-y-2">
                <Label>Core Module Number</Label>
                <Input
                  value={formData.core_module_number}
                  onChange={(e) => setFormData(prev => ({ ...prev, core_module_number: e.target.value }))}
                  placeholder="e.g., Module 1, Module 2"
                />
              </div>
            )}

            <div className="space-y-2">
              <Label>Content URL</Label>
              <Input
                value={formData.content_url}
                onChange={(e) => setFormData(prev => ({ ...prev, content_url: e.target.value }))}
                placeholder="https://..."
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Duration (minutes)</Label>
                <Input
                  type="number"
                  value={formData.duration_minutes}
                  onChange={(e) => setFormData(prev => ({ ...prev, duration_minutes: parseInt(e.target.value) }))}
                />
              </div>

              <div className="space-y-2">
                <Label>Renewal Period (months)</Label>
                <Input
                  type="number"
                  value={formData.renewal_period_months || ''}
                  onChange={(e) => setFormData(prev => ({ 
                    ...prev, 
                    renewal_period_months: e.target.value ? parseInt(e.target.value) : null 
                  }))}
                  placeholder="Leave empty if no renewal"
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="mandatory"
                  checked={formData.is_mandatory}
                  onCheckedChange={(v) => setFormData(prev => ({ ...prev, is_mandatory: v }))}
                />
                <Label htmlFor="mandatory" className="cursor-pointer">Mandatory for all workers</Label>
              </div>

              <div className="flex items-center gap-2">
                <Checkbox
                  id="ndis"
                  checked={formData.ndis_worker_orientation}
                  onCheckedChange={(v) => setFormData(prev => ({ ...prev, ndis_worker_orientation: v }))}
                />
                <Label htmlFor="ndis" className="cursor-pointer">Part of NDIS Worker Orientation</Label>
              </div>
            </div>

            <div className="flex gap-3 justify-end pt-4">
              <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
                Cancel
              </Button>
              <Button 
                onClick={handleSubmit}
                disabled={createMutation.isPending || updateMutation.isPending}
                className="bg-teal-600 hover:bg-teal-700"
              >
                {editingTraining ? 'Update' : 'Create'} Training
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}