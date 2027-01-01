import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

const XERO_CLIENT_ID = Deno.env.get('XERO_CLIENT_ID');

async function refreshAccessToken(refreshToken) {
  const response = await fetch('https://identity.xero.com/connect/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      client_id: XERO_CLIENT_ID
    })
  });

  if (!response.ok) {
    throw new Error('Failed to refresh token');
  }

  return await response.json();
}

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  
  try {
    const user = await base44.auth.me();
    if (!user || (user.role !== 'admin' && user.user_role !== 'admin')) {
      return Response.json({ error: 'Admin access required' }, { status: 403 });
    }

    const { noteId } = await req.json();

    // Get note details
    const note = await base44.entities.ProgressNote.get(noteId);
    if (!note) {
      return Response.json({ error: 'Note not found' }, { status: 404 });
    }

    // Get Xero connection
    const connections = await base44.asServiceRole.entities.XeroConnection.filter({ 
      provider_id: 'default', 
      connected: true 
    });

    if (!connections.length) {
      return Response.json({ error: 'Xero not connected' }, { status: 400 });
    }

    let connection = connections[0];

    // Refresh token if expired
    const expiresAt = new Date(connection.token_expires_at);
    if (expiresAt < new Date()) {
      const tokens = await refreshAccessToken(connection.refresh_token);
      
      await base44.asServiceRole.entities.XeroConnection.update(connection.id, {
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
        token_expires_at: new Date(Date.now() + tokens.expires_in * 1000).toISOString()
      });

      connection.access_token = tokens.access_token;
    }

    // Get participant's Xero contact ID
    const mappings = connection.client_mappings || [];
    const mapping = mappings.find(m => m.participant_id === note.participant_id);

    if (!mapping) {
      return Response.json({ 
        error: 'Participant not mapped to Xero contact. Please map in Settings.' 
      }, { status: 400 });
    }

    // Calculate hours
    const startTime = new Date(`1970-01-01T${note.support_time_start}:00`);
    const endTime = new Date(`1970-01-01T${note.support_time_end}:00`);
    const hours = (endTime - startTime) / (1000 * 60 * 60);

    // Create invoice
    const invoice = {
      Type: 'ACCREC',
      Contact: {
        ContactID: mapping.xero_contact_id
      },
      Date: note.support_date,
      DueDate: note.support_date,
      LineItems: [{
        Description: `${note.support_category || 'Support Services'}\nSupport Item: ${note.support_item_number || 'N/A'}\nDate: ${note.support_date}`,
        Quantity: hours,
        UnitAmount: note.hourly_rate || 0,
        AccountCode: connection.defaultAccountCode || '200',
        TaxType: 'NONE'
      }],
      Status: connection.auto_authorise_invoices ? 'AUTHORISED' : 'DRAFT',
      Reference: `Note-${note.id.slice(0, 8)}`
    };

    // Add tracking category if configured
    if (note.funding_category && connection.tracking_categories?.[note.funding_category]) {
      invoice.LineItems[0].Tracking = [{
        TrackingCategoryID: connection.tracking_categories[note.funding_category],
        Option: note.funding_category
      }];
    }

    const xeroResponse = await fetch(`https://api.xero.com/api.xro/2.0/Invoices`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${connection.access_token}`,
        'xero-tenant-id': connection.tenant_id,
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({ Invoices: [invoice] })
    });

    if (!xeroResponse.ok) {
      const error = await xeroResponse.text();
      return Response.json({ error: `Xero API error: ${error}` }, { status: 500 });
    }

    const result = await xeroResponse.json();
    const createdInvoice = result.Invoices[0];

    // Update note with Xero invoice ID
    await base44.asServiceRole.entities.ProgressNote.update(note.id, {
      xero_invoice_id: createdInvoice.InvoiceID,
      xero_synced_at: new Date().toISOString()
    });

    return Response.json({ 
      success: true, 
      invoice_id: createdInvoice.InvoiceID,
      invoice_number: createdInvoice.InvoiceNumber
    });

  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});