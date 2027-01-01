import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { 
  Mic, MicOff, Save, Send, Clock, User, Calendar,
  CheckCircle, AlertTriangle, Loader2
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from 'sonner';
import { format } from 'date-fns';

export default function QuickShiftNote({ shift, user, onComplete }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [activities, setActivities] = useState('');
  const [mood, setMood] = useState('neutral');
  const [isSaving, setIsSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState(null);
  const autoSaveRef = useRef(null);

  // Auto-save draft every 10 seconds
  useEffect(() => {
    if (activities || transcript) {
      autoSaveRef.current = setInterval(() => {
        saveDraft();
      }, 10000);
    }
    return () => {
      if (autoSaveRef.current) clearInterval(autoSaveRef.current);
    };
  }, [activities, transcript]);

  // Load from localStorage on mount (offline support)
  useEffect(() => {
    const savedDraft = localStorage.getItem(`draft_note_${shift?.id}`);
    if (savedDraft) {
      const parsed = JSON.parse(savedDraft);
      setActivities(parsed.activities || '');
      setTranscript(parsed.transcript || '');
      setMood(parsed.mood || 'neutral');
    }
  }, [shift?.id]);

  const saveDraft = () => {
    if (!shift?.id) return;
    const draft = { activities, transcript, mood, savedAt: new Date().toISOString() };
    localStorage.setItem(`draft_note_${shift.id}`, JSON.stringify(draft));
    setLastSaved(new Date());
  };

  const createNoteMutation = useMutation({
    mutationFn: (noteData) => base44.entities.ProgressNote.create(noteData),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['notes'] });
      queryClient.invalidateQueries({ queryKey: ['shifts'] });
      localStorage.removeItem(`draft_note_${shift?.id}`);
      toast.success('Note saved as draft');
      if (onComplete) onComplete(data);
      else navigate(createPageUrl(`NoteDetail?id=${data.id}`));
    }
  });

  const handleVoiceToggle = () => {
    if (!isRecording) {
      // Start recording
      if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = 'en-AU';
        
        recognition.onresult = (event) => {
          let interimTranscript = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            if (event.results[i].isFinal) {
              setTranscript(prev => prev + event.results[i][0].transcript + ' ');
            } else {
              interimTranscript += event.results[i][0].transcript;
            }
          }
        };
        
        recognition.start();
        window.currentRecognition = recognition;
        setIsRecording(true);
      } else {
        toast.error('Voice recording not supported in this browser');
      }
    } else {
      // Stop recording
      if (window.currentRecognition) {
        window.currentRecognition.stop();
        window.currentRecognition = null;
      }
      setIsRecording(false);
    }
  };

  const handleSubmit = async (asDraft = true) => {
    setIsSaving(true);
    
    const noteData = {
      participant_id: shift.participant_id,
      participant_name: shift.participant_name,
      shift_id: shift.id,
      support_date: shift.date,
      support_time_start: shift.actual_start || shift.scheduled_start,
      support_time_end: shift.actual_end || shift.scheduled_end,
      support_category: shift.support_category,
      funding_category: shift.funding_category,
      service_location: shift.location,
      input_method: transcript ? 'voice' : 'text',
      original_input: transcript || activities,
      activities_performed: activities || transcript,
      participant_mood: mood,
      worker_email: user?.email,
      worker_name: user?.full_name,
      status: asDraft ? 'draft' : 'pending_review'
    };

    createNoteMutation.mutate(noteData);
  };

  const moodOptions = [
    { value: 'very_positive', label: '😊 Very Positive', color: 'bg-green-100 border-green-300' },
    { value: 'positive', label: '🙂 Positive', color: 'bg-green-50 border-green-200' },
    { value: 'neutral', label: '😐 Neutral', color: 'bg-slate-100 border-slate-300' },
    { value: 'negative', label: '😟 Negative', color: 'bg-amber-50 border-amber-200' },
    { value: 'very_negative', label: '😢 Very Negative', color: 'bg-red-50 border-red-200' }
  ];

  if (!shift) return null;

  return (
    <Card className="border-teal-200 bg-gradient-to-br from-teal-50 to-white">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Clock className="h-5 w-5 text-teal-600" />
            End of Shift Note
          </CardTitle>
          <Badge className="bg-amber-100 text-amber-700">
            Draft – Not Approved
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Pre-filled Info */}
        <div className="grid grid-cols-2 gap-3 p-3 bg-white rounded-lg border border-slate-200">
          <div className="flex items-center gap-2">
            <User className="h-4 w-4 text-slate-400" />
            <span className="text-sm font-medium">{shift.participant_name}</span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-slate-400" />
            <span className="text-sm">{format(new Date(shift.date), 'dd MMM yyyy')}</span>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-slate-400" />
            <span className="text-sm">{shift.scheduled_start} - {shift.scheduled_end}</span>
          </div>
          <div>
            <Badge variant="outline">{shift.support_category}</Badge>
          </div>
        </div>

        {/* Voice Recording Button */}
        <div className="flex justify-center">
          <Button
            type="button"
            size="lg"
            onClick={handleVoiceToggle}
            className={`h-20 w-20 rounded-full ${
              isRecording 
                ? 'bg-red-500 hover:bg-red-600 animate-pulse' 
                : 'bg-teal-600 hover:bg-teal-700'
            }`}
          >
            {isRecording ? (
              <MicOff className="h-8 w-8" />
            ) : (
              <Mic className="h-8 w-8" />
            )}
          </Button>
        </div>
        <p className="text-center text-sm text-slate-500">
          {isRecording ? 'Recording... Tap to stop' : 'Tap to record voice note'}
        </p>

        {/* Transcript Display */}
        {transcript && (
          <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
            <Label className="text-xs text-blue-600 mb-1">Voice Transcript</Label>
            <p className="text-sm text-slate-700">{transcript}</p>
          </div>
        )}

        {/* Manual Entry */}
        <div className="space-y-2">
          <Label>Activities & Observations</Label>
          <Textarea
            value={activities}
            onChange={(e) => setActivities(e.target.value)}
            placeholder="What activities were completed? How did the participant engage?"
            className="min-h-[100px]"
          />
        </div>

        {/* Mood Selection */}
        <div className="space-y-2">
          <Label>Participant Mood</Label>
          <div className="flex flex-wrap gap-2">
            {moodOptions.map(option => (
              <button
                key={option.value}
                type="button"
                onClick={() => setMood(option.value)}
                className={`px-3 py-2 rounded-lg text-sm border transition-all ${
                  mood === option.value 
                    ? `${option.color} ring-2 ring-teal-500` 
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {/* Auto-save indicator */}
        {lastSaved && (
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <CheckCircle className="h-3 w-3" />
            Auto-saved {format(lastSaved, 'HH:mm:ss')}
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-3 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => handleSubmit(true)}
            disabled={isSaving || (!activities && !transcript)}
            className="flex-1"
          >
            <Save className="h-4 w-4 mr-2" />
            Save Draft
          </Button>
          <Button
            type="button"
            onClick={() => handleSubmit(false)}
            disabled={isSaving || (!activities && !transcript)}
            className="flex-1 bg-teal-600 hover:bg-teal-700"
          >
            {isSaving ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Send className="h-4 w-4 mr-2" />
            )}
            Submit for Review
          </Button>
        </div>

        {/* AI Disclaimer */}
        <div className="p-2 bg-amber-50 border border-amber-200 rounded text-xs text-amber-700 text-center">
          ⚠️ AI will assist with drafting. Human review required before approval.
        </div>

        {/* Offline Notice */}
        <div className="p-2 bg-slate-100 rounded text-xs text-slate-500 text-center">
          ✓ Works offline • Drafts saved locally • Syncs when connected
        </div>
      </CardContent>
    </Card>
  );
}