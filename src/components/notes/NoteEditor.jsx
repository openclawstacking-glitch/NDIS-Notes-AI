import React, { useState, useEffect, useRef } from 'react';
import { Save, CheckCircle, AlertCircle, Edit2, Shield, Clock, AlertTriangle } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import AIDisclaimer from "@/components/ui/AIDisclaimer";
import ComplianceScoreCard from "@/components/compliance/ComplianceScoreCard";
import { toast } from 'sonner';

const OFFLINE_DRAFT_KEY = 'ndis_note_draft_';

/**
 * NDIS-COMPLIANT NOTE EDITOR
 * 
 * CRITICAL SAFETY RULES:
 * 1. AI content is ALWAYS marked as "Draft – Human Review Required"
 * 2. Approval requires explicit checkbox confirmation
 * 3. Drafts auto-save locally every few seconds (offline support)
 * 4. Compliance score shown before approval
 * 5. Nothing is saved/submitted without user action
 */
export default function NoteEditor({ 
  noteData, 
  onSave, 
  onApprove,
  isSaving = false,
  existingNote = null,
  participantId = null
}) {
  const [editedNote, setEditedNote] = useState({
    activities_performed: '',
    participant_engagement: '',
    outcomes_goals: '',
    observations: '',
    risks_incidents: '',
    next_steps: '',
    final_note: '',
    support_category: '',
    funding_category: ''
  });
  const [approvalConfirmed, setApprovalConfirmed] = useState(false);
  const [hasEdits, setHasEdits] = useState(false);
  const [lastAutoSave, setLastAutoSave] = useState(null);
  const [complianceData, setComplianceData] = useState(null);
  const autoSaveRef = useRef(null);
  const draftKey = `${OFFLINE_DRAFT_KEY}${participantId || 'new'}`;

  // Load from noteData or existingNote
  useEffect(() => {
    const source = existingNote || noteData;
    if (source) {
      setEditedNote({
        activities_performed: source.activities_performed || '',
        participant_engagement: source.participant_engagement || '',
        outcomes_goals: source.outcomes_goals || '',
        observations: source.observations || '',
        risks_incidents: source.risks_incidents || '',
        next_steps: source.next_steps || '',
        final_note: source.final_note || source.ai_generated_draft || '',
        support_category: source.support_category || '',
        funding_category: source.funding_category || ''
      });
      setApprovalConfirmed(existingNote?.approval_confirmation || false);
      
      // Run compliance check
      runComplianceCheck(source);
    }
  }, [noteData, existingNote]);

  // Load draft from localStorage on mount
  useEffect(() => {
    const savedDraft = localStorage.getItem(draftKey);
    if (savedDraft && !noteData && !existingNote) {
      const parsed = JSON.parse(savedDraft);
      setEditedNote(parsed.note);
      setLastAutoSave(new Date(parsed.savedAt));
      toast.info('Restored draft from local storage');
    }
  }, [draftKey]);

  // Auto-save draft every 10 seconds
  useEffect(() => {
    if (hasEdits) {
      autoSaveRef.current = setInterval(() => {
        saveDraftLocally();
      }, 10000);
    }
    return () => {
      if (autoSaveRef.current) clearInterval(autoSaveRef.current);
    };
  }, [hasEdits, editedNote]);

  const saveDraftLocally = () => {
    const draft = {
      note: editedNote,
      savedAt: new Date().toISOString()
    };
    localStorage.setItem(draftKey, JSON.stringify(draft));
    setLastAutoSave(new Date());
  };

  const runComplianceCheck = (noteContent) => {
    // Local compliance checking (would integrate with AI in production)
    const issues = [];
    let score = 100;

    // Check for missing required fields
    if (!noteContent.activities_performed?.trim()) {
      issues.push({ field: 'Activities', importance: 'critical', explanation: 'Activities performed is required for NDIS documentation' });
      score -= 20;
    }
    if (!noteContent.participant_engagement?.trim()) {
      issues.push({ field: 'Engagement', importance: 'important', explanation: 'Participant engagement shows person-centred support' });
      score -= 10;
    }
    if (!noteContent.outcomes_goals?.trim()) {
      issues.push({ field: 'Outcomes', importance: 'important', explanation: 'Link to NDIS goals demonstrates progress' });
      score -= 10;
    }

    // Check for risky language patterns
    const languageFlags = [];
    const content = Object.values(noteContent).join(' ').toLowerCase();
    
    if (content.includes('refused') && !content.includes('choice')) {
      languageFlags.push({
        issue_type: 'non_person_centered',
        original_text: 'refused',
        suggestion: 'chose not to / declined',
        explanation: 'Use person-centred language that respects autonomy'
      });
      score -= 5;
    }
    
    if (content.includes('non-compliant') || content.includes('noncompliant')) {
      languageFlags.push({
        issue_type: 'judgmental',
        original_text: 'non-compliant',
        suggestion: 'chose a different approach / expressed preference for',
        explanation: 'Avoid judgmental language that implies participant is at fault'
      });
      score -= 5;
    }

    // Check for risk indicators
    const riskIndicators = [];
    if (content.includes('fell') || content.includes('fall') || content.includes('tripped')) {
      riskIndicators.push({
        type: 'injury',
        severity: 'medium',
        description: 'Fall or injury mentioned - may require incident report',
        requires_incident: true
      });
    }
    if (content.includes('medication') && (content.includes('miss') || content.includes('forgot') || content.includes('error'))) {
      riskIndicators.push({
        type: 'medication',
        severity: 'high',
        description: 'Medication issue detected - requires review',
        requires_incident: true
      });
    }

    setComplianceData({
      compliance_score: Math.max(0, score),
      missing_fields: issues,
      language_flags: languageFlags,
      risk_indicators: riskIndicators,
      overall_status: score >= 80 ? 'compliant' : score >= 60 ? 'needs_review' : 'non_compliant'
    });
  };

  const handleFieldChange = (field, value) => {
    const newNote = { ...editedNote, [field]: value };
    setEditedNote(newNote);
    setHasEdits(true);
    
    // Rebuild final note from sections
    const finalNote = `**Activities Performed:**
${newNote.activities_performed}

**Participant Engagement:**
${newNote.participant_engagement}

**Outcomes & Goal Progress:**
${newNote.outcomes_goals}

**Observations:**
${newNote.observations}

**Risks or Incidents:**
${newNote.risks_incidents || 'Nil to report'}

**Next Steps:**
${newNote.next_steps}`;
    
    setEditedNote(prev => ({ ...prev, final_note: finalNote }));
    
    // Re-run compliance check
    runComplianceCheck(newNote);
  };

  const handleSaveDraft = () => {
    // Clear local draft
    localStorage.removeItem(draftKey);
    
    onSave({
      ...editedNote,
      status: 'draft',
      approval_confirmation: false,
      ai_generated_draft: noteData?.ai_generated_draft || null
    });
  };

  const handleSubmitForReview = () => {
    localStorage.removeItem(draftKey);
    
    onSave({
      ...editedNote,
      status: 'pending_review',
      approval_confirmation: false,
      submitted_at: new Date().toISOString(),
      ai_generated_draft: noteData?.ai_generated_draft || null
    });
  };

  const handleApprove = () => {
    if (!approvalConfirmed) {
      toast.error('Please confirm you have reviewed this note');
      return;
    }
    
    // Check compliance score
    if (complianceData && complianceData.compliance_score < 60) {
      toast.error('Compliance score too low. Please address the issues before approval.');
      return;
    }
    
    localStorage.removeItem(draftKey);
    
    onApprove({
      ...editedNote,
      status: 'approved',
      approval_confirmation: true,
      approved_at: new Date().toISOString(),
      compliance_score_at_approval: complianceData?.compliance_score,
      ai_generated_draft: noteData?.ai_generated_draft || null
    });
  };

  const sections = [
    { key: 'activities_performed', label: 'Activities Performed *', placeholder: 'Describe the support activities provided during this session...', required: true },
    { key: 'participant_engagement', label: 'Participant Engagement', placeholder: 'How did the participant engage with the activities? Their mood, responses, preferences...' },
    { key: 'outcomes_goals', label: 'Outcomes & Goal Progress', placeholder: 'What outcomes were observed? How does this link to their NDIS goals?' },
    { key: 'observations', label: 'Observations', placeholder: 'Any behavioural, health, or environmental observations...' },
    { key: 'risks_incidents', label: 'Risks or Incidents', placeholder: 'Note any risks, near misses, or incidents. Write "Nil to report" if none...' },
    { key: 'next_steps', label: 'Next Steps', placeholder: 'Recommendations for future sessions, follow-ups needed...' }
  ];

  return (
    <div className="space-y-6">
      {/* AI Disclaimer - ALWAYS VISIBLE */}
      {noteData?.ai_generated_draft && (
        <AIDisclaimer variant="default" />
      )}

      {/* Compliance Score Card */}
      {complianceData && (
        <ComplianceScoreCard 
          complianceData={complianceData} 
          showDetails={true}
        />
      )}

      <Card className="border-slate-200">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Edit2 className="h-5 w-5 text-teal-600" />
              Review & Edit Progress Note
            </CardTitle>
            <Badge className="bg-amber-100 text-amber-700">
              <Clock className="h-3 w-3 mr-1" />
              Draft – Not Approved
            </Badge>
          </div>
          {lastAutoSave && (
            <p className="text-xs text-slate-500 flex items-center gap-1 mt-2">
              <CheckCircle className="h-3 w-3 text-green-500" />
              Auto-saved locally at {lastAutoSave.toLocaleTimeString()}
            </p>
          )}
        </CardHeader>
        
        <CardContent className="space-y-6">
          {sections.map(section => (
            <div key={section.key} className="space-y-2">
              <Label className="text-sm font-medium text-slate-700">
                {section.label}
              </Label>
              <Textarea
                value={editedNote[section.key]}
                onChange={(e) => handleFieldChange(section.key, e.target.value)}
                placeholder={section.placeholder}
                className={`min-h-[100px] resize-none ${
                  section.required && !editedNote[section.key]?.trim() 
                    ? 'border-amber-300 focus:border-amber-500' 
                    : ''
                }`}
              />
            </div>
          ))}

          {/* Risk Warning */}
          {complianceData?.risk_indicators?.length > 0 && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-red-600 mt-0.5" />
                <div>
                  <p className="font-medium text-red-800">Risk Indicators Detected</p>
                  <p className="text-sm text-red-700 mt-1">
                    This note contains content that may require an incident report. 
                    Please review and create an incident if necessary before approving.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Approval Confirmation */}
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <Checkbox
                id="approval"
                checked={approvalConfirmed}
                onCheckedChange={setApprovalConfirmed}
                className="mt-0.5"
              />
              <div>
                <label 
                  htmlFor="approval" 
                  className="text-sm font-medium text-amber-800 cursor-pointer"
                >
                  I have reviewed and approve this note
                </label>
                <p className="text-xs text-amber-700 mt-1">
                  By checking this box, I confirm that:
                </p>
                <ul className="text-xs text-amber-700 mt-1 list-disc list-inside space-y-0.5">
                  <li>I have verified all information is accurate</li>
                  <li>The content uses person-centred, respectful language</li>
                  <li>Any AI-generated content has been reviewed and corrected</li>
                  <li>I take responsibility for this documentation</li>
                </ul>
              </div>
            </div>
          </div>
        </CardContent>
        
        <CardFooter className="flex flex-col gap-3 pt-4">
          <div className="flex flex-col sm:flex-row gap-3 w-full">
            <Button
              variant="outline"
              onClick={handleSaveDraft}
              disabled={isSaving}
              className="flex-1 h-12"
            >
              <Save className="h-4 w-4 mr-2" />
              Save Draft
            </Button>
            <Button
              variant="outline"
              onClick={handleSubmitForReview}
              disabled={isSaving}
              className="flex-1 h-12 border-blue-200 text-blue-700 hover:bg-blue-50"
            >
              <Shield className="h-4 w-4 mr-2" />
              Submit for Review
            </Button>
            <Button
              onClick={handleApprove}
              disabled={!approvalConfirmed || isSaving || (complianceData?.compliance_score < 60)}
              className="flex-1 h-12 bg-teal-600 hover:bg-teal-700"
            >
              <CheckCircle className="h-4 w-4 mr-2" />
              Approve & Save
            </Button>
          </div>
          
          {/* Offline Notice */}
          <div className="w-full p-2 bg-slate-100 rounded text-xs text-slate-500 text-center">
            ✓ Drafts saved locally • Works offline • Your data is never lost
          </div>
        </CardFooter>
      </Card>
    </div>
  );
}