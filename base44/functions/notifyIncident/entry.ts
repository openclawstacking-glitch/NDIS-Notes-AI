import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { incidentId } = await req.json();

    if (!incidentId) {
      return Response.json({ error: 'incidentId required' }, { status: 400 });
    }

    // Fetch incident details
    const incidents = await base44.asServiceRole.entities.Incident.filter({ id: incidentId });
    const incident = incidents[0];

    if (!incident) {
      return Response.json({ error: 'Incident not found' }, { status: 404 });
    }

    // Fetch all admin users
    const allUsers = await base44.asServiceRole.entities.User.list();
    const adminUsers = allUsers.filter(u => u.role === 'admin' || u.user_role === 'admin' || u.user_role === 'coordinator');

    if (adminUsers.length === 0) {
      return Response.json({ success: true, message: 'No admins to notify' });
    }

    const severityLabels = {
      low: 'Low',
      medium: 'Medium', 
      high: 'High',
      critical: 'Critical'
    };

    const categoryLabels = {
      injury_participant: 'Participant Injury',
      injury_worker: 'Worker Injury',
      behaviour_of_concern: 'Behaviour of Concern',
      medication_error: 'Medication Error',
      safeguarding: 'Safeguarding Concern',
      abuse_neglect_allegation: 'Abuse/Neglect Allegation',
      restrictive_practice: 'Restrictive Practice',
      fall: 'Fall',
      near_miss: 'Near Miss',
      health_emergency: 'Health Emergency',
      death: 'Death',
      other: 'Other'
    };

    // Determine urgency and notification content
    const isReportable = incident.is_reportable;
    const isCritical = incident.severity === 'critical' || incident.severity === 'high';
    const urgencyPrefix = isReportable ? '🚨 REPORTABLE INCIDENT' : isCritical ? '⚠️ HIGH PRIORITY INCIDENT' : '📋 Incident Reported';

    const emailBody = `
${urgencyPrefix}

A new incident has been reported in SupportSync:

INCIDENT DETAILS
━━━━━━━━━━━━━━━━━━━━━━━━━
Reference: ${incident.incident_number || 'N/A'}
Category: ${categoryLabels[incident.category] || incident.category}
Severity: ${severityLabels[incident.severity]}
${isReportable ? '\n⚠️ NDIS REPORTABLE - Must notify Commission within required timeframe\n' : ''}

PARTICIPANT & LOCATION
━━━━━━━━━━━━━━━━━━━━━━━━━
Participant: ${incident.participant_name || 'Not specified'}
Location: ${incident.location || 'Not specified'}
Date/Time: ${incident.incident_date} at ${incident.incident_time || 'Not specified'}

DESCRIPTION
━━━━━━━━━━━━━━━━━━━━━━━━━
${incident.description || 'No description provided'}

${incident.immediate_actions_taken ? `
IMMEDIATE ACTIONS TAKEN
━━━━━━━━━━━━━━━━━━━━━━━━━
${incident.immediate_actions_taken}
` : ''}

${incident.medical_attention_required ? `
⚕️ MEDICAL ATTENTION REQUIRED
${incident.medical_details || 'Details not provided'}
` : ''}

${incident.emergency_services_called ? `
🚑 EMERGENCY SERVICES CALLED
${incident.emergency_services_details || 'Details not provided'}
` : ''}

REPORTED BY
━━━━━━━━━━━━━━━━━━━━━━━━━
${incident.reported_by_name || incident.reported_by_email}

${isReportable ? `
⚠️ ACTION REQUIRED
This incident must be reported to the NDIS Quality & Safeguards Commission.
Review the incident details and take appropriate action immediately.
` : ''}

Please review this incident in SupportSync as soon as possible.

---
This is an automated notification from SupportSync
    `.trim();

    // Send emails to all admins
    const emailPromises = adminUsers.map(admin => 
      base44.asServiceRole.integrations.Core.SendEmail({
        to: admin.email,
        subject: `${urgencyPrefix}: ${categoryLabels[incident.category] || incident.category}`,
        body: emailBody,
        from_name: 'SupportSync Incidents'
      })
    );

    await Promise.all(emailPromises);

    // Log notification
    await base44.asServiceRole.entities.AuditLog.create({
      action: 'incident_notified',
      entity_type: 'Incident',
      entity_id: incidentId,
      user_email: user.email,
      user_name: user.full_name,
      details: `Incident notification sent to ${adminUsers.length} administrator(s)`,
      new_values: {
        notified_admins: adminUsers.map(a => a.email),
        is_reportable: isReportable,
        severity: incident.severity
      }
    });

    return Response.json({ 
      success: true, 
      message: `Notifications sent to ${adminUsers.length} administrator(s)`,
      admins_notified: adminUsers.length,
      is_reportable: isReportable
    });

  } catch (error) {
    console.error('Error sending incident notifications:', error);
    return Response.json({ 
      error: error.message || 'Failed to send notifications' 
    }, { status: 500 });
  }
});