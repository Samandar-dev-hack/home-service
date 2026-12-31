import { Controller, Get } from '@nestjs/common';
import { PriceKind, ServiceCategory } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { subscriptionEnabled } from '../master/subscription';
import { telegramConfig } from '../telegram/telegram.config';
import { REGIONS, Region } from './regions';

export type CatalogService = {
  key: string;
  category: ServiceCategory;
  priceKind: PriceKind;
  amount: number | null;
};
export type DistrictView = { id: number; slug: string };
export type RecentJob = {
  serviceKey: string;
  category: ServiceCategory;
  district: string;
  price: number;
  stars: number | null;
  confirmedAt: string;
};
export type HomeStats = { jobs: number; masters: number; rating: number | null; reviews: number };

const RECENT_JOBS = 12;

@Controller()
export class CatalogController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('catalog')
  async catalog(): Promise<{ services: CatalogService[] }> {
    const services = await this.prisma.service.findMany({
      where: { active: true },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      select: { key: true, category: true, priceKind: true, amount: true },
    });
    return { services };
  }

  @Get('districts')
  async districts(): Promise<{ districts: DistrictView[] }> {
    const districts = await this.prisma.district.findMany({
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      select: { id: true, slug: true },
    });
    return { districts };
  }

  @Get('settings')
  settings(): { subscriptionEnabled: boolean; telegramBot: string | null } {
    return { subscriptionEnabled: subscriptionEnabled(), telegramBot: telegramConfig()?.botUsername ?? null };
  }

  @Get('regions')
  regions(): { regions: readonly Region[] } {
    return { regions: REGIONS };
  }

  @Get('recent-jobs')
  async recentJobs(): Promise<{ jobs: RecentJob[]; stats: HomeStats }> {
    const [orders, jobs, masters, reviews] = await Promise.all([
      this.prisma.order.findMany({
        where: { status: 'CONFIRMED', warrantyOfId: null, confirmedAt: { not: null } },
        orderBy: [{ confirmedAt: 'desc' }, { id: 'desc' }],
        take: RECENT_JOBS,
        select: {
          serviceKey: true,
          category: true,
          baseAmount: true,
          surcharge: true,
          confirmedAt: true,
          district: { select: { slug: true } },
          review: { select: { stars: true } },
        },
      }),
      this.prisma.order.count({ where: { status: 'CONFIRMED', warrantyOfId: null } }),
      this.prisma.masterProfile.count({ where: { status: 'APPROVED' } }),
      this.prisma.review.aggregate({ _avg: { stars: true }, _count: { _all: true } }),
    ]);
    const average = reviews._avg.stars;
    return {
      jobs: orders.map((order) => ({
        serviceKey: order.serviceKey,
        category: order.category,
        district: order.district.slug,
        price: order.baseAmount + order.surcharge,
        stars: order.review?.stars ?? null,
        confirmedAt: (order.confirmedAt as Date).toISOString(),
      })),
      stats: {
        jobs,
        masters,
        rating: average === null ? null : Math.round(average * 10) / 10,
        reviews: reviews._count._all,
      },
    };
  }
}
