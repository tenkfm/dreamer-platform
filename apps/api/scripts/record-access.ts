import { PrismaClient } from '@prisma/client';

/**
 * Records a manual access to production data before it happens (BE-10.5):
 * who, why, and whose data. Every psql session on production starts with it.
 *
 *   pnpm --filter @dreamer/api db:record-access --who=anton --why="support ticket 142" [--user=<id>]
 *
 * The row lands in admin_audit_log (action manual_db_access), next to the
 * admin's own reads of dream texts. Queries then go through the read-only role.
 */
function arg(name: string): string | undefined {
  return process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
}

async function main(): Promise<void> {
  const who = arg('who');
  const why = arg('why');
  if (!who || !why) throw new Error('Pass --who=<name> --why="<reason>" [--user=<user id>]');
  const prisma = new PrismaClient();
  try {
    const row = await prisma.adminAuditLog.create({
      data: {
        admin: who,
        action: 'manual_db_access',
        target: `${arg('user') ?? '-'} | ${why}`.slice(0, 500),
      },
    });
    console.log(
      `Recorded ${row.id} at ${row.createdAt.toISOString()}. Connect with the dreamer_readonly role.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

void main().catch((error) => {
  console.error(error);
  process.exit(1);
});
