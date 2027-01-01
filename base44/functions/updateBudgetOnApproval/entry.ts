import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const { event, data, old_data } = await req.json();

    // Only process when status changes to approved
    if (data?.status !== 'approved' || old_data?.status === 'approved') {
      return Response.json({ success: true, message: 'No action needed' });
    }

    const note = data;

    // Update participant funding_spent
    if (note.participant_id && note.funding_category && note.total_cost) {
      const participants = await base44.asServiceRole.entities.Participant.filter({ 
        id: note.participant_id 
      });

      if (participants.length > 0) {
        const participant = participants[0];
        const currentSpent = participant.funding_spent || { 
          core_supports: 0, 
          capacity_building: 0, 
          capital_supports: 0 
        };

        const category = note.funding_category;
        const newSpent = {
          ...currentSpent,
          [category]: (currentSpent[category] || 0) + note.total_cost
        };

        await base44.asServiceRole.entities.Participant.update(participant.id, {
          funding_spent: newSpent
        });
      }
    }

    // Update or create PlanBudget claim entry
    if (note.participant_id) {
      const budgets = await base44.asServiceRole.entities.PlanBudget.filter({ 
        participant_id: note.participant_id,
        status: 'active'
      });

      if (budgets.length > 0) {
        const budget = budgets[0];
        const spentField = `${note.funding_category}_spent`;
        
        let hours = 0;
        if (note.support_time_start && note.support_time_end) {
          const start = new Date(`2000-01-01T${note.support_time_start}`);
          const end = new Date(`2000-01-01T${note.support_time_end}`);
          hours = (end - start) / (1000 * 60 * 60);
        }

        await base44.asServiceRole.entities.PlanBudget.update(budget.id, {
          [spentField]: (budget[spentField] || 0) + (note.total_cost || 0),
          claims: [
            ...(budget.claims || []),
            {
              date: note.support_date,
              service_type: note.support_item_number || 'Support session',
              category: note.funding_category,
              hours: parseFloat(hours.toFixed(2)),
              rate: note.hourly_rate || 0,
              amount: note.total_cost || 0,
              shift_id: note.shift_id,
              status: 'approved',
              claim_reference: note.id
            }
          ]
        });
      }
    }

    return Response.json({ 
      success: true, 
      message: 'Budget updated successfully' 
    });

  } catch (error) {
    console.error('Error updating budget:', error);
    return Response.json({ 
      error: error.message || 'Failed to update budget' 
    }, { status: 500 });
  }
});