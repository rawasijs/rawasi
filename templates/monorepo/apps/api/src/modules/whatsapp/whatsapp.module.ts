import { randomBytes } from 'node:crypto';
import { Module } from '@nestjs/common';
import { WhatsAppModule as WhatsAppWebhookModule } from '@rawasi/nest-whatsapp';
import { SecretBox } from '@rawasi/server';
import { ENV, type Env } from '../../config/env';
import { PrismaService } from '../../database/prisma.service';
import { WHATSAPP_REPOSITORY } from './interfaces/whatsapp.repository.interface';
import { WHATSAPP_SERVICE } from './interfaces/whatsapp.service.interface';
import { sealContext, WHATSAPP_GRAPH, WhatsAppGraphModule } from './whatsapp-graph';
import { PrismaWhatsAppStore } from './whatsapp-store';
import { WhatsAppController } from './whatsapp.controller';
import { WhatsAppRepository } from './whatsapp.repository';
import { WhatsAppService } from './whatsapp.service';

/** Unset, a secret nobody knows: the webhook then refuses every call instead of trusting an empty one. */
const orUnguessable = (value: string | undefined) => value ?? randomBytes(32).toString('hex');

@Module({
  imports: [
    WhatsAppGraphModule,
    // Meta's webhook (signed with the app's secret) and the sending; the inbox is this module's,
    // one per organization.
    WhatsAppWebhookModule.forRootAsync({
      inbox: false,
      imports: [WhatsAppGraphModule],
      inject: [PrismaService, SecretBox, ENV, WHATSAPP_GRAPH],
      useFactory: (prisma: PrismaService, secrets: SecretBox, env: Env, graph: typeof fetch) => {
        const numbers = new WhatsAppRepository(prisma);
        return {
          store: new PrismaWhatsAppStore(prisma, numbers),
          appSecret: orUnguessable(env.WHATSAPP_APP_SECRET),
          verifyToken: orUnguessable(env.WHATSAPP_VERIFY_TOKEN),
          // A number the webhook or a send names: an organization's, with its token unsealed.
          account: async (phoneNumberId: string) => {
            const row = await numbers.numberByPhone(phoneNumberId);
            return row
              ? {
                  phoneNumberId,
                  accessToken: secrets.open(row.accessToken, sealContext(row.organizationId)),
                  apiVersion: env.WHATSAPP_API_VERSION,
                }
              : null;
          },
          fetch: graph,
        };
      },
    }),
  ],
  controllers: [WhatsAppController],
  providers: [
    { provide: WHATSAPP_REPOSITORY, useClass: WhatsAppRepository },
    { provide: WHATSAPP_SERVICE, useClass: WhatsAppService },
  ],
})
export class WhatsAppModule {}
