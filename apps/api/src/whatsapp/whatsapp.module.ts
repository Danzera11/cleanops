import { BullModule } from "@nestjs/bullmq";
import { Module } from "@nestjs/common";
import { EvolutionWhatsappProvider } from "./providers/evolution-whatsapp.provider";
import { MockWhatsappProvider } from "./providers/mock-whatsapp.provider";
import { WhatsappProviderFactory } from "./providers/whatsapp-provider.factory";
import { WhatsappController } from "./whatsapp.controller";
import { WhatsappProcessor } from "./whatsapp.processor";
import { WhatsappService } from "./whatsapp.service";

@Module({
  imports: [BullModule.registerQueue({ name: "whatsapp" })],
  controllers: [WhatsappController],
  providers: [WhatsappService, WhatsappProcessor, MockWhatsappProvider, EvolutionWhatsappProvider, WhatsappProviderFactory],
  exports: [WhatsappService]
})
export class WhatsappModule {}
