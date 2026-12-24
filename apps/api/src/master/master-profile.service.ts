import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { masterDebt } from './debt';
import { assertDistricts } from './master-access';
import { ProfileInput } from './master.dto';
import { OwnProfileView, PROFILE_INCLUDE, toProfile } from './master.view';
import { ratingOf } from './ratings';

@Injectable()
export class MasterProfileService {
  constructor(private readonly prisma: PrismaService) {}

  async get(userId: number): Promise<OwnProfileView> {
    const profile = await this.prisma.masterProfile.findUnique({
      where: { userId },
      include: PROFILE_INCLUDE,
    });
    if (!profile) throw new NotFoundException();
    const [rating, debt] = await Promise.all([
      ratingOf(this.prisma, userId),
      masterDebt(this.prisma, userId),
    ]);
    return { ...toProfile(profile, rating), debt, payoutCard: profile.payoutCard };
  }

  async update(userId: number, input: ProfileInput): Promise<OwnProfileView> {
    await assertDistricts(this.prisma, input.districtIds);
    await this.prisma.$transaction(async (tx) => {
      const [locked] = await tx.$queryRaw<{ id: number }[]>`
        SELECT "id" FROM "MasterProfile" WHERE "userId" = ${userId} FOR UPDATE`;
      if (!locked) throw new NotFoundException();
      await tx.masterProfile.update({
        where: { id: locked.id },
        data: { about: input.about, payoutCard: input.payoutCard },
      });
      await tx.masterDistrict.deleteMany({ where: { masterProfileId: locked.id } });
      await tx.masterDistrict.createMany({
        data: input.districtIds.map((districtId) => ({ masterProfileId: locked.id, districtId })),
      });
    });
    return this.get(userId);
  }
}
