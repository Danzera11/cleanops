import { Body, Controller, Get, Post, UseGuards } from "@nestjs/common";
import { UserRole } from "@prisma/client";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { CreateWorkerDto } from "./workers.dto";
import { WorkersService } from "./workers.service";

@Controller("workers")
@UseGuards(JwtAuthGuard, RolesGuard)
export class WorkersController {
  constructor(private readonly workers: WorkersService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.OPERATOR)
  list() {
    return this.workers.list();
  }

  @Post()
  @Roles(UserRole.ADMIN, UserRole.OPERATOR)
  create(@Body() dto: CreateWorkerDto) {
    return this.workers.create(dto);
  }
}
