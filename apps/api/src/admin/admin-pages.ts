import type { CostSummary, DayCost, UserCost } from '../ai/ai-cost.service';

/*
  The admin's own pages (outside AdminJS, behind its session): plain HTML,
  every value escaped - they show user content and must never run it.
*/

export const escapeHtml = (value: unknown): string =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );

export function page(title: string, body: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)} - Dreamer admin</title>
<style>
body{font:15px/1.5 system-ui,sans-serif;color:#1e2a4a;background:#eef4fb;margin:0;padding:32px}
main{max-width:980px;margin:auto;background:#fff;border-radius:12px;padding:28px 32px;box-shadow:0 4px 20px rgba(80,110,170,.12)}
h1{font-size:22px;font-weight:500;margin:0 0 16px}h2{font-size:17px;font-weight:500;margin:28px 0 8px}
table{border-collapse:collapse;width:100%;font-size:14px}td,th{padding:6px 10px;border-bottom:1px solid #e3e9f3;text-align:left}
th{font-weight:600;color:#3d4a6b}td.n{text-align:right;font-variant-numeric:tabular-nums}
.note{color:#4b587a;font-size:13px}.text{white-space:pre-wrap;background:#f6f9fd;padding:16px;border-radius:8px}
a{color:#3f5e9c}
</style></head><body><main><p><a href="/admin">&larr; Admin</a></p><h1>${escapeHtml(title)}</h1>${body}</main></body></html>`;
}

const usd = (n: number) => `$${n.toFixed(n < 1 ? 4 : 2)}`;

export function costReport(
  from: Date,
  to: Date,
  summary: CostSummary,
  perDay: DayCost[],
  perUser: UserCost[],
): string {
  const day = (d: Date) => d.toISOString().slice(0, 10);
  return page(
    'AI cost',
    `<form method="get"><label>From <input type="date" name="from" value="${day(from)}"></label>
     <label>To <input type="date" name="to" value="${day(to)}"></label> <button>Show</button></form>
     <h2>Summary</h2><table>
     <tr><th>Cost</th><td class="n">${usd(summary.costUsd)}</td></tr>
     <tr><th>Calls</th><td class="n">${summary.calls}</td></tr>
     <tr><th>Users with AI calls</th><td class="n">${summary.users}</td></tr>
     <tr><th>Interpretations</th><td class="n">${summary.interpretations}</td></tr>
     <tr><th>Cost per interpretation</th><td class="n">${usd(summary.costPerInterpretation)}</td></tr>
     <tr><th>Paying users (now)</th><td class="n">${summary.payingUsers}</td></tr>
     <tr><th>Cost per paying user</th><td class="n">${usd(summary.costPerPayingUser)}</td></tr></table>
     <h2>By day</h2><table><tr><th>Day (UTC)</th><th>Kind</th><th>Calls</th><th>Failed</th><th>Cost</th></tr>
     ${perDay.map((r) => `<tr><td>${escapeHtml(r.day)}</td><td>${escapeHtml(r.kind)}</td><td class="n">${r.calls}</td><td class="n">${r.failedCalls}</td><td class="n">${usd(r.costUsd)}</td></tr>`).join('')}</table>
     <h2>By user (most expensive first)</h2><table><tr><th>User</th><th>Subscription</th><th>Interpretations</th><th>Calls</th><th>Failed</th><th>Cost</th></tr>
     ${perUser
       .map(
         (r) =>
           `<tr><td>${r.userId ? `<a href="/admin/resources/User/records/${escapeHtml(r.userId)}/show">${escapeHtml(r.userId)}</a>` : '<span class="note">deleted accounts</span>'}</td><td>${escapeHtml(r.subscription)}</td><td class="n">${r.interpretations}</td><td class="n">${r.calls}</td><td class="n">${r.failedCalls}</td><td class="n">${usd(r.costUsd)}</td></tr>`,
       )
       .join('')}</table>
     <p class="note">Prices from AI_PRICES; failed calls are billed too.</p>`,
  );
}

export function healthReport(
  metrics: import('../monitoring/health-rules').HealthMetrics,
  thresholds: import('../monitoring/health-rules').HealthThresholds,
  alerts: Array<{ message: string }>,
): string {
  const share = (failed: number, total: number) =>
    total ? `${Math.round((failed / total) * 100)}%` : '-';
  return page(
    'Health',
    `<p class="note">Last ${metrics.windowMin} minutes. Thresholds: failed jobs ${Math.round(thresholds.failedShare * 100)}%, failed provider calls ${Math.round(thresholds.providerFailedShare * 100)}%, p95 ${thresholds.p95InterpretMs / 1000} s, at least ${thresholds.minJobs} to judge; daily spend ${thresholds.dailyCostUsd ? `$${thresholds.dailyCostUsd}` : 'off'}.</p>
     <h2>Now</h2>${alerts.length ? `<ul>${alerts.map((a) => `<li>${escapeHtml(a.message)}</li>`).join('')}</ul>` : '<p>All within thresholds.</p>'}
     <h2>Queues</h2><table><tr><th>Queue</th><th>Completed</th><th>Failed</th><th>Failed share</th></tr>
     ${metrics.queues.map((q) => `<tr><td>${escapeHtml(q.queue)}</td><td class="n">${q.completed}</td><td class="n">${q.failed}</td><td class="n">${share(q.failed, q.completed + q.failed)}</td></tr>`).join('')}</table>
     <h2>AI providers</h2><table><tr><th>Provider</th><th>Calls</th><th>Failed</th><th>Failed share</th></tr>
     ${metrics.providers.map((p) => `<tr><td>${escapeHtml(p.provider)}</td><td class="n">${p.calls}</td><td class="n">${p.failed}</td><td class="n">${share(p.failed, p.calls)}</td></tr>`).join('') || '<tr><td colspan="4" class="note">No calls</td></tr>'}</table>
     <h2>Interpretations</h2><table>
     <tr><th>Written</th><td class="n">${metrics.interpretations}</td></tr>
     <tr><th>p95 latency</th><td class="n">${metrics.interpretP95Ms === null ? '-' : `${(metrics.interpretP95Ms / 1000).toFixed(1)} s`}</td></tr>
     <tr><th>AI spend today (UTC)</th><td class="n">$${metrics.costTodayUsd.toFixed(2)}</td></tr>
     <tr><th>Last backup</th><td class="n">${metrics.backupAgeH === null ? 'none recorded' : `${metrics.backupAgeH.toFixed(1)} h ago`}</td></tr></table>`,
  );
}

export function gate1Report(r: import('../acquisition/gate1-report.service').Gate1Report): string {
  const pct = (v: number | null) => (v === null ? '-' : `${Math.round(v * 100)}%`);
  const usdOrDash = (v: number | null) => (v === null ? '-' : usd(v));
  const rows = (pairs: Array<[string, string | number]>) =>
    pairs
      .map(([k, v]) => `<tr><th>${escapeHtml(k)}</th><td class="n">${escapeHtml(v)}</td></tr>`)
      .join('');
  return page(
    'Gate 1',
    `<form method="get"><label>From <input type="date" name="from" value="${r.period.from.slice(0, 10)}"></label>
     <label>To <input type="date" name="to" value="${r.period.to.slice(0, 10)}"></label> <button>Show</button></form>
     <h2>Funnel (from sign-up)</h2><table>${rows([
       ['Sign-ups', r.signUps],
       ...Object.entries(r.signUpsByVariant).map(
         ([v, count]) => [`  paywall ${v}`, count] as [string, number],
       ),
       ['Told a dream', r.activated],
       ['Trials started', r.trialsStarted],
       ['Direct purchases', r.directPurchases],
       ['Trials converted to paid', r.trialConversions],
       ['Trial to paid', pct(r.trialToPaid)],
       ['New payers (signed up in the period, paying now)', r.newPayers],
       ['Paying now (all)', r.payingNow],
     ])}</table>
     <h2>Retention</h2><table>${rows([
       ['D1 - told a dream the next day', pct(r.d1)],
       ['D7 - told a dream on day 7', pct(r.d7)],
     ])}</table>
     <h2>Money</h2><table>${rows([
       ['Ad spend', usd(r.adSpendUsd)],
       ...Object.entries(r.adSpendByNetwork).map(
         ([n, v]) => [`  ${n}`, usd(v)] as [string, string],
       ),
       ['CAC per new payer', usdOrDash(r.cacPerPayer)],
       ['AI cost', usd(r.aiCostUsd)],
       ['AI cost per paying user', usd(r.aiCostPerPayingUser)],
       ['Revenue (estimate at list prices)', usd(r.estimatedRevenueUsd)],
     ])}</table>
     <p class="note">Installs and campaigns come from the MMP and live in PostHog (dashboard "Mooncatch - Gate 1"). Revenue here is list price before store fees and tax; RevenueCat has the real figure.</p>`,
  );
}
