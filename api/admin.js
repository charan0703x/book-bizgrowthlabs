const { sbFetch } = require('./_supabase');

function checkAuth(req) {
  const expected = process.env.ADMIN_PASSCODE || '07052006';
  return (req.headers['x-admin-passcode'] || '') === expected;
}

module.exports = async function handler(req, res) {
  if (!checkAuth(req)) return res.status(401).json({ error: 'Invalid admin passcode' });

  try {
    if (req.method === 'GET') {
      const settingsRows = await sbFetch('appointment_settings?id=eq.1&select=*');
      const s = (settingsRows && settingsRows[0]) || {};
      const rows = await sbFetch('appointment_bookings?select=*&order=booking_date.desc,booking_time.desc');
      return res.status(200).json({
        whatsappNumber: s.whatsapp_number || '919999999999',
        meetLink: s.meet_link || 'https://meet.google.com/new',
        workingDays: Array.isArray(s.working_days) ? s.working_days : [1, 2, 3, 4, 5, 6],
        blockedDates: Array.isArray(s.blocked_dates) ? s.blocked_dates : [],
        timeSlots: Array.isArray(s.time_slots) ? s.time_slots : ['10:00', '11:00', '12:00', '14:00', '15:30', '17:00', '18:30', '20:00'],
        bookings: (rows || []).map(r => ({
          dbId: r.id,
          id: r.ref_code,
          callTypeId: r.call_type_id,
          callTypeName: r.call_type_name,
          duration: r.duration,
          date: r.booking_date,
          time: r.booking_time,
          name: r.lead_name,
          brand: r.brand_name,
          phone: r.phone,
          email: r.email,
          handle: r.ig_handle || '',
          goal: r.goal || '',
          notes: r.notes || '',
          status: r.status
        }))
      });
    }

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const action = body.action;

      if (action === 'update_status' && body.dbId) {
        await sbFetch('appointment_bookings?id=eq.' + encodeURIComponent(body.dbId), {
          method: 'PATCH',
          body: { status: body.status }
        });
        return res.status(200).json({ ok: true });
      }

      if (action === 'save_settings') {
        await sbFetch('appointment_settings?on_conflict=id', {
          method: 'POST',
          headers: { 'Prefer': 'resolution=merge-duplicates' },
          body: {
            id: 1,
            whatsapp_number: body.whatsappNumber,
            meet_link: body.meetLink,
            working_days: body.workingDays,
            blocked_dates: body.blockedDates,
            time_slots: body.timeSlots
          }
        });
        return res.status(200).json({ ok: true });
      }
      return res.status(400).json({ error: 'Unknown action' });
    }
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    if (err.code === 'SUPABASE_NOT_CONFIGURED') return res.status(503).json({ error: 'SUPABASE_NOT_CONFIGURED' });
    return res.status(500).json({ error: err.message || 'Server error' });
  }
};
