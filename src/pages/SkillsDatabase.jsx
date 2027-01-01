import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { 
  Search, Award, Users, Filter, Download, CheckCircle
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { format } from 'date-fns';

export default function SkillsDatabase() {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterSkill, setFilterSkill] = useState('all');
  const [filterDisability, setFilterDisability] = useState('all');

  const { data: workers = [], isLoading: loadingWorkers } = useQuery({
    queryKey: ['workers'],
    queryFn: () => base44.entities.Worker.filter({ status: 'active' })
  });

  const { data: completions = [], isLoading: loadingCompletions } = useQuery({
    queryKey: ['trainingCompletions'],
    queryFn: () => base44.entities.TrainingCompletion.filter({ status: 'completed' })
  });

  const { data: trainings = [] } = useQuery({
    queryKey: ['trainings'],
    queryFn: () => base44.entities.Training.list()
  });

  const skillsData = useMemo(() => {
    // Extract all unique skills from workers and training completions
    const allSkills = new Set();
    const allDisabilities = new Set();

    workers.forEach(worker => {
      worker.skills?.forEach(skill => allSkills.add(skill));
      
      // Get skills from completed trainings
      const workerCompletions = completions.filter(c => c.worker_email === worker.user_email);
      workerCompletions.forEach(comp => {
        comp.skills_acquired?.forEach(skill => allSkills.add(skill));
      });

      // Get related disabilities from training
      workerCompletions.forEach(comp => {
        const training = trainings.find(t => t.id === comp.training_id);
        training?.related_disability_types?.forEach(disability => allDisabilities.add(disability));
      });
    });

    // Build worker profiles with all skills
    const workerProfiles = workers.map(worker => {
      const workerCompletions = completions.filter(c => c.worker_email === worker.user_email);
      const allWorkerSkills = [
        ...(worker.skills || []),
        ...workerCompletions.flatMap(c => c.skills_acquired || [])
      ];
      const uniqueSkills = [...new Set(allWorkerSkills)];

      const relatedDisabilities = [...new Set(
        workerCompletions.flatMap(comp => {
          const training = trainings.find(t => t.id === comp.training_id);
          return training?.related_disability_types || [];
        })
      )];

      const certifications = workerCompletions.map(c => ({
        title: c.training_title,
        completed_at: c.completed_at,
        expires_at: c.expires_at,
        issuing_organization: c.issuing_organization
      }));

      return {
        ...worker,
        all_skills: uniqueSkills,
        related_disabilities: relatedDisabilities,
        certifications,
        certification_count: certifications.length
      };
    });

    return {
      allSkills: Array.from(allSkills).sort(),
      allDisabilities: Array.from(allDisabilities).sort(),
      workerProfiles
    };
  }, [workers, completions, trainings]);

  const filteredWorkers = useMemo(() => {
    return skillsData.workerProfiles.filter(worker => {
      const matchesSearch = 
        worker.first_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        worker.last_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        worker.all_skills.some(skill => skill.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesSkill = filterSkill === 'all' || worker.all_skills.includes(filterSkill);
      const matchesDisability = filterDisability === 'all' || worker.related_disabilities.includes(filterDisability);

      return matchesSearch && matchesSkill && matchesDisability;
    });
  }, [skillsData, searchQuery, filterSkill, filterDisability]);

  const handleExport = () => {
    const csvContent = [
      ['Worker Name', 'Email', 'Skills', 'Certifications', 'Specializations'],
      ...filteredWorkers.map(w => [
        `${w.first_name} ${w.last_name}`,
        w.user_email,
        w.all_skills.join('; '),
        w.certification_count,
        w.related_disabilities.join('; ')
      ])
    ].map(row => row.join(',')).join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `skills-database-${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
  };

  if (loadingWorkers || loadingCompletions) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" text="Loading skills database..." />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 flex items-center gap-3">
              <Award className="h-8 w-8 text-teal-600" />
              Skills Database
            </h1>
            <p className="text-slate-500 mt-1">Searchable worker skills and certifications</p>
          </div>
          <Button onClick={handleExport} variant="outline">
            <Download className="h-4 w-4 mr-2" />
            Export CSV
          </Button>
        </div>

        {/* Summary */}
        <div className="grid sm:grid-cols-3 gap-4 mb-6">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Total Workers</p>
                  <p className="text-2xl font-bold text-slate-900">{workers.length}</p>
                </div>
                <Users className="h-8 w-8 text-slate-400" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Unique Skills</p>
                  <p className="text-2xl font-bold text-teal-600">{skillsData.allSkills.length}</p>
                </div>
                <Award className="h-8 w-8 text-teal-400" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Total Certificates</p>
                  <p className="text-2xl font-bold text-blue-600">{completions.length}</p>
                </div>
                <CheckCircle className="h-8 w-8 text-blue-400" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Search and Filters */}
        <Card className="mb-6">
          <CardContent className="p-4">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by name or skill..."
                  className="pl-10"
                />
              </div>

              <Select value={filterSkill} onValueChange={setFilterSkill}>
                <SelectTrigger className="w-full sm:w-64">
                  <SelectValue placeholder="Filter by skill" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Skills</SelectItem>
                  {skillsData.allSkills.map(skill => (
                    <SelectItem key={skill} value={skill}>{skill}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={filterDisability} onValueChange={setFilterDisability}>
                <SelectTrigger className="w-full sm:w-64">
                  <SelectValue placeholder="Filter by specialization" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Specializations</SelectItem>
                  {skillsData.allDisabilities.map(disability => (
                    <SelectItem key={disability} value={disability}>{disability}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Worker Results */}
        <Card>
          <CardHeader>
            <CardTitle>Workers ({filteredWorkers.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {filteredWorkers.length === 0 ? (
              <div className="text-center py-12">
                <Users className="h-12 w-12 mx-auto text-slate-300 mb-4" />
                <p className="text-slate-500">No workers match your search</p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredWorkers.map(worker => (
                  <div key={worker.id} className="p-4 bg-slate-50 rounded-lg border border-slate-200 hover:bg-white transition-colors">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <Link 
                          to={createPageUrl(`WorkerDetail?id=${worker.id}`)}
                          className="font-semibold text-slate-900 hover:text-teal-600"
                        >
                          {worker.first_name} {worker.last_name}
                        </Link>
                        <p className="text-sm text-slate-600">{worker.user_email}</p>
                      </div>
                      <Badge className="bg-teal-100 text-teal-700">
                        {worker.certification_count} certificate{worker.certification_count !== 1 ? 's' : ''}
                      </Badge>
                    </div>

                    {worker.all_skills.length > 0 && (
                      <div className="mb-2">
                        <p className="text-xs font-medium text-slate-500 mb-1">Skills & Competencies:</p>
                        <div className="flex flex-wrap gap-1">
                          {worker.all_skills.map((skill, idx) => (
                            <Badge key={idx} variant="outline" className="text-xs">
                              {skill}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    {worker.related_disabilities.length > 0 && (
                      <div>
                        <p className="text-xs font-medium text-slate-500 mb-1">Specializations:</p>
                        <div className="flex flex-wrap gap-1">
                          {worker.related_disabilities.map((disability, idx) => (
                            <Badge key={idx} className="bg-blue-100 text-blue-700 text-xs">
                              {disability}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    {worker.languages && worker.languages.length > 0 && (
                      <div className="mt-2 text-xs text-slate-600">
                        Languages: {worker.languages.join(', ')}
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
  );
}