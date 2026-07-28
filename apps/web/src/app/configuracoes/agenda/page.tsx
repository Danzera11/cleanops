"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { ArrowLeft, CalendarPlus, RefreshCw, Save } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import { PageTitle } from "@/components/page-title";
import { ErrorState, LoadingState, StatusBadge } from "@/components/data-list";

type ServiceType = { id: string; name: string };
type Config = { id: string; name: string; active: boolean; weekdays: number[]; periodName: string; startTime: string; endTime: string; capacity: number; city?: string; neighborhood?: string; serviceTypeId?: string; serviceType?: { name: string } };

const weekdays = [
  { value: 1, label: "Seg" },
  { value: 2, label: "Ter" },
  { value: 3, label: "Qua" },
  { value: 4, label: "Qui" },
  { value: 5, label: "Sex" },
  { value: 6, label: "Sáb" },
  { value: 0, label: "Dom" }
];

const initialForm = { id: "", name: "", active: true, weekdays: [1, 2, 3, 4, 5], periodName: "MANHA", startTime: "08:00", endTime: "12:00", capacity: "2", city: "", neighborhood: "", serviceTypeId: "" };

export default function ScheduleSettingsPage() {
  const [configs, setConfigs] = useState<Config[]>([]);
  const [serviceTypes, setServiceTypes] = useState<ServiceType[]>([]);
  const [form, setForm] = useState(initialForm);
  const [range, setRange] = useState({ startDate: new Date().toISOString().slice(0, 10), endDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 21).toISOString().slice(0, 10) });
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setError("");
    setLoading(true);
    try {
      const [loadedConfigs, loadedTypes] = await Promise.all([
        api<Config[]>("/orders/schedule-configs"),
        api<ServiceType[]>("/service-types")
      ]);
      setConfigs(loadedConfigs);
      setServiceTypes(loadedTypes);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => void load(), []);

  function toggleWeekday(day: number) {
    setForm((current) => ({
      ...current,
      weekdays: current.weekdays.includes(day) ? current.weekdays.filter((item) => item !== day) : [...current.weekdays, day]
    }));
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    const payload = {
      ...form,
      capacity: Number(form.capacity),
      city: form.city || undefined,
      neighborhood: form.neighborhood || undefined,
      serviceTypeId: form.serviceTypeId || undefined
    };
    try {
      if (form.id) await api(`/orders/schedule-configs/${form.id}`, { method: "PATCH", body: JSON.stringify(payload) });
      else await api("/orders/schedule-configs", { method: "POST", body: JSON.stringify(payload) });
      setForm(initialForm);
      setMessage("Configuração salva.");
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function generateSlots() {
    setMessage("");
    try {
      const result = await api<{ count: number }>("/orders/schedule-slots/generate", { method: "POST", body: JSON.stringify(range) });
      setMessage(`${result.count} slots gerados/atualizados.`);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function remove(id: string) {
    setMessage("");
    try {
      await api(`/orders/schedule-configs/${id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  return (
    <>
      <PageTitle title="Configurações da agenda" subtitle="Períodos, capacidades, dias da semana e geração de slots operacionais." action={<Link className="btn btn-secondary" href="/configuracoes"><ArrowLeft size={16} />Voltar</Link>} />
      {error && <div className="mb-5"><ErrorState message={error} onRetry={load} /></div>}
      {message && <div className="mb-5 rounded-md bg-mint p-3 text-sm font-bold text-moss">{message}</div>}
      {loading && <LoadingState label="Carregando configurações..." />}
      {!loading && (
        <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
          <section className="panel">
            <h2 className="text-lg font-black text-ink">Períodos configurados</h2>
            <div className="mt-4 grid gap-3">
              {configs.map((config) => (
                <div className="rounded-md border border-stone-100 p-4" key={config.id}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <strong>{config.name}</strong>
                      <div className="text-sm text-stone-500">{config.periodName} {config.startTime}-{config.endTime} capacidade {config.capacity}</div>
                      <div className="text-xs text-stone-500">{config.serviceType?.name ?? "Todos os serviços"} {config.city ? `- ${config.city}` : ""} {config.neighborhood ? `/ ${config.neighborhood}` : ""}</div>
                    </div>
                    <StatusBadge status={config.active ? "ACTIVE" : "INACTIVE"} />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button className="btn btn-secondary" onClick={() => setForm({ id: config.id, name: config.name, active: config.active, weekdays: config.weekdays ?? [], periodName: config.periodName, startTime: config.startTime, endTime: config.endTime, capacity: String(config.capacity), city: config.city ?? "", neighborhood: config.neighborhood ?? "", serviceTypeId: config.serviceTypeId ?? "" })}>Editar</button>
                    <button className="btn btn-danger" onClick={() => remove(config.id)}>Excluir</button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <aside className="space-y-5">
            <form className="panel" onSubmit={save}>
              <h2 className="text-lg font-black text-ink">{form.id ? "Editar período" : "Novo período"}</h2>
              <label className="field-label mt-4">Nome<input className="field" required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <label className="field-label">Período<input className="field" required value={form.periodName} onChange={(event) => setForm({ ...form, periodName: event.target.value.toUpperCase() })} /></label>
                <label className="field-label">Capacidade<input className="field" required min="1" type="number" value={form.capacity} onChange={(event) => setForm({ ...form, capacity: event.target.value })} /></label>
                <label className="field-label">Início<input className="field" required type="time" value={form.startTime} onChange={(event) => setForm({ ...form, startTime: event.target.value })} /></label>
                <label className="field-label">Fim<input className="field" required type="time" value={form.endTime} onChange={(event) => setForm({ ...form, endTime: event.target.value })} /></label>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {weekdays.map((day) => <button type="button" className={`rounded-md px-3 py-2 text-xs font-black ring-1 ${form.weekdays.includes(day.value) ? "bg-ink text-white ring-ink" : "bg-white text-stone-600 ring-stone-200"}`} onClick={() => toggleWeekday(day.value)} key={day.value}>{day.label}</button>)}
              </div>
              <label className="field-label mt-4">Tipo de serviço
                <select className="field" value={form.serviceTypeId} onChange={(event) => setForm({ ...form, serviceTypeId: event.target.value })}>
                  <option value="">Todos</option>
                  {serviceTypes.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}
                </select>
              </label>
              <label className="field-label mt-4">Cidade<input className="field" value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} /></label>
              <label className="field-label mt-4">Bairro<input className="field" value={form.neighborhood} onChange={(event) => setForm({ ...form, neighborhood: event.target.value })} /></label>
              <label className="mt-4 flex items-center gap-2 text-sm font-bold"><input type="checkbox" checked={form.active} onChange={(event) => setForm({ ...form, active: event.target.checked })} />Ativo</label>
              <button className="btn btn-primary mt-5 w-full"><Save size={16} />Salvar</button>
            </form>

            <section className="panel">
              <h2 className="text-lg font-black text-ink">Gerar slots</h2>
              <div className="mt-4 grid gap-3">
                <input className="field" type="date" value={range.startDate} onChange={(event) => setRange({ ...range, startDate: event.target.value })} />
                <input className="field" type="date" value={range.endDate} onChange={(event) => setRange({ ...range, endDate: event.target.value })} />
                <button className="btn btn-secondary" onClick={generateSlots}><CalendarPlus size={16} />Gerar slots</button>
                <button className="btn btn-secondary" onClick={load}><RefreshCw size={16} />Atualizar</button>
              </div>
            </section>
          </aside>
        </div>
      )}
    </>
  );
}
