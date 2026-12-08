function getConfig() {
  const url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !key) return null;
  return { url, key };
}

async function sbFetch(path, options) {
  const cfg = getConfig();
  if (!cfg) {
    const err = new Error('SUPABASE_NOT_CONFIGURED');
    err.code = 'SUPABASE_NOT_CONFIGURED';
    throw err;
  }
  const opts = options || {};
  const baseHeaders = {
    'apikey': cfg.key,
    'Content-Type': 'application/json',
    'User-Agent': 'BizGrowthLabs-Appointments/1.0'
  };
  if (!cfg.key.startsWith('sb_secret_') && !cfg.key.startsWith('sb_publishable_')) {
    baseHeaders['Authorization'] = 'Bearer ' + cfg.key;
  }
  const headers = Object.assign(baseHeaders, opts.headers || {});
  const res = await fetch(cfg.url + '/rest/v1/' + path, {
    method: opts.method || 'GET',
    headers,
    body: opts.body ? JSON.stringify(opts.body) : undefined
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
  if (!res.ok) {
    const msg = (data && (data.message || data.error_description || data.hint)) || ('Supabase error ' + res.status);
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return data;
}

module.exports = { sbFetch };
