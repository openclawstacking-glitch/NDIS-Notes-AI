import React, { useState, useRef, useEffect } from 'react';
import { Mic, Square, Play, Pause, Trash2, Check, Loader2 } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { base44 } from '@/api/base44Client';

export default function VoiceRecorder({ onTranscriptionComplete, onFileUploaded }) {
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [audioBlob, setAudioBlob] = useState(null);
  const [audioUrl, setAudioUrl] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [error, setError] = useState(null);
  
  const mediaRecorderRef = useRef(null);
  const audioRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const startRecording = async () => {
    try {
      setError(null);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        setAudioBlob(blob);
        setAudioUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingTime(0);
      timerRef.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
    } catch (err) {
      setError('Could not access microphone. Please check permissions.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerRef.current) clearInterval(timerRef.current);
    }
  };

  const togglePlayback = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const handleAudioEnded = () => {
    setIsPlaying(false);
  };

  const clearRecording = () => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioBlob(null);
    setAudioUrl(null);
    setRecordingTime(0);
  };

  const transcribeAudio = async () => {
    if (!audioBlob) return;
    
    setIsTranscribing(true);
    setError(null);
    
    try {
      // Upload the audio file
      const file = new File([audioBlob], 'recording.webm', { type: 'audio/webm' });
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      
      if (onFileUploaded) {
        onFileUploaded(file_url);
      }

      // Transcribe using AI
      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `You are a professional transcription service. Transcribe the following audio recording accurately in Australian English. 
        
Important rules:
- Transcribe exactly what is said
- Use proper punctuation and formatting
- If any part is unclear or inaudible, mark it as [inaudible]
- Do not add, interpret, or embellish any content
- Maintain the speaker's original meaning

Return ONLY the transcription text, nothing else.`,
        file_urls: [file_url]
      });

      onTranscriptionComplete(result);
    } catch (err) {
      setError('Failed to transcribe audio. Please try again.');
    } finally {
      setIsTranscribing(false);
    }
  };

  return (
    <Card className="bg-slate-50 border-slate-200">
      <CardContent className="p-6">
        <div className="flex flex-col items-center gap-6">
          {/* Recording visualization */}
          <div className={`w-32 h-32 rounded-full flex items-center justify-center transition-all duration-300 ${
            isRecording 
              ? 'bg-red-100 animate-pulse ring-4 ring-red-200' 
              : audioBlob 
                ? 'bg-teal-100 ring-4 ring-teal-200' 
                : 'bg-slate-200'
          }`}>
            {isRecording ? (
              <div className="flex flex-col items-center">
                <div className="w-4 h-4 bg-red-500 rounded-full animate-pulse mb-2" />
                <span className="text-lg font-mono font-medium text-red-700">
                  {formatTime(recordingTime)}
                </span>
              </div>
            ) : audioBlob ? (
              <span className="text-lg font-mono font-medium text-teal-700">
                {formatTime(recordingTime)}
              </span>
            ) : (
              <Mic className="h-12 w-12 text-slate-400" />
            )}
          </div>

          {/* Controls */}
          <div className="flex items-center gap-3">
            {!isRecording && !audioBlob && (
              <Button
                size="lg"
                onClick={startRecording}
                className="bg-teal-600 hover:bg-teal-700 h-14 px-8 text-base"
              >
                <Mic className="h-5 w-5 mr-2" />
                Start Recording
              </Button>
            )}

            {isRecording && (
              <Button
                size="lg"
                variant="destructive"
                onClick={stopRecording}
                className="h-14 px-8 text-base"
              >
                <Square className="h-5 w-5 mr-2" />
                Stop Recording
              </Button>
            )}

            {audioBlob && !isRecording && (
              <>
                <Button
                  size="lg"
                  variant="outline"
                  onClick={togglePlayback}
                  className="h-14 px-6"
                >
                  {isPlaying ? (
                    <><Pause className="h-5 w-5 mr-2" /> Pause</>
                  ) : (
                    <><Play className="h-5 w-5 mr-2" /> Play</>
                  )}
                </Button>
                
                <Button
                  size="lg"
                  variant="outline"
                  onClick={clearRecording}
                  className="h-14 px-6 text-red-600 border-red-200 hover:bg-red-50"
                >
                  <Trash2 className="h-5 w-5 mr-2" />
                  Clear
                </Button>
                
                <Button
                  size="lg"
                  onClick={transcribeAudio}
                  disabled={isTranscribing}
                  className="bg-teal-600 hover:bg-teal-700 h-14 px-8 text-base"
                >
                  {isTranscribing ? (
                    <><Loader2 className="h-5 w-5 mr-2 animate-spin" /> Transcribing...</>
                  ) : (
                    <><Check className="h-5 w-5 mr-2" /> Use Recording</>
                  )}
                </Button>
              </>
            )}
          </div>

          {audioUrl && (
            <audio
              ref={audioRef}
              src={audioUrl}
              onEnded={handleAudioEnded}
              className="hidden"
            />
          )}

          {error && (
            <p className="text-sm text-red-600 text-center">{error}</p>
          )}

          <p className="text-sm text-slate-500 text-center max-w-md">
            Tap "Start Recording" to begin. Speak clearly about the support session. 
            Your recording will be transcribed to text for review.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}