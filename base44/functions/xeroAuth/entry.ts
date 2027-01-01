import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

const XERO_CLIENT_ID = Deno.env.get('XERO_CLIENT_ID');
const REDIRECT_URI = 'https://ndis-notes-ai-6ad30d21.base44.app/settings?tab=accounting';

// PKCE helpers
function base64URLEncode(buffer) {
  return btoa(String.fromCharCode(...new Uint8Array(buffer)))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

function generateCodeVerifier() {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return base64URLEncode(array);
}

async function generateCodeChallenge(verifier) {
  const encoder = new TextEncoder();
  const data = encoder.encode(verifier);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return base64URLEncode(hash);
}

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  
  try {
    const user = await base44.auth.me();
    if (!user || (user.role !== 'admin' && user.user_role !== 'admin')) {
      return Response.json({ error: 'Admin access required' }, { status: 403 });
    }

    const { action } = await req.json();

    // Connect - initiate OAuth
    if (action === 'connect') {
      if (!XERO_CLIENT_ID) {
        return Response.json({ error: 'XERO_CLIENT_ID not set' }, { status: 400 });
      }

      const state = crypto.randomUUID();
      const codeVerifier = generateCodeVerifier();
      const codeChallenge = await generateCodeChallenge(codeVerifier);

      // Store for callback
      await base44.asServiceRole.entities.XeroConnection.create({
        provider_id: 'default',
        state,
        refresh_token: codeVerifier, // Store verifier temporarily
        connected: false
      });

      const authUrl = new URL('https://login.xero.com/identity/connect/authorize');
      authUrl.searchParams.set('response_type', 'code');
      authUrl.searchParams.set('client_id', XERO_CLIENT_ID);
      authUrl.searchParams.set('redirect_uri', REDIRECT_URI);
      authUrl.searchParams.set('scope', 'offline_access accounting.transactions accounting.contacts accounting.settings');
      authUrl.searchParams.set('state', state);
      authUrl.searchParams.set('code_challenge', codeChallenge);
      authUrl.searchParams.set('code_challenge_method', 'S256');

      return Response.json({ authUrl: authUrl.toString() });
    }

    // Callback - exchange code for tokens
    if (action === 'callback') {
      const { code, state } = await req.json();

      const connections = await base44.asServiceRole.entities.XeroConnection.filter({ state });
      if (!connections.length) {
        return Response.json({ error: 'Invalid state' }, { status: 400 });
      }

      const connection = connections[0];
      const codeVerifier = connection.refresh_token;

      // Exchange code for tokens
      const tokenResponse = await fetch('https://identity.xero.com/connect/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          redirect_uri: REDIRECT_URI,
          client_id: XERO_CLIENT_ID,
          code_verifier: codeVerifier
        })
      });

      if (!tokenResponse.ok) {
        const error = await tokenResponse.text();
        return Response.json({ error: `Token exchange failed: ${error}` }, { status: 500 });
      }

      const tokens = await tokenResponse.json();

      // Get tenant
      const tenantsResponse = await fetch('https://api.xero.com/connections', {
        headers: { 'Authorization': `Bearer ${tokens.access_token}` }
      });
      const tenants = await tenantsResponse.json();
      const tenant = tenants[0];

      // Save connection
      await base44.asServiceRole.entities.XeroConnection.update(connection.id, {
        connected: true,
        tenant_id: tenant.tenantId,
        tenant_name: tenant.tenantName,
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
        token_expires_at: new Date(Date.now() + tokens.expires_in * 1000).toISOString(),
        connected_at: new Date().toISOString(),
        state: null
      });

      return Response.json({ success: true, tenant_name: tenant.tenantName });
    }

    // Disconnect
    if (action === 'disconnect') {
      const connections = await base44.asServiceRole.entities.XeroConnection.filter({ 
        provider_id: 'default', connected: true 
      });

      if (connections.length) {
        await base44.asServiceRole.entities.XeroConnection.update(connections[0].id, {
          connected: false,
          access_token: null,
          refresh_token: null,
          tenant_id: null,
          tenant_name: null
        });
      }

      return Response.json({ success: true });
    }

    return Response.json({ error: 'Invalid action' }, { status: 400 });

  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});