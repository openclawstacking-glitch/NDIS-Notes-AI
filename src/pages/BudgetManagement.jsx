import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { Link } from 'react-router-dom';
import { 
  DollarSign, TrendingUp, AlertTriangle, Plus, Download,
  PieChart, BarChart3, Users, Calendar, CheckCircle, Clock
} from 'lucide-react';
import RoleGuard from '@/components/RoleGuard';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import { toast } from 'sonner';
import { format, differenceInDays } from 'date-fns';
import {
  PieChart as RechartsPie, Pie, Cell, ResponsiveContainer, 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend
} from 'recharts';

const COLORS = ['#0d9488', '#3b82f6', '#8b5cf6', '#f59e0b'];

export default function BudgetManagement() {
  const queryClient = useQueryClient();
  const [selectedParticipant, setSelectedParticipant] = useState('all');
  const [showCreateBudget, setShowCreateBudget] = useState(false);
  const [newBudget, setNewBudget] = useState({
    participant_id: '',
    plan_start_date: '',
    plan_end_date: '',
    core_supports_budget: 0,
    capacity_building_budget: 0,
    capital_supports_budget: 0
  });

  const { data: budgets = [], isLoading } = useQuery({
    queryKey: ['budgets'],
    queryFn: () => base44.entities.PlanBudget.list()
  });

  const { data: participants = [] } = useQuery({
    queryKey: ['participants'],
    queryFn: () => base44.entities.Participant.filter({ status: 'active' })
  });

  const { data: shifts = [] } = useQuery({
    queryKey: ['completedShifts'],
    queryFn: () => base44.entities.Shift.filter({ status: 'completed' })
  });

  const createBudgetMutation = useMutation({
    mutationFn: (data) => {
      const participant = participants.find(p => p.id === data.participant_id);
      return base44.entities.PlanBudget.create({
        ...data,
        participant_name: participant ? `${participant.first_name} ${participant.last_name}` : '',
        status: 'active'
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['budgets'] });
      setShowCreateBudget(false);
      setNewBudget({
        participant_id: '',
        plan_start_date: '',
        plan_end_date: '',
        core_supports_budget: 0,
        capacity_building_budget: 0,
        capital_supports_budget: 0
      });
      toast.success('Budget created');
    }
  });

  const filteredBudgets = selectedParticipant === 'all' 
    ? budgets 
    : budgets.filter(b => b.participant_id === selectedParticipant);

  // Calculate totals
  const totals = filteredBudgets.reduce((acc, budget) => {
    acc.totalBudget += (budget.core_supports_budget || 0) + (budget.capacity_building_budget || 0) + (budget.capital_supports_budget || 0);
    acc.totalSpent += (budget.core_supports_spent || 0) + (budget.capacity_building_spent || 0) + (budget.capital_supports_spent || 0);
    acc.coreTotal += budget.core_supports_budget || 0;
    acc.coreSpent += budget.core_supports_spent || 0;
    acc.capacityTotal += budget.capacity_building_budget || 0;
    acc.capacitySpent += budget.capacity_building_spent || 0;
    acc.capitalTotal += budget.capital_supports_budget || 0;
    acc.capitalSpent += budget.capital_supports_spent || 0;
    return acc;
  }, { totalBudget: 0, totalSpent: 0, coreTotal: 0, coreSpent: 0, capacityTotal: 0, capacitySpent: 0, capitalTotal: 0, capitalSpent: 0 });

  const pieData = [
    { name: 'Core Supports', value: totals.coreSpent, budget: totals.coreTotal },
    { name: 'Capacity Building', value: totals.capacitySpent, budget: totals.capacityTotal },
    { name: 'Capital Supports', value: totals.capitalSpent, budget: totals.capitalTotal }
  ].filter(d => d.budget > 0);

  // Budgets at risk (>80% used or expiring soon)
  const atRiskBudgets = filteredBudgets.filter(b => {
    const total = (b.core_supports_budget || 0) + (b.capacity_building_budget || 0) + (b.capital_supports_budget || 0);
    const spent = (b.core_supports_spent || 0) + (b.capacity_building_spent || 0) + (b.capital_supports_spent || 0);
    const usagePercent = total > 0 ? (spent / total) * 100 : 0;
    const daysUntilEnd = b.plan_end_date ? differenceInDays(new Date(b.plan_end_date), new Date()) : 999;
    return usagePercent > 80 || (daysUntilEnd <= 60 && daysUntilEnd > 0);
  });

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" text="Loading budgets..." />
      </div>
    );
  }

  return (
    <RoleGuard allowedRoles={['admin', 'coordinator', 'provider_admin']}>
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Budget Management</h1>
            <p className="text-slate-500 mt-1">Track NDIS plan budgets and spending</p>
          </div>
          <div className="flex gap-3">
            <Select value={selectedParticipant} onValueChange={setSelectedParticipant}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Filter by participant" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Participants</SelectItem>
                {participants.map(p => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.first_name} {p.last_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button onClick={() => setShowCreateBudget(true)} className="bg-teal-600 hover:bg-teal-700">
              <Plus className="h-4 w-4 mr-2" />
              Add Budget
            </Button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <Card className="border-slate-200">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Total Budget</p>
                  <p className="text-2xl font-bold text-slate-900">${totals.totalBudget.toLocaleString()}</p>
                </div>
                <DollarSign className="h-10 w-10 text-teal-100" />
              </div>
            </CardContent>
          </Card>
          <Card className="border-slate-200">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Total Spent</p>
                  <p className="text-2xl font-bold text-slate-900">${totals.totalSpent.toLocaleString()}</p>
                </div>
                <TrendingUp className="h-10 w-10 text-blue-100" />
              </div>
              <Progress 
                value={totals.totalBudget > 0 ? (totals.totalSpent / totals.totalBudget) * 100 : 0} 
                className="mt-3 h-2" 
              />
            </CardContent>
          </Card>
          <Card className="border-slate-200">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Remaining</p>
                  <p className="text-2xl font-bold text-green-600">
                    ${(totals.totalBudget - totals.totalSpent).toLocaleString()}
                  </p>
                </div>
                <CheckCircle className="h-10 w-10 text-green-100" />
              </div>
            </CardContent>
          </Card>
          <Card className={`border-slate-200 ${atRiskBudgets.length > 0 ? 'border-amber-200 bg-amber-50' : ''}`}>
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">At Risk</p>
                  <p className="text-2xl font-bold text-amber-600">{atRiskBudgets.length}</p>
                </div>
                <AlertTriangle className={`h-10 w-10 ${atRiskBudgets.length > 0 ? 'text-amber-200' : 'text-slate-100'}`} />
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid lg:grid-cols-3 gap-6 mb-8">
          {/* Pie Chart */}
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle className="text-lg">Spending by Category</CardTitle>
            </CardHeader>
            <CardContent>
              {pieData.length === 0 ? (
                <p className="text-center text-slate-500 py-8">No spending data</p>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <RechartsPie>
                      <Pie
                        data={pieData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="value"
                        label={({ name, value }) => `${name}: $${value.toLocaleString()}`}
                      >
                        {pieData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value) => `$${value.toLocaleString()}`} />
                    </RechartsPie>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Category Breakdown */}
          <Card className="lg:col-span-2 border-slate-200">
            <CardHeader>
              <CardTitle className="text-lg">Category Breakdown</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <div className="flex justify-between text-sm mb-2">
                  <span className="font-medium text-slate-700">Core Supports</span>
                  <span className="text-slate-500">
                    ${totals.coreSpent.toLocaleString()} / ${totals.coreTotal.toLocaleString()}
                  </span>
                </div>
                <Progress 
                  value={totals.coreTotal > 0 ? (totals.coreSpent / totals.coreTotal) * 100 : 0} 
                  className="h-3" 
                />
              </div>
              <div>
                <div className="flex justify-between text-sm mb-2">
                  <span className="font-medium text-slate-700">Capacity Building</span>
                  <span className="text-slate-500">
                    ${totals.capacitySpent.toLocaleString()} / ${totals.capacityTotal.toLocaleString()}
                  </span>
                </div>
                <Progress 
                  value={totals.capacityTotal > 0 ? (totals.capacitySpent / totals.capacityTotal) * 100 : 0} 
                  className="h-3" 
                />
              </div>
              <div>
                <div className="flex justify-between text-sm mb-2">
                  <span className="font-medium text-slate-700">Capital Supports</span>
                  <span className="text-slate-500">
                    ${totals.capitalSpent.toLocaleString()} / ${totals.capitalTotal.toLocaleString()}
                  </span>
                </div>
                <Progress 
                  value={totals.capitalTotal > 0 ? (totals.capitalSpent / totals.capitalTotal) * 100 : 0} 
                  className="h-3" 
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Budget List */}
        <Card className="border-slate-200">
          <CardHeader>
            <CardTitle className="text-lg">Participant Budgets</CardTitle>
          </CardHeader>
          <CardContent>
            {filteredBudgets.length === 0 ? (
              <p className="text-center text-slate-500 py-8">No budgets found</p>
            ) : (
              <div className="space-y-4">
                {filteredBudgets.map(budget => {
                  const total = (budget.core_supports_budget || 0) + (budget.capacity_building_budget || 0) + (budget.capital_supports_budget || 0);
                  const spent = (budget.core_supports_spent || 0) + (budget.capacity_building_spent || 0) + (budget.capital_supports_spent || 0);
                  const percentage = total > 0 ? (spent / total) * 100 : 0;
                  const daysRemaining = budget.plan_end_date ? differenceInDays(new Date(budget.plan_end_date), new Date()) : null;
                  const isAtRisk = percentage > 80 || (daysRemaining !== null && daysRemaining <= 60 && daysRemaining > 0);

                  return (
                    <div 
                      key={budget.id}
                      className={`p-4 rounded-lg border ${isAtRisk ? 'border-amber-200 bg-amber-50' : 'border-slate-200 bg-slate-50'}`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-3">
                            <h3 className="font-semibold text-slate-900">{budget.participant_name}</h3>
                            {isAtRisk && (
                              <Badge className="bg-amber-100 text-amber-700">
                                <AlertTriangle className="h-3 w-3 mr-1" />
                                At Risk
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-slate-500 mt-1">
                            {budget.plan_start_date && format(new Date(budget.plan_start_date), 'dd MMM yyyy')} - 
                            {budget.plan_end_date && format(new Date(budget.plan_end_date), 'dd MMM yyyy')}
                            {daysRemaining !== null && daysRemaining > 0 && (
                              <span className="ml-2 text-slate-400">({daysRemaining} days remaining)</span>
                            )}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-slate-900">
                            ${spent.toLocaleString()} <span className="text-slate-400">/ ${total.toLocaleString()}</span>
                          </p>
                          <p className="text-sm text-slate-500">{Math.round(percentage)}% used</p>
                        </div>
                      </div>
                      <Progress value={percentage} className="mt-3 h-2" />
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Create Budget Dialog */}
        <Dialog open={showCreateBudget} onOpenChange={setShowCreateBudget}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Create Plan Budget</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Participant</Label>
                <Select 
                  value={newBudget.participant_id} 
                  onValueChange={(v) => setNewBudget(prev => ({ ...prev, participant_id: v }))}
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
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Plan Start</Label>
                  <Input 
                    type="date"
                    value={newBudget.plan_start_date}
                    onChange={(e) => setNewBudget(prev => ({ ...prev, plan_start_date: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Plan End</Label>
                  <Input 
                    type="date"
                    value={newBudget.plan_end_date}
                    onChange={(e) => setNewBudget(prev => ({ ...prev, plan_end_date: e.target.value }))}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Core Supports Budget ($)</Label>
                <Input 
                  type="number"
                  value={newBudget.core_supports_budget}
                  onChange={(e) => setNewBudget(prev => ({ ...prev, core_supports_budget: parseFloat(e.target.value) || 0 }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Capacity Building Budget ($)</Label>
                <Input 
                  type="number"
                  value={newBudget.capacity_building_budget}
                  onChange={(e) => setNewBudget(prev => ({ ...prev, capacity_building_budget: parseFloat(e.target.value) || 0 }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Capital Supports Budget ($)</Label>
                <Input 
                  type="number"
                  value={newBudget.capital_supports_budget}
                  onChange={(e) => setNewBudget(prev => ({ ...prev, capital_supports_budget: parseFloat(e.target.value) || 0 }))}
                />
              </div>
              <div className="flex justify-end gap-3 pt-4">
                <Button variant="outline" onClick={() => setShowCreateBudget(false)}>Cancel</Button>
                <Button 
                  onClick={() => createBudgetMutation.mutate(newBudget)}
                  disabled={!newBudget.participant_id}
                  className="bg-teal-600 hover:bg-teal-700"
                >
                  Create Budget
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
    </RoleGuard>
  );
}