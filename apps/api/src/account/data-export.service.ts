import { Inject, Injectable } from '@nestjs/common';
import { StoredContentSchema } from '../dreams/dream.mapper';
import type { DataExport } from '@dreamer/shared';
import { DreamSymbolSchema } from '@dreamer/shared';
import { DreamTextCipher } from '../dreams/dream-text';
import { PrismaService } from '../prisma/prisma.service';
import { OBJECT_STORAGE, type ObjectStorage } from '../storage/object-storage';
import { ProfileService } from '../users/profile.service';

/** Links to files in the export live this long - long enough to download them. */
const FILE_LINK_TTL_SEC = 3600;

/**
 * GET /v1/me/export: everything the service holds about the person - the
 * account, profile, subscription, devices, every dream with its notes and
 * interpretation, links to its image and voice-overs, and how the AI features
 * were used. Decrypted: it is theirs.
 */
@Injectable()
export class DataExportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly profiles: ProfileService,
    private readonly cipher: DreamTextCipher,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStorage,
  ) {}

  async export(userId: string): Promise<DataExport> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: { identities: { select: { provider: true } }, subscription: true, devices: true },
    });
    const dreams = await this.prisma.dream.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      include: {
        interpretation: true,
        symbols: { orderBy: { position: 'asc' } },
        images: { where: { status: 'ready' }, orderBy: { version: 'asc' } },
        audio: { where: { status: 'ready' } },
      },
    });
    const usage = await this.prisma.aiUsage.groupBy({
      by: ['kind'],
      where: { userId },
      _count: { _all: true },
    });
    const link = (key: string) => this.storage.presignGet(key, FILE_LINK_TTL_SEC);

    return {
      format: 'dreamer-export-v1',
      exportedAt: new Date().toISOString(),
      account: {
        id: user.id,
        email: user.email,
        createdAt: user.createdAt.toISOString(),
        signInMethods: [...new Set(user.identities.map((i) => i.provider))],
        paywallVariant: user.abVariant,
        freeInterpretationsUsed: user.freeInterpretationsUsed,
      },
      profile: await this.profiles.get(userId),
      subscription: user.subscription
        ? {
            status: user.subscription.status,
            plan: user.subscription.plan,
            store: user.subscription.store,
            expiresAt: user.subscription.expiresAt?.toISOString() ?? null,
            willRenew: user.subscription.willRenew,
          }
        : null,
      devices: user.devices.map((d) => ({
        platform: d.platform,
        environment: d.environment,
        tokenEnding: d.token.slice(-6),
        registeredAt: d.createdAt.toISOString(),
        lastSeenAt: d.lastSeenAt.toISOString(),
      })),
      dreams: await Promise.all(
        dreams.map(async (d) => {
          const content = d.interpretation
            ? StoredContentSchema.safeParse(d.interpretation.content)
            : null;
          return {
            id: d.id,
            createdAt: d.createdAt.toISOString(),
            recordedAt: d.recordedAt?.toISOString() ?? null,
            title: d.title,
            text: this.cipher.open(d.text),
            emotions: d.emotions,
            recurrence: d.recurrence,
            someoneSpecific: d.someoneSpecific,
            notes: this.cipher.open(d.notes),
            interpretation:
              d.interpretation && content?.success
                ? {
                    lenses: content.data.lenses,
                    forYou: content.data.forYou,
                    symbols: d.symbols.map((s) => DreamSymbolSchema.parse(s)),
                    safetyFlag: d.interpretation.safetyFlag,
                    createdAt: d.interpretation.createdAt.toISOString(),
                  }
                : null,
            images: await Promise.all(
              d.images
                .filter((i) => i.r2Key)
                .map(async (i) => ({
                  version: i.version,
                  url: await link(i.r2Key!),
                  createdAt: i.createdAt.toISOString(),
                })),
            ),
            voiceOvers: await Promise.all(
              d.audio
                .filter((a) => a.r2Key)
                .map(async (a) => ({
                  lens: a.lens,
                  url: await link(a.r2Key!),
                  durationSec: a.durationSec,
                })),
            ),
          };
        }),
      ),
      aiUsage: usage.map((u) => ({ kind: u.kind, calls: u._count._all })),
    };
  }
}
