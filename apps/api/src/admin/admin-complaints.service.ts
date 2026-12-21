import { Injectable, NotFoundException } from '@nestjs/common';
import { ComplaintKind, Prisma } from '@prisma/client';
import { httpError } from '../common/http-errors';
import { PrismaService } from '../prisma/prisma.service';
import { PERSON_SELECT, Person, toPerson } from '../common/person';

const LIST_LIMIT = 200;

const COMPLAINT_INCLUDE = {
  order: {
    select: {
      id: true,
      serviceKey: true,
      customer: { select: PERSON_SELECT },
      master: { select: PERSON_SELECT },
      review: { select: { stars: true, comment: true } },
    },
  },
} satisfies Prisma.ComplaintInclude;

type ComplaintRow = Prisma.ComplaintGetPayload<{ include: typeof COMPLAINT_INCLUDE }>;

export type ComplaintFilter = 'open' | 'resolved';

export type AdminComplaint = {
  id: number;
  kind: ComplaintKind;
  orderId: number;
  serviceKey: string;
  customer: Person;
  master: Person | null;
  text: string | null;
  stars: number | null;
  createdAt: string;
  resolvedAt: string | null;
};

export function parseComplaintFilter(value: unknown): ComplaintFilter {
  if (value === undefined) return 'open';
  if (value === 'open' || value === 'resolved') return value;
  throw httpError('BAD_REQUEST');
}

function toAdminComplaint(row: ComplaintRow): AdminComplaint {
  const lowRating = row.kind === 'LOW_RATING';
  return {
    id: row.id,
    kind: row.kind,
    orderId: row.order.id,
    serviceKey: row.order.serviceKey,
    customer: toPerson(row.order.customer),
    master: row.order.master ? toPerson(row.order.master) : null,
    text: lowRating ? (row.order.review?.comment ?? null) : row.text,
    stars: lowRating ? (row.order.review?.stars ?? null) : null,
    createdAt: row.createdAt.toISOString(),
    resolvedAt: row.resolvedAt ? row.resolvedAt.toISOString() : null,
  };
}

@Injectable()
export class AdminComplaintsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(filter: ComplaintFilter): Promise<AdminComplaint[]> {
    const rows = await this.prisma.complaint.findMany({
      where: { resolvedAt: filter === 'open' ? null : { not: null } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: LIST_LIMIT,
      include: COMPLAINT_INCLUDE,
    });
    return rows.map(toAdminComplaint);
  }

  async resolve(id: number): Promise<AdminComplaint> {
    await this.prisma.complaint.updateMany({
      where: { id, resolvedAt: null },
      data: { resolvedAt: new Date() },
    });
    const row = await this.prisma.complaint.findUnique({ where: { id }, include: COMPLAINT_INCLUDE });
    if (!row) throw new NotFoundException();
    return toAdminComplaint(row);
  }
}
