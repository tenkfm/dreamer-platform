import { Injectable } from '@nestjs/common';
import type { Profile as ProfileRow, User } from '@prisma/client';
import type { Profile, UpdateProfile } from '@dreamer/shared';
import { AppException } from '../common/errors/app-exception';
import { PrismaService } from '../prisma/prisma.service';
import { catalogVoice, voiceOrDefault, type CatalogVoice } from '../voice/voices';

/** A real IANA zone - the shared schema only checks the shape. */
export function isTimeZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

export function toProfile(user: User, profile: ProfileRow): Profile {
  return {
    id: user.id,
    email: user.email,
    name: profile.name,
    goal: profile.goal,
    preferredLens: profile.preferredLens,
    reminder: { enabled: profile.reminderEnabled, time: profile.reminderTime },
    timezone: profile.timezone,
    nightMode: profile.nightMode,
    voice: voiceOrDefault(profile.voice).id,
    createdAt: user.createdAt.toISOString(),
  };
}

/**
 * The profile behind GET/PATCH /v1/me. The quiz answers (goal, lens) arrive
 * in one PATCH right after the first sign-in. The lens is read at request
 * time everywhere, so changing it re-labels old interpretations as well.
 */
@Injectable()
export class ProfileService {
  constructor(private readonly prisma: PrismaService) {}

  async get(userId: string): Promise<Profile> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    // Accounts created before profiles existed (or by hand) get one on first read.
    const profile = await this.prisma.profile.upsert({
      where: { userId },
      update: {},
      create: { userId },
    });
    return toProfile(user, profile);
  }

  async update(userId: string, patch: UpdateProfile): Promise<Profile> {
    if (patch.timezone !== undefined && !isTimeZone(patch.timezone)) {
      throw new AppException('VALIDATION_FAILED', 'Unknown time zone', {
        issues: [{ path: 'timezone', message: 'Unknown IANA time zone' }],
      });
    }
    if (patch.voice !== undefined && !catalogVoice(patch.voice)) {
      throw new AppException('VALIDATION_FAILED', 'Unknown voice', {
        issues: [{ path: 'voice', message: 'Not an id from GET /v1/voices' }],
      });
    }
    const data = {
      ...(patch.voice !== undefined ? { voice: patch.voice } : {}),
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.goal !== undefined ? { goal: patch.goal } : {}),
      ...(patch.preferredLens !== undefined ? { preferredLens: patch.preferredLens } : {}),
      ...(patch.timezone !== undefined ? { timezone: patch.timezone } : {}),
      ...(patch.nightMode !== undefined ? { nightMode: patch.nightMode } : {}),
      ...(patch.reminder?.enabled !== undefined ? { reminderEnabled: patch.reminder.enabled } : {}),
      ...(patch.reminder?.time !== undefined ? { reminderTime: patch.reminder.time } : {}),
    };
    await this.prisma.profile.upsert({
      where: { userId },
      update: data,
      create: { userId, ...data },
    });
    return this.get(userId);
  }

  /** The lens every dream is shown in - read per request, never copied into dreams. */
  async preferredLens(userId: string) {
    const profile = await this.prisma.profile.findUnique({
      where: { userId },
      select: { preferredLens: true },
    });
    return profile?.preferredLens ?? 'psychology';
  }

  /** The voice the user's new voice-overs are read in. */
  async voice(userId: string): Promise<CatalogVoice> {
    const profile = await this.prisma.profile.findUnique({
      where: { userId },
      select: { voice: true },
    });
    return voiceOrDefault(profile?.voice);
  }

  /** The user's IANA zone: journal weeks and daily limits follow their calendar. */
  async timeZone(userId: string): Promise<string> {
    const profile = await this.prisma.profile.findUnique({
      where: { userId },
      select: { timezone: true },
    });
    return profile?.timezone ?? 'UTC';
  }
}
