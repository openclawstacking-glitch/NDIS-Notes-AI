import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

// Smart matching algorithm for worker-participant pairing
function calculateMatchScore(worker, participant, shift) {
  let score = 100;
  const reasons = [];

  // Check assigned workers (highest priority)
  if (participant.assigned_workers?.includes(worker.user_email)) {
    score += 50;
    reasons.push('Regularly assigned worker (+50)');
  }

  // Check primary worker
  if (participant.primary_worker === worker.user_email) {
    score += 30;
    reasons.push('Primary support worker (+30)');
  }

  // Match skills (from Worker entity AND training certifications)
  const participantNeeds = participant.support_categories || [];
  const workerSkills = worker.skills || [];
  
  // Get additional skills from training completions
  const workerTrainingSkills = worker.training_skills || [];
  const allWorkerSkills = [...workerSkills, ...workerTrainingSkills];
  
  const skillMatches = participantNeeds.filter(need => 
    allWorkerSkills.some(skill => skill.toLowerCase().includes(need.toLowerCase()))
  );
  if (skillMatches.length > 0) {
    score += skillMatches.length * 10;
    reasons.push(`Matching skills: ${skillMatches.join(', ')} (+${skillMatches.length * 10})`);
  }

  // Language matching
  if (participant.language_spoken && participant.language_spoken !== 'English') {
    if (worker.languages?.includes(participant.language_spoken)) {
      score += 25;
      reasons.push(`Speaks ${participant.language_spoken} (+25)`);
    } else {
      score -= 15;
      reasons.push(`Does not speak ${participant.language_spoken} (-15)`);
    }
  }

  // Gender preference (if specified in participant notes or preferences)
  const genderPreference = participant.notes?.toLowerCase().includes('female worker') ? 'female' :
                          participant.notes?.toLowerCase().includes('male worker') ? 'male' : null;
  if (genderPreference && worker.gender === genderPreference) {
    score += 15;
    reasons.push(`Gender preference match (+15)`);
  }

  // Vehicle requirement
  if (participant.mobility_needs?.toLowerCase().includes('transport')) {
    if (worker.vehicle_available) {
      score += 20;
      reasons.push('Has vehicle for transport needs (+20)');
    } else {
      score -= 20;
      reasons.push('No vehicle (transport needed) (-20)');
    }
  }

  // Cultural background
  if (participant.cultural_background && worker.cultural_background === participant.cultural_background) {
    score += 15;
    reasons.push('Shared cultural background (+15)');
  }

  // Experience with disability type (qualifications + training)
  const disabilityTypes = [participant.primary_disability, ...(participant.secondary_disabilities || [])];
  const hasRelevantExperience = disabilityTypes.some(disability => 
    worker.qualifications?.some(qual => 
      qual.name?.toLowerCase().includes(disability?.toLowerCase())
    ) || 
    (worker.training_disabilities || []).some(trainedDisability =>
      trainedDisability.toLowerCase().includes(disability?.toLowerCase())
    )
  );
  if (hasRelevantExperience) {
    score += 20;
    reasons.push('Experience with disability type (+20)');
  }

  // Bonus for specialized certifications matching participant needs
  if (worker.specialized_certifications && worker.specialized_certifications.length > 0) {
    const specializedMatch = worker.specialized_certifications.some(cert =>
      disabilityTypes.some(disability => 
        cert.toLowerCase().includes(disability?.toLowerCase())
      )
    );
    if (specializedMatch) {
      score += 15;
      reasons.push('Specialized certification for disability type (+15)');
    }
  }

  // Check availability for the shift
  if (shift && shift.date) {
    const dayOfWeek = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][new Date(shift.date).getDay()];
    const availability = worker.availability?.[dayOfWeek];
    
    if (!availability?.available) {
      score -= 100;
      reasons.push('Not available on this day (-100)');
    } else if (shift.scheduled_start && shift.scheduled_end) {
      // Check time availability
      const shiftStart = parseInt(shift.scheduled_start.split(':')[0]);
      const shiftEnd = parseInt(shift.scheduled_end.split(':')[0]);
      const availStart = availability.start ? parseInt(availability.start.split(':')[0]) : 0;
      const availEnd = availability.end ? parseInt(availability.end.split(':')[0]) : 23;
      
      if (shiftStart < availStart || shiftEnd > availEnd) {
        score -= 30;
        reasons.push('Outside preferred hours (-30)');
      }
    }
  }

  return { score: Math.max(0, score), reasons };
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { participant_id, shift_id, date, scheduled_start, scheduled_end, top_n = 5 } = await req.json();

    if (!participant_id) {
      return Response.json({ error: 'participant_id required' }, { status: 400 });
    }

    // Fetch participant details
    const participants = await base44.asServiceRole.entities.Participant.filter({ id: participant_id });
    if (participants.length === 0) {
      return Response.json({ error: 'Participant not found' }, { status: 404 });
    }
    const participant = participants[0];

    // Fetch all active workers
    const allWorkers = await base44.asServiceRole.entities.Worker.list();
    const activeWorkers = allWorkers.filter(w => w.status === 'active');

    // Enhance workers with training data
    const allCompletions = await base44.asServiceRole.entities.TrainingCompletion.list();
    const allTrainings = await base44.asServiceRole.entities.Training.list();

    activeWorkers.forEach(worker => {
      const workerCompletions = allCompletions.filter(c => 
        c.worker_email === worker.user_email && c.status === 'completed'
      );

      // Aggregate skills from training
      worker.training_skills = [...new Set(
        workerCompletions.flatMap(c => c.skills_acquired || [])
      )];

      // Aggregate related disabilities
      worker.training_disabilities = [...new Set(
        workerCompletions.flatMap(comp => {
          const training = allTrainings.find(t => t.id === comp.training_id);
          return training?.related_disability_types || [];
        })
      )];

      // Track specialized certifications
      worker.specialized_certifications = workerCompletions
        .filter(c => c.issuing_organization)
        .map(c => c.training_title);
    });

    // Get shift details if shift_id provided
    let shift = null;
    if (shift_id) {
      const shifts = await base44.asServiceRole.entities.Shift.filter({ id: shift_id });
      shift = shifts[0] || null;
    } else if (date) {
      shift = { date, scheduled_start, scheduled_end };
    }

    // Calculate match scores for all workers
    const workerMatches = activeWorkers.map(worker => {
      const { score, reasons } = calculateMatchScore(worker, participant, shift);
      return {
        worker_id: worker.id,
        worker_email: worker.user_email,
        worker_name: `${worker.first_name} ${worker.last_name}`,
        match_score: score,
        match_reasons: reasons,
        worker
      };
    });

    // Sort by score and get top N
    const topMatches = workerMatches
      .sort((a, b) => b.match_score - a.match_score)
      .slice(0, top_n);

    // Check for existing shifts that might conflict
    if (shift?.date) {
      const existingShifts = await base44.asServiceRole.entities.Shift.filter({ 
        date: shift.date 
      });
      
      topMatches.forEach(match => {
        const hasConflict = existingShifts.some(s => 
          s.worker_email === match.worker_email &&
          s.status !== 'cancelled' &&
          // Simple time overlap check
          ((shift.scheduled_start >= s.scheduled_start && shift.scheduled_start < s.scheduled_end) ||
           (shift.scheduled_end > s.scheduled_start && shift.scheduled_end <= s.scheduled_end))
        );
        
        if (hasConflict) {
          match.has_conflict = true;
          match.match_score -= 50;
          match.match_reasons.push('Time conflict with existing shift (-50)');
        }
      });

      // Re-sort after conflict check
      topMatches.sort((a, b) => b.match_score - a.match_score);
    }

    return Response.json({
      success: true,
      participant: {
        id: participant.id,
        name: `${participant.first_name} ${participant.last_name}`
      },
      shift_details: shift,
      recommended_workers: topMatches.map(m => ({
        worker_id: m.worker_id,
        worker_email: m.worker_email,
        worker_name: m.worker_name,
        match_score: m.match_score,
        match_reasons: m.match_reasons,
        has_conflict: m.has_conflict || false,
        skills: [...(m.worker.skills || []), ...(m.worker.training_skills || [])],
        languages: m.worker.languages || [],
        vehicle_available: m.worker.vehicle_available || false,
        specializations: m.worker.training_disabilities || [],
        certifications: m.worker.specialized_certifications || []
      }))
    });

  } catch (error) {
    console.error('Error in smart scheduler:', error);
    return Response.json({ 
      error: error.message || 'Failed to calculate matches' 
    }, { status: 500 });
  }
});