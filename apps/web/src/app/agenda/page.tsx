"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Settings } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import { PageTitle } from "@/components/page-title";
import { EmptyState, ErrorState, LoadingState, StatusBadge } from "@/components/data-list";

type Slot = { id: string; date: string; periodName: string; startTime: string; endTime: string; capacity: number; usedCapacity: number; city?: string; neighborhood?: string };
type Order = { id: string; status: string; scheduledAt: string; scheduledStart?: string; scheduledEnd?: string; client: { name: string }; serviceType: { name: string }; address: { district: string; city: string }; worker?: { name: string }; scheduleSlotId?: string };
type AgendaData = { slots: Slot[]; orders: Order[] };

const views = ["Mês", "Semana", "Dia"] as const;
const statusOptions = ["", "AGENDADO", "AGUARDANDO_DIARISTA", "PUBLICADO_PARA_DIARISTAS", "DIARISTA_CONFIRMADA", "EM_ANDAMENTO", "FINALIZADO"];

function isoDay(date: Date) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy.toISOString().slice(0, 10);
}

function monthDays(cursor: Date) {
  const start = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const first = new Date(start);
  first.setDate(start.getDate() - start.getDay());
  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(first);
    day.setDate(first.getDate() + index);
    return day;
  });
}

function weekDays(cursor: Date) {
  const first = new Date(cursor);
  first.setDate(cursor.getDate() - cursor.getDay());
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(first);
    day.setDate(first.getDate() + index);
    return day;
  });
}

