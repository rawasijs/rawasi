import { Injectable } from '@nestjs/common';
import { upserting } from '../../database/engine';
import { PrismaService } from '../../database/prisma.service';
import type { Prisma } from '../../generated/prisma';
import type { Check } from './common/checks';
import type { ServiceName } from './common/services';
import type { ISendingRepository } from './interfaces/sending.repository.interface';

@Injectable()
export class SendingRepository implements ISendingRepository {
  constructor(private readonly prisma: PrismaService) {}

  active(service: string) {
    return this.prisma.sendingSetting.findUnique({ where: { activeOf: service } });
  }

  all() {
    return this.prisma.sendingSetting.findMany();
  }

  async use(
    service: ServiceName,
    provider: string,
    data: { values: Prisma.InputJsonObject; secret: string | null },
  ) {
    await upserting(() =>
      this.prisma.$transaction([
        this.prisma.sendingSetting.updateMany({ where: { service }, data: { activeOf: null } }),
        this.prisma.sendingSetting.upsert({
          where: { service_provider: { service, provider } },
          create: { service, provider, ...data, activeOf: service },
          update: { ...data, activeOf: service },
        }),
      ]),
    );
  }

  async release(service: ServiceName) {
    await this.prisma.sendingSetting.updateMany({ where: { service }, data: { activeOf: null } });
  }

  tests() {
    return this.prisma.sendingTest.findMany();
  }

  async keepTest(service: ServiceName, provider: string, check: Check, testedAt: Date) {
    const { code, result, meta } = check;
    const data = { provider, code, result, meta: meta ?? {}, testedAt };
    await upserting(() =>
      this.prisma.sendingTest.upsert({
        where: { service },
        create: { service, ...data },
        update: data,
      }),
    );
  }

  async forgetTest(service: ServiceName) {
    await this.prisma.sendingTest.deleteMany({ where: { service } });
  }

  person(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
      select: { email: true, mobile: true, locale: true },
    });
  }
}
