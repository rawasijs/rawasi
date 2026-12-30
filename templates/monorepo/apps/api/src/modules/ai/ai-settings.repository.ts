import { Injectable } from '@nestjs/common';
import { upserting } from '../../database/engine';
import { PrismaService } from '../../database/prisma.service';
import type { AiSettingsData, IAiSettingsRepository } from './interfaces/ai-settings.interface';

/** One row: the app has one model. */
const ID = 'app';

@Injectable()
export class AiSettingsRepository implements IAiSettingsRepository {
  constructor(private readonly prisma: PrismaService) {}

  find() {
    return this.prisma.aiSettings.findUnique({ where: { id: ID } });
  }

  save(data: AiSettingsData) {
    return upserting(() =>
      this.prisma.aiSettings.upsert({
        where: { id: ID },
        create: { id: ID, ...data },
        update: data,
      }),
    );
  }
}
