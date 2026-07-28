import { Injectable } from "@nestjs/common";
import { PrismaService } from "../common/prisma.service";
import { CreateWorkerDto } from "./workers.dto";

@Injectable()
export class WorkersService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.worker.findMany({
      orderBy: { createdAt: "desc" },
      include: { regions: true, availability: true, _count: { select: { assignedOrders: true } } }
    });
  }

  create(dto: CreateWorkerDto) {
    return this.prisma.worker.create({ data: dto });
  }
}
