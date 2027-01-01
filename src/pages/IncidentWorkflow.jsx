import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Clock, AlertCircle } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { createPageUrl } from '@/utils';

export default function IncidentWorkflow() {
  const navigate = useNavigate();

  const reportingTimelines = [
    {
      category: 'Death of a participant',
      severity: 'Critical',
      timeline: '24 hours',
      color: 'red',
      description: 'Must be reported to NDIS Commission within 24 hours of becoming aware',
      steps: [
        'Ensure immediate safety and emergency services contacted',
        'Notify family/guardian immediately',
        'Notify management and CEO within 2 hours',
        'Complete incident report with full details',
        'Submit to NDIS Commission via portal within 24 hours',
        'Preserve all evidence and documentation'
      ]
    },
    {
      category: 'Abuse or Neglect',
      severity: 'Critical',
      timeline: '24 hours',
      color: 'red',
      description: 'Report to NDIS Commission and relevant state authorities within 24 hours',
      steps: [
        'Ensure participant safety immediately',
        'Separate alleged perpetrator if involved',
        'Preserve evidence - do not clean up',
        'Notify police if criminal matter',
        'Document all observations factually',
        'Report to NDIS Commission within 24 hours',
        'Notify state safeguarding authority'
      ]
    },
    {
      category: 'Unauthorized Restrictive Practice',
      severity: 'Critical',
      timeline: '24 hours',
      color: 'red',
      description: 'Any use of restrictive practice not approved in behavior support plan',
      steps: [
        'Document exact details of practice used',
        'Record reason for use and duration',
        'Notify senior management immediately',
        'Review behavior support plan',
        'Report to NDIS Commission within 24 hours',
        'Arrange incident debrief with team'
      ]
    },
    {
      category: 'Serious Injury requiring medical',
      severity: 'High',
      timeline: '5 business days',
      color: 'orange',
      description: 'Injuries requiring professional medical treatment (GP, hospital, ambulance)',
      steps: [
        'Provide immediate first aid',
        'Call emergency services if needed (000)',
        'Notify family/guardian',
        'Document injury with photos if appropriate',
        'Complete incident report within 24 hours',
        'Report to NDIS Commission within 5 business days',
        'Follow up on medical treatment outcomes'
      ]
    },
    {
      category: 'Medication Error',
      severity: 'High',
      timeline: '5 business days',
      color: 'orange',
      description: 'Incorrect medication, dose, time, or person',
      steps: [
        'Assess participant for adverse effects',
        'Contact Poisons Information Centre if needed (13 11 26)',
        'Notify family/guardian',
        'Complete medication error form',
        'Notify GP or pharmacist',
        'Report to NDIS Commission if harm caused',
        'Review medication management procedures'
      ]
    },
    {
      category: 'Missing Person',
      severity: 'High',
      timeline: 'Immediate',
      color: 'red',
      description: 'Participant missing or whereabouts unknown',
      steps: [
        'Contact police immediately if safety concerns',
        'Search immediate area',
        'Notify family/guardian',
        'Check known locations and contacts',
        'Activate missing person protocol',
        'Document search efforts and timeline',
        'Report to NDIS Commission once resolved'
      ]
    },
    {
      category: 'Falls or Minor Injuries',
      severity: 'Medium',
      timeline: 'Internal review',
      color: 'amber',
      description: 'Falls or injuries not requiring medical attention',
      steps: [
        'Check participant for injuries',
        'Apply first aid if needed',
        'Document circumstances of fall',
        'Record in incident register',
        'Review with team leader',
        'Consider risk assessment update',
        'Only report to Commission if pattern emerges'
      ]
    },
    {
      category: 'Behavior of Concern',
      severity: 'Medium',
      timeline: 'Internal review',
      color: 'amber',
      description: 'Challenging behaviors unless causing harm',
      steps: [
        'Ensure immediate safety for all',
        'Use de-escalation strategies',
        'Document triggers and responses',
        'Record in behavior log',
        'Review behavior support plan',
        'Debrief with team',
        'Report to Commission only if injury or restrictive practice used'
      ]
    }
  ];

  const getColorClasses = (color) => {
    const colors = {
      red: 'border-red-300 bg-red-50',
      orange: 'border-orange-300 bg-orange-50',
      amber: 'border-amber-300 bg-amber-50'
    };
    return colors[color] || 'border-slate-300 bg-slate-50';
  };

  const getBadgeColor = (severity) => {
    const colors = {
      'Critical': 'bg-red-600 text-white',
      'High': 'bg-orange-600 text-white',
      'Medium': 'bg-amber-600 text-white'
    };
    return colors[severity] || 'bg-slate-600 text-white';
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <Button 
            variant="ghost" 
            size="icon"
            onClick={() => navigate(createPageUrl('Incidents'))}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 flex items-center gap-3">
              <AlertCircle className="h-8 w-8 text-teal-600" />
              NDIS Incident Reporting Guide
            </h1>
            <p className="text-slate-500 mt-1">Required timelines and procedures for incident management</p>
          </div>
        </div>

        {/* Quick Reference */}
        <Card className="mb-6 border-blue-200 bg-blue-50">
          <CardContent className="p-6">
            <h2 className="font-semibold text-blue-900 mb-3">Quick Reference</h2>
            <div className="grid sm:grid-cols-3 gap-4 text-sm">
              <div className="flex items-start gap-2">
                <Clock className="h-5 w-5 text-red-600 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="font-medium text-blue-900">24 Hours</p>
                  <p className="text-blue-700">Death, abuse/neglect, unauthorized restrictive practice</p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Clock className="h-5 w-5 text-orange-600 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="font-medium text-blue-900">5 Business Days</p>
                  <p className="text-blue-700">Serious injury, medication errors causing harm</p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Clock className="h-5 w-5 text-amber-600 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="font-medium text-blue-900">Internal Only</p>
                  <p className="text-blue-700">Minor incidents, near misses (unless pattern)</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Incident Categories & Workflows */}
        <div className="space-y-4">
          {reportingTimelines.map((item, idx) => (
            <Card key={idx} className={`border-2 ${getColorClasses(item.color)}`}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-lg">{item.category}</CardTitle>
                    <p className="text-sm text-slate-600 mt-1">{item.description}</p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <Badge className={getBadgeColor(item.severity)}>
                      {item.severity}
                    </Badge>
                    <Badge className="bg-slate-900 text-white">
                      <Clock className="h-3 w-3 mr-1" />
                      {item.timeline}
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <h4 className="font-semibold text-slate-900 mb-2">Required Actions:</h4>
                <ol className="space-y-2">
                  {item.steps.map((step, stepIdx) => (
                    <li key={stepIdx} className="flex gap-3 text-sm">
                      <span className="flex-shrink-0 h-6 w-6 rounded-full bg-white border-2 border-slate-300 flex items-center justify-center font-semibold text-slate-600">
                        {stepIdx + 1}
                      </span>
                      <span className="text-slate-700 pt-0.5">{step}</span>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Important Contacts */}
        <Card className="mt-6 border-slate-200">
          <CardHeader>
            <CardTitle>Important Contacts</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid sm:grid-cols-2 gap-4 text-sm">
              <div>
                <p className="font-semibold text-slate-900">Emergency Services</p>
                <p className="text-slate-600">000</p>
              </div>
              <div>
                <p className="font-semibold text-slate-900">Poisons Information</p>
                <p className="text-slate-600">13 11 26</p>
              </div>
              <div>
                <p className="font-semibold text-slate-900">NDIS Commission</p>
                <p className="text-slate-600">1800 035 544</p>
              </div>
              <div>
                <p className="font-semibold text-slate-900">After Hours Management</p>
                <p className="text-slate-600">Contact via provider on-call system</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="mt-6 flex justify-center">
          <Button 
            onClick={() => navigate(createPageUrl('ReportIncident'))}
            className="bg-red-600 hover:bg-red-700"
          >
            <AlertCircle className="h-4 w-4 mr-2" />
            Report an Incident
          </Button>
        </div>
      </div>
    </div>
  );
}