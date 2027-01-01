import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

// SCHADS Award rates and penalties (2026 rates)
const SCHADS_BASE_RATES = {
  'level_1': 28.50,
  'level_2': 30.20,
  'level_3': 32.80,
  'level_4': 35.40
};

const PENALTIES = {
  saturday: 1.5,      // 150% for Saturday
  sunday: 1.75,       // 175% for Sunday
  public_holiday: 2.5, // 250% for public holidays
  evening: 1.15,      // 15% loading for 6pm-midnight
  night: 1.30,        // 30% loading for midnight-6am
  overtime: 1.5       // 150% after 38 hours/week
};

// Australian public holidays 2026 (approximate - should be configurable)
const PUBLIC_HOLIDAYS_2026 = [
  '2026-01-01', '2026-01-26', '2026-04-03', '2026-04-04', '2026-04-05', '2026-04-06',
  '2026-04-25', '2026-06-08', '2026-12-25', '2026-12-26', '2026-12-28'
];

function isPublicHoliday(dateStr) {
  return PUBLIC_HOLIDAYS_2026.includes(dateStr);
}

function getDayOfWeek(dateStr) {
  return new Date(dateStr).getDay(); // 0=Sunday, 6=Saturday
}

function calculateShiftHours(shift) {
  if (!shift.actual_start || !shift.actual_end) return 0;
  
  const start = new Date(`${shift.date}T${shift.actual_start}`);
  const end = new Date(`${shift.date}T${shift.actual_end}`);
  
  return (end - start) / (1000 * 60 * 60); // hours
}

function getShiftRateMultiplier(shift) {
  const dayOfWeek = getDayOfWeek(shift.date);
  const isPublicHol = isPublicHoliday(shift.date);
  
  if (isPublicHol) {
    return { type: 'public_holiday', multiplier: PENALTIES.public_holiday };
  }
  
  if (dayOfWeek === 0) { // Sunday
    return { type: 'sunday', multiplier: PENALTIES.sunday };
  }
  
  if (dayOfWeek === 6) { // Saturday
    return { type: 'saturday', multiplier: PENALTIES.saturday };
  }
  
  // Check for evening penalty (6pm-midnight)
  const startHour = parseInt(shift.actual_start?.split(':')[0] || 0);
  if (startHour >= 18 && startHour < 24) {
    return { type: 'evening', multiplier: PENALTIES.evening };
  }
  
  return { type: 'ordinary', multiplier: 1.0 };
}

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

    const { pay_period_start, pay_period_end, worker_emails } = await req.json();

    if (!pay_period_start || !pay_period_end) {
      return Response.json({ error: 'pay_period_start and pay_period_end required' }, { status: 400 });
    }

    // Fetch all completed shifts in the pay period
    const allShifts = await base44.asServiceRole.entities.Shift.list();
    const periodShifts = allShifts.filter(shift => 
      shift.date >= pay_period_start && 
      shift.date <= pay_period_end &&
      shift.status === 'completed' &&
      shift.actual_start && 
      shift.actual_end &&
      (!worker_emails || worker_emails.length === 0 || worker_emails.includes(shift.worker_email))
    );

    if (periodShifts.length === 0) {
      return Response.json({ 
        success: true, 
        message: 'No completed shifts found for this period',
        timesheets_generated: 0
      });
    }

    // Group shifts by worker
    const shiftsByWorker = periodShifts.reduce((acc, shift) => {
      if (!acc[shift.worker_email]) {
        acc[shift.worker_email] = [];
      }
      acc[shift.worker_email].push(shift);
      return acc;
    }, {});

    const generatedTimesheets = [];

    // Generate timesheet for each worker
    for (const [workerEmail, shifts] of Object.entries(shiftsByWorker)) {
      const baseRate = SCHADS_BASE_RATES.level_2; // Default to Level 2, should be from worker profile

      let totalOrdinaryHours = 0;
      let totalWeekendHours = 0;
      let totalPublicHolidayHours = 0;
      let totalEveningHours = 0;
      
      let ordinaryPay = 0;
      let weekendPenalty = 0;
      let publicHolidayPenalty = 0;
      let eveningPenalty = 0;

      const shiftBreakdown = [];

      // Process each shift
      for (const shift of shifts) {
        const hours = calculateShiftHours(shift);
        const { type, multiplier } = getShiftRateMultiplier(shift);
        const amount = hours * baseRate * multiplier;

        shiftBreakdown.push({
          shift_id: shift.id,
          date: shift.date,
          hours: parseFloat(hours.toFixed(2)),
          rate_type: type,
          rate_multiplier: multiplier,
          amount: parseFloat(amount.toFixed(2))
        });

        // Categorize hours
        if (type === 'public_holiday') {
          totalPublicHolidayHours += hours;
          publicHolidayPenalty += amount - (hours * baseRate);
          ordinaryPay += hours * baseRate;
        } else if (type === 'sunday' || type === 'saturday') {
          totalWeekendHours += hours;
          weekendPenalty += amount - (hours * baseRate);
          ordinaryPay += hours * baseRate;
        } else if (type === 'evening') {
          totalEveningHours += hours;
          eveningPenalty += amount - (hours * baseRate);
          ordinaryPay += hours * baseRate;
        } else {
          totalOrdinaryHours += hours;
          ordinaryPay += amount;
        }
      }

      const totalGrossPay = ordinaryPay + weekendPenalty + publicHolidayPenalty + eveningPenalty;

      const timesheetData = {
        worker_email: workerEmail,
        worker_name: shifts[0].worker_name,
        pay_period_start,
        pay_period_end,
        shift_ids: shifts.map(s => s.id),
        total_ordinary_hours: parseFloat(totalOrdinaryHours.toFixed(2)),
        total_weekend_hours: parseFloat(totalWeekendHours.toFixed(2)),
        total_public_holiday_hours: parseFloat(totalPublicHolidayHours.toFixed(2)),
        total_evening_hours: parseFloat(totalEveningHours.toFixed(2)),
        total_overtime_hours: 0, // Can be calculated if weekly hours > 38
        base_rate: baseRate,
        ordinary_pay: parseFloat(ordinaryPay.toFixed(2)),
        overtime_pay: 0,
        weekend_penalty: parseFloat(weekendPenalty.toFixed(2)),
        public_holiday_penalty: parseFloat(publicHolidayPenalty.toFixed(2)),
        evening_penalty: parseFloat(eveningPenalty.toFixed(2)),
        total_gross_pay: parseFloat(totalGrossPay.toFixed(2)),
        shift_breakdown: shiftBreakdown,
        status: 'draft'
      };

      const timesheet = await base44.asServiceRole.entities.Timesheet.create(timesheetData);
      generatedTimesheets.push(timesheet);
    }

    // Log to audit
    await base44.asServiceRole.entities.AuditLog.create({
      action: 'timesheet_generated',
      entity_type: 'Timesheet',
      user_email: user.email,
      user_name: user.full_name,
      details: `Generated ${generatedTimesheets.length} timesheet(s) for pay period ${pay_period_start} to ${pay_period_end}`
    });

    return Response.json({
      success: true,
      timesheets_generated: generatedTimesheets.length,
      timesheets: generatedTimesheets
    });

  } catch (error) {
    console.error('Error generating timesheets:', error);
    return Response.json({ 
      error: error.message || 'Failed to generate timesheets' 
    }, { status: 500 });
  }
});