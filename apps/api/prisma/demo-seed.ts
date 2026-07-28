import { DistributionMode, PaymentStatusNew, PayoutStatus, ServiceOrderStatus, UserRole } from "@prisma/client";
import { hash } from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const at = (iso: string) => new Date(iso);

async function main() {
  const [adminHash, operatorHash, workerHash] = await Promise.all([
    hash("admin123", 10),
    hash("operador123", 10),
    hash("diarista123", 10)
  ]);

  await prisma.user.upsert({
    where: { email: "admin@cleanops.local" },
    update: { name: "Admin CleanOps", active: true, role: UserRole.ADMIN, passwordHash: adminHash },
    create: { id: "demo-user-admin", name: "Admin CleanOps", email: "admin@cleanops.local", passwordHash: adminHash, role: UserRole.ADMIN }
  });
  await prisma.user.upsert({
    where: { email: "operador@cleanops.local" },
    update: { name: "Operador CleanOps", active: true, role: UserRole.OPERATOR, passwordHash: operatorHash },
    create: { id: "demo-user-operator", name: "Operador CleanOps", email: "operador@cleanops.local", passwordHash: operatorHash, role: UserRole.OPERATOR }
  });

  const workers = await Promise.all([
    worker("demo-worker-maria", "Maria Souza", "maria@cleanops.local", "5534999990001", "Uberlandia"),
    worker("demo-worker-ana", "Ana Lima", "ana@cleanops.local", "5534999990002", "Uberlandia"),
    worker("demo-worker-joana", "Joana Pereira", "joana@cleanops.local", "5534999990003", "Uberlandia"),
    worker("demo-worker-carla", "Carla Nunes", "carla@cleanops.local", "5534999990004", "Uberlandia"),
    worker("demo-worker-bruna", "Bruna Alves", "bruna@cleanops.local", "5534999990005", "Araguari")
  ]);
  const [maria, ana, joana, carla, bruna] = workers;

  for (const item of workers) {
    if (!item.email) continue;
    await prisma.user.upsert({
      where: { email: item.email },
      update: { name: item.name, active: true, role: UserRole.WORKER, workerId: item.id, passwordHash: workerHash },
      create: { id: `demo-user-${item.id.replace("demo-worker-", "")}`, name: item.name, email: item.email, passwordHash: workerHash, role: UserRole.WORKER, workerId: item.id }
    });
  }

  await prisma.workerRegion.upsert({
    where: { id: "demo-region-maria-centro" },
    update: { workerId: maria.id, city: "Uberlandia", district: "Centro" },
    create: { id: "demo-region-maria-centro", workerId: maria.id, city: "Uberlandia", district: "Centro" }
  });
  await prisma.workerRegion.upsert({
    where: { id: "demo-region-ana-santa-monica" },
    update: { workerId: ana.id, city: "Uberlandia", district: "Santa Monica" },
    create: { id: "demo-region-ana-santa-monica", workerId: ana.id, city: "Uberlandia", district: "Santa Monica" }
  });

  const grupoCentro = await group("demo-group-centro", "Equipe Centro", "Diaristas com atendimento no Centro e bairros proximos.");
  const grupoPesada = await group("demo-group-pesada", "Equipe Limpeza Pesada", "Equipe para pos-obra e limpezas com maior complexidade.");
  await member(grupoCentro.id, maria.id);
  await member(grupoCentro.id, joana.id);
  await member(grupoCentro.id, carla.id);
  await member(grupoPesada.id, ana.id);
  await member(grupoPesada.id, bruna.id);

  const residencial = await prisma.serviceType.upsert({
    where: { id: "demo-service-residencial" },
    update: { name: "Limpeza residencial", basePrice: 280, active: true },
    create: { id: "demo-service-residencial", name: "Limpeza residencial", basePrice: 280, description: "Limpeza completa para casas e apartamentos." }
  });
  const posObra = await prisma.serviceType.upsert({
    where: { id: "demo-service-pos-obra" },
    update: { name: "Limpeza pos-obra", basePrice: 680, active: true },
    create: { id: "demo-service-pos-obra", name: "Limpeza pos-obra", basePrice: 680, description: "Limpeza tecnica de pos-obra." }
  });
  const comercial = await prisma.serviceType.upsert({
    where: { id: "demo-service-comercial" },
    update: { name: "Limpeza comercial", basePrice: 420, active: true },
    create: { id: "demo-service-comercial", name: "Limpeza comercial", basePrice: 420, description: "Limpeza recorrente ou pontual para empresas." }
  });

  const clientA = await client("demo-client-solar", "Condominio Solar", "5534999887766", "contato@solar.local", "COMPANY");
  const clientB = await client("demo-client-helena", "Helena Martins", "5534999776655", "helena@example.local", "PERSON");
  const clientC = await client("demo-client-aurora", "Escritorio Aurora", "5534999665544", "adm@aurora.local", "COMPANY");

  const addressA = await address("demo-address-solar", clientA.id, "Rua das Flores", "120", "Santa Monica", "Uberlandia", "MG", "38408-000");
  const addressB = await address("demo-address-helena", clientB.id, "Avenida Brasil", "880", "Centro", "Uberlandia", "MG", "38400-000", "Apto 302");
  const addressC = await address("demo-address-aurora", clientC.id, "Rua Goias", "45", "Fundinho", "Uberlandia", "MG", "38400-064");

  await order("demo-order-public-lead", clientB.id, addressB.id, residencial.id, {
    status: ServiceOrderStatus.LEAD,
    origin: "PORTAL_CLIENTE",
    requestedDate: at("2026-05-24T12:00:00.000Z"),
    requestedTime: "Manhã",
    scheduledAt: at("2026-05-24T12:00:00.000Z"),
    customerPrice: 0,
    workerPrice: 0,
    estimatedWorkers: 1,
    scopeDescription: "Avaliar quartos, cozinha, banheiros e area de serviço.",
    notes: "Lead recebido pelo portal publico."
  });

  await order("demo-order-quote-waiting", clientA.id, addressA.id, comercial.id, {
    status: ServiceOrderStatus.AGUARDANDO_APROVACAO_CLIENTE,
    estimatedPrice: 520,
    approvedPrice: 520,
    customerPrice: 520,
    workerPrice: 260,
    depositAmount: 80,
    quoteValidityDate: at("2026-06-05T00:00:00.000Z"),
    estimatedDurationHours: 5,
    estimatedWorkers: 2,
    squareMeters: 120,
    scopeDescription: "Limpeza comercial com vidros internos e copa.",
    scheduledAt: at("2026-05-25T13:00:00.000Z"),
    clientNotes: "Orçamento enviado por WhatsApp aguardando resposta."
  });

  await order("demo-order-approved-schedule", clientC.id, addressC.id, residencial.id, {
    status: ServiceOrderStatus.APROVADO,
    approvedPrice: 440,
    customerPrice: 440,
    workerPrice: 220,
    scheduledAt: at("2026-05-26T12:00:00.000Z"),
    notes: "Aprovada, aguardando gerar link de agenda."
  });

  await order("demo-order-published-group", clientA.id, addressA.id, residencial.id, {
    workerId: null,
    status: ServiceOrderStatus.PUBLICADO_PARA_DIARISTAS,
    publishedAt: new Date(),
    acceptedAt: null,
    checkInAt: null,
    checkOutAt: null,
    finishedAt: null,
    repassePago: false,
    repassePagoEm: null,
    paymentStatus: PaymentStatusNew.PENDENTE,
    payoutStatus: PayoutStatus.PENDENTE,
    customerPrice: 360,
    workerPrice: 190,
    scheduledAt: at("2026-05-27T12:00:00.000Z"),
    notes: "Publicada para grupo de diaristas."
  });
  await distribution("demo-order-published-group", DistributionMode.GRUPO, grupoCentro.id);

  await order("demo-order-assigned", clientA.id, addressA.id, posObra.id, {
    workerId: ana.id,
    status: ServiceOrderStatus.DIARISTA_CONFIRMADA,
    publishedAt: new Date(),
    acceptedAt: new Date(),
    customerPrice: 720,
    workerPrice: 340,
    scheduledAt: at("2026-05-28T13:00:00.000Z"),
    notes: "OS ja atribuida para Ana."
  });
  await application("demo-order-assigned", ana.id);

  await order("demo-order-in-progress", clientB.id, addressB.id, residencial.id, {
    workerId: maria.id,
    status: ServiceOrderStatus.EM_ANDAMENTO,
    publishedAt: new Date(),
    acceptedAt: new Date(),
    checkInAt: new Date(),
    customerPrice: 300,
    workerPrice: 170,
    scheduledAt: at("2026-05-29T12:00:00.000Z"),
    notes: "OS em andamento."
  });
  await application("demo-order-in-progress", maria.id);

  await order("demo-order-finished-pending-payout", clientC.id, addressC.id, comercial.id, {
    workerId: joana.id,
    status: ServiceOrderStatus.FINALIZADO,
    paymentStatus: PaymentStatusNew.PAGO,
    payoutStatus: PayoutStatus.PENDENTE,
    repassePago: false,
    publishedAt: new Date(),
    acceptedAt: new Date(),
    checkInAt: at("2026-05-20T11:00:00.000Z"),
    finishedAt: at("2026-05-20T16:00:00.000Z"),
    customerPrice: 480,
    workerPrice: 240,
    scheduledAt: at("2026-05-20T11:00:00.000Z"),
    notes: "Finalizada com repasse pendente."
  });
  await application("demo-order-finished-pending-payout", joana.id);

  await order("demo-order-finished-paid-payout", clientB.id, addressB.id, residencial.id, {
    workerId: carla.id,
    status: ServiceOrderStatus.FINALIZADO,
    paymentStatus: PaymentStatusNew.PAGO,
    payoutStatus: PayoutStatus.PAGO,
    repassePago: true,
    repassePagoEm: at("2026-05-21T18:00:00.000Z"),
    publishedAt: new Date(),
    acceptedAt: new Date(),
    checkInAt: at("2026-05-21T11:00:00.000Z"),
    finishedAt: at("2026-05-21T15:00:00.000Z"),
    customerPrice: 340,
    workerPrice: 180,
    scheduledAt: at("2026-05-21T11:00:00.000Z"),
    notes: "Finalizada com cliente e repasse pagos."
  });
  await application("demo-order-finished-paid-payout", carla.id);

  await prisma.scheduleConfig.upsert({
    where: { id: "demo-schedule-weekday-morning" },
    update: { name: "Segunda a sexta - Manhã", active: true, weekdays: [1, 2, 3, 4, 5], periodName: "MANHA", startTime: "08:00", endTime: "12:00", capacity: 2, city: "Uberlandia" },
    create: { id: "demo-schedule-weekday-morning", name: "Segunda a sexta - Manhã", active: true, weekdays: [1, 2, 3, 4, 5], periodName: "MANHA", startTime: "08:00", endTime: "12:00", capacity: 2, city: "Uberlandia" }
  });
  await prisma.scheduleConfig.upsert({
    where: { id: "demo-schedule-weekday-afternoon" },
    update: { name: "Segunda a sexta - Tarde", active: true, weekdays: [1, 2, 3, 4, 5], periodName: "TARDE", startTime: "13:00", endTime: "18:00", capacity: 3, city: "Uberlandia" },
    create: { id: "demo-schedule-weekday-afternoon", name: "Segunda a sexta - Tarde", active: true, weekdays: [1, 2, 3, 4, 5], periodName: "TARDE", startTime: "13:00", endTime: "18:00", capacity: 3, city: "Uberlandia" }
  });
  await prisma.scheduleConfig.upsert({
    where: { id: "demo-schedule-saturday-morning" },
    update: { name: "Sábado - Manhã", active: true, weekdays: [6], periodName: "MANHA", startTime: "08:00", endTime: "12:00", capacity: 1, city: "Uberlandia" },
    create: { id: "demo-schedule-saturday-morning", name: "Sábado - Manhã", active: true, weekdays: [6], periodName: "MANHA", startTime: "08:00", endTime: "12:00", capacity: 1, city: "Uberlandia" }
  });

  const slot1 = await prisma.scheduleSlot.upsert({
    where: { id: "demo-slot-1" },
    update: { configId: "demo-schedule-weekday-morning", date: at("2026-05-30T00:00:00.000Z"), periodName: "MANHA", startTime: "08:00", endTime: "12:00", capacity: 2, usedCapacity: 0, active: true, serviceRegion: "Uberlandia", city: "Uberlandia", neighborhood: "", serviceTypeId: "" },
    create: { id: "demo-slot-1", configId: "demo-schedule-weekday-morning", date: at("2026-05-30T00:00:00.000Z"), periodName: "MANHA", startTime: "08:00", endTime: "12:00", capacity: 2, usedCapacity: 0, active: true, serviceRegion: "Uberlandia", city: "Uberlandia", neighborhood: "", serviceTypeId: "" }
  });
  await prisma.scheduleSlot.upsert({
    where: { id: "demo-slot-2" },
    update: { configId: "demo-schedule-weekday-afternoon", date: at("2026-05-30T00:00:00.000Z"), periodName: "TARDE", startTime: "13:00", endTime: "18:00", capacity: 3, usedCapacity: 0, active: true, serviceRegion: "Uberlandia", city: "Uberlandia", neighborhood: "", serviceTypeId: "" },
    create: { id: "demo-slot-2", configId: "demo-schedule-weekday-afternoon", date: at("2026-05-30T00:00:00.000Z"), periodName: "TARDE", startTime: "13:00", endTime: "18:00", capacity: 3, usedCapacity: 0, active: true, serviceRegion: "Uberlandia", city: "Uberlandia", neighborhood: "", serviceTypeId: "" }
  });

  await prisma.serviceOrder.update({
    where: { id: "demo-order-assigned" },
    data: { scheduleSlotId: slot1.id, scheduledStart: slot1.startTime, scheduledEnd: slot1.endTime }
  });
  await prisma.scheduleSlot.update({ where: { id: slot1.id }, data: { usedCapacity: 1 } });
}

