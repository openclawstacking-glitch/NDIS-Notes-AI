import React from 'react';
import { 
  Shield, CheckCircle, FileText, Users, AlertTriangle,
  Lock, Eye, Clock, Target, Download
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

export default function ComplianceMapping() {
  const practiceStandards = [
    {
      code: '1',
      name: 'Rights and Responsibilities',
      description: 'Participants are supported to understand and exercise their rights and responsibilities.',
      features: [
        { name: 'Person-centred language checking', status: 'implemented' },
        { name: 'Consent tracking for photos', status: 'implemented' },
        { name: 'Participant portal access', status: 'implemented' },
        { name: 'Privacy controls on data', status: 'implemented' }
      ],
      coverage: 100
    },
    {
      code: '2',
      name: 'Provider Governance and Operational Management',
      description: 'Sound governance and operational management arrangements.',
      features: [
        { name: 'Role-based access control', status: 'implemented' },
        { name: 'Audit logging', status: 'implemented' },
        { name: 'Worker compliance tracking', status: 'implemented' },
        { name: 'Policy document storage', status: 'partial' }
      ],
      coverage: 90
    },
    {
      code: '3',
      name: 'Provision of Supports',
      description: 'Each participant receives supports that meet their needs.',
      features: [
        { name: 'Progress note documentation', status: 'implemented' },
        { name: 'Goal tracking and progress', status: 'implemented' },
        { name: 'Support category alignment', status: 'implemented' },
        { name: 'Shift scheduling', status: 'implemented' }
      ],
      coverage: 100
    },
    {
      code: '4',
      name: 'Provision of Supports Environment',
      description: 'Support environments are safe and enable participants to access their supports.',
      features: [
        { name: 'Location tracking for shifts', status: 'implemented' },
        { name: 'Risk assessment documentation', status: 'implemented' },
        { name: 'Incident reporting', status: 'implemented' }
      ],
      coverage: 100
    },
    {
      code: '5',
      name: 'Participant Rights and Safety',
      description: 'Participants are protected from harm, neglect and abuse.',
      features: [
        { name: 'Incident reporting system', status: 'implemented' },
        { name: 'Reportable incident flags', status: 'implemented' },
        { name: 'Safeguarding alerts', status: 'implemented' },
        { name: 'Follow-up action tracking', status: 'implemented' }
      ],
      coverage: 100
    },
    {
      code: '6',
      name: 'Feedback and Complaints Management',
      description: 'Complaints and feedback are recorded, acknowledged and resolved.',
      features: [
        { name: 'Incident tracking system', status: 'implemented' },
        { name: 'Resolution documentation', status: 'implemented' },
        { name: 'Dedicated complaints module', status: 'planned' }
      ],
      coverage: 75
    },
    {
      code: '7',
      name: 'Human Resource Management',
      description: 'Workers are appropriately skilled and qualified.',
      features: [
        { name: 'Worker compliance documents', status: 'implemented' },
        { name: 'WWCC tracking', status: 'implemented' },
        { name: 'NDIS worker screening', status: 'implemented' },
        { name: 'Training completion tracking', status: 'implemented' },
        { name: 'Expiry alerts', status: 'implemented' }
      ],
      coverage: 100
    },
    {
      code: '8',
      name: 'Continuity of Supports',
      description: 'Planned and coordinated supports in the event of planned or unplanned changes.',
      features: [
        { name: 'Shift handover notes', status: 'implemented' },
        { name: 'Participant care plans', status: 'implemented' },
        { name: 'Worker assignment tracking', status: 'implemented' }
      ],
      coverage: 100
    }
  ];

  const overallCoverage = Math.round(
    practiceStandards.reduce((acc, s) => acc + s.coverage, 0) / practiceStandards.length
  );

  const getStatusBadge = (status) => {
    switch (status) {
      case 'implemented':
        return <Badge className="bg-green-100 text-green-700">Implemented</Badge>;
      case 'partial':
        return <Badge className="bg-amber-100 text-amber-700">Partial</Badge>;
      case 'planned':
        return <Badge className="bg-blue-100 text-blue-700">Planned</Badge>;
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 flex items-center gap-2">
            <Shield className="h-7 w-7 text-teal-600" />
            NDIS Practice Standards Mapping
          </h1>
          <p className="text-slate-500 mt-1">
            How NDIS Notes AI supports compliance with NDIS Practice Standards
          </p>
        </div>

        {/* Overall Coverage */}
        <Card className="border-teal-200 bg-gradient-to-r from-teal-50 to-white mb-8">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Overall Compliance Coverage</h2>
                <p className="text-sm text-slate-500">Features aligned to NDIS Practice Standards</p>
              </div>
              <div className="text-right">
                <span className="text-4xl font-bold text-teal-600">{overallCoverage}%</span>
              </div>
            </div>
            <Progress value={overallCoverage} className="h-4" />
            <div className="flex justify-between mt-4 text-sm">
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-green-600" />
                <span>{practiceStandards.filter(s => s.coverage === 100).length} standards fully covered</span>
              </div>
              <Button variant="outline" size="sm">
                <Download className="h-4 w-4 mr-2" />
                Export Mapping
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Standards Accordion */}
        <Accordion type="single" collapsible className="space-y-4">
          {practiceStandards.map((standard) => (
            <AccordionItem 
              key={standard.code} 
              value={standard.code}
              className="border rounded-lg bg-white"
            >
              <AccordionTrigger className="px-4 py-3 hover:no-underline">
                <div className="flex items-center gap-4 flex-1 text-left">
                  <div className={`h-10 w-10 rounded-full flex items-center justify-center ${
                    standard.coverage === 100 
                      ? 'bg-green-100 text-green-600'
                      : standard.coverage >= 75
                        ? 'bg-amber-100 text-amber-600'
                        : 'bg-blue-100 text-blue-600'
                  }`}>
                    {standard.coverage === 100 ? (
                      <CheckCircle className="h-5 w-5" />
                    ) : (
                      <span className="font-semibold">{standard.code}</span>
                    )}
                  </div>
                  <div className="flex-1">
                    <h3 className="font-medium text-slate-900">
                      Standard {standard.code}: {standard.name}
                    </h3>
                    <p className="text-sm text-slate-500 line-clamp-1">{standard.description}</p>
                  </div>
                  <Badge className={
                    standard.coverage === 100 ? 'bg-green-100 text-green-700' :
                    standard.coverage >= 75 ? 'bg-amber-100 text-amber-700' :
                    'bg-blue-100 text-blue-700'
                  }>
                    {standard.coverage}% covered
                  </Badge>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-4 pb-4">
                <div className="pl-14 space-y-3">
                  <p className="text-sm text-slate-600">{standard.description}</p>
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-slate-700">Supporting Features:</p>
                    {standard.features.map((feature, index) => (
                      <div 
                        key={index}
                        className="flex items-center justify-between p-2 bg-slate-50 rounded"
                      >
                        <span className="text-sm text-slate-700">{feature.name}</span>
                        {getStatusBadge(feature.status)}
                      </div>
                    ))}
                  </div>
                </div>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>

        {/* Disclaimer */}
        <Card className="mt-8 border-amber-200 bg-amber-50">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-600 mt-0.5" />
              <div>
                <p className="font-medium text-amber-800">Important Note</p>
                <p className="text-sm text-amber-700 mt-1">
                  This mapping is provided as a guide only. NDIS Notes AI is a documentation tool 
                  that supports compliance but does not guarantee it. Providers remain responsible 
                  for ensuring their practices meet NDIS Practice Standards. This platform should 
                  be used in conjunction with your organisation's policies and procedures.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Data Security */}
        <Card className="mt-6 border-slate-200">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Lock className="h-5 w-5 text-teal-600" />
              Data Security & Privacy
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="flex items-start gap-3">
                <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" />
                <div>
                  <p className="font-medium text-slate-900">Encryption at Rest</p>
                  <p className="text-sm text-slate-500">All data encrypted using AES-256</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" />
                <div>
                  <p className="font-medium text-slate-900">Encryption in Transit</p>
                  <p className="text-sm text-slate-500">TLS 1.3 for all connections</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" />
                <div>
                  <p className="font-medium text-slate-900">Role-Based Access</p>
                  <p className="text-sm text-slate-500">Granular permissions by role</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" />
                <div>
                  <p className="font-medium text-slate-900">Audit Logging</p>
                  <p className="text-sm text-slate-500">Complete activity trail</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}