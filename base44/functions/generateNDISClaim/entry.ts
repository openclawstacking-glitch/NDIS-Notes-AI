import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check admin permissions
    if (user.role !== 'admin' && user.user_role !== 'admin' && user.user_role !== 'coordinator') {
      return Response.json({ error: 'Admin access required' }, { status: 403 });
    }

    const { participant_id, claim_period_start, claim_period_end } = await req.json();

    // Comprehensive input validation
    if (!participant_id || typeof participant_id !== 'string') {
      return Response.json({ error: 'Valid participant_id required' }, { status: 400 });
    }
    if (!claim_period_start || !claim_period_end) {
      return Response.json({ 
        error: 'claim_period_start and claim_period_end required' 
      }, { status: 400 });
    }
    // Validate date format
    const startDate = new Date(claim_period_start);
    const endDate = new Date(claim_period_end);
    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return Response.json({ error: 'Invalid date format' }, { status: 400 });
    }
    if (endDate < startDate) {
      return Response.json({ error: 'End date must be after start date' }, { status: 400 });
    }

    // Fetch participant
    const participants = await base44.asServiceRole.entities.Participant.filter({ id: participant_id });
    if (participants.length === 0) {
      return Response.json({ error: 'Participant not found' }, { status: 404 });
    }
    const participant = participants[0];

    // Fetch approved notes for the period
    const allNotes = await base44.asServiceRole.entities.ProgressNote.list();
    const approvedNotes = allNotes.filter(note => 
      note.participant_id === participant_id &&
      note.status === 'approved' &&
      note.support_date >= claim_period_start &&
      note.support_date <= claim_period_end
    );

    if (approvedNotes.length === 0) {
      return Response.json({ 
        error: 'No approved notes found for this period' 
      }, { status: 400 });
    }

    // Fetch provider settings for GST configuration
    const providerSettings = await base44.asServiceRole.entities.ProviderSettings.list();
    const settings = providerSettings[0] || { 
      gst_registered: true, 
      gst_free_services: [] 
    };

    // Generate line items from notes
    const lineItems = approvedNotes.map(note => {
      // Calculate hours
      let hours = 0;
      if (note.support_time_start && note.support_time_end) {
        const start = new Date(`2000-01-01T${note.support_time_start}`);
        const end = new Date(`2000-01-01T${note.support_time_end}`);
        hours = (end - start) / (1000 * 60 * 60);
      }

      const unitPrice = note.hourly_rate || 0;
      const totalPrice = hours * unitPrice;
      const itemNumber = note.support_item_number || '01_001_0123_1_1';
      
      // Check if this service is GST-free
      const isGstFree = settings.gst_free_services?.includes(itemNumber) || false;

      return {
        support_item_number: itemNumber,
        support_item_name: note.support_category || 'Support Services',
        date_of_support: note.support_date,
        hours: parseFloat(hours.toFixed(2)),
        unit_price: parseFloat(unitPrice.toFixed(2)),
        total_price: parseFloat(totalPrice.toFixed(2)),
        funding_category: note.funding_category || 'core_supports',
        note_id: note.id,
        shift_id: note.shift_id || null,
        gst_free: isGstFree
      };
    });

    // Calculate totals with proper GST handling
    const totalAmount = lineItems.reduce((sum, item) => sum + item.total_price, 0);
    const taxableAmount = lineItems
      .filter(item => !item.gst_free)
      .reduce((sum, item) => sum + item.total_price, 0);
    const gstAmount = settings.gst_registered ? taxableAmount * 0.1 : 0;
    const totalIncludingGst = totalAmount + gstAmount;

    // Generate claim reference
    const claimReference = `CLAIM-${participant.ndis_number || participant_id.substring(0, 8)}-${new Date().getTime()}`;

    // Create NDIS claim
    const claimData = {
      claim_reference: claimReference,
      participant_id: participant.id,
      participant_name: `${participant.first_name} ${participant.last_name}`,
      claim_type: 'standard',
      claim_period_start,
      claim_period_end,
      line_items: lineItems,
      total_amount: parseFloat(totalAmount.toFixed(2)),
      gst_amount: parseFloat(gstAmount.toFixed(2)),
      total_including_gst: parseFloat(totalIncludingGst.toFixed(2)),
      status: 'ready',
      generated_by: user.email
    };

    const claim = await base44.asServiceRole.entities.NDISClaim.create(claimData);

    // Generate CSV for NDIS bulk upload
    const csvLines = [
      ['Participant NDIS Number', 'Support Item Number', 'Date of Support', 'Hours', 'Unit Price', 'Total Price', 'GST', 'Total Inc GST', 'GST-Free'].join(','),
      ...lineItems.map(item => {
        const itemGst = item.gst_free ? 0 : (item.total_price * 0.1);
        return [
          participant.ndis_number || '',
          item.support_item_number,
          item.date_of_support,
          item.hours,
          item.unit_price,
          item.total_price.toFixed(2),
          itemGst.toFixed(2),
          (item.total_price + itemGst).toFixed(2),
          item.gst_free ? 'Yes' : 'No'
        ].join(',');
      })
    ];
    
    const csvContent = csvLines.join('\n');
    
    // Upload CSV file
    const csvBlob = new Blob([csvContent], { type: 'text/csv' });
    const formData = new FormData();
    formData.append('file', csvBlob, `${claimReference}.csv`);

    const uploadResult = await base44.asServiceRole.integrations.Core.UploadFile({
      file: csvBlob
    });

    // Update claim with file URL
    await base44.asServiceRole.entities.NDISClaim.update(claim.id, {
      bulk_upload_file_url: uploadResult.file_url
    });

    // Log audit
    await base44.asServiceRole.entities.AuditLog.create({
      action: 'claim_generated',
      entity_type: 'NDISClaim',
      entity_id: claim.id,
      user_email: user.email,
      user_name: user.full_name,
      details: `Generated NDIS claim ${claimReference} for ${participant.first_name} ${participant.last_name}`
    });

    return Response.json({
      success: true,
      claim: {
        ...claim,
        bulk_upload_file_url: uploadResult.file_url
      },
      summary: {
        line_items: lineItems.length,
        total_hours: lineItems.reduce((sum, item) => sum + item.hours, 0),
        total_amount: totalAmount,
        total_including_gst: totalIncludingGst
      }
    });

  } catch (error) {
    console.error('Error generating NDIS claim:', error);
    return Response.json({ 
      error: error.message || 'Failed to generate NDIS claim' 
    }, { status: 500 });
  }
});