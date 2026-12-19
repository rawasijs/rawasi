import { Module } from '@nestjs/common';

/**
 * How the API reaches Meta's Graph API (`fetch`): one provider, so the e2e tests stand in for
 * Meta without a network.
 */
export const WHATSAPP_GRAPH = Symbol('WHATSAPP_GRAPH');

@Module({
  providers: [
    {
      provide: WHATSAPP_GRAPH,
      useValue: ((input, init) => fetch(input, init)) satisfies typeof fetch,
    },
  ],
  exports: [WHATSAPP_GRAPH],
})
export class WhatsAppGraphModule {}

/** What a number's token is sealed with: the organization's id, so it opens for that one only. */
export const sealContext = (organizationId: string) => `whatsapp:${organizationId}`;
