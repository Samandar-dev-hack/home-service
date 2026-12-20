import { Injectable, NotFoundException } from '@nestjs/common';
import { MasterStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ProfileInput } from './master.dto';
import { masterError } from './master.errors';
import { MasterProfileView, PROFILE_INCLUDE, toProfile } from './master.view';
import { ratingOf } from './ratings';

type LockedProfile = { id: number; status: MasterStatus; appliedAt: Date | null; categories: string[] };

@Injectable()
export class MasterProfileService {
  constructor(private readonly prisma: PrismaService) {}

  async get(userId: number): Promise<MasterProfileView> {
    const profile = await this.prisma.masterProfile.findUnique({
      where: { userId },
      include: PROFILE_INCLUDE,
    });
    if (!profile) throw new NotFoundException();
    return toProfile(profile, await ratingOf(this.prisma, userId));
  }

  async update(userId: number, input: ProfileInput): Promise<MasterProfileView> {
    const known = await this.prisma.district.count({ where: { id: { in: input.districtIds } } });
    if (known !== input.districtIds.length) throw masterError('DISTRICTS_INVALID');
    await this.prisma.$transaction(async (tx) => {
      const [locked] = await tx.$queryRaw<LockedProfile[]>`
        SELECT "id", "status", "appliedAt", "categories"::text[] AS "categories" FROM "MasterProfile" WHERE "userId" = ${userId} FOR UPDATE`;
      if (!locked) throw new NotFoundException();
      const widened = input.categories.some((category) => !locked.categories.includes(category));
      const reapplied = locked.status === 'REJECTED' || (locked.status === 'APPROVED' && widened);
      await tx.masterProfile.update({
        where: { id: locked.id },
        data: {
          categories: input.categories,
          about: input.about,
          status: reapplied ? 'PENDING' : locked.status,
          appliedAt: reapplied ? new Date() : (locked.appliedAt ?? new Date()),
        },
      });
      await tx.masterDistrict.deleteMany({ where: { masterProfileId: locked.id } });
      await tx.masterDistrict.createMany({
        data: input.districtIds.map((districtId) => ({ masterProfileId: locked.id, districtId })),
      });
    });
    return this.get(userId);
  }
}
