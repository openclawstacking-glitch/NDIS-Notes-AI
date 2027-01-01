import React, { useState } from 'react';
import { Sparkles, Loader2, RefreshCw } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import AIDisclaimer from "@/components/ui/AIDisclaimer";
import { base44 } from '@/api/base44Client';

const SUPPORT_CATEGORIES = [
  'Core Supports',
  'Capacity Building',
  'Capital Supports',
  'Daily Living',
  'Community Participation',
  'Employment Support',
  'Transport',
  'Therapeutic Supports',
  'Behaviour Support',
  'Health & Wellbeing'
];

export default function NoteGenerator({ 
  originalText, 
  participant, 
  onNoteGenerated,
  supportDate,
  supportTimeStart,
  supportTimeEnd
}) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedGoals, setSelectedGoals] = useState([]);
  const [generatedNote, setGeneratedNote] = useState(null);
  const [error, setError] = useState(null);

  const participantGoals = participant?.goals || [];

  const generateNote = async () => {
    if (!originalText?.trim()) {
      setError('Please provide input text first.');
      return;
    }

    setIsGenerating(true);
    setError(null);

    try {
      const selectedGoalDetails = participantGoals
        .filter(g => selectedGoals.includes(g.id))
        .map(g => `- ${g.title}: ${g.description}`)
        .join('\n');

      const prompt = `You are an expert NDIS progress note writer for Australian disability support services.

Generate a professional, NDIS-compliant progress note based on the following information.

PARTICIPANT: ${participant?.first_name} ${participant?.last_name}
DATE: ${supportDate || 'Not specified'}
TIME: ${supportTimeStart || ''} - ${supportTimeEnd || ''}
SUPPORT CATEGORY: ${selectedCategory || 'Not specified'}

PARTICIPANT'S NDIS GOALS:
${selectedGoalDetails || 'No specific goals selected'}

RAW NOTES/OBSERVATIONS:
${originalText}

---

CRITICAL RULES:
1. ONLY use information explicitly provided in the raw notes - DO NOT invent or assume facts
2. Use neutral, professional, objective language
3. Write in third person
4. Do not provide medical diagnoses or clinical interpretations
5. Do not provide legal advice
6. If information for a section is not available in the raw notes, write "Not documented in this session"
7. Link activities and outcomes to the participant's NDIS goals where relevant
8. Use Australian English spelling

Generate the note with these sections:

**Activities Performed:**
[What support activities were provided]

**Participant Engagement:**
[How the participant engaged with the activities]

**Outcomes & Goal Progress:**
[Outcomes observed, linked to NDIS goals where applicable]

**Observations:**
[Any behavioural or environmental observations noted]

**Risks or Incidents:**
[Any risks or incidents - write "Nil to report" if none mentioned]

**Next Steps:**
[Recommendations for future sessions]

Remember: This is a DRAFT that requires human review. Only include information that was explicitly provided.`;

      const result = await base44.integrations.Core.InvokeLLM({
        prompt
      });

      const noteData = {
        activities_performed: extractSection(result, 'Activities Performed'),
        participant_engagement: extractSection(result, 'Participant Engagement'),
        outcomes_goals: extractSection(result, 'Outcomes & Goal Progress'),
        observations: extractSection(result, 'Observations'),
        risks_incidents: extractSection(result, 'Risks or Incidents'),
        next_steps: extractSection(result, 'Next Steps'),
        ai_generated_draft: result,
        linked_goal_ids: selectedGoals,
        support_category: selectedCategory
      };

      setGeneratedNote(noteData);
      onNoteGenerated(noteData);
    } catch (err) {
      setError('Failed to generate note. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  const extractSection = (text, sectionName) => {
    const regex = new RegExp(`\\*\\*${sectionName}:\\*\\*\\s*([\\s\\S]*?)(?=\\*\\*|$)`, 'i');
    const match = text.match(regex);
    return match ? match[1].trim() : '';
  };

  const toggleGoal = (goalId) => {
    setSelectedGoals(prev => 
      prev.includes(goalId) 
        ? prev.filter(id => id !== goalId)
        : [...prev, goalId]
    );
  };

  return (
    <Card className="border-slate-200">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Sparkles className="h-5 w-5 text-teal-600" />
          Generate NDIS Progress Note
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <AIDisclaimer />

        {/* Original Text Preview */}
        <div className="space-y-2">
          <Label className="text-sm font-medium text-slate-700">Original Input</Label>
          <div className="bg-slate-50 rounded-lg p-4 text-sm text-slate-600 max-h-40 overflow-y-auto">
            {originalText || 'No input provided yet'}
          </div>
        </div>

        {/* Support Category */}
        <div className="space-y-2">
          <Label className="text-sm font-medium text-slate-700">Support Category</Label>
          <Select value={selectedCategory} onValueChange={setSelectedCategory}>
            <SelectTrigger className="h-12">
              <SelectValue placeholder="Select support category" />
            </SelectTrigger>
            <SelectContent>
              {SUPPORT_CATEGORIES.map(cat => (
                <SelectItem key={cat} value={cat}>{cat}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Goals Selection */}
        {participantGoals.length > 0 && (
          <div className="space-y-3">
            <Label className="text-sm font-medium text-slate-700">Link to NDIS Goals</Label>
            <div className="space-y-2">
              {participantGoals.filter(g => g.status === 'active' || g.status === 'in_progress').map(goal => (
                <button
                  key={goal.id}
                  type="button"
                  onClick={() => toggleGoal(goal.id)}
                  className={`w-full text-left p-3 rounded-lg border transition-all ${
                    selectedGoals.includes(goal.id)
                      ? 'border-teal-500 bg-teal-50'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <p className="font-medium text-sm">{goal.title}</p>
                  {goal.description && (
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2">{goal.description}</p>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {error && (
          <p className="text-sm text-red-600">{error}</p>
        )}

        <Button
          onClick={generateNote}
          disabled={isGenerating || !originalText?.trim()}
          className="w-full h-14 bg-teal-600 hover:bg-teal-700 text-base"
        >
          {isGenerating ? (
            <><Loader2 className="h-5 w-5 mr-2 animate-spin" /> Generating Note...</>
          ) : generatedNote ? (
            <><RefreshCw className="h-5 w-5 mr-2" /> Regenerate Note</>
          ) : (
            <><Sparkles className="h-5 w-5 mr-2" /> Generate Progress Note</>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}