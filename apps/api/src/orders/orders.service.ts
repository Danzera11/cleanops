import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "crypto";
import { DistributionMode, OrderApplicationStatus, OrderPhotoType, Prisma, ServiceOrderStatus, UserRole } from "@prisma/client";
import { CurrentUser } from "../auth/current-user.decorator";
import { PrismaService } from "../common/prisma.service";
import { WhatsappService } from "../whatsapp/whatsapp.service";
import { AddPhotoDto, ConfirmScheduleDto, CreateOrderDto, CreateScheduleSlotDto, GenerateSlotsDto, MarkPaymentDto, PublicLeadDto, PublishOrderDto, ScheduleConfigDto, ScheduleOrderDto, TransitionOrderDto, UpdateQuoteDto } from "./orders.dto";
import { assertTransitionAllowed, nextActions } from "./order-state";

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly whatsapp: WhatsappService
  ) {}

  list() {
    return this.prisma.serviceOrder.findMany({
      orderBy: { scheduledAt: "asc" },
      include: { client: true, address: true, serviceType: true, worker: true, applications: true, photos: true }
    });
  }

  dashboard() {
    return this.prisma.serviceOrder.groupBy({ by: ["status"], _count: { status: true } });
  }

  listPublicServiceTypes() {
    return this.prisma.serviceType.findMany({ where: { active: true }, orderBy: { name: "asc" } });
  }

  async create(dto: CreateOrderDto, user: CurrentUser) {
    const scheduledAt = dto.scheduledAt ? new Date(dto.scheduledAt) : dto.requestedDate ? new Date(dto.requestedDate) : new Date();
    const customerPrice = dto.customerPrice ?? dto.approvedPrice ?? dto.estimatedPrice ?? 0;
    const remainingAmount = Math.max(0, Number(customerPrice) - Number(dto.depositAmount ?? 0));
    const order = await this.prisma.serviceOrder.create({
      data: {
        clientId: dto.clientId,
        addressId: dto.addressId,
        serviceTypeId: dto.serviceTypeId,
        requestedDate: dto.requestedDate ? new Date(dto.requestedDate) : undefined,
        requestedTime: dto.requestedTime,
        scheduledAt,
        customerPrice,
        estimatedPrice: dto.estimatedPrice,
        approvedPrice: dto.approvedPrice,
        depositAmount: dto.depositAmount,
        remainingAmount,
        workerPrice: dto.workerPrice ?? 0,
        notes: dto.notes,
        internalNotes: dto.internalNotes,
        clientNotes: dto.clientNotes,
        metragem: dto.metragem,
        quoteValidityDate: dto.quoteValidityDate ? new Date(dto.quoteValidityDate) : undefined,
        estimatedDurationHours: dto.estimatedDurationHours,
        estimatedWorkers: dto.estimatedWorkers,
        squareMeters: dto.squareMeters,
        scopeDescription: dto.scopeDescription,
        status: dto.status ?? ServiceOrderStatus.LEAD,
        origin: dto.origin ?? "INTERNO",
        paymentStatus: dto.paymentStatus,
        payoutStatus: dto.payoutStatus,
        auditLogs: {
          create: {
            userId: user.sub,
            action: "ORDER_CREATED",
            entity: "service_orders",
            entityType: "service_orders",
            entityId: "pending",
            metadata: { status: dto.status ?? ServiceOrderStatus.APROVADO } as Prisma.InputJsonValue
          }
        }
      },
      include: { client: true, address: true, serviceType: true }
    });
    await this.prisma.auditLog.updateMany({
      where: { serviceOrderId: order.id, entityId: "pending" },
      data: { entityId: order.id }
    });
    return order;
  }

  async get(id: string, user: CurrentUser) {
    const order = await this.prisma.serviceOrder.findUnique({
      where: { id },
      include: {
        client: true,
        address: true,
        serviceType: true,
        worker: true,
        applications: { include: { worker: true }, orderBy: { createdAt: "desc" } },
        photos: { include: { worker: true }, orderBy: { createdAt: "desc" } },
        auditLogs: { include: { user: true }, orderBy: { createdAt: "desc" } },
        payments: true,
        distributions: { include: { worker: true, workerGroup: true } }
      }
    });
    if (!order) throw new NotFoundException("OS não encontrada");
    if (user.role === UserRole.WORKER && order.workerId !== user.workerId) {
      throw new ForbiddenException("OS não atribuída a esta diarista");
    }
    return order;
  }

  async transition(id: string, dto: TransitionOrderDto, user: CurrentUser) {
    const before = await this.prisma.serviceOrder.findUnique({ where: { id } });
    if (!before) throw new NotFoundException("OS não encontrada");
    assertTransitionAllowed(before.status, dto.status, user);

    const updated = await this.prisma.serviceOrder.update({
      where: { id },
      data: {
        status: dto.status,
        estimatedPrice: dto.estimatedPrice ?? undefined,
        approvedPrice: dto.approvedPrice ?? undefined,
        customerPrice: dto.approvedPrice ?? dto.estimatedPrice ?? undefined,
        cancelReason: dto.status === ServiceOrderStatus.CANCELADO || dto.status === ServiceOrderStatus.RECUSADO ? dto.reason : undefined,
        auditLogs: { create: this.auditData(user, id, "ORDER_STATUS_CHANGED", before, { status: dto.status, reason: dto.reason }) }
      },
      include: { client: true, address: true, serviceType: true, worker: true }
    });

    if (dto.status === ServiceOrderStatus.ORCAMENTO_ENVIADO || dto.status === ServiceOrderStatus.AGUARDANDO_APROVACAO_CLIENTE) {
      await this.whatsapp.enqueue({
        phone: updated.client.phone,
        message: `Olá, ${updated.client.name}. Seu orçamento de ${updated.serviceType.name} está disponível. Valor estimado: R$ ${updated.customerPrice}.`,
        metadata: { serviceOrderId: id, type: "QUOTE_SENT" }
      });
    }
    return updated;
  }

  async updateQuote(id: string, dto: UpdateQuoteDto, user: CurrentUser) {
    const before = await this.prisma.serviceOrder.findUnique({ where: { id } });
    if (!before) throw new NotFoundException("OS não encontrada");
    const editable: ServiceOrderStatus[] = [
      ServiceOrderStatus.LEAD,
      ServiceOrderStatus.ORCAMENTO_EM_ANALISE,
      ServiceOrderStatus.ORCAMENTO_ENVIADO,
      ServiceOrderStatus.AGUARDANDO_APROVACAO_CLIENTE,
      ServiceOrderStatus.APROVADO,
      ServiceOrderStatus.AGUARDANDO_AGENDAMENTO
    ];
    if (!editable.includes(before.status) && user.role !== UserRole.ADMIN) {
      throw new BadRequestException("Orçamento só pode ser editado por admin após agendamento");
    }
    if (before.status === ServiceOrderStatus.FINALIZADO && user.role !== UserRole.ADMIN) {
      throw new BadRequestException("OS finalizada não permite edição financeira/escopo");
    }
    const customerPrice = dto.finalAmount ?? dto.estimatedAmount;
    return this.prisma.serviceOrder.update({
      where: { id },
      data: {
        clientId: dto.clientId,
        addressId: dto.addressId,
        serviceTypeId: dto.serviceTypeId,
        requestedDate: dto.requestedDate ? new Date(dto.requestedDate) : undefined,
        requestedTime: dto.requestedTime,
        notes: dto.notes,
        internalNotes: dto.internalNotes,
        clientNotes: dto.clientNotes,
        estimatedPrice: dto.estimatedAmount,
        approvedPrice: dto.finalAmount,
        customerPrice,
        depositAmount: dto.depositAmount,
        workerPrice: dto.payoutAmount,
        remainingAmount: customerPrice !== undefined ? Math.max(0, Number(customerPrice) - Number(dto.depositAmount ?? before.depositAmount ?? 0)) : undefined,
        quoteValidityDate: dto.quoteValidityDate ? new Date(dto.quoteValidityDate) : undefined,
        estimatedDurationHours: dto.estimatedDurationHours,
        estimatedWorkers: dto.estimatedWorkers,
        squareMeters: dto.squareMeters,
        metragem: dto.squareMeters !== undefined ? String(dto.squareMeters) : undefined,
        scopeDescription: dto.scopeDescription,
        auditLogs: { create: this.auditData(user, id, "QUOTE_UPDATED", before, dto) }
      },
      include: { client: true, address: true, serviceType: true, worker: true, auditLogs: { include: { user: true }, orderBy: { createdAt: "desc" } } }
    });
  }

  async sendQuote(id: string, user: CurrentUser) {
    const before = await this.prisma.serviceOrder.findUnique({ where: { id }, include: { client: true, serviceType: true } });
    if (!before) throw new NotFoundException("OS não encontrada");
    const amount = before.approvedPrice ?? before.estimatedPrice ?? before.customerPrice;
    if (Number(amount) <= 0) throw new BadRequestException("Informe valor estimado ou final antes de enviar o orçamento");
    const updated = await this.prisma.serviceOrder.update({
      where: { id },
      data: {
        status: ServiceOrderStatus.ORCAMENTO_ENVIADO,
        auditLogs: { create: this.auditData(user, id, "QUOTE_SENT", before, { amount }) }
      },
      include: { client: true, serviceType: true }
    });
    await this.whatsapp.enqueue({
      phone: updated.client.phone,
      message: `Orçamento CleanOps: ${updated.serviceType.name}. Valor: R$ ${amount}. ${updated.clientNotes ?? ""}`,
      metadata: { serviceOrderId: id, type: "QUOTE_SENT" }
    });
    return updated;
  }

  async publish(id: string, user: CurrentUser, dto: PublishOrderDto = {}) {
    const before = await this.prisma.serviceOrder.findUnique({ where: { id } });
    if (!before) throw new NotFoundException("OS não encontrada");
    const targetStatus = ServiceOrderStatus.PUBLICADO_PARA_DIARISTAS;
    if (before.status !== ServiceOrderStatus.AGUARDANDO_DIARISTA && before.status !== ServiceOrderStatus.AGENDADO) {
      assertTransitionAllowed(before.status, ServiceOrderStatus.AGUARDANDO_DIARISTA, user);
    }

    const mode = dto.mode ?? DistributionMode.TODAS;
    const order = await this.prisma.serviceOrder.update({
      where: { id },
      data: {
        status: targetStatus,
        publishedAt: new Date(),
        distributions: {
          create: {
            mode,
            workerGroupId: mode === DistributionMode.GRUPO ? dto.workerGroupId : undefined,
            workerId: mode === DistributionMode.DIARISTA_ESPECIFICA ? dto.workerId : undefined,
            metadata: { requestedBy: user.sub } as Prisma.InputJsonValue
          }
        },
        auditLogs: {
          create: this.auditData(user, id, "ORDER_PUBLISHED", before, { mode, workerGroupId: dto.workerGroupId, workerId: dto.workerId })
        }
      },
      include: { address: true, serviceType: true }
    });

    const workers = await this.eligibleWorkers(id, mode, dto.workerGroupId, dto.workerId);
    await Promise.all(
      workers.map((worker) =>
        this.whatsapp.enqueue({
          phone: worker.phone,
          message: `Novo serviço disponível: ${order.serviceType.name}, ${order.address.district} - ${order.address.city}, repasse R$ ${order.workerPrice}. Acesse o portal para aceitar.`,
          metadata: { serviceOrderId: order.id, workerId: worker.id, type: "NEW_AVAILABLE_ORDER" }
        })
      )
    );
    return order;
  }

  async cancel(id: string, user: CurrentUser) {
    return this.prisma.serviceOrder.update({
      where: { id },
      data: {
        status: ServiceOrderStatus.CANCELADO,
        auditLogs: {
          create: {
            userId: user.sub,
            action: "ORDER_CANCELED",
            entity: "service_orders",
            entityId: id
          }
        }
      },
      include: { client: true, address: true, serviceType: true, worker: true }
    });
  }

  async available(user?: CurrentUser) {
    if (user?.role === UserRole.WORKER && user.workerId) {
      const worker = await this.prisma.worker.findUnique({
        where: { id: user.workerId },
        include: { groupMembers: true, regions: true }
      });
      if (!worker) return [];
      return this.prisma.serviceOrder.findMany({
        where: {
          status: ServiceOrderStatus.PUBLICADO_PARA_DIARISTAS,
          workerId: null,
          OR: [
            { distributions: { some: { mode: DistributionMode.TODAS } } },
            { distributions: { some: { mode: DistributionMode.DIARISTA_ESPECIFICA, workerId: worker.id } } },
            { distributions: { some: { mode: DistributionMode.GRUPO, workerGroupId: { in: worker.groupMembers.map((member) => member.groupId) } } } },
            {
              distributions: { some: { mode: DistributionMode.PROXIMIDADE } },
              address: {
                OR: [
                  { city: { equals: worker.city, mode: "insensitive" } },
                  {
                    OR: worker.regions.map((region) => ({
                      city: { equals: region.city, mode: "insensitive" },
                      ...(region.district ? { district: { equals: region.district, mode: "insensitive" } } : {})
                    }))
                  }
                ]
              }
            }
          ]
        },
        orderBy: { scheduledAt: "asc" },
        include: {
          serviceType: true,
          address: { select: { district: true, city: true, state: true } }
        }
      });
    }
    return this.prisma.serviceOrder.findMany({
      where: { status: ServiceOrderStatus.PUBLICADO_PARA_DIARISTAS, workerId: null },
      orderBy: { scheduledAt: "asc" },
      include: {
        serviceType: true,
        address: { select: { district: true, city: true, state: true } }
      }
    });
  }

  myOrders(user: CurrentUser) {
    if (user.role !== UserRole.WORKER || !user.workerId) throw new ForbiddenException();
    return this.prisma.serviceOrder.findMany({
      where: { workerId: user.workerId },
      orderBy: { scheduledAt: "asc" },
      include: { client: true, address: true, serviceType: true, worker: true, photos: true }
    });
  }

  async accept(id: string, user: CurrentUser) {
    if (user.role !== UserRole.WORKER || !user.workerId) throw new ForbiddenException("Apenas diaristas podem aceitar");

    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.serviceOrder.updateMany({
        where: { id, status: ServiceOrderStatus.PUBLICADO_PARA_DIARISTAS, workerId: null },
        data: {
          workerId: user.workerId,
          status: ServiceOrderStatus.DIARISTA_CONFIRMADA,
          acceptedAt: new Date()
        }
      });
      if (updated.count !== 1) throw new ConflictException("Serviço já foi aceito ou não está disponível");

      const application = await tx.orderApplication.upsert({
        where: { serviceOrderId_workerId: { serviceOrderId: id, workerId: user.workerId! } },
        update: { status: OrderApplicationStatus.ACCEPTED, respondedAt: new Date() },
        create: {
          serviceOrderId: id,
          workerId: user.workerId!,
          status: OrderApplicationStatus.ACCEPTED,
          respondedAt: new Date()
        }
      });

      await tx.orderApplication.updateMany({
        where: { serviceOrderId: id, workerId: { not: user.workerId }, status: OrderApplicationStatus.PENDING },
        data: { status: OrderApplicationStatus.EXPIRED }
      });

      await tx.auditLog.create({
        data: {
          userId: user.sub,
          serviceOrderId: id,
          action: "ORDER_ACCEPTED",
          entity: "service_orders",
          entityId: id,
          metadata: { workerId: user.workerId } as Prisma.InputJsonValue
        }
      });

      return application;
    });

    const order = await this.prisma.serviceOrder.findUnique({
      where: { id },
      include: { client: true, address: true, serviceType: true, worker: true }
    });
    if (order?.worker) {
      await this.whatsapp.enqueue({
        phone: order.worker.phone,
        message: `Serviço confirmado: ${order.client.name}, ${order.address.street}, ${order.address.number} - ${order.address.district}, ${order.address.city}.`,
        metadata: { serviceOrderId: id, workerId: user.workerId, type: "ORDER_ACCEPTED_CONFIRMATION" }
      });
    }
    return result;
  }

  async checkIn(id: string, user: CurrentUser) {
    await this.ensureAssignedWorker(id, user);
    const before = await this.prisma.serviceOrder.findUnique({ where: { id } });
    if (before) assertTransitionAllowed(before.status, ServiceOrderStatus.EM_ANDAMENTO, user);
    return this.prisma.serviceOrder.update({
      where: { id },
      data: { status: ServiceOrderStatus.EM_ANDAMENTO, checkInAt: new Date(), auditLogs: { create: this.auditData(user, id, "WORKER_CHECKED_IN", before, { status: ServiceOrderStatus.EM_ANDAMENTO }) } }
    });
  }

  async addPhoto(id: string, user: CurrentUser, dto: AddPhotoDto) {
    await this.ensureAssignedWorker(id, user);
    return this.prisma.orderPhoto.create({
      data: { serviceOrderId: id, workerId: user.workerId!, userId: user.sub, type: dto.type, fileUrl: dto.fileUrl }
    });
  }

  async addUploadedPhoto(id: string, user: CurrentUser, type: OrderPhotoType, file: { path: string; filename: string; originalname: string; mimetype: string; size: number }) {
    if (user.role === UserRole.WORKER) await this.ensureAssignedWorker(id, user);
    return this.prisma.orderPhoto.create({
      data: {
        serviceOrderId: id,
        workerId: user.workerId,
        userId: user.sub,
        type,
        fileUrl: `/uploads/${file.filename}`,
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size
      },
      include: { worker: true }
    });
  }

  async finish(id: string, user: CurrentUser) {
    await this.ensureAssignedWorker(id, user);
    const before = await this.prisma.serviceOrder.findUnique({ where: { id } });
    if (before) assertTransitionAllowed(before.status, ServiceOrderStatus.FINALIZADO, user);
    return this.prisma.serviceOrder.update({
      where: { id },
      data: { status: ServiceOrderStatus.FINALIZADO, checkOutAt: new Date(), finishedAt: new Date(), auditLogs: { create: this.auditData(user, id, "ORDER_FINISHED", before, { status: ServiceOrderStatus.FINALIZADO }) } }
    });
  }

  async publicLead(dto: PublicLeadDto) {
    const existingClient = await this.prisma.client.findFirst({ where: { phone: dto.phone } });
    const client = existingClient
      ? await this.prisma.client.update({ where: { id: existingClient.id }, data: { name: dto.name, email: dto.email } })
      : await this.prisma.client.create({ data: { name: dto.name, phone: dto.phone, email: dto.email } });
    const address = await this.prisma.address.create({
      data: {
        clientId: client.id,
        street: dto.street,
        number: dto.number,
        district: dto.district,
        city: dto.city,
        state: dto.state,
        complement: dto.complement
      }
    });
    const order = await this.prisma.serviceOrder.create({
      data: {
        clientId: client.id,
        addressId: address.id,
        serviceTypeId: dto.serviceTypeId,
        status: ServiceOrderStatus.LEAD,
        origin: "PORTAL_CLIENTE",
        requestedDate: dto.requestedDate ? new Date(dto.requestedDate) : undefined,
        requestedTime: dto.requestedTime,
        scheduledAt: dto.requestedDate ? new Date(dto.requestedDate) : new Date(),
        notes: dto.notes,
        clientNotes: dto.notes,
        metragem: dto.metragem,
        customerPrice: 0,
        workerPrice: 0,
        auditLogs: { create: { action: "PUBLIC_LEAD_CREATED", entity: "service_orders", entityType: "service_orders", entityId: "pending", metadata: { origin: "PORTAL_CLIENTE" } as Prisma.InputJsonValue } }
      },
      include: { serviceType: true }
    });
    await this.prisma.auditLog.updateMany({ where: { serviceOrderId: order.id, entityId: "pending" }, data: { entityId: order.id } });
    await this.whatsapp.enqueue({
      phone: dto.phone,
      message: `Recebemos sua solicitação de orçamento para ${order.serviceType.name}. Em breve nossa equipe entrará em contato.`,
      metadata: { serviceOrderId: order.id, type: "PUBLIC_LEAD_CONFIRMATION" }
    });
    return order;
  }

  createScheduleSlot(dto: CreateScheduleSlotDto) {
    return this.prisma.scheduleSlot.create({ data: { ...dto, periodName: dto.periodName ?? "MANHA", date: new Date(dto.date) } });
  }

  listScheduleSlots() {
    return this.prisma.scheduleSlot.findMany({ where: { active: true }, include: { config: true, orders: { include: { client: true, serviceType: true, worker: true } } }, orderBy: [{ date: "asc" }, { startTime: "asc" }] });
  }

  listScheduleConfigs() {
    return this.prisma.scheduleConfig.findMany({ include: { serviceType: true }, orderBy: [{ active: "desc" }, { periodName: "asc" }] });
  }

  createScheduleConfig(dto: ScheduleConfigDto, user: CurrentUser) {
    return this.prisma.scheduleConfig.create({
      data: { ...dto, weekdays: dto.weekdays as Prisma.InputJsonValue }
    }).then(async (config) => {
      await this.prisma.auditLog.create({ data: { userId: user.sub, action: "SCHEDULE_CONFIG_CREATED", entity: "schedule_configs", entityType: "schedule_configs", entityId: config.id, afterJson: this.jsonSafe(config) } });
      return config;
    });
  }

  async updateScheduleConfig(id: string, dto: ScheduleConfigDto, user: CurrentUser) {
    const before = await this.prisma.scheduleConfig.findUnique({ where: { id } });
    if (!before) throw new NotFoundException("Configuração não encontrada");
    const config = await this.prisma.scheduleConfig.update({ where: { id }, data: { ...dto, weekdays: dto.weekdays as Prisma.InputJsonValue } });
    await this.prisma.auditLog.create({ data: { userId: user.sub, action: "SCHEDULE_CONFIG_UPDATED", entity: "schedule_configs", entityType: "schedule_configs", entityId: id, beforeJson: this.jsonSafe(before), afterJson: this.jsonSafe(config) } });
    return config;
  }

  async deleteScheduleConfig(id: string, user: CurrentUser) {
    const used = await this.prisma.scheduleSlot.count({ where: { configId: id, usedCapacity: { gt: 0 } } });
    if (used > 0) throw new BadRequestException("Não é possível excluir configuração com slots usados");
    const before = await this.prisma.scheduleConfig.delete({ where: { id } });
    await this.prisma.auditLog.create({ data: { userId: user.sub, action: "SCHEDULE_CONFIG_DELETED", entity: "schedule_configs", entityType: "schedule_configs", entityId: id, beforeJson: this.jsonSafe(before) } });
    return before;
  }

  async generateSlots(dto: GenerateSlotsDto, user: CurrentUser) {
    const configs = await this.prisma.scheduleConfig.findMany({ where: { active: true } });
    const start = new Date(dto.startDate);
    const end = new Date(dto.endDate);
    const created = [];
    for (const config of configs) {
      const weekdays = Array.isArray(config.weekdays) ? (config.weekdays as number[]) : [];
      for (const date = new Date(start); date <= end; date.setDate(date.getDate() + 1)) {
        if (!weekdays.includes(date.getDay())) continue;
        const day = new Date(date);
        day.setHours(0, 0, 0, 0);
        const slot = await this.prisma.scheduleSlot.upsert({
          where: {
            date_periodName_startTime_endTime_city_neighborhood_serviceTypeId: {
              date: day,
              periodName: config.periodName,
              startTime: config.startTime,
              endTime: config.endTime,
              city: config.city ?? "",
              neighborhood: config.neighborhood ?? "",
              serviceTypeId: config.serviceTypeId ?? ""
            }
          },
          update: { capacity: config.capacity, active: config.active, configId: config.id, serviceRegion: config.city ?? undefined },
          create: {
            configId: config.id,
            date: day,
            periodName: config.periodName,
            startTime: config.startTime,
            endTime: config.endTime,
            capacity: config.capacity,
            city: config.city ?? "",
            neighborhood: config.neighborhood ?? "",
            serviceTypeId: config.serviceTypeId ?? "",
            serviceRegion: config.city
          }
        });
        created.push(slot);
      }
    }
    await this.prisma.auditLog.create({ data: { userId: user.sub, action: "SCHEDULE_SLOTS_GENERATED", entity: "schedule_slots", entityType: "schedule_slots", entityId: "batch", metadataJson: this.jsonSafe({ startDate: dto.startDate, endDate: dto.endDate, count: created.length }) } });
    return { count: created.length, slots: created };
  }

  async agenda() {
    const [slots, orders] = await Promise.all([
      this.prisma.scheduleSlot.findMany({ where: { active: true }, orderBy: [{ date: "asc" }, { startTime: "asc" }] }),
      this.prisma.serviceOrder.findMany({
        where: { status: { in: [ServiceOrderStatus.AGENDADO, ServiceOrderStatus.AGUARDANDO_DIARISTA, ServiceOrderStatus.PUBLICADO_PARA_DIARISTAS, ServiceOrderStatus.DIARISTA_CONFIRMADA, ServiceOrderStatus.EM_ANDAMENTO, ServiceOrderStatus.FINALIZADO] } },
        include: { client: true, serviceType: true, worker: true, address: true, scheduleSlot: true },
        orderBy: { scheduledAt: "asc" }
      })
    ]);
    return { slots, orders };
  }

  async scheduleOrder(id: string, dto: ScheduleOrderDto, user: CurrentUser) {
    const before = await this.prisma.serviceOrder.findUnique({ where: { id }, include: { client: true } });
    if (!before) throw new NotFoundException("OS não encontrada");
    const schedulable: ServiceOrderStatus[] = [ServiceOrderStatus.APROVADO, ServiceOrderStatus.AGUARDANDO_AGENDAMENTO];
    if (!schedulable.includes(before.status)) {
      throw new BadRequestException("Apenas OS aprovada ou aguardando agendamento pode ser agendada");
    }
    const slot = await this.prisma.scheduleSlot.findUnique({ where: { id: dto.slotId } });
    if (!slot || !slot.active || slot.usedCapacity >= slot.capacity) throw new BadRequestException("Horário sem capacidade disponível");
    const scheduledAt = this.slotDateTime(slot.date, slot.startTime);
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.scheduleSlot.update({ where: { id: slot.id }, data: { usedCapacity: { increment: 1 } } });
      return tx.serviceOrder.update({
        where: { id },
        data: {
          scheduleSlotId: slot.id,
          scheduledAt,
          scheduledStart: slot.startTime,
          scheduledEnd: slot.endTime,
          status: ServiceOrderStatus.AGENDADO,
          auditLogs: { create: this.auditData(user, id, "ORDER_SCHEDULED", before, { slotId: slot.id, scheduledAt }) }
        },
        include: { client: true }
      });
    });
    await this.whatsapp.enqueue({ phone: updated.client.phone, message: `Agendamento confirmado para ${scheduledAt.toLocaleString("pt-BR")} (${slot.periodName}).`, metadata: { serviceOrderId: id, type: "ORDER_SCHEDULED" } });
    return updated;
  }

  async generateScheduleLink(id: string, user: CurrentUser) {
    const token = randomUUID();
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 14);
    const before = await this.prisma.serviceOrder.findUnique({ where: { id } });
    const order = await this.prisma.serviceOrder.update({
      where: { id },
      data: { scheduleToken: token, scheduleTokenExpiresAt: expiresAt, status: ServiceOrderStatus.AGUARDANDO_AGENDAMENTO, auditLogs: { create: this.auditData(user, id, "SCHEDULE_LINK_GENERATED", before, { token, expiresAt }) } },
      include: { client: true }
    });
    await this.whatsapp.enqueue({
      phone: order.client.phone,
      message: `Seu orçamento foi aprovado. Agende seu horário pelo link: ${process.env.WEB_URL ?? "http://localhost:3000"}/agendar/${token}`,
      metadata: { serviceOrderId: id, type: "SCHEDULE_LINK" }
    });
    return { token, url: `${process.env.WEB_URL ?? "http://localhost:3000"}/agendar/${token}` };
  }

  async confirmSchedule(token: string, dto: ConfirmScheduleDto) {
    const slot = await this.prisma.scheduleSlot.findUnique({ where: { id: dto.slotId } });
    if (!slot || !slot.active || slot.usedCapacity >= slot.capacity) throw new BadRequestException("Horário indisponível");
    const order = await this.prisma.serviceOrder.findUnique({ where: { scheduleToken: token }, include: { client: true } });
    if (!order) throw new NotFoundException("Link de agendamento inválido");
    if (order.scheduleTokenExpiresAt && order.scheduleTokenExpiresAt < new Date()) throw new BadRequestException("Link de agendamento expirado");
    const schedulable: ServiceOrderStatus[] = [ServiceOrderStatus.APROVADO, ServiceOrderStatus.AGUARDANDO_AGENDAMENTO];
    if (!schedulable.includes(order.status)) throw new BadRequestException("Esta OS já foi agendada ou não está disponível para agendamento público");
    const scheduledAt = this.slotDateTime(slot.date, slot.startTime);
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.scheduleSlot.update({ where: { id: slot.id }, data: { usedCapacity: { increment: 1 } } });
      return tx.serviceOrder.update({
        where: { id: order.id },
        data: {
          scheduledAt,
          scheduleSlotId: slot.id,
          scheduledStart: slot.startTime,
          scheduledEnd: slot.endTime,
          depositAmount: dto.depositAmount,
          status: ServiceOrderStatus.AGENDADO,
          auditLogs: { create: { action: "SCHEDULE_CONFIRMED_BY_CLIENT", entity: "service_orders", entityType: "service_orders", entityId: order.id, metadata: { slotId: slot.id } as Prisma.InputJsonValue } }
        }
      });
    });
    await this.whatsapp.enqueue({ phone: order.client.phone, message: `Agendamento confirmado para ${scheduledAt.toLocaleString("pt-BR")}.`, metadata: { serviceOrderId: order.id, type: "SCHEDULE_CONFIRMED" } });
    return updated;
  }

  async markCustomerPaid(id: string, user: CurrentUser) {
    const before = await this.prisma.serviceOrder.findUnique({ where: { id } });
    return this.prisma.serviceOrder.update({ where: { id }, data: { paymentStatus: "PAGO", auditLogs: { create: this.auditData(user, id, "CUSTOMER_PAYMENT_MARKED_PAID", before, { paymentStatus: "PAGO" }) } } });
  }

  async markPayoutPaid(id: string, user: CurrentUser, dto: MarkPaymentDto) {
    const before = await this.prisma.serviceOrder.findUnique({ where: { id } });
    if (!before) throw new NotFoundException("OS não encontrada");
    if (before.status !== ServiceOrderStatus.FINALIZADO && !(user.role === UserRole.ADMIN && dto.confirmAdminOverride)) {
      throw new BadRequestException("Repasse só pode ser pago após finalização, salvo override admin");
    }
    return this.prisma.serviceOrder.update({ where: { id }, data: { repassePago: true, repassePagoEm: new Date(), payoutStatus: "PAGO", auditLogs: { create: this.auditData(user, id, "PAYOUT_MARKED_PAID", before, { payoutStatus: "PAGO" }) } } });
  }

  private async ensureAssignedWorker(id: string, user: CurrentUser) {
    if (user.role !== UserRole.WORKER || !user.workerId) throw new ForbiddenException();
    const order = await this.prisma.serviceOrder.findUnique({ where: { id } });
    if (!order) throw new NotFoundException("OS não encontrada");
    if (order.workerId !== user.workerId) throw new ForbiddenException("OS não atribuída a esta diarista");
  }

  private async eligibleWorkers(orderId: string, mode: DistributionMode, groupId?: string, workerId?: string) {
    const order = await this.prisma.serviceOrder.findUnique({ where: { id: orderId }, include: { address: true } });
    if (mode === DistributionMode.DIARISTA_ESPECIFICA && workerId) return this.prisma.worker.findMany({ where: { id: workerId, status: "ACTIVE" } });
    if (mode === DistributionMode.GRUPO && groupId) {
      const members = await this.prisma.workerGroupMember.findMany({ where: { groupId }, include: { worker: true } });
      return members.map((member) => member.worker).filter((worker) => worker.status === "ACTIVE");
    }
    if (mode === DistributionMode.PROXIMIDADE && order) {
      return this.prisma.worker.findMany({
        where: {
          status: "ACTIVE",
          OR: [
            { city: { equals: order.address.city, mode: "insensitive" } },
            { regions: { some: { city: { equals: order.address.city, mode: "insensitive" }, OR: [{ district: null }, { district: { equals: order.address.district, mode: "insensitive" } }] } } }
          ]
        }
      });
    }
    return this.prisma.worker.findMany({ where: { status: "ACTIVE" } });
  }

  private slotDateTime(date: Date, startTime: string) {
    const scheduledAt = new Date(date);
    const [hour, minute] = startTime.split(":").map(Number);
    scheduledAt.setHours(hour ?? 0, minute ?? 0, 0, 0);
    return scheduledAt;
  }

  private auditData(user: CurrentUser, id: string, action: string, before: unknown, after: unknown): Prisma.AuditLogCreateWithoutServiceOrderInput {
    return {
      user: { connect: { id: user.sub } },
      action,
      entity: "service_orders",
      entityType: "service_orders",
      entityId: id,
      beforeJson: this.jsonSafe(before),
      afterJson: this.jsonSafe(after),
      metadataJson: this.jsonSafe(after),
      metadata: this.jsonSafe(after)
    };
  }

  private jsonSafe(value: unknown): Prisma.InputJsonValue {
    return JSON.parse(JSON.stringify(value ?? {})) as Prisma.InputJsonValue;
  }
}
