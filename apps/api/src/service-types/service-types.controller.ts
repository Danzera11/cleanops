import { Body, Controller, Get, Post, UseGuards } from "@nestjs/common";
import { UserRole } from "@prisma/client";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { CreateServiceTypeDto } from "./service-types.dto";
import { ServiceTypesService } from "./service-types.service";

@Controller("service-types")
@UseGuards(JwtAuthGuard, RolesGuard)
export class ServiceTypesController {
  constructor(private readonly serviceTypes: ServiceTypesService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.OPERATOR, UserRole.WORKER)
  list() {
    return this.serviceTypes.list();
  }

  @Post()
  @Roles(UserRole.ADMIN, UserRole.OPERATOR)
  create(@Body() dto: CreateServiceTypeDto) {
    return this.serviceTypes.create(dto);
  }
}
