import { Injectable } from "@nestjs/common";
import { PrismaService } from "../common/prisma.service";
import { CreateClientDto } from "./clients.dto";

@Injectable()
export class ClientsService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.client.findMany({
      orderBy: { createdAt: "desc" },
      include: { addresses: true, _count: { select: { orders: true } } }
    });
  }

  create(dto: CreateClientDto) {
    const { addresses, ...client } = dto;
    return this.prisma.client.create({
      data: {
        ...client,
        addresses: addresses?.length ? { create: addresses } : undefined
      },
      include: { addresses: true }
    });
  }
}
