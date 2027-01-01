import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { 
  FileText, Download, DollarSign, CheckCircle, Clock, Send, Info
} from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import { toast } from 'sonner';
import { format, startOfMonth, endOfMonth, subMonths } from 'date-fns';

export default function ClaimsManagement() {
  const queryClient = useQueryClient();
  const [selectedParticipant, setSelectedParticipant] = useState('');
  const [periodStart, setPeriodStart] = useState(format(startOfMonth(subMonths(new Date(), 1)), 'yyyy-MM-dd'));
  const [periodEnd, setPeriodEnd] = useState(format(endOfMonth(subMonths(new Date(), 1)), 'yyyy-MM-dd'));
  const [previewData, setPreviewData] = useState(null);
  const [showPreview, setShowPreview] = useState(false);

  const { data: claims = [], isLoading } = useQuery({
    queryKey: ['ndisClaims'],
    queryFn: () => base44.entities.NDISClaim.list('-created_date')
  });

  const { data: participants = [] } = useQuery({
    queryKey: ['participants'],
    queryFn: () => base44.entities.Participant.list()
  });

  const previewClaimMutation = useMutation({
    mutationFn: async () => {
      if (!selectedParticipant) throw new Error('Select a participant');
      const notes = await base44.entities.ProgressNote.list();
      const approvedNotes = notes.filter(note => 
        note.participant_id === selectedParticipant &&
        note.status === 'approved' &&
        note.support_date >= periodStart &&
        note.support_date <= periodEnd
      );

      if (approvedNotes.length === 0) {
        throw new Error('No approved notes found for this period');
      }

      // Calculate line items
      const lineItems = approvedNotes.map(note => {
        let hours = 0;
        if (note.support_time_start && note.support_time_end) {
          const start = new Date(`2000-01-01T${note.support_time_start}`);
          const end = new Date(`2000-01-01T${note.support_time_end}`);
          hours = (end - start) / (1000 * 60 * 60);
        }
        const unitPrice = note.hourly_rate || 0;
        const totalPrice = hours * unitPrice;

        return {
          note_id: note.id,
          support_item_number: note.support_item_number || '01_001_0123_1_1',
          support_item_name: note.support_category || 'Support Services',
          date_of_support: note.support_date,
          hours: parseFloat(hours.toFixed(2)),
          unit_price: parseFloat(unitPrice.toFixed(2)),
          total_price: parseFloat(totalPrice.toFixed(2)),
          funding_category: note.funding_category || 'core_supports'
        };
      });

      const totalAmount = lineItems.reduce((sum, item) => sum + item.total_price, 0);
      const gstAmount = totalAmount * 0.1;
      const totalIncludingGst = totalAmount + gstAmount;

      return { lineItems, totalAmount, gstAmount, totalIncludingGst };
    },
    onSuccess: (data) => {
      setPreviewData(data);
      setShowPreview(true);
    },
    onError: (error) => {
      toast.error(error.message);
    }
  });

  const generateClaimMutation = useMutation({
    mutationFn: async () => {
      if (!selectedParticipant) throw new Error('Select a participant');
      const response = await base44.functions.invoke('generateNDISClaim', {
        participant_id: selectedParticipant,
        claim_period_start: periodStart,
        claim_period_end: periodEnd
      });
      return response.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['ndisClaims'] });
      toast.success(`Claim generated: ${data.claim.claim_reference}`);
      setSelectedParticipant('');
      setShowPreview(false);
      setPreviewData(null);
    },
    onError: (error) => {
      toast.error(error.message || 'Failed to generate claim');
    }
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ claimId, status }) => {
      const updateData = { status };
      if (status === 'submitted') updateData.submission_date = new Date().toISOString();
      if (status === 'paid') updateData.payment_date = new Date().toISOString();
      return base44.entities.NDISClaim.update(claimId, updateData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ndisClaims'] });
      toast.success('Claim status updated');
    }
  });

  const statusConfig = {
    draft: { color: 'bg-slate-100 text-slate-700', label: 'Draft' },
    ready: { color: 'bg-green-100 text-green-700', label: 'Ready' },
    submitted: { color: 'bg-blue-100 text-blue-700', label: 'Submitted' },
    approved: { color: 'bg-teal-100 text-teal-700', label: 'Approved' },
    rejected: { color: 'bg-red-100 text-red-700', label: 'Rejected' },
    paid: { color: 'bg-purple-100 text-purple-700', label: 'Paid' }
  };

  const totalClaimValue = claims.reduce((sum, c) => sum + (c.total_including_gst || 0), 0);
  const readyClaims = claims.filter(c => c.status === 'ready');
  const submittedClaims = claims.filter(c => c.status === 'submitted' || c.status === 'approved');
  const paidClaims = claims.filter(c => c.status === 'paid');

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" text="Loading claims..." />
      </div>
    );
  }

  return (
    <TooltipProvider>
      <div className="min-h-screen bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 flex items-center gap-3">
            <FileText className="h-8 w-8 text-teal-600" />
            NDIS Claims Management
          </h1>
          <p className="text-slate-500 mt-1">Generate and manage NDIS claims from approved notes</p>
        </div>

        {/* Summary Stats */}
        <div className="grid sm:grid-cols-4 gap-4 mb-6">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Total Claims Value</p>
                  <p className="text-2xl font-bold text-teal-600">
                    ${totalClaimValue.toLocaleString('en-AU', { minimumFractionDigits: 2 })}
                  </p>
                </div>
                <DollarSign className="h-8 w-8 text-teal-400" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Ready to Submit</p>
                  <p className="text-2xl font-bold text-green-600">{readyClaims.length}</p>
                </div>
                <CheckCircle className="h-8 w-8 text-green-400" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Submitted</p>
                  <p className="text-2xl font-bold text-blue-600">{submittedClaims.length}</p>
                </div>
                <Send className="h-8 w-8 text-blue-400" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500">Paid</p>
                  <p className="text-2xl font-bold text-purple-600">{paidClaims.length}</p>
                </div>
                <DollarSign className="h-8 w-8 text-purple-400" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Generate Claim */}
        <Card className="mb-6 border-teal-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-teal-600" />
              Generate New Claim
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid sm:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Participant</Label>
                <Select value={selectedParticipant} onValueChange={setSelectedParticipant}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select participant" />
                  </SelectTrigger>
                  <SelectContent>
                    {participants.map(p => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.first_name} {p.last_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Period Start</Label>
                <Input
                  type="date"
                  value={periodStart}
                  onChange={(e) => setPeriodStart(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label>Period End</Label>
                <Input
                  type="date"
                  value={periodEnd}
                  onChange={(e) => setPeriodEnd(e.target.value)}
                />
              </div>
            </div>

            <Button
              onClick={() => previewClaimMutation.mutate()}
              disabled={!selectedParticipant || previewClaimMutation.isPending}
              className="bg-teal-600 hover:bg-teal-700"
            >
              <FileText className="h-4 w-4 mr-2" />
              {previewClaimMutation.isPending ? 'Loading Preview...' : 'Preview Claim'}
            </Button>

            <div className="p-3 bg-blue-50 rounded-lg text-sm text-blue-800 flex items-start gap-2">
              <Info className="h-4 w-4 mt-0.5 flex-shrink-0" />
              <div>
                <p><strong>Note:</strong> Claims are generated from approved progress notes within the selected period.</p>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <p className="mt-1 underline cursor-help">
                      GST handling and CSV export details
                    </p>
                  </TooltipTrigger>
                  <TooltipContent className="max-w-xs">
                    <p>GST is automatically calculated based on your provider settings. GST-free NDIS services are marked in the CSV export. A bulk upload file is generated for NDIS portal submission.</p>
                  </TooltipContent>
                </Tooltip>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Claim Preview */}
        {showPreview && previewData && (
          <Card className="mb-6 border-blue-200">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <FileText className="h-5 w-5 text-blue-600" />
                  Claim Preview
                </span>
                <Button variant="ghost" size="sm" onClick={() => setShowPreview(false)}>
                  Close Preview
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Summary */}
              <div className="grid sm:grid-cols-3 gap-4 p-4 bg-blue-50 rounded-lg">
                <div>
                  <p className="text-sm text-slate-500">Line Items</p>
                  <p className="text-xl font-bold text-slate-900">{previewData.lineItems.length}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-500">Total Hours</p>
                  <p className="text-xl font-bold text-slate-900">
                    {previewData.lineItems.reduce((sum, item) => sum + item.hours, 0).toFixed(2)}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-slate-500">Total (inc GST)</p>
                  <p className="text-xl font-bold text-teal-600">
                    ${previewData.totalIncludingGst.toLocaleString('en-AU', { minimumFractionDigits: 2 })}
                  </p>
                </div>
              </div>

              {/* Line Items Table */}
              <div className="border rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-100 border-b">
                      <tr>
                        <th className="text-left p-3 font-semibold">Date</th>
                        <th className="text-left p-3 font-semibold">Support Item</th>
                        <th className="text-right p-3 font-semibold">Hours</th>
                        <th className="text-right p-3 font-semibold">Rate</th>
                        <th className="text-right p-3 font-semibold">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {previewData.lineItems.map((item, idx) => (
                        <tr key={idx} className="border-b hover:bg-slate-50">
                          <td className="p-3">{format(new Date(item.date_of_support), 'dd MMM yyyy')}</td>
                          <td className="p-3">
                            <div>
                              <p className="font-medium">{item.support_item_name}</p>
                              <p className="text-xs text-slate-500">{item.support_item_number}</p>
                            </div>
                          </td>
                          <td className="p-3 text-right">{item.hours}</td>
                          <td className="p-3 text-right">${item.unit_price.toFixed(2)}</td>
                          <td className="p-3 text-right font-semibold">${item.total_price.toFixed(2)}</td>
                        </tr>
                      ))}
                      <tr className="bg-slate-50 font-semibold">
                        <td colSpan="4" className="p-3 text-right">Subtotal (ex GST):</td>
                        <td className="p-3 text-right">${previewData.totalAmount.toFixed(2)}</td>
                      </tr>
                      <tr className="bg-slate-50">
                        <td colSpan="4" className="p-3 text-right">GST (10%):</td>
                        <td className="p-3 text-right">${previewData.gstAmount.toFixed(2)}</td>
                      </tr>
                      <tr className="bg-teal-50 font-bold">
                        <td colSpan="4" className="p-3 text-right">Total (inc GST):</td>
                        <td className="p-3 text-right text-teal-700">
                          ${previewData.totalIncludingGst.toFixed(2)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Confirm and Generate */}
              <div className="flex gap-3 justify-end">
                <Button variant="outline" onClick={() => setShowPreview(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={() => generateClaimMutation.mutate()}
                  disabled={generateClaimMutation.isPending}
                  className="bg-teal-600 hover:bg-teal-700"
                >
                  <CheckCircle className="h-4 w-4 mr-2" />
                  {generateClaimMutation.isPending ? 'Generating...' : 'Confirm & Generate Claim'}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Claims List */}
        <Card>
          <CardHeader>
            <CardTitle>Recent Claims</CardTitle>
          </CardHeader>
          <CardContent>
            {claims.length === 0 ? (
              <div className="text-center py-12">
                <FileText className="h-12 w-12 mx-auto text-slate-300 mb-4" />
                <p className="text-slate-500 mb-2">No claims generated yet</p>
                <p className="text-sm text-slate-400">Generate claims from approved notes to start billing</p>
              </div>
            ) : (
              <div className="space-y-3">
                {claims.map(claim => {
                  const statusBadge = statusConfig[claim.status] || statusConfig.draft;
                  
                  return (
                    <div key={claim.id} className="p-4 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors">
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <div className="flex items-center gap-3 mb-1">
                            <h3 className="font-semibold text-slate-900">{claim.claim_reference}</h3>
                            <Badge className={statusBadge.color}>{statusBadge.label}</Badge>
                          </div>
                          <p className="text-sm text-slate-600">{claim.participant_name}</p>
                        </div>
                        <p className="text-lg font-bold text-teal-700">
                          ${claim.total_including_gst?.toLocaleString('en-AU', { minimumFractionDigits: 2 })}
                        </p>
                      </div>

                      <div className="grid sm:grid-cols-4 gap-4 text-sm mb-3">
                        <div>
                          <p className="text-slate-500">Period</p>
                          <p className="font-medium">
                            {format(new Date(claim.claim_period_start), 'dd MMM')} - {format(new Date(claim.claim_period_end), 'dd MMM yyyy')}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500">Line Items</p>
                          <p className="font-medium">{claim.line_items?.length || 0}</p>
                        </div>
                        <div>
                          <p className="text-slate-500">Total (ex GST)</p>
                          <p className="font-medium">${claim.total_amount?.toFixed(2)}</p>
                        </div>
                        <div>
                          <p className="text-slate-500">GST</p>
                          <p className="font-medium">${claim.gst_amount?.toFixed(2)}</p>
                        </div>
                      </div>

                      <div className="flex gap-2">
                        {claim.bulk_upload_file_url && (
                          <a href={claim.bulk_upload_file_url} download>
                            <Button size="sm" variant="outline">
                              <Download className="h-4 w-4 mr-1" />
                              Download CSV
                            </Button>
                          </a>
                        )}
                        
                        {claim.status === 'ready' && (
                          <Button
                            size="sm"
                            onClick={() => updateStatusMutation.mutate({ claimId: claim.id, status: 'submitted' })}
                          >
                            <Send className="h-4 w-4 mr-1" />
                            Mark Submitted
                          </Button>
                        )}
                        
                        {claim.status === 'submitted' && (
                          <Button
                            size="sm"
                            onClick={() => updateStatusMutation.mutate({ claimId: claim.id, status: 'paid' })}
                          >
                            <CheckCircle className="h-4 w-4 mr-1" />
                            Mark Paid
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
        </div>
      </div>
    </TooltipProvider>
  );
}