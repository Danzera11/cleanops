import { Module } from "@nestjs/common";
import { WhatsappModule } from "../whatsapp/whatsapp.module";
import { OrdersController, PublicOrdersController } from "./orders.controller";
import { OrdersService } from "./orders.service";

@Module({
  imports: [WhatsappModule],
  controllers: [OrdersController, PublicOrdersController],
  providers: [OrdersService]
})
export class OrdersModule {}
