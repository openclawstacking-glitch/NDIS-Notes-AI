import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import { 
  Type, Mic, Camera, ArrowLeft, ArrowRight, 
  User, Calendar, Clock, CheckCircle 
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import VoiceRecorder from '@/components/notes/VoiceRecorder';
import PhotoCapture from '@/components/notes/PhotoCapture';
import NoteGenerator from '@/components/notes/NoteGenerator';
import NoteEditor from '@/components/notes/NoteEditor';
import AIDisclaimer from '@/components/ui/AIDisclaimer';
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import { toast } from 'sonner';

const INPUT_METHODS = [
  { id: 'text', label: 'Type Notes', icon: Type, description: 'Type your notes directly' },
  { id: 'voice', label: 'Voice Recording', icon: Mic, description: 'Record and transcribe' },
  { id: 'photo', label: 'Photo/Scan', icon: Camera, description: 'Capture handwritten notes' }
];

export default function CreateNote() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  
  // Get method from URL
  const urlParams = new URLSearchParams(window.location.search);
  const initialMethod = urlParams.get('method') || null;
  
  const [step, setStep] = useState(initialMethod ? 2 : 1);
  const [inputMethod, setInputMethod] = useState(initialMethod);
  const [selectedParticipant, setSelectedParticipant] = useState(null);
  const [supportDate, setSupportDate] = useState(new Date().toISOString().split('T')[0]);
  const [supportTimeStart, setSupportTimeStart] = useState('09:00');
  const [supportTimeEnd, setSupportTimeEnd] = useState('10:00');
  const [fundingCategory, setFundingCategory] = useState('core_supports');
  const [supportItemNumber, setSupportItemNumber] = useState('');
  const [hourlyRate, setHourlyRate] = useState(50);
  const [originalText, setOriginalText] = useState('');
  const [originalFileUrl, setOriginalFileUrl] = useState(null);
  const [generatedNote, setGeneratedNote] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const { data: user } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => base44.auth.me()
  });

  const { data: participants = [], isLoading: participantsLoading } = useQuery({
    queryKey: ['participants'],
    queryFn: () => base44.entities.Participant.filter({ status: 'active' })
  });

  const createNoteMutation = useMutation({
    mutationFn: (noteData) => base44.entities.ProgressNote.create(noteData),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['recentNotes'] });
      toast.success('Note saved successfully');
      navigate(createPageUrl(`NoteDetail?id=${data.id}`));
    }
  });

  const handleMethodSelect = (method) => {
    setInputMethod(method);
    setStep(2);
  };

  const handleTranscription = (text) => {
    setOriginalText(text);
    setStep(3);
  };

  const handleTextExtracted = (text) => {
    setOriginalText(text);
    setStep(3);
  };

  const handleNoteGenerated = (noteData) => {
    setGeneratedNote(noteData);
    setStep(4);
  };

  const handleSaveNote = async (noteData) => {
    if (!selectedParticipant) {
      toast.error('Please select a participant');
      return;
    }

    setIsSaving(true);
    
    // Calculate total cost
    const startTime = new Date(`2000-01-01 ${supportTimeStart}`);
    const endTime = new Date(`2000-01-01 ${supportTimeEnd}`);
    const hours = (endTime - startTime) / (1000 * 60 * 60);
    const totalCost = hours * hourlyRate;
    
    const fullNoteData = {
      participant_id: selectedParticipant.id,
      participant_name: `${selectedParticipant.first_name} ${selectedParticipant.last_name}`,
      support_date: supportDate,
      support_time_start: supportTimeStart,
      support_time_end: supportTimeEnd,
      funding_category: fundingCategory,
      support_item_number: supportItemNumber,
      hourly_rate: hourlyRate,
      total_cost: totalCost,
      input_method: inputMethod,
      original_input: originalText,
      original_file_url: originalFileUrl,
      worker_email: user?.email,
      worker_name: user?.full_name,
      ...noteData
    };

    // Log note creation to audit trail
    await base44.entities.AuditLog.create({
      action: 'note_created',
      entity_type: 'ProgressNote',
      user_email: user?.email,
      user_name: user?.full_name,
      user_role: user?.role,
      details: `Created note for ${fullNoteData.participant_name}`,
      new_values: { participant_id: fullNoteData.participant_id, status: fullNoteData.status }
    });

    createNoteMutation.mutate(fullNoteData);
    setIsSaving(false);
  };

  const handleApproveNote = async (noteData) => {
    handleSaveNote({
      ...noteData,
      approved_by: user?.email,
      approved_at: new Date().toISOString()
    });
  };

  const selectedParticipantData = participants.find(p => p.id === selectedParticipant?.id);

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Button 
            variant="ghost" 
            size="icon"
            onClick={() => step > 1 ? setStep(step - 1) : navigate(createPageUrl('Dashboard'))}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Create Progress Note</h1>
            <p className="text-slate-500">Step {step} of 4</p>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mb-8">
          <div className="flex gap-2">
            {[1, 2, 3, 4].map(s => (
              <div 
                key={s}
                className={`h-2 flex-1 rounded-full transition-colors ${
                  s <= step ? 'bg-teal-500' : 'bg-slate-200'
                }`}
              />
            ))}
          </div>
          <div className="flex justify-between mt-2 text-xs text-slate-500">
            <span>Choose Method</span>
            <span>Capture Notes</span>
            <span>Generate</span>
            <span>Review & Save</span>
          </div>
        </div>

        {/* Step 1: Select Method */}
        {step === 1 && (
          <div className="space-y-6">
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle>How would you like to capture your notes?</CardTitle>
              </CardHeader>
              <CardContent className="grid sm:grid-cols-3 gap-4">
                {INPUT_METHODS.map(method => (
                  <button
                    key={method.id}
                    onClick={() => handleMethodSelect(method.id)}
                    className="p-6 rounded-xl border-2 border-slate-200 hover:border-teal-500 hover:bg-teal-50 transition-all text-center group"
                  >
                    <method.icon className="h-10 w-10 mx-auto text-slate-400 group-hover:text-teal-600 transition-colors mb-3" />
                    <h3 className="font-semibold text-slate-900">{method.label}</h3>
                    <p className="text-sm text-slate-500 mt-1">{method.description}</p>
                  </button>
                ))}
              </CardContent>
            </Card>

            {/* Participant Selection */}
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="h-5 w-5 text-teal-600" />
                  Select Participant
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Select 
                  value={selectedParticipant?.id || ''} 
                  onValueChange={(val) => setSelectedParticipant(participants.find(p => p.id === val))}
                >
                  <SelectTrigger className="h-12">
                    <SelectValue placeholder="Choose a participant..." />
                  </SelectTrigger>
                  <SelectContent>
                    {participants.map(p => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.first_name} {p.last_name} {p.ndis_number ? `(${p.ndis_number})` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <div className="grid sm:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label>Support Date</Label>
                    <Input
                      type="date"
                      value={supportDate}
                      onChange={(e) => setSupportDate(e.target.value)}
                      className="h-12"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Start Time</Label>
                    <Input
                      type="time"
                      value={supportTimeStart}
                      onChange={(e) => setSupportTimeStart(e.target.value)}
                      className="h-12"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>End Time</Label>
                    <Input
                      type="time"
                      value={supportTimeEnd}
                      onChange={(e) => setSupportTimeEnd(e.target.value)}
                      className="h-12"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label>Funding Category</Label>
                    <Select value={fundingCategory} onValueChange={setFundingCategory}>
                      <SelectTrigger className="h-12">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="core_supports">Core Supports</SelectItem>
                        <SelectItem value="capacity_building">Capacity Building</SelectItem>
                        <SelectItem value="capital_supports">Capital Supports</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Support Item #</Label>
                    <Input
                      placeholder="e.g. 01_001_0123_1_1"
                      value={supportItemNumber}
                      onChange={(e) => setSupportItemNumber(e.target.value)}
                      className="h-12"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Hourly Rate ($)</Label>
                    <Input
                      type="number"
                      value={hourlyRate}
                      onChange={(e) => setHourlyRate(parseFloat(e.target.value) || 0)}
                      className="h-12"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Step 2: Capture Notes */}
        {step === 2 && (
          <div className="space-y-6">
            {/* Participant Info */}
            {selectedParticipant && (
              <Card className="bg-teal-50 border-teal-200">
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-teal-600 flex items-center justify-center text-white font-semibold">
                    {selectedParticipant.first_name?.[0]}{selectedParticipant.last_name?.[0]}
                  </div>
                  <div>
                    <p className="font-medium text-teal-900">
                      {selectedParticipant.first_name} {selectedParticipant.last_name}
                    </p>
                    <p className="text-sm text-teal-700">
                      {supportDate} • {supportTimeStart} - {supportTimeEnd}
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}

            {inputMethod === 'text' && (
              <Card className="border-slate-200">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Type className="h-5 w-5 text-teal-600" />
                    Type Your Notes
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Textarea
                    value={originalText}
                    onChange={(e) => setOriginalText(e.target.value)}
                    placeholder="Describe the support session... What activities did you do? How did the participant engage? Any observations or concerns?"
                    className="min-h-[200px] text-base"
                  />
                  <Button
                    onClick={() => setStep(3)}
                    disabled={!originalText.trim()}
                    className="w-full h-14 bg-teal-600 hover:bg-teal-700"
                  >
                    Continue to Generate Note
                    <ArrowRight className="h-5 w-5 ml-2" />
                  </Button>
                </CardContent>
              </Card>
            )}

            {inputMethod === 'voice' && (
              <div className="space-y-4">
                <VoiceRecorder 
                  onTranscriptionComplete={handleTranscription}
                  onFileUploaded={setOriginalFileUrl}
                />
              </div>
            )}

            {inputMethod === 'photo' && (
              <div className="space-y-4">
                <PhotoCapture 
                  onTextExtracted={handleTextExtracted}
                  onFileUploaded={setOriginalFileUrl}
                />
              </div>
            )}
          </div>
        )}

        {/* Step 3: Generate Note */}
        {step === 3 && (
          <div className="space-y-6">
            <NoteGenerator
              originalText={originalText}
              participant={selectedParticipantData}
              supportDate={supportDate}
              supportTimeStart={supportTimeStart}
              supportTimeEnd={supportTimeEnd}
              onNoteGenerated={handleNoteGenerated}
            />
          </div>
        )}

        {/* Step 4: Review & Save */}
        {step === 4 && generatedNote && (
          <div className="space-y-6">
            <NoteEditor
              noteData={generatedNote}
              onSave={handleSaveNote}
              onApprove={handleApproveNote}
              isSaving={isSaving || createNoteMutation.isPending}
            />
          </div>
        )}
      </div>
    </div>
  );
}