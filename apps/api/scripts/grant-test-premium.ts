/**
 * Premium for a test account on staging while RevenueCat is not connected:
 * sends the stage the webhook RevenueCat would send after a sandbox purchase
 * (or an expiration, with --revoke). The API treats it like the real one.
 *
 *   railway run -s api -e staging -- pnpm --filter @dreamer/api staging:grant-premium --user <user id> [--days 30] [--revoke]
 *
 * The user id is `id` of GET /v1/me. The webhook secret comes from the stage's
 * variables (REVENUECAT_WEBHOOK_AUTH, APP_URL); nothing is printed but the result.
 * Refuses anything that does not look like staging or localhost.
 */
const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
};

async function main(): Promise<void> {
  const base = (arg('base-url') ?? process.env.APP_URL ?? '').replace(/\/$/, '');
  const auth = process.env.REVENUECAT_WEBHOOK_AUTH ?? '';
  const user = arg('user');
  const days = Number(arg('days') ?? 30);
  const revoke = process.argv.includes('--revoke');
  if (!user) throw new Error('--user <user id> is required (GET /v1/me -> id)');
  if (!auth) throw new Error('REVENUECAT_WEBHOOK_AUTH is not set - run it through `railway run`');
  if (!/staging|localhost|127\.0\.0\.1/.test(base))
    throw new Error(`${base || 'No APP_URL'} does not look like staging - refusing`);

  const now = Date.now();
  const res = await fetch(`${base}/v1/webhooks/revenuecat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: auth },
    body: JSON.stringify({
      event: {
        id: `test-${revoke ? 'revoke' : 'grant'}-${user}-${now}`,
        type: revoke ? 'EXPIRATION' : 'INITIAL_PURCHASE',
        app_user_id: user,
        product_id: 'dreamer.yearly',
        entitlement_ids: ['premium'],
        period_type: 'NORMAL',
        purchased_at_ms: now,
        expiration_at_ms: revoke ? now : now + days * 86_400_000,
        event_timestamp_ms: now,
        store: 'APP_STORE',
        environment: 'SANDBOX',
      },
    }),
  });
  if (!res.ok) throw new Error(`The stage answered HTTP ${res.status}`);
  console.log(
    revoke
      ? `Premium revoked for ${user}`
      : `Premium for ${user} until ${new Date(now + days * 86_400_000).toISOString()}`,
  );
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exit(1);
});

// A module, not a global script: its main() must not meet another script's.
export {};
