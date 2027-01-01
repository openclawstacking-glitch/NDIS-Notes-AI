import React, { useState } from 'react';
import { Plus, Target, Edit2, Trash2, Check, X } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";

export default function GoalManager({ goals = [], onGoalsChange }) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    target_date: '',
    status: 'active'
  });

  const statusColors = {
    active: 'bg-teal-100 text-teal-700',
    in_progress: 'bg-blue-100 text-blue-700',
    achieved: 'bg-green-100 text-green-700',
    on_hold: 'bg-slate-100 text-slate-700'
  };

  const openDialog = (goal = null) => {
    if (goal) {
      setEditingGoal(goal);
      setFormData({
        title: goal.title,
        description: goal.description || '',
        target_date: goal.target_date || '',
        status: goal.status || 'active'
      });
    } else {
      setEditingGoal(null);
      setFormData({
        title: '',
        description: '',
        target_date: '',
        status: 'active'
      });
    }
    setIsDialogOpen(true);
  };

  const handleSave = () => {
    if (!formData.title.trim()) return;

    const newGoal = {
      id: editingGoal?.id || `goal_${Date.now()}`,
      ...formData
    };

    let updatedGoals;
    if (editingGoal) {
      updatedGoals = goals.map(g => g.id === editingGoal.id ? newGoal : g);
    } else {
      updatedGoals = [...goals, newGoal];
    }

    onGoalsChange(updatedGoals);
    setIsDialogOpen(false);
  };

  const handleDelete = (goalId) => {
    const updatedGoals = goals.filter(g => g.id !== goalId);
    onGoalsChange(updatedGoals);
  };

  return (
    <Card className="border-slate-200">
      <CardHeader className="flex flex-row items-center justify-between pb-4">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Target className="h-5 w-5 text-teal-600" />
          NDIS Goals
        </CardTitle>
        <Button onClick={() => openDialog()} size="sm" className="bg-teal-600 hover:bg-teal-700">
          <Plus className="h-4 w-4 mr-1" />
          Add Goal
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        {goals.length === 0 ? (
          <div className="text-center py-8 text-slate-500">
            <Target className="h-12 w-12 mx-auto text-slate-300 mb-3" />
            <p>No goals added yet</p>
            <p className="text-sm mt-1">Add NDIS goals to link progress notes</p>
          </div>
        ) : (
          goals.map(goal => (
            <div 
              key={goal.id} 
              className="p-4 bg-slate-50 rounded-lg border border-slate-200"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <h4 className="font-medium text-slate-900">{goal.title}</h4>
                    <Badge className={statusColors[goal.status] || statusColors.active}>
                      {goal.status?.replace('_', ' ') || 'Active'}
                    </Badge>
                  </div>
                  {goal.description && (
                    <p className="text-sm text-slate-600 mt-1">{goal.description}</p>
                  )}
                  {goal.target_date && (
                    <p className="text-xs text-slate-500 mt-2">
                      Target: {new Date(goal.target_date).toLocaleDateString('en-AU')}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <Button 
                    variant="ghost" 
                    size="icon"
                    onClick={() => openDialog(goal)}
                    className="h-8 w-8"
                  >
                    <Edit2 className="h-4 w-4 text-slate-500" />
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="icon"
                    onClick={() => handleDelete(goal.id)}
                    className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          ))
        )}
      </CardContent>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingGoal ? 'Edit Goal' : 'Add New Goal'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Goal Title *</Label>
              <Input
                value={formData.title}
                onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                placeholder="e.g., Improve daily living skills"
              />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                value={formData.description}
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Detailed description of the goal..."
                className="min-h-[80px]"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Target Date</Label>
                <Input
                  type="date"
                  value={formData.target_date}
                  onChange={(e) => setFormData(prev => ({ ...prev, target_date: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Status</Label>
                <Select 
                  value={formData.status} 
                  onValueChange={(val) => setFormData(prev => ({ ...prev, status: val }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="in_progress">In Progress</SelectItem>
                    <SelectItem value="achieved">Achieved</SelectItem>
                    <SelectItem value="on_hold">On Hold</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} className="bg-teal-600 hover:bg-teal-700">
              {editingGoal ? 'Save Changes' : 'Add Goal'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}