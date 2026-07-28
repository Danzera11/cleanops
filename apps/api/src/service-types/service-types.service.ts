import { Injectable } from "@nestjs/common";
import { PrismaService } from "../common/prisma.service";
import { CreateServiceTypeDto } from "./service-types.dto";

@Injectable()
export class ServiceTypesService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.serviceType.findMany({ orderBy: { name: "asc" } });
  }

  create(dto: CreateServiceTypeDto) {
    return this.prisma.serviceType.create({ data: dto });
  }
}
