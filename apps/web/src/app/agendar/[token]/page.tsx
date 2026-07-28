"use client";

import { useParams } from "next/navigation";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { CalendarCheck2, CheckCircle2, Loader2 } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import { ErrorState, LoadingState, formatDateTime } from "@/components/data-list";

type Slot = {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  capacity: number;
  usedCapacity: number;
  serviceRegion?: string;
};

export default function AgendarPage() {
  const params = useParams<{ token: string }>();
  const [slots, setSlots] = useState<Slot[]>([]);
  const [slotId, setSlotId] = useState("");
  const [depositAmount, setDepositAmount] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const availableSlots = useMemo(() => slots.filter((slot) => slot.usedCapacity < slot.capacity), [slots]);

  async function load() {
    setError("");
    setLoading(true);
    try {
      const data = await api<Slot[]>("/public/schedule-slots");
      setSlots(data);
      setSlotId(data.find((slot) => slot.usedCapacity < slot.capacity)?.id ?? "");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => void load(), []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSending(true);
    try {
      await api(`/public/schedule/${params.token}`, {
        method: "POST",
        body: JSON.stringify({ slotId, depositAmount: depositAmount ? Number(depositAmount) : undefined })
      });
      setSuccess(true);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="min-h-screen bg-stone-50 px-4 py-8 text-ink">
      <section className="mx-auto max-w-3xl">
        <div className="mb-6">
          <div className="mb-4 inline-flex items-center gap-2 rounded-md bg-mint px-3 py-2 text-sm font-black text-moss">
            <CalendarCheck2 size={16} />
            CleanOps Agenda
          </div>
          <h1 className="text-3xl font-black md:text-4xl">Escolha o horário do serviço</h1>
          <p className="mt-2 text-sm font-medium text-stone-600">Selecione um horário disponível para confirmar o agendamento.</p>
        </div>

        <form className="panel space-y-4" onSubmit={submit}>
          {loading ? <LoadingState label="Carregando horários..." /> : null}
          {error ? <ErrorState message={error} onRetry={load} /> : null}
          {success ? (
            <div className="rounded-md border border-emerald-200 bg-emerald-50 p-5 text-sm font-bold text-emerald-800">
              <CheckCircle2 className="mb-2" size={22} />
              Horário confirmado. Você receberá a confirmação pelo WhatsApp.
            </div>
          ) : null}
          {!loading && !error && !success ? (
            <>
              {availableSlots.length === 0 ? (
                <div className="rounded-md border border-amber-200 bg-amber-50 p-5 text-sm font-bold text-amber-900">
                  Não há horários disponíveis no momento. Fale com a equipe para liberar novos slots.
                </div>
              ) : (
                <div className="grid gap-3">
                  {availableSlots.map((slot) => (
                    <label
                      key={slot.id}
                      className={`flex cursor-pointer items-center justify-between gap-3 rounded-md border p-4 transition ${slotId === slot.id ? "border-moss bg-mint/40" : "border-stone-200 bg-white hover:border-stone-300"}`}
                    >
                      <span>
                        <strong className="block">{formatDateTime(slot.date).split(",")[0]} das {slot.startTime} às {slot.endTime}</strong>
                        <span className="text-xs text-stone-500">{slot.capacity - slot.usedCapacity} vaga(s) disponíveis {slot.serviceRegion ? `- ${slot.serviceRegion}` : ""}</span>
                      </span>
                      <input type="radio" name="slot" value={slot.id} checked={slotId === slot.id} onChange={(event) => setSlotId(event.target.value)} />
                    </label>
                  ))}
                </div>
              )}
              <label className="field-label block">Valor de sinal combinado
                <input className="input mt-1" type="number" min="0" value={depositAmount} onChange={(event) => setDepositAmount(event.target.value)} placeholder="Opcional" />
              </label>
              <button className="btn btn-primary w-full" disabled={sending || !slotId}>
                {sending && <Loader2 className="animate-spin" size={16} />}
                Confirmar agendamento
              </button>
            </>
          ) : null}
        </form>
      </section>
    </main>
  );
}
