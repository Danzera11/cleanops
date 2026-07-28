"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { ArrowLeft, CalendarCheck2, Camera, CheckCircle2, DollarSign, Link2, Megaphone, Save, Send, XCircle } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import { PageTitle } from "@/components/page-title";
import { EmptyState, ErrorState, LoadingState, StatusBadge, formatCurrency, formatDateTime } from "@/components/data-list";

type Client = { id: string; name: string; phone: string; addresses: Array<{ id: string; street: string; number: string; district: string; city: string }> };
type ServiceType = { id: string; name: string };
type Slot = { id: string; date: string; periodName: string; startTime: string; endTime: string; capacity: number; usedCapacity: number; city?: string; neighborhood?: string };
type OrderDetail = {
  id: string; clientId: string; addressId: string; serviceTypeId: string; status: string; scheduledAt: string; scheduledStart?: string; scheduledEnd?: string;
  customerPrice: string; workerPrice: string; estimatedPrice?: string; approvedPrice?: string; depositAmount?: string; repassePago?: boolean; repassePagoEm?: string;
  paymentStatus?: string; payoutStatus?: string; origin?: string; requestedDate?: string; requestedTime?: string; notes?: string; internalNotes?: string; clientNotes?: string;
  quoteValidityDate?: string; estimatedDurationHours?: string; estimatedWorkers?: number; squareMeters?: string; metragem?: string; scopeDescription?: string;
  client: { name: string; phone: string; email?: string }; serviceType: { name: string };
  address: { street: string; number: string; district: string; city: string; state: string; complement?: string };
  worker?: { name: string; phone: string };
  applications: Array<{ id: string; status: string; respondedAt?: string; worker: { name: string; phone: string } }>;
  photos: Array<{ id: string; type: string; fileUrl: string; createdAt: string; worker?: { name: string } }>;
  auditLogs: Array<{ id: string; action: string; createdAt: string; user?: { name: string } }>;
  distributions: Array<{ id: string; mode: string; worker?: { name: string }; workerGroup?: { name: string } }>;
};

const pipelineActions: Record<string, Array<{ label: string; status: string; icon: "send" | "check" | "x" }>> = {
  LEAD: [{ label: "Iniciar análise", status: "ORCAMENTO_EM_ANALISE", icon: "send" }],
  ORCAMENTO_EM_ANALISE: [{ label: "Enviar orçamento", status: "ORCAMENTO_ENVIADO", icon: "send" }],
  ORCAMENTO_ENVIADO: [{ label: "Aguardar aprovação", status: "AGUARDANDO_APROVACAO_CLIENTE", icon: "send" }],
  AGUARDANDO_APROVACAO_CLIENTE: [
    { label: "Marcar aprovado", status: "APROVADO", icon: "check" },
    { label: "Marcar recusado", status: "RECUSADO", icon: "x" }
  ],
  APROVADO: [{ label: "Solicitar agendamento", status: "AGUARDANDO_AGENDAMENTO", icon: "send" }],
  AGENDADO: [{ label: "Aguardar diarista", status: "AGUARDANDO_DIARISTA", icon: "send" }],
  DIARISTA_CONFIRMADA: [{ label: "Iniciar execução", status: "EM_ANDAMENTO", icon: "check" }],
  EM_ANDAMENTO: [{ label: "Finalizar", status: "FINALIZADO", icon: "check" }]
};

