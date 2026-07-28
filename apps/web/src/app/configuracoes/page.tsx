"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, Send } from "lucide-react";
import { PageTitle } from "@/components/page-title";
import { api, getErrorMessage } from "@/lib/api";
import { ErrorState, LoadingState, StatusBadge } from "@/components/data-list";

type WhatsappConfig = {
  provider: "mock" | "evolution";
  evolutionApiUrl: string;
  evolutionInstance: string;
  defaultCountryCode: string;
};

type ScheduleSlot = { id: string; date: string; startTime: string; endTime: string; capacity: number; usedCapacity: number; serviceRegion?: string; active: boolean };

export default function SettingsPage() {
  const [config, setConfig] = useState<WhatsappConfig | null>(null);
  const [slots, setSlots] = useState<ScheduleSlot[]>([]);
  const [slotForm, setSlotForm] = useState({ date: "", startTime: "08:00", endTime: "12:00", capacity: "1", serviceRegion: "Uberlandia" });
  const [phone, setPhone] = useState("5534999999999");
  const [message, setMessage] = useState("Teste de integração CleanOps");
  const [feedback, setFeedback] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError("");
      try {
        const [loadedConfig, loadedSlots] = await Promise.all([
          api<WhatsappConfig>("/whatsapp/config"),
          api<ScheduleSlot[]>("/orders/schedule-slots/list")
        ]);
        setConfig(loadedConfig);
        setSlots(loadedSlots);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFeedback("");
    try {
      await api("/whatsapp/test", {
        method: "POST",
        body: JSON.stringify({ phone, message })
      });
      setFeedback("Mensagem de teste enfileirada. Confira o resultado em WhatsApp Logs.");
    } catch (error) {
      setFeedback(getErrorMessage(error));
    }
  }

  async function createSlot(event: FormEvent) {
    event.preventDefault();
    setFeedback("");
    try {
      await api("/orders/schedule-slots", {
        method: "POST",
        body: JSON.stringify({ ...slotForm, capacity: Number(slotForm.capacity) })
      });
      const loadedSlots = await api<ScheduleSlot[]>("/orders/schedule-slots/list");
      setSlots(loadedSlots);
      setFeedback("Horário de agenda criado.");
    } catch (error) {
      setFeedback(getErrorMessage(error));
    }
  }

  return (
    <>
      <PageTitle title="Configurações" subtitle="Base para parâmetros operacionais, provedor WhatsApp e deploy." />
      {loading && <LoadingState label="Carregando configurações..." />}
      {error && <div className="mb-5"><ErrorState message={error} /></div>}
      <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
        <div className="space-y-5">
          <section className="panel">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-ink">WhatsApp</h2>
                <p className="mt-1 text-sm text-stone-600">Configuração lida do ambiente da API. O mock continua como fallback seguro.</p>
              </div>
              {config && <StatusBadge status={config.provider === "mock" ? "MOCKED" : "SENT"} />}
            </div>
            <dl className="mt-5 grid gap-3 md:grid-cols-2">
              <div className="rounded-md bg-stone-50 p-4">
                <dt className="text-xs font-black uppercase text-stone-500">Provider atual</dt>
                <dd className="mt-1 font-bold text-ink">{config?.provider ?? "carregando"}</dd>
              </div>
              <div className="rounded-md bg-stone-50 p-4">
                <dt className="text-xs font-black uppercase text-stone-500">Status</dt>
                <dd className="mt-1 font-bold text-ink">{config?.provider === "evolution" ? "Evolution API" : "Mock local"}</dd>
              </div>
              <div className="rounded-md bg-stone-50 p-4">
                <dt className="text-xs font-black uppercase text-stone-500">URL Evolution</dt>
                <dd className="mt-1 break-all font-bold text-ink">{config?.evolutionApiUrl ?? "-"}</dd>
              </div>
              <div className="rounded-md bg-stone-50 p-4">
                <dt className="text-xs font-black uppercase text-stone-500">Instância</dt>
                <dd className="mt-1 font-bold text-ink">{config?.evolutionInstance ?? "-"}</dd>
              </div>
            </dl>
          </section>

          <section className="panel">
            <h2 className="text-lg font-black text-ink">Agenda</h2>
            <Link className="btn btn-primary mt-4" href="/configuracoes/agenda"><CalendarDays size={16} />Abrir parametrização completa</Link>
            <form className="mt-4 grid gap-3 md:grid-cols-5" onSubmit={createSlot}>
              <input className="field" type="date" required value={slotForm.date} onChange={(event) => setSlotForm({ ...slotForm, date: event.target.value })} />
              <input className="field" type="time" required value={slotForm.startTime} onChange={(event) => setSlotForm({ ...slotForm, startTime: event.target.value })} />
              <input className="field" type="time" required value={slotForm.endTime} onChange={(event) => setSlotForm({ ...slotForm, endTime: event.target.value })} />
              <input className="field" type="number" min="1" required value={slotForm.capacity} onChange={(event) => setSlotForm({ ...slotForm, capacity: event.target.value })} />
              <button className="btn btn-secondary">Criar horário</button>
            </form>
            <input className="field mt-3" placeholder="Região/cidade" value={slotForm.serviceRegion} onChange={(event) => setSlotForm({ ...slotForm, serviceRegion: event.target.value })} />
            <div className="mt-4 grid gap-2">
              {slots.slice(0, 8).map((slot) => (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-stone-100 p-3 text-sm" key={slot.id}>
                  <strong>{new Date(slot.date).toLocaleDateString("pt-BR")} {slot.startTime}-{slot.endTime}</strong>
                  <span className="text-stone-500">{slot.usedCapacity}/{slot.capacity} usado(s) {slot.serviceRegion ? `- ${slot.serviceRegion}` : ""}</span>
                </div>
              ))}
            </div>
          </section>
        </div>

        <form onSubmit={submit} className="panel h-fit">
          <h2 className="text-lg font-black text-ink">Enviar mensagem de teste</h2>
          <label className="mt-4 grid gap-1 text-sm font-bold text-stone-700">
            Telefone
            <input className="field" value={phone} onChange={(event) => setPhone(event.target.value)} />
          </label>
          <label className="mt-4 grid gap-1 text-sm font-bold text-stone-700">
            Mensagem
            <textarea className="textarea" value={message} onChange={(event) => setMessage(event.target.value)} />
          </label>
          {feedback && <div className="mt-4 rounded-md bg-mint p-3 text-sm font-bold text-moss">{feedback}</div>}
          <button className="btn btn-primary mt-4 w-full">
            <Send size={16} />
            Enviar mensagem de teste
          </button>
        </form>
      </div>
    </>
  );
}
