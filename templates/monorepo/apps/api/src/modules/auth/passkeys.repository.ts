import { Injectable } from '@nestjs/common';
import { isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import type { Prisma } from '../../generated/prisma';
import type { IPasskeysRepository, PasskeyRow } from './interfaces/passkeys.repository.interface';

const toRow = ({ counter, transports, ...r }: Prisma.PasskeyGetPayload<object>): PasskeyRow => ({
  ...{ id: r.id, userId: r.userId, name: r.name, credentialId: r.credentialId },
  ...{ publicKey: r.publicKey, createdAt: r.createdAt, lastUsedAt: r.lastUsedAt },
  counter: Number(counter),
  transports: Array.isArray(transports) ? transports.filter((t) => typeof t === 'string') : [],
});

@Injectable()
export class PasskeysRepository implements IPasskeysRepository {
  constructor(private readonly prisma: PrismaService) {}

  owner(userId: string) {
    return this.prisma.user.findFirst({
      where: { id: userId, isActive: true },
      select: { email: true, name: true, passwordHash: true },
    });
  }

  async of(userId: string) {
    const rows = await this.prisma.passkey.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    return rows.map(toRow);
  }

  async byCredential(credentialHash: string) {
    const row = await this.prisma.passkey.findFirst({
      where: { credentialHash, user: { isActive: true } },
    });
    return row && toRow(row);
  }

  async add(
    data: Omit<PasskeyRow, 'id' | 'createdAt' | 'lastUsedAt'> & { credentialHash: string },
  ) {
    try {
      return toRow(await this.prisma.passkey.create({ data }));
    } catch (e) {
      if (isUniqueViolation(e)) return null;
      throw e;
    }
  }

  async used(id: string, counter: number, at: Date) {
    await this.prisma.passkey.updateMany({ where: { id }, data: { counter, lastUsedAt: at } });
  }

  async remove(userId: string, id: string) {
    return (await this.prisma.passkey.deleteMany({ where: { id, userId } })).count === 1;
  }

  async ask(
    data: { id: string; challenge: string; userId: string | null; expiresAt: Date },
    now: Date,
  ) {
    await this.prisma.passkeyChallenge.deleteMany({ where: { expiresAt: { lt: now } } });
    await this.prisma.passkeyChallenge.create({ data });
  }

  async answer(id: string, userId: string | null, now: Date) {
    const where = { id, userId, expiresAt: { gte: now } };
    const row = await this.prisma.passkeyChallenge.findFirst({ where });
    // Whoever deletes it has it: the same answer sent twice at once signs in once.
    const { count } = await this.prisma.passkeyChallenge.deleteMany({ where });
    return row && count === 1 ? row.challenge : null;
  }
}