export default function OrderDetailPage() {
  const params = useParams<{ id: string }>();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [serviceTypes, setServiceTypes] = useState<ServiceType[]>([]);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [quote, setQuote] = useState({
    clientId: "", addressId: "", serviceTypeId: "", requestedDate: "", requestedTime: "", notes: "", internalNotes: "", clientNotes: "",
    estimatedAmount: "", finalAmount: "", depositAmount: "", payoutAmount: "", quoteValidityDate: "", estimatedDurationHours: "", estimatedWorkers: "1", squareMeters: "", scopeDescription: ""
  });
  const [slotId, setSlotId] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function load() {
    setError("");
    setLoading(true);
    try {
      const [loadedOrder, loadedClients, loadedTypes, loadedSlots] = await Promise.all([
        api<OrderDetail>(`/orders/${params.id}`),
        api<Client[]>("/clients"),
        api<ServiceType[]>("/service-types"),
        api<Slot[]>("/orders/schedule-slots/list")
      ]);
      setOrder(loadedOrder);
      setClients(loadedClients);
      setServiceTypes(loadedTypes);
      setSlots(loadedSlots);
      setQuote({
        clientId: loadedOrder.clientId,
        addressId: loadedOrder.addressId,
        serviceTypeId: loadedOrder.serviceTypeId,
        requestedDate: loadedOrder.requestedDate?.slice(0, 10) ?? "",
        requestedTime: loadedOrder.requestedTime ?? "",
        notes: loadedOrder.notes ?? "",
        internalNotes: loadedOrder.internalNotes ?? "",
        clientNotes: loadedOrder.clientNotes ?? "",
        estimatedAmount: asField(loadedOrder.estimatedPrice),
        finalAmount: asField(loadedOrder.approvedPrice ?? loadedOrder.customerPrice),
        depositAmount: asField(loadedOrder.depositAmount),
        payoutAmount: asField(loadedOrder.workerPrice),
        quoteValidityDate: loadedOrder.quoteValidityDate?.slice(0, 10) ?? "",
        estimatedDurationHours: asField(loadedOrder.estimatedDurationHours),
        estimatedWorkers: String(loadedOrder.estimatedWorkers ?? 1),
        squareMeters: asField(loadedOrder.squareMeters ?? loadedOrder.metragem),
        scopeDescription: loadedOrder.scopeDescription ?? ""
      });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => void load(), [params.id]);

  async function runAction(key: string, action: () => Promise<unknown>) {
    setBusy(key);
    setError("");
    try {
      await action();
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy("");
    }
  }

  async function saveQuote(event: FormEvent) {
    event.preventDefault();
    await runAction("quote", () => api(`/orders/${params.id}/quote`, {
      method: "PATCH",
      body: JSON.stringify({
        ...quote,
        estimatedAmount: toNumber(quote.estimatedAmount),
        finalAmount: toNumber(quote.finalAmount),
        depositAmount: toNumber(quote.depositAmount),
        payoutAmount: toNumber(quote.payoutAmount),
        estimatedDurationHours: toNumber(quote.estimatedDurationHours),
        estimatedWorkers: quote.estimatedWorkers ? Number(quote.estimatedWorkers) : undefined,
        squareMeters: toNumber(quote.squareMeters)
      })
    }));
  }

  const selectedClient = useMemo(() => clients.find((client) => client.id === quote.clientId), [clients, quote.clientId]);
  const availableSlots = slots.filter((slot) => slot.usedCapacity < slot.capacity);

  if (loading) return <LoadingState label="Carregando OS..." />;
  if (error && !order) return <ErrorState message={error} onRetry={load} />;
  if (!order) return <EmptyState label="OS não encontrada." />;

  const address = `${order.address.street}, ${order.address.number} - ${order.address.district}, ${order.address.city}/${order.address.state}`;
  const distribution = order.distributions?.[0];

  return (
    <>
      <PageTitle title={`OS ${order.id.slice(-6).toUpperCase()}`} subtitle="Lead, orçamento, agenda, execução, financeiro e histórico operacional." action={<Link className="btn btn-secondary" href="/ordens"><ArrowLeft size={16} />Voltar</Link>} />
      {error && <div className="mb-5"><ErrorState message={error} onRetry={load} /></div>}
      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <section className="space-y-5">
          <div className="panel">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-black text-ink">{order.serviceType.name}</h2>
                <p className="mt-1 text-sm text-stone-600">{formatDateTime(order.scheduledAt)} {order.scheduledStart ? `(${order.scheduledStart}-${order.scheduledEnd})` : ""}</p>
              </div>
              <StatusBadge status={order.status} />
            </div>
            <div className="mt-5 grid gap-4 md:grid-cols-3">
              <InfoCard label="Cliente" value={order.client.name} detail={order.client.phone} />
              <InfoCard label="Diarista" value={order.worker?.name ?? "Sem diarista"} detail={order.worker?.phone ?? "Aguardando aceite"} />
              <InfoCard label="Valores" value={formatCurrency(order.customerPrice)} detail={`Repasse ${formatCurrency(order.workerPrice)}`} />
            </div>
            <div className="mt-5 rounded-md border border-stone-200 p-4">
              <div className="text-xs font-black uppercase text-stone-500">Endereço</div>
              <div className="mt-1 font-bold">{address}</div>
            </div>
          </div>

          <form className="panel" onSubmit={saveQuote}>
            <h2 className="text-lg font-black text-ink">Editar orçamento/lead</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-3">
              <label className="field-label">Cliente
                <select className="field" value={quote.clientId} onChange={(event) => setQuote({ ...quote, clientId: event.target.value, addressId: "" })}>
                  {clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}
                </select>
              </label>
              <label className="field-label">Endereço
                <select className="field" value={quote.addressId} onChange={(event) => setQuote({ ...quote, addressId: event.target.value })}>
                  {selectedClient?.addresses.map((address) => <option key={address.id} value={address.id}>{address.street}, {address.number} - {address.district}</option>)}
                </select>
              </label>
              <label className="field-label">Tipo de serviço
                <select className="field" value={quote.serviceTypeId} onChange={(event) => setQuote({ ...quote, serviceTypeId: event.target.value })}>
                  {serviceTypes.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}
                </select>
              </label>
              <label className="field-label">Data prévia<input className="field" type="date" value={quote.requestedDate} onChange={(event) => setQuote({ ...quote, requestedDate: event.target.value })} /></label>
              <label className="field-label">Melhor horário<input className="field" value={quote.requestedTime} onChange={(event) => setQuote({ ...quote, requestedTime: event.target.value })} /></label>
              <label className="field-label">Validade<input className="field" type="date" value={quote.quoteValidityDate} onChange={(event) => setQuote({ ...quote, quoteValidityDate: event.target.value })} /></label>
              <label className="field-label">Valor estimado<input className="field" type="number" min="0" value={quote.estimatedAmount} onChange={(event) => setQuote({ ...quote, estimatedAmount: event.target.value })} /></label>
              <label className="field-label">Valor final<input className="field" type="number" min="0" value={quote.finalAmount} onChange={(event) => setQuote({ ...quote, finalAmount: event.target.value })} /></label>
              <label className="field-label">Sinal<input className="field" type="number" min="0" value={quote.depositAmount} onChange={(event) => setQuote({ ...quote, depositAmount: event.target.value })} /></label>
              <label className="field-label">Repasse previsto<input className="field" type="number" min="0" value={quote.payoutAmount} onChange={(event) => setQuote({ ...quote, payoutAmount: event.target.value })} /></label>
              <label className="field-label">Diaristas estimadas<input className="field" type="number" min="1" value={quote.estimatedWorkers} onChange={(event) => setQuote({ ...quote, estimatedWorkers: event.target.value })} /></label>
              <label className="field-label">Horas estimadas<input className="field" type="number" min="0" step="0.5" value={quote.estimatedDurationHours} onChange={(event) => setQuote({ ...quote, estimatedDurationHours: event.target.value })} /></label>
              <label className="field-label">Metragem<input className="field" type="number" min="0" value={quote.squareMeters} onChange={(event) => setQuote({ ...quote, squareMeters: event.target.value })} /></label>
            </div>
            <label className="field-label mt-4">Checklist/escopo<textarea className="textarea" value={quote.scopeDescription} onChange={(event) => setQuote({ ...quote, scopeDescription: event.target.value })} /></label>
            <label className="field-label mt-4">Observações para cliente<textarea className="textarea" value={quote.clientNotes} onChange={(event) => setQuote({ ...quote, clientNotes: event.target.value })} /></label>
            <label className="field-label mt-4">Observações internas<textarea className="textarea" value={quote.internalNotes} onChange={(event) => setQuote({ ...quote, internalNotes: event.target.value })} /></label>
            <div className="mt-4 flex flex-wrap gap-2">
              <button className="btn btn-primary" disabled={busy === "quote"}><Save size={16} />Salvar alterações</button>
              <button type="button" className="btn btn-secondary" onClick={() => runAction("send-quote", () => api(`/orders/${params.id}/send-quote`, { method: "POST" }))}><Send size={16} />Gerar/enviar orçamento</button>
            </div>
          </form>

          <div className="panel">
            <h2 className="text-lg font-black text-ink">Agendamento</h2>
            <div className="mt-4 grid gap-3 md:grid-cols-[1fr_auto]">
              <select className="field" value={slotId} onChange={(event) => setSlotId(event.target.value)}>
                <option value="">Escolha um slot disponível</option>
                {availableSlots.map((slot) => <option key={slot.id} value={slot.id}>{new Date(slot.date).toLocaleDateString("pt-BR")} - {slot.periodName} {slot.startTime}-{slot.endTime} ({slot.usedCapacity}/{slot.capacity})</option>)}
              </select>
              <button className="btn btn-secondary" disabled={!slotId || busy === "schedule"} onClick={() => runAction("schedule", () => api(`/orders/${params.id}/schedule`, { method: "POST", body: JSON.stringify({ slotId }) }))}><CalendarCheck2 size={16} />Agendar agora</button>
            </div>
          </div>

          <Pipeline order={order} busy={busy} runAction={runAction} id={params.id} />
          <Distribution order={order} distribution={distribution} />
          <Finance order={order} busy={busy} runAction={runAction} id={params.id} />
          <History order={order} />
          <Photos order={order} />
        </section>
        <aside className="panel h-fit">
          <h2 className="text-lg font-black text-ink">Ações</h2>
          <div className="mt-4 grid gap-2">
            {["AGUARDANDO_DIARISTA", "AGENDADO"].includes(order.status) && <button className="btn btn-secondary w-full" disabled={busy === "publish"} onClick={() => runAction("publish", () => api(`/orders/${params.id}/publish`, { method: "PATCH", body: JSON.stringify({ mode: "TODAS" }) }))}><Megaphone size={16} />Publicar para diaristas</button>}
            {!["FINALIZADO", "CANCELADO", "RECUSADO"].includes(order.status) && <button className="btn btn-danger w-full" disabled={busy === "cancel"} onClick={() => runAction("cancel", () => api(`/orders/${params.id}/cancel`, { method: "PATCH" }))}><XCircle size={16} />Cancelar OS</button>}
          </div>
        </aside>
      </div>
    </>
  );
}

function Pipeline({ order, busy, runAction, id }: { order: OrderDetail; busy: string; runAction: (key: string, action: () => Promise<unknown>) => Promise<void>; id: string }) {
  return (
    <div className="panel">
      <h2 className="text-lg font-black text-ink">Pipeline comercial</h2>
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <InfoCard label="Origem" value={order.origin ?? "INTERNO"} />
        <InfoCard label="Estimado" value={formatCurrency(order.estimatedPrice ?? order.customerPrice)} />
        <InfoCard label="Aprovado" value={formatCurrency(order.approvedPrice ?? order.customerPrice)} />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {(pipelineActions[order.status] ?? []).map((action) => <button key={action.status} className="btn btn-secondary" disabled={busy === action.status} onClick={() => runAction(action.status, () => api(`/orders/${id}/status`, { method: "PATCH", body: JSON.stringify({ status: action.status }) }))}>{action.icon === "check" ? <CheckCircle2 size={16} /> : action.icon === "x" ? <XCircle size={16} /> : <Send size={16} />}{action.label}</button>)}
        {["APROVADO", "AGUARDANDO_AGENDAMENTO"].includes(order.status) && <button className="btn btn-secondary" disabled={busy === "schedule-link"} onClick={() => runAction("schedule-link", async () => { const result = await api<{ url: string }>(`/orders/${id}/generate-schedule-link`, { method: "POST" }); await window.navigator.clipboard?.writeText(result.url); })}><Link2 size={16} />Gerar link de agenda</button>}
      </div>
    </div>
  );
}

function Distribution({ order, distribution }: { order: OrderDetail; distribution?: OrderDetail["distributions"][number] }) {
  return <div className="panel"><h2 className="text-lg font-black text-ink">Diarista e distribuição</h2><div className="mt-4 grid gap-3 md:grid-cols-2"><InfoCard label="Diarista confirmada" value={order.worker?.name ?? "Ainda sem aceite"} /><InfoCard label="Distribuição" value={distribution?.mode ?? "Não publicada"} detail={distribution?.workerGroup?.name ?? distribution?.worker?.name ?? ""} /></div></div>;
}

function Finance({ order, busy, runAction, id }: { order: OrderDetail; busy: string; runAction: (key: string, action: () => Promise<unknown>) => Promise<void>; id: string }) {
  return <div className="panel"><h2 className="flex items-center gap-2 text-lg font-black text-ink"><DollarSign size={18} />Financeiro</h2><div className="mt-4 grid gap-3 md:grid-cols-4"><InfoCard label="Cobrado" value={formatCurrency(order.customerPrice)} /><InfoCard label="Sinal" value={formatCurrency(order.depositAmount ?? 0)} /><InfoCard label="Pagamento" value={order.paymentStatus ?? "PENDENTE"} /><InfoCard label="Repasse" value={order.repassePago ? "PAGO" : order.payoutStatus ?? "PENDENTE"} detail={order.repassePagoEm ? formatDateTime(order.repassePagoEm) : ""} /></div><div className="mt-4 flex flex-wrap gap-2">{order.paymentStatus !== "PAGO" && <button className="btn btn-secondary" disabled={busy === "customer-paid"} onClick={() => runAction("customer-paid", () => api(`/orders/${id}/customer-paid`, { method: "POST" }))}>Marcar cliente como pago</button>}{!order.repassePago && <button className="btn btn-secondary" disabled={busy === "payout-paid"} onClick={() => runAction("payout-paid", () => api(`/orders/${id}/payout-paid`, { method: "POST", body: JSON.stringify({ confirmAdminOverride: true }) }))}>Marcar repasse como pago</button>}</div></div>;
}

function History({ order }: { order: OrderDetail }) {
  return <div className="panel"><h2 className="mb-4 text-lg font-black text-ink">Aceites e histórico</h2><div className="grid gap-3 md:grid-cols-2"><div><h3 className="mb-2 text-sm font-black uppercase text-stone-500">Aplicações</h3>{order.applications.length === 0 ? <EmptyState label="Nenhum aceite registrado." /> : order.applications.map((item) => <div className="mb-2 rounded-md border border-stone-100 p-3" key={item.id}><div className="flex items-center justify-between gap-2"><strong>{item.worker.name}</strong><StatusBadge status={item.status} /></div><div className="text-xs text-stone-500">{item.respondedAt ? formatDateTime(item.respondedAt) : "Sem resposta"}</div></div>)}</div><div><h3 className="mb-2 text-sm font-black uppercase text-stone-500">Auditoria</h3>{order.auditLogs.length === 0 ? <EmptyState label="Sem eventos." /> : order.auditLogs.map((log) => <div className="mb-2 rounded-md border border-stone-100 p-3 text-sm" key={log.id}><strong>{log.action}</strong><div className="text-xs text-stone-500">{log.user?.name ?? "Sistema"} - {formatDateTime(log.createdAt)}</div></div>)}</div></div></div>;
}

function Photos({ order }: { order: OrderDetail }) {
  return <div className="panel"><h2 className="mb-4 flex items-center gap-2 text-lg font-black text-ink"><Camera size={18} />Fotos e anexos</h2>{order.photos.length === 0 ? <EmptyState label="Nenhuma foto registrada." /> : <div className="grid gap-3 md:grid-cols-2">{order.photos.map((photo) => <div className="rounded-md border border-stone-100 p-3" key={photo.id}><StatusBadge status={photo.type} /><a className="mt-2 block text-sm font-bold text-moss underline" href={photo.fileUrl} target="_blank">{photo.fileUrl}</a><div className="text-xs text-stone-500">{photo.worker?.name ?? "Operação"} - {formatDateTime(photo.createdAt)}</div></div>)}</div>}</div>;
}

function InfoCard({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return <div className="rounded-md bg-stone-50 p-4"><div className="text-xs font-black uppercase text-stone-500">{label}</div><div className="mt-1 font-bold">{value}</div>{detail && <div className="text-sm text-stone-600">{detail}</div>}</div>;
}

function asField(value: unknown) {
  return value === undefined || value === null ? "" : String(value);
}

function toNumber(value: string) {
  return value === "" ? undefined : Number(value);
}
