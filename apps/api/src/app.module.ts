import { BullModule } from "@nestjs/bullmq";
import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { AuthModule } from "./auth/auth.module";
import { ClientsModule } from "./clients/clients.module";
import { PrismaModule } from "./common/prisma.module";
import { OrdersModule } from "./orders/orders.module";
import { ServiceTypesModule } from "./service-types/service-types.module";
import { WhatsappModule } from "./whatsapp/whatsapp.module";
import { WorkersModule } from "./workers/workers.module";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    BullModule.forRoot({
      connection: {
        host: process.env.REDIS_HOST ?? "localhost",
        port: Number(process.env.REDIS_PORT ?? 6379)
      }
    }),
    PrismaModule,
    AuthModule,
    ClientsModule,
    WorkersModule,
    ServiceTypesModule,
    OrdersModule,
    WhatsappModule
  ]
})
export class AppModule {}
