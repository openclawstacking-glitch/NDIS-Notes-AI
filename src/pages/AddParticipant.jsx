import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { ArrowLeft, User, Save, Plus } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import GoalManager from '@/components/participants/GoalManager';
import { toast } from 'sonner';

const SUPPORT_CATEGORIES = [
  'Core Supports',
  'Capacity Building',
  'Capital Supports',
  'Daily Living',
  'Community Participation',
  'Employment Support',
  'Transport',
  'Therapeutic Supports'
];

export default function AddParticipant() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    ndis_number: '',
    date_of_birth: '',
    primary_disability: '',
    support_categories: [],
    goals: [],
    notes: '',
    emergency_contact_name: '',
    emergency_contact_phone: '',
    status: 'active'
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.Participant.create(data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['participants'] });
      toast.success('Participant added successfully');
      navigate(createPageUrl(`ParticipantDetail?id=${data.id}`));
    }
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    
    if (!formData.first_name.trim() || !formData.last_name.trim()) {
      toast.error('Please enter first and last name');
      return;
    }

    createMutation.mutate(formData);
  };

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const toggleCategory = (category) => {
    setFormData(prev => ({
      ...prev,
      support_categories: prev.support_categories.includes(category)
        ? prev.support_categories.filter(c => c !== category)
        : [...prev.support_categories, category]
    }));
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Button 
            variant="ghost" 
            size="icon"
            onClick={() => navigate(createPageUrl('Participants'))}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Add Participant</h1>
            <p className="text-slate-500">Create a new participant profile</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Info */}
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <User className="h-5 w-5 text-teal-600" />
                Basic Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>First Name *</Label>
                  <Input
                    value={formData.first_name}
                    onChange={(e) => handleChange('first_name', e.target.value)}
                    placeholder="Enter first name"
                    className="h-12"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Last Name *</Label>
                  <Input
                    value={formData.last_name}
                    onChange={(e) => handleChange('last_name', e.target.value)}
                    placeholder="Enter last name"
                    className="h-12"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>NDIS Number</Label>
                  <Input
                    value={formData.ndis_number}
                    onChange={(e) => handleChange('ndis_number', e.target.value)}
                    placeholder="e.g., 123456789"
                    className="h-12"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Date of Birth</Label>
                  <Input
                    type="date"
                    value={formData.date_of_birth}
                    onChange={(e) => handleChange('date_of_birth', e.target.value)}
                    className="h-12"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Primary Disability</Label>
                <Input
                  value={formData.primary_disability}
                  onChange={(e) => handleChange('primary_disability', e.target.value)}
                  placeholder="e.g., Intellectual disability, Autism spectrum disorder"
                  className="h-12"
                />
              </div>
            </CardContent>
          </Card>

          {/* Support Categories */}
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle className="text-lg">Support Categories</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {SUPPORT_CATEGORIES.map(category => (
                  <button
                    key={category}
                    type="button"
                    onClick={() => toggleCategory(category)}
                    className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
                      formData.support_categories.includes(category)
                        ? 'bg-teal-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {category}
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Goals */}
          <GoalManager 
            goals={formData.goals}
            onGoalsChange={(goals) => handleChange('goals', goals)}
          />

          {/* Emergency Contact */}
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle className="text-lg">Emergency Contact</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Contact Name</Label>
                  <Input
                    value={formData.emergency_contact_name}
                    onChange={(e) => handleChange('emergency_contact_name', e.target.value)}
                    placeholder="Full name"
                    className="h-12"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Contact Phone</Label>
                  <Input
                    value={formData.emergency_contact_phone}
                    onChange={(e) => handleChange('emergency_contact_phone', e.target.value)}
                    placeholder="Phone number"
                    className="h-12"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Notes */}
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle className="text-lg">Additional Notes</CardTitle>
            </CardHeader>
            <CardContent>
              <Textarea
                value={formData.notes}
                onChange={(e) => handleChange('notes', e.target.value)}
                placeholder="Any additional information about this participant..."
                className="min-h-[100px]"
              />
            </CardContent>
          </Card>

          {/* Submit */}
          <div className="flex gap-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate(createPageUrl('Participants'))}
              className="flex-1 h-14"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={createMutation.isPending}
              className="flex-1 h-14 bg-teal-600 hover:bg-teal-700"
            >
              <Save className="h-5 w-5 mr-2" />
              {createMutation.isPending ? 'Saving...' : 'Save Participant'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}