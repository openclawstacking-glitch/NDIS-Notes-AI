import React from 'react';
import { 
  Shield, CheckCircle, AlertTriangle, XCircle, 
  ChevronDown, ChevronUp, Info
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

export default function ComplianceScoreCard({ complianceData, showDetails = true }) {
  const [isOpen, setIsOpen] = React.useState(false);

  if (!complianceData) return null;

  const { 
    compliance_score = 0, 
    missing_fields = [], 
    language_flags = [],
    risk_indicators = [],
    overall_status = 'needs_review'
  } = complianceData;

  const getScoreColor = (score) => {
    if (score >= 80) return 'text-green-600';
    if (score >= 60) return 'text-amber-600';
    return 'text-red-600';
  };

  const getScoreBg = (score) => {
    if (score >= 80) return 'bg-green-50 border-green-200';
    if (score >= 60) return 'bg-amber-50 border-amber-200';
    return 'bg-red-50 border-red-200';
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'compliant':
        return <Badge className="bg-green-100 text-green-700"><CheckCircle className="h-3 w-3 mr-1" />Compliant</Badge>;
      case 'needs_review':
        return <Badge className="bg-amber-100 text-amber-700"><AlertTriangle className="h-3 w-3 mr-1" />Needs Review</Badge>;
      case 'non_compliant':
        return <Badge className="bg-red-100 text-red-700"><XCircle className="h-3 w-3 mr-1" />Non-Compliant</Badge>;
      default:
        return null;
    }
  };

  const importanceColors = {
    critical: 'bg-red-100 text-red-700 border-red-200',
    important: 'bg-amber-100 text-amber-700 border-amber-200',
    recommended: 'bg-blue-100 text-blue-700 border-blue-200'
  };

  return (
    <Card className={`border ${getScoreBg(compliance_score)}`}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-base">
            <Shield className="h-5 w-5 text-teal-600" />
            Compliance Check
          </CardTitle>
          {getStatusBadge(overall_status)}
        </div>
      </CardHeader>
      <CardContent>
        {/* Score Display */}
        <div className="flex items-center gap-4 mb-4">
          <div className={`text-4xl font-bold ${getScoreColor(compliance_score)}`}>
            {compliance_score}
          </div>
          <div className="flex-1">
            <Progress 
              value={compliance_score} 
              className="h-3"
            />
            <p className="text-xs text-slate-500 mt-1">
              Compliance Score (0-100)
            </p>
          </div>
        </div>

        {/* Quick Summary */}
        <div className="flex gap-4 text-sm mb-4">
          {missing_fields.length > 0 && (
            <div className="flex items-center gap-1 text-amber-600">
              <AlertTriangle className="h-4 w-4" />
              {missing_fields.length} missing field{missing_fields.length > 1 ? 's' : ''}
            </div>
          )}
          {language_flags.length > 0 && (
            <div className="flex items-center gap-1 text-blue-600">
              <Info className="h-4 w-4" />
              {language_flags.length} language suggestion{language_flags.length > 1 ? 's' : ''}
            </div>
          )}
          {risk_indicators.length > 0 && (
            <div className="flex items-center gap-1 text-red-600">
              <XCircle className="h-4 w-4" />
              {risk_indicators.length} risk indicator{risk_indicators.length > 1 ? 's' : ''}
            </div>
          )}
        </div>

        {/* Detailed Breakdown */}
        {showDetails && (missing_fields.length > 0 || language_flags.length > 0 || risk_indicators.length > 0) && (
          <Collapsible open={isOpen} onOpenChange={setIsOpen}>
            <CollapsibleTrigger className="flex items-center gap-2 text-sm text-teal-600 hover:text-teal-700 font-medium">
              {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              {isOpen ? 'Hide Details' : 'View Details'}
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-4 space-y-4">
              {/* Missing Fields */}
              {missing_fields.length > 0 && (
                <div>
                  <h4 className="text-sm font-medium text-slate-700 mb-2">Missing Information</h4>
                  <div className="space-y-2">
                    {missing_fields.map((field, index) => (
                      <div 
                        key={index}
                        className={`p-3 rounded-lg border ${importanceColors[field.importance]}`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-medium text-sm">{field.field}</span>
                          <Badge variant="outline" className="text-xs capitalize">
                            {field.importance}
                          </Badge>
                        </div>
                        <p className="text-xs opacity-80">{field.explanation}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Language Flags */}
              {language_flags.length > 0 && (
                <div>
                  <h4 className="text-sm font-medium text-slate-700 mb-2">Language Suggestions</h4>
                  <div className="space-y-2">
                    {language_flags.map((flag, index) => (
                      <div 
                        key={index}
                        className="p-3 rounded-lg border border-blue-200 bg-blue-50"
                      >
                        <p className="text-sm text-slate-700 mb-1">
                          <span className="line-through text-red-500">{flag.original_text}</span>
                        </p>
                        <p className="text-sm text-green-700 font-medium mb-1">
                          Suggestion: {flag.suggestion}
                        </p>
                        <p className="text-xs text-slate-500">{flag.explanation}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Risk Indicators */}
              {risk_indicators.length > 0 && (
                <div>
                  <h4 className="text-sm font-medium text-slate-700 mb-2">Risk Indicators</h4>
                  <div className="space-y-2">
                    {risk_indicators.map((risk, index) => (
                      <div 
                        key={index}
                        className={`p-3 rounded-lg border ${
                          risk.severity === 'high' ? 'border-red-200 bg-red-50' :
                          risk.severity === 'medium' ? 'border-amber-200 bg-amber-50' :
                          'border-slate-200 bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-medium text-sm capitalize">{risk.type.replace('_', ' ')}</span>
                          <Badge className={
                            risk.severity === 'high' ? 'bg-red-100 text-red-700' :
                            risk.severity === 'medium' ? 'bg-amber-100 text-amber-700' :
                            'bg-slate-100 text-slate-700'
                          }>
                            {risk.severity}
                          </Badge>
                        </div>
                        <p className="text-xs text-slate-600">{risk.description}</p>
                        {risk.requires_incident && (
                          <p className="text-xs text-red-600 font-medium mt-1">
                            ⚠️ May require incident report
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CollapsibleContent>
          </Collapsible>
        )}

        {/* AI Disclaimer */}
        <div className="mt-4 p-2 bg-slate-100 rounded text-xs text-slate-500 text-center">
          AI-assisted analysis • Always review before approval
        </div>
      </CardContent>
    </Card>
  );
}