import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Injectable } from "@nestjs/common";
import { Prisma, WhatsappMessageStatus } from "@prisma/client";
import { Job } from "bullmq";
import { PrismaService } from "../common/prisma.service";
import { WhatsappProviderFactory } from "./providers/whatsapp-provider.factory";
import { WhatsappJob } from "./whatsapp.service";

@Injectable()
@Processor("whatsapp")
export class WhatsappProcessor extends WorkerHost {
  constructor(
    private readonly prisma: PrismaService,
    private readonly providerFactory: WhatsappProviderFactory
  ) {
    super();
  }

  async process(job: Job<WhatsappJob>) {
    const logId = job.data.metadata?.logId as string | undefined;
    if (!logId) return;

    const provider = this.providerFactory.getCurrent();

    try {
      const result = await provider.send(job.data);
      await this.prisma.whatsappMessage.update({
        where: { id: logId },
        data: {
          status: result.mocked ? WhatsappMessageStatus.MOCKED : WhatsappMessageStatus.SENT,
          provider: result.provider,
          providerId: result.providerId || `${result.provider}-${job.id}`,
          payload: result.payload as Prisma.InputJsonValue,
          response: result.response as Prisma.InputJsonValue,
          metadata: { ...job.data.metadata, mocked: Boolean(result.mocked) } as Prisma.InputJsonValue
        }
      });
    } catch (error) {
      await this.prisma.whatsappMessage.update({
        where: { id: logId },
        data: {
          status: WhatsappMessageStatus.FAILED,
          provider: provider.name,
          error: error instanceof Error ? error.message.slice(0, 500) : String(error).slice(0, 500),
          payload: { phone: job.data.phone, message: job.data.message, metadata: job.data.metadata } as Prisma.InputJsonValue,
          response: { ok: false } as Prisma.InputJsonValue
        }
      });
    }
  }
}
