import { Injectable } from '@nestjs/common';
import { upserting } from '../../database/engine';
import { PrismaService } from '../../database/prisma.service';
import type { Prisma } from '../../generated/prisma';
import type { Check } from './common/checks';
import type { ServiceName } from './common/services';
import type { IIntegrationsRepository } from './interfaces/integrations.repository.interface';

@Injectable()
export class IntegrationsRepository implements IIntegrationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  active(service: string) {
    return this.prisma.integrationSetting.findUnique({ where: { activeOf: service } });
  }

  all() {
    return this.prisma.integrationSetting.findMany();
  }

  async use(
    service: ServiceName,
    provider: string,
    data: { values: Prisma.InputJsonObject; secret: string | null },
  ) {
    await upserting(() =>
      this.prisma.$transaction([
        this.prisma.integrationSetting.updateMany({ where: { service }, data: { activeOf: null } }),
        this.prisma.integrationSetting.upsert({
          where: { service_provider: { service, provider } },
          create: { service, provider, ...data, activeOf: service },
          update: { ...data, activeOf: service },
        }),
      ]),
    );
  }

  async release(service: ServiceName) {
    await this.prisma.integrationSetting.updateMany({
      where: { service },
      data: { activeOf: null },
    });
  }

  tests() {
    return this.prisma.integrationTest.findMany();
  }

  async keepTest(service: ServiceName, provider: string, check: Check, testedAt: Date) {
    const { code, result, meta } = check;
    const data = { provider, code, result, meta: meta ?? {}, testedAt };
    await upserting(() =>
      this.prisma.integrationTest.upsert({
        where: { service },
        create: { service, ...data },
        update: data,
      }),
    );
  }

  async forgetTest(service: ServiceName) {
    await this.prisma.integrationTest.deleteMany({ where: { service } });
  }

  person(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
      select: { email: true, mobile: true, locale: true },
    });
  }
}
