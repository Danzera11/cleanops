"use client";

import { FormEvent, useEffect, useState } from "react";
import { CalendarDays, CheckCircle2, MapPin, PlayCircle } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import { PageTitle } from "@/components/page-title";
import { EmptyState, ErrorState, LoadingState, StatusBadge, formatCurrency, formatDateTime } from "@/components/data-list";

type Order = { id: string; status: string; scheduledAt: string; notes?: string; serviceType: { name: string }; client: { name: string }; address: { street: string; number: string; district: string; city: string }; worker?: { id: string; name: string }; photos: Array<{ id: string; type: string; fileUrl: string }> };
type AvailableOrder = { id: string; scheduledAt: string; workerPrice: string; serviceType: { name: string }; address: { district: string; city: string; state: string } };

export default function WorkerPortalPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [available, setAvailable] = useState<AvailableOrder[]>([]);
  const [photoType, setPhotoType] = useState("ANTES");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [myOrders, availableOrders] = await Promise.all([
        api<Order[]>("/orders/my"),
        api<AvailableOrder[]>("/orders/available")
      ]);
      setOrders(myOrders);
      setAvailable(availableOrders);
    } catch (err) {
      setError(getErrorMessage(err));
      setOrders([]);
      setAvailable([]);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => void load(), []);

  async function action(path: string) {
    setMessage("");
    try {
      await api(path, { method: "POST" });
      await load();
    } catch (err) {
      setMessage(getErrorMessage(err));
    }
  }

  async function addPhoto(event: FormEvent, id: string) {
    event.preventDefault();
    const form = event.currentTarget as HTMLFormElement;
    const input = form.elements.namedItem("file") as HTMLInputElement | null;
    const file = input?.files?.[0];
    if (!file) {
      setMessage("Selecione uma foto para enviar.");
      return;
    }
    try {
      const data = new FormData();
      data.append("type", photoType);
      data.append("file", file);
      await api(`/orders/${id}/upload-photo`, { method: "POST", body: data });
      form.reset();
      await load();
    } catch (err) {
      setMessage(getErrorMessage(err));
    }
  }

  async function accept(id: string) {
    setMessage("");
    try {
      await api(`/orders/${id}/accept`, { method: "POST" });
      setMessage("Serviço aceito. O endereço completo foi liberado abaixo.");
      await load();
    } catch (err) {
      setMessage(getErrorMessage(err));
    }
  }

  return (
    <>
      <PageTitle title="Portal da diarista" subtitle="Aceite serviços em poucos cliques, veja detalhes liberados após aceite e registre a execução." />
      {message && <div className="mb-4 rounded-md bg-mint p-3 text-sm font-bold text-moss">{message}</div>}
      {error && <div className="mb-5"><ErrorState message={error} onRetry={load} /></div>}
      {loading && <LoadingState label="Carregando portal da diarista..." />}

      {!loading && !error && <section className="mb-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-black text-ink">Serviços disponíveis</h2>
          <span className="text-xs font-bold text-stone-500">Endereço completo oculto antes do aceite</span>
        </div>
        {available.length === 0 ? (
          <EmptyState label="Nenhum serviço disponível para aceite agora." />
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {available.map((order) => (
              <div className="panel" key={order.id}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-black text-ink">{order.serviceType.name}</div>
                    <div className="mt-1 flex items-center gap-1 text-sm text-stone-600"><CalendarDays size={15} />{formatDateTime(order.scheduledAt)}</div>
                    <div className="mt-1 flex items-center gap-1 text-sm text-stone-600"><MapPin size={15} />{order.address.district}/{order.address.city}</div>
                  </div>
                  <div className="rounded-md bg-mint px-3 py-2 text-right">
                    <div className="text-xs font-black uppercase text-moss">Repasse</div>
                    <div className="font-black text-ink">{formatCurrency(order.workerPrice)}</div>
                  </div>
                </div>
                <button className="btn btn-primary mt-5 w-full" onClick={() => accept(order.id)}><CheckCircle2 size={16} />Aceitar serviço</button>
              </div>
            ))}
          </div>
        )}
      </section>}

      {!loading && !error && <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-black text-ink">Meus serviços aceitos</h2>
          <span className="text-xs font-bold text-stone-500">Detalhes completos liberados</span>
        </div>
        {orders.length === 0 ? <EmptyState label="Você ainda não aceitou serviços." /> : <div className="grid gap-4">
        {orders.map((order) => (
          <div className="panel" key={order.id}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-bold">{order.serviceType.name} - {order.client.name}</div>
                <div className="text-sm text-stone-600">{formatDateTime(order.scheduledAt)}</div>
                <div className="mt-1 text-sm font-semibold text-ink">{order.address.street}, {order.address.number} - {order.address.district}/{order.address.city}</div>
              </div>
              <StatusBadge status={order.status} />
            </div>
            <p className="mt-3 text-sm text-stone-600">{order.notes}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button className="btn btn-secondary" onClick={() => action(`/orders/${order.id}/check-in`)}><PlayCircle size={16} />Check-in</button>
              <button className="btn btn-primary" onClick={() => action(`/orders/${order.id}/finish`)}><CheckCircle2 size={16} />Finalizar</button>
            </div>
            <form onSubmit={(event) => addPhoto(event, order.id)} className="mt-4 grid gap-2 md:grid-cols-[160px_1fr_160px]">
              <select className="field" value={photoType} onChange={(e) => setPhotoType(e.target.value)}>
                <option value="ANTES">Antes</option>
                <option value="DURANTE">Durante</option>
                <option value="DEPOIS">Depois</option>
                <option value="COMPROVANTE">Comprovante</option>
              </select>
              <input className="field" name="file" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" />
              <button className="btn btn-secondary">Enviar foto</button>
            </form>
            <div className="mt-3 flex flex-wrap gap-2">
              {order.photos.map((photo) => <span className="rounded-full bg-stone-100 px-3 py-1 text-xs font-bold" key={photo.id}>{photo.type}: {photo.fileUrl}</span>)}
            </div>
          </div>
        ))}
        </div>}
      </section>}
    </>
  );
}
