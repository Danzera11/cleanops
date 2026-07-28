import { PrismaClient, ServiceOrderStatus, UserRole } from "@prisma/client";
import { hash } from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const adminHash = await hash("admin123", 10);
  const operatorHash = await hash("operador123", 10);
  const workerHash = await hash("diarista123", 10);

  await prisma.user.upsert({
    where: { email: "admin@cleanops.local" },
    update: {},
    create: { name: "Admin CleanOps", email: "admin@cleanops.local", passwordHash: adminHash, role: UserRole.ADMIN }
  });
  await prisma.user.upsert({
    where: { email: "operador@cleanops.local" },
    update: {},
    create: { name: "Operador", email: "operador@cleanops.local", passwordHash: operatorHash, role: UserRole.OPERATOR }
  });

  const maria = await prisma.worker.upsert({
    where: { email: "maria@cleanops.local" },
    update: {},
    create: {
      name: "Maria Souza",
      email: "maria@cleanops.local",
      phone: "5534999990001",
      city: "Uberlandia",
      regions: { create: [{ city: "Uberlandia", district: "Santa Monica", radiusKm: 12 }] },
      availability: { create: [{ weekday: 1, startTime: "08:00", endTime: "17:00" }] }
    }
  });

  await prisma.user.upsert({
    where: { email: "maria@cleanops.local" },
    update: { workerId: maria.id },
    create: {
      name: "Maria Souza",
      email: "maria@cleanops.local",
      passwordHash: workerHash,
      role: UserRole.WORKER,
      workerId: maria.id
    }
  });

  await prisma.worker.upsert({
    where: { email: "ana@cleanops.local" },
    update: {},
    create: { name: "Ana Lima", email: "ana@cleanops.local", phone: "5534999990002", city: "Uberlandia" }
  });

  const residencial = await prisma.serviceType.upsert({
    where: { id: "seed-residencial" },
    update: {},
    create: { id: "seed-residencial", name: "Limpeza residencial", basePrice: 280, description: "Limpeza completa para casas e apartamentos." }
  });
  await prisma.serviceType.upsert({
    where: { id: "seed-pos-obra" },
    update: {},
    create: { id: "seed-pos-obra", name: "Limpeza pos-obra", basePrice: 650, description: "Remocao de poeira fina e residuos de obra." }
  });
  await prisma.serviceType.upsert({
    where: { id: "seed-empresarial" },
    update: {},
    create: { id: "seed-empresarial", name: "Limpeza empresarial", basePrice: 520, description: "Rotina para escritorios e lojas." }
  });

  const client = await prisma.client.create({
    data: {
      name: "Condominio Solar",
      phone: "5534999887766",
      email: "contato@solar.local",
      type: "COMPANY",
      addresses: {
        create: {
          street: "Rua das Flores",
          number: "120",
          district: "Santa Monica",
          city: "Uberlandia",
          state: "MG",
          zipCode: "38408-000"
        }
      }
    },
    include: { addresses: true }
  });

  await prisma.serviceOrder.create({
    data: {
      clientId: client.id,
      addressId: client.addresses[0].id,
      serviceTypeId: residencial.id,
      status: ServiceOrderStatus.AGUARDANDO_DIARISTA,
      scheduledAt: new Date("2026-05-24T08:00:00.000Z"),
      customerPrice: 320,
      workerPrice: 180,
      notes: "Levar produtos para banheiro e cozinha.",
      publishedAt: new Date()
    }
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
