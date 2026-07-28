"use client";

import { useEffect, useState } from "react";
import { CalendarCheck, CheckCircle2, Clock, Hourglass, PlayCircle, UserRoundCheck } from "lucide-react";
import { api } from "@/lib/api";
import { PageTitle } from "@/components/page-title";
import { StatCard } from "@/components/stat-card";
import { EmptyState, StatusBadge, formatCurrency, formatDateTime } from "@/components/data-list";

type Order = {
  id: string;
  status: string;
  scheduledAt: string;
  workerPrice: string;
  client: { name: string };
  serviceType: { name: string };
  address: { district: string; city: string };
  worker?: { name: string };
};

type Worker = { id: string; status: string };

export default function DashboardPage() {
  const [stats, setStats] = useState<Array<{ status: string; _count: { status: number } }>>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);

  useEffect(() => {
    api<Array<{ status: string; _count: { status: number } }>>("/orders/dashboard").then(setStats).catch(() => {});
    api<Order[]>("/orders").then(setOrders).catch(() => {});
    api<Worker[]>("/workers").then(setWorkers).catch(() => {});
  }, []);

  const count = (status: string) => stats.find((item) => item.status === status)?._count.status ?? 0;
  const upcoming = orders
    .filter((order) => !["FINALIZADO", "CANCELADO"].includes(order.status))
    .slice()
    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime())
    .slice(0, 6);

  return (
    <>
      <PageTitle title="Dashboard operacional" subtitle="Visão rápida para a operação entender pendências, serviços em execução e próximas agendas." />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-6">
        <StatCard label="Aguardando diarista" value={count("AGUARDANDO_DIARISTA")} icon={Hourglass} hint="Precisa de aceite" />
        <StatCard label="Agendadas" value={count("AGENDADO") + count("DIARISTA_CONFIRMADA")} icon={CalendarCheck} hint="Confirmadas" />
        <StatCard label="Em andamento" value={count("EM_ANDAMENTO")} icon={PlayCircle} hint="Execução ativa" />
        <StatCard label="Finalizadas" value={count("FINALIZADO")} icon={CheckCircle2} hint="Concluídas" />
        <StatCard label="Diaristas ativas" value={workers.filter((worker) => worker.status === "ACTIVE").length} icon={UserRoundCheck} hint="Disponíveis no cadastro" />
        <StatCard label="Próximos serviços" value={upcoming.length} icon={Clock} hint="Abertos na agenda" />
      </div>

      <section className="mt-5 grid gap-4 lg:grid-cols-[1fr_360px]">
        <div className="panel">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-black text-ink">Próximos serviços</h2>
            <span className="text-xs font-bold text-stone-500">Agenda operacional</span>
          </div>
          {upcoming.length === 0 ? (
            <EmptyState label="Nenhum serviço aberto na agenda." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse">
                <thead>
                  <tr className="table-head">
                    <th className="px-4 py-3">Data</th>
                    <th className="px-4 py-3">Serviço</th>
                    <th className="px-4 py-3">Cliente</th>
                    <th className="px-4 py-3">Diarista</th>
                    <th className="px-4 py-3">Repasse</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {upcoming.map((order) => (
                    <tr key={order.id}>
                      <td className="table-cell font-bold">{formatDateTime(order.scheduledAt)}</td>
                      <td className="table-cell">{order.serviceType.name}</td>
                      <td className="table-cell">{order.client.name}</td>
                      <td className="table-cell">{order.worker?.name ?? "Sem diarista"}</td>
                      <td className="table-cell">{formatCurrency(order.workerPrice)}</td>
                      <td className="table-cell"><StatusBadge status={order.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div className="panel">
          <h2 className="text-lg font-black text-ink">Fila WhatsApp</h2>
          <p className="mt-2 text-sm text-stone-600">O disparo fica assíncrono via BullMQ. A criação e o aceite da OS não dependem do provedor responder na hora.</p>
          <div className="mt-4 rounded-md bg-mint p-4 text-sm font-bold text-moss">Fluxo protegido: publicar OS, enfileirar mensagens e registrar logs.</div>
        </div>
      </section>
    </>
  );
}
