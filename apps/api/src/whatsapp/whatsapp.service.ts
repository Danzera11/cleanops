import { InjectQueue } from "@nestjs/bullmq";
import { Injectable } from "@nestjs/common";
import { Prisma, WhatsappDirection, WhatsappMessageStatus } from "@prisma/client";
import { Queue } from "bullmq";
import { PrismaService } from "../common/prisma.service";
import { WhatsappProviderFactory } from "./providers/whatsapp-provider.factory";

export type WhatsappJob = {
  phone: string;
  message: string;
  metadata?: Record<string, unknown>;
};

@Injectable()
export class WhatsappService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly providerFactory: WhatsappProviderFactory,
    @InjectQueue("whatsapp") private readonly queue: Queue<WhatsappJob>
  ) {}

  async enqueue(job: WhatsappJob) {
    const log = await this.prisma.whatsappMessage.create({
      data: {
        direction: WhatsappDirection.OUTBOUND,
        phone: job.phone,
        message: job.message,
        provider: this.providerFactory.currentProviderName(),
        status: WhatsappMessageStatus.QUEUED,
        payload: { phone: job.phone, message: job.message, metadata: job.metadata } as Prisma.InputJsonValue,
        metadata: job.metadata as Prisma.InputJsonValue | undefined
      }
    });
    await this.queue.add("send", { ...job, metadata: { ...job.metadata, logId: log.id } });
    return log;
  }

  logs() {
    return this.prisma.whatsappMessage.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  }

  config() {
    return this.providerFactory.getConfig();
  }
}
