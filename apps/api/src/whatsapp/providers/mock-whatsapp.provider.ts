import { Injectable } from "@nestjs/common";
import { WhatsappProvider, WhatsappSendInput, WhatsappSendResult } from "./whatsapp-provider";

@Injectable()
export class MockWhatsappProvider implements WhatsappProvider {
  readonly name = "mock" as const;

  async send(input: WhatsappSendInput): Promise<WhatsappSendResult> {
    return {
      provider: this.name,
      providerId: `mock-${Date.now()}`,
      payload: {
        phone: input.phone,
        message: input.message,
        metadata: input.metadata
      },
      response: {
        ok: true,
        mocked: true,
        deliveredAt: new Date().toISOString()
      },
      mocked: true
    };
  }
}
