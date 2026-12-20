import { PrismaService } from '../prisma/prisma.service';
import { NO_RATING, Rating, toRating } from './master.view';

export async function ratingsOf(prisma: PrismaService, masterIds: number[]): Promise<Map<number, Rating>> {
  if (masterIds.length === 0) return new Map();
  const rows = await prisma.review.groupBy({
    by: ['masterId'],
    where: { masterId: { in: masterIds } },
    _avg: { stars: true },
    _count: { _all: true },
  });
  const ratings = new Map<number, Rating>();
  for (const row of rows) {
    if (row.masterId !== null) ratings.set(row.masterId, toRating(row._avg.stars, row._count._all));
  }
  return ratings;
}

export async function ratingOf(prisma: PrismaService, masterId: number): Promise<Rating> {
  return (await ratingsOf(prisma, [masterId])).get(masterId) ?? NO_RATING;
}
