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

    const { timesheet_ids } = await req.json();

    if (!timesheet_ids || timesheet_ids.length === 0) {
      return Response.json({ error: 'timesheet_ids required' }, { status: 400 });
    }

    // Fetch Xero connection
    const xeroConnections = await base44.asServiceRole.entities.XeroConnection.filter({ 
      provider_id: 'default',
      connected: true 
    });

    if (xeroConnections.length === 0) {
      return Response.json({ 
        error: 'Xero not connected. Please connect Xero in Settings.' 
      }, { status: 400 });
    }

    const xeroConnection = xeroConnections[0];

    // Fetch timesheets
    const allTimesheets = await base44.asServiceRole.entities.Timesheet.list();
    const timesheets = allTimesheets.filter(t => timesheet_ids.includes(t.id));

    if (timesheets.length === 0) {
      return Response.json({ error: 'No timesheets found' }, { status: 404 });
    }

    // Get access token
    const accessToken = await base44.asServiceRole.connectors.getAccessToken('xero');

    if (!accessToken) {
      return Response.json({ 
        error: 'Xero access token not available. Please reconnect Xero.' 
      }, { status: 400 });
    }

    const exportedTimesheets = [];
    const errors = [];

    // Export each timesheet to Xero Payroll
    for (const timesheet of timesheets) {
      try {
        // Format data for Xero Payroll API
        // Note: This is a simplified example - actual Xero Payroll API structure may differ
        const payrollData = {
          timesheetID: timesheet.xero_timesheet_id || undefined,
          employeeID: timesheet.worker_email, // Should map to Xero employee ID
          startDate: timesheet.pay_period_start,
          endDate: timesheet.pay_period_end,
          status: 'APPROVED',
          timesheetLines: [
            {
              earningsRateID: 'ordinary', // Map to Xero earnings rate
              numberOfUnits: timesheet.total_ordinary_hours,
              ratePerUnit: timesheet.base_rate,
              amount: timesheet.ordinary_pay
            },
            ...(timesheet.total_weekend_hours > 0 ? [{
              earningsRateID: 'weekend_penalty',
              numberOfUnits: timesheet.total_weekend_hours,
              ratePerUnit: timesheet.base_rate * 0.5, // Penalty portion
              amount: timesheet.weekend_penalty
            }] : []),
            ...(timesheet.total_public_holiday_hours > 0 ? [{
              earningsRateID: 'public_holiday_penalty',
              numberOfUnits: timesheet.total_public_holiday_hours,
              ratePerUnit: timesheet.base_rate * 1.5, // Penalty portion
              amount: timesheet.public_holiday_penalty
            }] : []),
            ...(timesheet.total_evening_hours > 0 ? [{
              earningsRateID: 'evening_penalty',
              numberOfUnits: timesheet.total_evening_hours,
              ratePerUnit: timesheet.base_rate * 0.15, // Penalty portion
              amount: timesheet.evening_penalty
            }] : [])
          ]
        };

        // Call Xero Payroll API
        const xeroResponse = await fetch(
          `https://api.xero.com/payroll.xro/2.0/timesheets`,
          {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${accessToken}`,
              'Xero-tenant-id': xeroConnection.tenant_id,
              'Content-Type': 'application/json',
              'Accept': 'application/json'
            },
            body: JSON.stringify(payrollData)
          }
        );

        if (!xeroResponse.ok) {
          const errorData = await xeroResponse.json();
          throw new Error(errorData.message || 'Xero API error');
        }

        const result = await xeroResponse.json();

        // Update timesheet with Xero ID
        await base44.asServiceRole.entities.Timesheet.update(timesheet.id, {
          status: 'exported',
          xero_timesheet_id: result.Timesheets?.[0]?.TimesheetID || 'exported',
          exported_at: new Date().toISOString()
        });

        exportedTimesheets.push(timesheet.id);

      } catch (error) {
        console.error(`Error exporting timesheet ${timesheet.id}:`, error);
        errors.push({
          timesheet_id: timesheet.id,
          worker: timesheet.worker_name,
          error: error.message
        });
      }
    }

    // Log to audit
    await base44.asServiceRole.entities.AuditLog.create({
      action: 'timesheet_exported',
      entity_type: 'Timesheet',
      user_email: user.email,
      user_name: user.full_name,
      details: `Exported ${exportedTimesheets.length} timesheet(s) to Xero Payroll`
    });

    return Response.json({
      success: true,
      exported: exportedTimesheets.length,
      failed: errors.length,
      errors: errors.length > 0 ? errors : undefined
    });

  } catch (error) {
    console.error('Error exporting to Xero Payroll:', error);
    return Response.json({ 
      error: error.message || 'Failed to export to Xero Payroll' 
    }, { status: 500 });
  }
});