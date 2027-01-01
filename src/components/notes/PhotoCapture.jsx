import React, { useState, useRef } from 'react';
import { Camera, Upload, X, RotateCcw, Check, Loader2, ZoomIn, ZoomOut } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { base44 } from '@/api/base44Client';

export default function PhotoCapture({ onTextExtracted, onFileUploaded }) {
  const [image, setImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState(null);
  const [showCamera, setShowCamera] = useState(false);
  
  const fileInputRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const startCamera = async () => {
    try {
      setError(null);
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment' } 
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setShowCamera(true);
    } catch (err) {
      setError('Could not access camera. Please check permissions or use file upload.');
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
    }
    setShowCamera(false);
  };

  const capturePhoto = () => {
    if (videoRef.current) {
      const canvas = document.createElement('canvas');
      canvas.width = videoRef.current.videoWidth;
      canvas.height = videoRef.current.videoHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(videoRef.current, 0, 0);
      
      canvas.toBlob((blob) => {
        setImage(blob);
        setImagePreview(URL.createObjectURL(blob));
        stopCamera();
      }, 'image/jpeg', 0.9);
    }
  };

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        setError('Please select an image file.');
        return;
      }
      setImage(file);
      setImagePreview(URL.createObjectURL(file));
      setError(null);
    }
  };

  const clearImage = () => {
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImage(null);
    setImagePreview(null);
  };

  const extractText = async () => {
    if (!image) return;
    
    setIsProcessing(true);
    setError(null);
    
    try {
      // Upload the image
      const file = image instanceof File ? image : new File([image], 'photo.jpg', { type: 'image/jpeg' });
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      
      if (onFileUploaded) {
        onFileUploaded(file_url);
      }

      // Extract text using AI vision
      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `You are an expert OCR system specialized in reading handwritten and printed notes.

Analyze this image and extract ALL text content accurately.

Important rules:
1. Extract text exactly as written - do not interpret or change meaning
2. Preserve the original structure and formatting where possible
3. If any text is unclear or unreadable, mark it as [Unreadable]
4. Do not guess at unclear text - accuracy is critical
5. If the image contains no text or is not a document, respond with "No readable text found in this image."
6. Use Australian English spelling conventions

Return ONLY the extracted text, nothing else.`,
        file_urls: [file_url]
      });

      onTextExtracted(result);
    } catch (err) {
      setError('Failed to extract text from image. Please try again or use a clearer image.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <Card className="bg-slate-50 border-slate-200">
      <CardContent className="p-6">
        <div className="flex flex-col items-center gap-6">
          {/* Camera view */}
          {showCamera && (
            <div className="relative w-full max-w-md">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                className="w-full rounded-lg"
              />
              <div className="absolute bottom-4 left-0 right-0 flex justify-center gap-3">
                <Button
                  size="lg"
                  variant="outline"
                  onClick={stopCamera}
                  className="bg-white/90 h-12"
                >
                  <X className="h-5 w-5" />
                </Button>
                <Button
                  size="lg"
                  onClick={capturePhoto}
                  className="bg-teal-600 hover:bg-teal-700 h-14 w-14 rounded-full"
                >
                  <Camera className="h-6 w-6" />
                </Button>
              </div>
            </div>
          )}

          {/* Image preview */}
          {imagePreview && !showCamera && (
            <div className="relative w-full max-w-md">
              <img
                src={imagePreview}
                alt="Captured note"
                className="w-full rounded-lg shadow-md"
              />
              <Button
                size="icon"
                variant="secondary"
                onClick={clearImage}
                className="absolute top-2 right-2 h-8 w-8 bg-white/90"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          )}

          {/* Initial state */}
          {!showCamera && !imagePreview && (
            <div className="w-full max-w-md p-12 border-2 border-dashed border-slate-300 rounded-xl flex flex-col items-center gap-4 bg-white">
              <Camera className="h-16 w-16 text-slate-300" />
              <p className="text-slate-500 text-center">
                Take a photo or upload an image of your handwritten notes
              </p>
            </div>
          )}

          {/* Controls */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            {!showCamera && !imagePreview && (
              <>
                <Button
                  size="lg"
                  onClick={startCamera}
                  className="bg-teal-600 hover:bg-teal-700 h-14 px-8 text-base"
                >
                  <Camera className="h-5 w-5 mr-2" />
                  Take Photo
                </Button>
                
                <Button
                  size="lg"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-14 px-8 text-base"
                >
                  <Upload className="h-5 w-5 mr-2" />
                  Upload Image
                </Button>
                
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFileSelect}
                  className="hidden"
                />
              </>
            )}

            {imagePreview && (
              <>
                <Button
                  size="lg"
                  variant="outline"
                  onClick={clearImage}
                  className="h-14 px-6 text-red-600 border-red-200 hover:bg-red-50"
                >
                  <RotateCcw className="h-5 w-5 mr-2" />
                  Retake
                </Button>
                
                <Button
                  size="lg"
                  onClick={extractText}
                  disabled={isProcessing}
                  className="bg-teal-600 hover:bg-teal-700 h-14 px-8 text-base"
                >
                  {isProcessing ? (
                    <><Loader2 className="h-5 w-5 mr-2 animate-spin" /> Extracting Text...</>
                  ) : (
                    <><Check className="h-5 w-5 mr-2" /> Extract Text</>
                  )}
                </Button>
              </>
            )}
          </div>

          {error && (
            <p className="text-sm text-red-600 text-center">{error}</p>
          )}

          <p className="text-sm text-slate-500 text-center max-w-md">
            Ensure the image is well-lit and the text is clearly visible. 
            Unclear text will be marked as [Unreadable] rather than guessed.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}