async function worker(id: string, name: string, email: string, phone: string, city: string) {
  return prisma.worker.upsert({
    where: { email },
    update: { name, phone, city, status: "ACTIVE" },
    create: { id, name, email, phone, city }
  });
}

async function group(id: string, name: string, description: string) {
  return prisma.workerGroup.upsert({ where: { id }, update: { name, description }, create: { id, name, description } });
}

async function member(groupId: string, workerId: string) {
  await prisma.workerGroupMember.upsert({
    where: { groupId_workerId: { groupId, workerId } },
    update: {},
    create: { groupId, workerId }
  });
}

async function client(id: string, name: string, phone: string, email: string, type: "PERSON" | "COMPANY") {
  return prisma.client.upsert({
    where: { id },
    update: { name, phone, email, type },
    create: { id, name, phone, email, type }
  });
}

async function address(id: string, clientId: string, street: string, number: string, district: string, city: string, state: string, zipCode: string, complement?: string) {
  return prisma.address.upsert({
    where: { id },
    update: { clientId, street, number, district, city, state, zipCode, complement },
    create: { id, clientId, street, number, district, city, state, zipCode, complement }
  });
}

async function order(id: string, clientId: string, addressId: string, serviceTypeId: string, data: Record<string, unknown>) {
  return prisma.serviceOrder.upsert({
    where: { id },
    update: { clientId, addressId, serviceTypeId, ...data },
    create: { id, clientId, addressId, serviceTypeId, ...data }
  });
}

async function distribution(serviceOrderId: string, mode: DistributionMode, workerGroupId?: string) {
  const existing = await prisma.orderDistribution.findFirst({ where: { serviceOrderId, mode, workerGroupId } });
  if (existing) return existing;
  return prisma.orderDistribution.create({ data: { serviceOrderId, mode, workerGroupId } });
}

async function application(serviceOrderId: string, workerId: string) {
  return prisma.orderApplication.upsert({
    where: { serviceOrderId_workerId: { serviceOrderId, workerId } },
    update: { status: "ACCEPTED", respondedAt: new Date() },
    create: { serviceOrderId, workerId, status: "ACCEPTED", respondedAt: new Date() }
  });
}

main()
  .finally(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
