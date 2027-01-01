import React from 'react';
import { AlertTriangle, Bot, Shield, Info } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

/**
 * NDIS AI Safety Disclaimer Component
 * 
 * CRITICAL: This disclaimer MUST appear on all AI-generated content.
 * AI cannot save, submit, approve, or export anything without human review.
 */
export default function AIDisclaimer({ 
  variant = 'default', 
  showDetails = true,
  className = ''
}) {
  if (variant === 'compact') {
    return (
      <div className={`flex items-center gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm ${className}`}>
        <Bot className="h-4 w-4 text-amber-600 flex-shrink-0" />
        <span className="text-amber-800 font-medium">
          Draft – Human Review Required
        </span>
        <span className="text-amber-700">
          AI-assisted content. Verify accuracy before approval.
        </span>
      </div>
    );
  }

  if (variant === 'inline') {
    return (
      <span className={`inline-flex items-center gap-1 text-xs text-amber-600 ${className}`}>
        <Bot className="h-3 w-3" />
        AI Draft – Review Required
      </span>
    );
  }

  if (variant === 'banner') {
    return (
      <div className={`bg-amber-50 border-y border-amber-200 px-4 py-3 ${className}`}>
        <div className="max-w-4xl mx-auto flex items-center gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-600 flex-shrink-0" />
          <div className="flex-1">
            <p className="text-sm font-medium text-amber-800">
              This content was generated with AI assistance
            </p>
            <p className="text-xs text-amber-700">
              All AI-generated content requires human review and approval before use.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <Alert className={`bg-amber-50 border-amber-200 ${className}`}>
      <Bot className="h-5 w-5 text-amber-600" />
      <AlertTitle className="text-amber-800 font-semibold">
        Draft – Human Review Required
      </AlertTitle>
      <AlertDescription className="text-amber-700 space-y-2">
        <p>
          This content was generated with AI assistance and requires your review before approval.
        </p>
        {showDetails && (
          <div className="mt-3 space-y-1 text-xs">
            <div className="flex items-center gap-2">
              <Shield className="h-3 w-3" />
              <span>AI cannot save, submit, or approve content without your action</span>
            </div>
            <div className="flex items-center gap-2">
              <Info className="h-3 w-3" />
              <span>AI does not invent names, dates, diagnoses, or clinical details</span>
            </div>
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-3 w-3" />
              <span>You are responsible for verifying all information is accurate</span>
            </div>
          </div>
        )}
      </AlertDescription>
    </Alert>
  );
}