// Supabase keep-alive job for cron-job.org (REST API: PUT /jobs).
// Run: CRON_JOB_API_KEY=... SUPABASE_ANON_KEY=... node cron/heartbeat-job.mjs
// Dashboard equivalent: GET the URL below every 12 hours (00:00, 12:00 UTC),
// custom headers apikey / Authorization / Accept, save responses on,
// failure notifications on, job enabled.
// Never commit API keys; keep both in environment variables only.

const { CRON_JOB_API_KEY, SUPABASE_ANON_KEY } = process.env;

if (!CRON_JOB_API_KEY || !SUPABASE_ANON_KEY) {
  throw new Error('Set CRON_JOB_API_KEY and SUPABASE_ANON_KEY in the environment');
}

const authHeaders = { Authorization: `Bearer ${CRON_JOB_API_KEY}` };

const create = await fetch('https://api.cron-job.org/jobs', {
  method: 'PUT',
  headers: { ...authHeaders, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    job: {
      title: 'BiT Supabase heartbeat',
      url: 'https://lmkidxlithiwcrejktho.supabase.co/rest/v1/heartbeat?select=id&limit=1',
      enabled: true,
      saveResponses: true,
      requestMethod: 0, // GET
      schedule: {
        timezone: 'UTC',
        expiresAt: 0,
        hours: [0, 12],
        minutes: [0],
        mdays: [-1],
        months: [-1],
        wdays: [-1],
      },
      extendedData: {
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          Accept: 'application/json',
        },
      },
      notification: {
        onFailure: true,
        onFailureCount: 1,
        onSuccess: true,
        onDisable: true,
        mode: 1,
      },
    },
  }),
});

if (!create.ok) {
  throw new Error(`cron-job.org create failed (${create.status}): ${await create.text()}`);
}

const { jobId } = await create.json();
const details = await fetch(`https://api.cron-job.org/jobs/${jobId}`, { headers: authHeaders });
if (!details.ok) {
  throw new Error(`cron-job.org details failed (${details.status}): ${await details.text()}`);
}

const { jobDetails } = await details.json();
console.log(JSON.stringify({
  jobId,
  enabled: jobDetails.enabled,
  url: jobDetails.url,
  schedule: jobDetails.schedule,
  saveResponses: jobDetails.saveResponses,
  notification: jobDetails.notification,
}, null, 2));
