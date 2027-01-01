import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Fetch provider settings for configurable thresholds
    const providerSettings = await base44.asServiceRole.entities.ProviderSettings.list();
    const settings = providerSettings[0]?.budget_alert_thresholds || {
      warning_threshold: 80,
      critical_threshold: 90,
      plan_expiry_days: 30
    };

    // Validate thresholds
    const warningThreshold = Math.max(0, Math.min(100, settings.warning_threshold || 80));
    const criticalThreshold = Math.max(0, Math.min(100, settings.critical_threshold || 90));
    const planExpiryDays = Math.max(1, settings.plan_expiry_days || 30);

    // Fetch all participants with NDIS plans
    const participants = await base44.asServiceRole.entities.Participant.list();
    const today = new Date();

    const alerts = [];

    for (const participant of participants) {
      if (!participant.funding_categories) continue;

      const funding = participant.funding_categories;
      const spent = participant.funding_spent || { core_supports: 0, capacity_building: 0, capital_supports: 0 };

      // Check each funding category
      for (const [category, allocated] of Object.entries(funding)) {
        if (typeof allocated !== 'number' || allocated <= 0) continue;

        const spentAmount = spent[category] || 0;
        const remaining = allocated - spentAmount;
        const percentageUsed = (spentAmount / allocated) * 100;

        let shouldAlert = false;
        let alertType = 'budget_threshold';
        let severity = 'info';
        let message = '';

        // Configurable warning threshold
        if (percentageUsed >= warningThreshold && percentageUsed < criticalThreshold) {
          shouldAlert = true;
          severity = 'warning';
          message = `${category.replace(/_/g, ' ')} budget at ${Math.round(percentageUsed)}% - $${remaining.toFixed(2)} remaining`;
        }
        // Configurable critical threshold
        else if (percentageUsed >= criticalThreshold && percentageUsed < 100) {
          shouldAlert = true;
          severity = 'warning';
          message = `${category.replace(/_/g, ' ')} budget at ${Math.round(percentageUsed)}% - Action needed`;
        }
        // Depleted
        else if (percentageUsed >= 100) {
          shouldAlert = true;
          alertType = spentAmount > allocated ? 'overspend' : 'budget_depleted';
          severity = 'critical';
          message = spentAmount > allocated 
            ? `${category.replace(/_/g, ' ')} OVERSPENT by $${(spentAmount - allocated).toFixed(2)}`
            : `${category.replace(/_/g, ' ')} budget fully utilized`;
        }

        if (shouldAlert) {
          // Check if alert already exists and not acknowledged
          const existingAlerts = await base44.asServiceRole.entities.BudgetAlert.filter({
            participant_id: participant.id,
            funding_category: category,
            acknowledged: false
          });

          if (existingAlerts.length === 0) {
            const alert = await base44.asServiceRole.entities.BudgetAlert.create({
              participant_id: participant.id,
              participant_name: `${participant.first_name} ${participant.last_name}`,
              alert_type: alertType,
              funding_category: category,
              threshold_percentage: Math.round(percentageUsed),
              budget_allocated: allocated,
              budget_spent: spentAmount,
              budget_remaining: remaining,
              alert_message: message,
              severity
            });

            alerts.push(alert);
          }
        }
      }

      // Check plan expiry with configurable threshold
      if (participant.plan_end_date) {
        const planEndDate = new Date(participant.plan_end_date);
        const daysUntilExpiry = Math.floor((planEndDate - today) / (1000 * 60 * 60 * 24));

        if (daysUntilExpiry <= planExpiryDays && daysUntilExpiry > 0) {
          const existingAlerts = await base44.asServiceRole.entities.BudgetAlert.filter({
            participant_id: participant.id,
            alert_type: 'plan_expiring',
            acknowledged: false
          });

          if (existingAlerts.length === 0) {
            const alert = await base44.asServiceRole.entities.BudgetAlert.create({
              participant_id: participant.id,
              participant_name: `${participant.first_name} ${participant.last_name}`,
              alert_type: 'plan_expiring',
              alert_message: `NDIS plan expires in ${daysUntilExpiry} days`,
              severity: daysUntilExpiry <= 14 ? 'critical' : 'warning'
            });

            alerts.push(alert);
          }
        }
      }
    }

    return Response.json({
      success: true,
      alerts_created: alerts.length,
      alerts
    });

  } catch (error) {
    console.error('Error checking budget alerts:', error);
    return Response.json({ 
      error: error.message || 'Failed to check budget alerts' 
    }, { status: 500 });
  }
});