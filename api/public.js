const { sbFetch } = require('./_supabase');

module.exports = async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const settingsRows = await sbFetch('appointment_settings?id=eq.1&select=*');
      const s = (settingsRows && settingsRows[0]) || {};
      // Only return booked date+time slots to public (never expose other leads' private contact details!)
      const bookedRows = await sbFetch('appointment_bookings?status=neq.Cancelled&select=booking_date,booking_time');
      return res.status(200).json({
        whatsappNumber: s.whatsapp_number || '919999999999',
        meetLink: s.meet_link || 'https://meet.google.com/new',
        workingDays: Array.isArray(s.working_days) ? s.working_days : [1, 2, 3, 4, 5, 6],
        blockedDates: Array.isArray(s.blocked_dates) ? s.blocked_dates : [],
        timeSlots: Array.isArray(s.time_slots) ? s.time_slots : ['10:00', '11:00', '12:00', '14:00', '15:30', '17:00', '18:30', '20:00'],
        bookedSlots: (bookedRows || []).map(r => ({ date: r.booking_date, time: r.booking_time }))
      });
    }

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      if (!body.date || !body.time || !body.name || !body.phone || !body.email) {
        return res.status(400).json({ error: 'Please complete all required booking fields.' });
      }
      // Prevent double booking at server level
      const conflict = await sbFetch(
        'appointment_bookings?booking_date=eq.' + encodeURIComponent(body.date) +
        '&booking_time=eq.' + encodeURIComponent(body.time) +
        '&status=neq.Cancelled&select=id'
      );
      if (conflict && conflict.length > 0) {
        return res.status(409).json({ error: 'That time slot was just booked. Please pick another time.' });
      }

      const refCode = 'BGL-' + String(Date.now()).slice(-5);
      await sbFetch('appointment_bookings', {
        method: 'POST',
        body: {
          ref_code: refCode,
          call_type_id: body.callTypeId || 'strategy',
          call_type_name: body.callTypeName || 'Free Instagram Growth Strategy Call',
          duration: Number(body.duration) || 30,
          booking_date: body.date,
          booking_time: body.time,
          lead_name: body.name,
          brand_name: body.brand || '',
          phone: body.phone,
          email: body.email,
          ig_handle: body.handle || '',
          goal: body.goal || '',
          notes: body.notes || '',
          status: 'Confirmed'
        }
      });
      return res.status(201).json({ ok: true, id: refCode });
    }
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    if (err.code === 'SUPABASE_NOT_CONFIGURED') return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    return res.status(500).json({ error: err.message || 'Server error' });
  }
};
