import { Injectable, NotFoundException } from '@nestjs/common';
import { MasterStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { subscriptionView } from './subscription';
import { assertDistricts } from './master-access';
import { ApplicationInput, ProfileInput } from './master.dto';
import { masterError } from './master.errors';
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
    const rating = await ratingOf(this.prisma, userId);
    return { ...toProfile(profile, rating), subscription: subscriptionView(profile.subscribedUntil) };
  }

  async apply(userId: number, input: ApplicationInput): Promise<OwnProfileView> {
    await assertDistricts(this.prisma, input.districtIds);
    const home = await this.prisma.district.findUnique({ where: { id: input.homeDistrictId }, select: { id: true } });
    if (!home) throw masterError('HOME_INVALID');
    await this.prisma.$transaction(async (tx) => {
      const [locked] = await tx.$queryRaw<{ id: number; status: MasterStatus }[]>`
        SELECT "id", "status" FROM "MasterProfile" WHERE "userId" = ${userId} FOR UPDATE`;
      if (!locked) throw new NotFoundException();
      if (locked.status !== 'PENDING' && locked.status !== 'REJECTED') throw masterError('APPLICATION_CLOSED');
      await tx.masterProfile.update({
        where: { id: locked.id },
        data: {
          status: 'PENDING',
          categories: input.categories,
          homeDistrictId: input.homeDistrictId,
          homeAddress: input.homeAddress,
          about: input.about,
          appliedAt: new Date(),
        },
      });
      await tx.masterDistrict.deleteMany({ where: { masterProfileId: locked.id } });
      await tx.masterDistrict.createMany({
        data: input.districtIds.map((districtId) => ({ masterProfileId: locked.id, districtId })),
      });
    });
    return this.get(userId);
  }

  async update(userId: number, input: ProfileInput): Promise<OwnProfileView> {
    await assertDistricts(this.prisma, input.districtIds);
    await this.prisma.$transaction(async (tx) => {
      const [locked] = await tx.$queryRaw<{ id: number }[]>`
        SELECT "id" FROM "MasterProfile" WHERE "userId" = ${userId} FOR UPDATE`;
      if (!locked) throw new NotFoundException();
      await tx.masterProfile.update({
        where: { id: locked.id },
        data: { about: input.about },
      });
      await tx.masterDistrict.deleteMany({ where: { masterProfileId: locked.id } });
      await tx.masterDistrict.createMany({
        data: input.districtIds.map((districtId) => ({ masterProfileId: locked.id, districtId })),
      });
    });
    return this.get(userId);
  }
}
