import { Body, Controller, Get, Post, UseGuards } from "@nestjs/common";
import { UserRole } from "@prisma/client";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { TestWhatsappDto } from "./whatsapp.dto";
import { WhatsappService } from "./whatsapp.service";

@Controller("whatsapp")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.OPERATOR)
export class WhatsappController {
  constructor(private readonly whatsapp: WhatsappService) {}

  @Get("logs")
  logs() {
    return this.whatsapp.logs();
  }

  @Get("config")
  @Roles(UserRole.ADMIN, UserRole.OPERATOR)
  config() {
    return this.whatsapp.config();
  }

  @Post("test")
  @Roles(UserRole.ADMIN)
  test(@Body() dto: TestWhatsappDto) {
    return this.whatsapp.enqueue({
      phone: dto.phone,
      message: dto.message,
      metadata: { type: "WHATSAPP_TEST" }
    });
  }
}
