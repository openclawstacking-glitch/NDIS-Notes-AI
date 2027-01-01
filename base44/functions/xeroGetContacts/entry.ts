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

    // Fetch contacts from Xero
    const xeroResponse = await fetch('https://api.xero.com/api.xro/2.0/Contacts', {
      headers: {
        'Authorization': `Bearer ${connection.access_token}`,
        'xero-tenant-id': connection.tenant_id,
        'Accept': 'application/json'
      }
    });

    if (!xeroResponse.ok) {
      const error = await xeroResponse.text();
      return Response.json({ error: `Xero API error: ${error}` }, { status: 500 });
    }

    const result = await xeroResponse.json();
    
    return Response.json({ 
      contacts: result.Contacts.map(c => ({
        id: c.ContactID,
        name: c.Name,
        email: c.EmailAddress
      }))
    });

  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});