export default function AgendaPage() {
  const [data, setData] = useState<AgendaData>({ slots: [], orders: [] });
  const [view, setView] = useState<(typeof views)[number]>("Mês");
  const [cursor, setCursor] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState(isoDay(new Date()));
  const [statusFilter, setStatusFilter] = useState("");
  const [workerFilter, setWorkerFilter] = useState("");
  const [serviceFilter, setServiceFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setError("");
    setLoading(true);
    try {
      setData(await api<AgendaData>("/orders/agenda"));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => void load(), []);

  const filteredOrders = useMemo(() => data.orders.filter((order) => {
    if (statusFilter && order.status !== statusFilter) return false;
    if (workerFilter && !(order.worker?.name ?? "").toLowerCase().includes(workerFilter.toLowerCase())) return false;
    if (serviceFilter && !order.serviceType.name.toLowerCase().includes(serviceFilter.toLowerCase())) return false;
    return true;
  }), [data.orders, serviceFilter, statusFilter, workerFilter]);

  const slotsByDay = useMemo(() => groupByDay(data.slots, (slot) => slot.date), [data.slots]);
  const ordersByDay = useMemo(() => groupByDay(filteredOrders, (order) => order.scheduledAt), [filteredOrders]);
  const visibleDays = view === "Mês" ? monthDays(cursor) : view === "Semana" ? weekDays(cursor) : [new Date(selectedDay)];

  function move(amount: number) {
    const next = new Date(cursor);
    if (view === "Mês") next.setMonth(next.getMonth() + amount);
    if (view === "Semana") next.setDate(next.getDate() + amount * 7);
    if (view === "Dia") {
      next.setDate(next.getDate() + amount);
      setSelectedDay(isoDay(next));
    }
    setCursor(next);
  }

  return (
    <>
      <PageTitle
        title="Agenda operacional"
        subtitle="Calendário com ocupação por período, slots disponíveis e serviços agendados."
        action={<Link className="btn btn-secondary" href="/configuracoes/agenda"><Settings size={16} />Configurar agenda</Link>}
      />
      {error && <div className="mb-5"><ErrorState message={error} onRetry={load} /></div>}
      {loading && <LoadingState label="Carregando calendário..." />}
      {!loading && !error && (
        <>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-md border border-stone-200 bg-white p-3">
            <div className="flex items-center gap-2">
              <button className="btn btn-secondary px-3" onClick={() => move(-1)}><ChevronLeft size={16} /></button>
              <button className="btn btn-secondary px-3" onClick={() => move(1)}><ChevronRight size={16} /></button>
              <strong className="px-2 text-sm">{cursor.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}</strong>
            </div>
            <div className="flex flex-wrap gap-2">
              {views.map((item) => <button key={item} className={`rounded-md px-3 py-2 text-sm font-black ring-1 ${view === item ? "bg-ink text-white ring-ink" : "bg-white text-stone-600 ring-stone-200"}`} onClick={() => setView(item)}>{item}</button>)}
            </div>
            <div className="grid gap-2 md:grid-cols-3">
              <select className="field" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                {statusOptions.map((status) => <option key={status || "all"} value={status}>{status || "Todos os status"}</option>)}
              </select>
              <input className="field" placeholder="Diarista" value={workerFilter} onChange={(event) => setWorkerFilter(event.target.value)} />
              <input className="field" placeholder="Tipo de serviço" value={serviceFilter} onChange={(event) => setServiceFilter(event.target.value)} />
            </div>
          </div>

          {data.slots.length === 0 && data.orders.length === 0 ? <EmptyState label="Nenhum slot ou OS agendada. Gere slots em Configurações > Agenda." /> : null}
          <div className={`grid gap-3 ${view === "Mês" ? "md:grid-cols-7" : view === "Semana" ? "md:grid-cols-7" : "grid-cols-1"}`}>
            {visibleDays.map((day) => {
              const key = isoDay(day);
              return (
                <button key={key} className={`min-h-48 rounded-md border p-3 text-left transition ${key === selectedDay ? "border-moss bg-mint/30" : "border-stone-200 bg-white hover:border-stone-300"}`} onClick={() => setSelectedDay(key)}>
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <strong className="text-sm">{day.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}</strong>
                    <span className="text-xs font-bold text-stone-500">{day.toLocaleDateString("pt-BR", { weekday: "short" })}</span>
                  </div>
                  <DaySummary slots={slotsByDay[key] ?? []} orders={ordersByDay[key] ?? []} />
                </button>
              );
            })}
          </div>

          <section className="panel mt-5">
            <h2 className="mb-4 flex items-center gap-2 text-lg font-black text-ink"><CalendarDays size={18} />{new Date(selectedDay).toLocaleDateString("pt-BR", { dateStyle: "full" })}</h2>
            <DaySummary slots={slotsByDay[selectedDay] ?? []} orders={ordersByDay[selectedDay] ?? []} expanded />
          </section>
        </>
      )}
    </>
  );
}

function DaySummary({ slots, orders, expanded = false }: { slots: Slot[]; orders: Order[]; expanded?: boolean }) {
  const periods = Array.from(new Set([...slots.map((slot) => slot.periodName), ...orders.map((order) => order.scheduleSlotId ? slots.find((slot) => slot.id === order.scheduleSlotId)?.periodName : undefined).filter(Boolean) as string[]]));
  if (slots.length === 0 && orders.length === 0) return <div className="text-xs font-medium text-stone-400">Sem agenda</div>;
  return (
    <div className="space-y-2">
      {(periods.length ? periods : ["Sem período"]).map((period) => {
        const periodSlots = slots.filter((slot) => slot.periodName === period);
        const periodOrders = orders.filter((order) => periodSlots.some((slot) => slot.id === order.scheduleSlotId) || (!order.scheduleSlotId && period === "Sem período"));
        const capacity = periodSlots.reduce((sum, slot) => sum + slot.capacity, 0);
        const used = periodSlots.reduce((sum, slot) => sum + slot.usedCapacity, 0);
        return (
          <div className="rounded-md border border-stone-100 bg-stone-50 p-2" key={period}>
            <div className="flex items-center justify-between gap-2">
              <strong className="text-xs uppercase text-ink">{period}</strong>
              <span className="text-xs font-black text-stone-500">{used}/{capacity} usado</span>
            </div>
            <div className="mt-1 text-xs text-stone-500">Slots disponíveis: {Math.max(0, capacity - used)}</div>
            {expanded && <div className="mt-2 grid gap-2">
              {periodSlots.map((slot) => <div className="text-xs text-stone-500" key={slot.id}>{slot.startTime}-{slot.endTime} capacidade {slot.usedCapacity}/{slot.capacity}</div>)}
              {periodOrders.map((order) => (
                <Link href={`/ordens/${order.id}`} className="rounded-md bg-white p-2 text-xs hover:bg-mint/40" key={order.id}>
                  <div className="flex items-center justify-between gap-2">
                    <strong>{order.scheduledStart ?? new Date(order.scheduledAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })} - {order.client.name}</strong>
                    <StatusBadge status={order.status} />
                  </div>
                  <div className="mt-1 text-stone-500">{order.serviceType.name} - {order.worker?.name ?? "sem diarista"}</div>
                </Link>
              ))}
            </div>}
          </div>
        );
      })}
    </div>
  );
}

function groupByDay<T>(items: T[], getDate: (item: T) => string) {
  return items.reduce<Record<string, T[]>>((acc, item) => {
    const key = isoDay(new Date(getDate(item)));
    acc[key] = [...(acc[key] ?? []), item];
    return acc;
  }, {});
}
