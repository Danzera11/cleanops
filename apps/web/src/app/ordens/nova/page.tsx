"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Send } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import { PageTitle } from "@/components/page-title";
import { ErrorState, LoadingState } from "@/components/data-list";

type Client = { id: string; name: string; addresses: Array<{ id: string; street: string; number: string; district: string; city: string }> };
type ServiceType = { id: string; name: string };
const statuses = [
  "LEAD",
  "ORCAMENTO_EM_ANALISE",
  "ORCAMENTO_ENVIADO",
  "AGUARDANDO_APROVACAO_CLIENTE",
  "APROVADO",
  "AGUARDANDO_AGENDAMENTO",
  "AGENDADO",
  "AGUARDANDO_DIARISTA"
];

export default function NewOrderPage() {
  const router = useRouter();
  const [clients, setClients] = useState<Client[]>([]);
  const [serviceTypes, setServiceTypes] = useState<ServiceType[]>([]);
  const [form, setForm] = useState({ clientId: "", addressId: "", serviceTypeId: "", scheduledAt: "", customerPrice: "0", workerPrice: "0", notes: "", status: "APROVADO" });
  const [publishNow, setPublishNow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadOptions() {
      setLoading(true);
      setError("");
      try {
        const [loadedClients, loadedServiceTypes] = await Promise.all([
          api<Client[]>("/clients"),
          api<ServiceType[]>("/service-types")
        ]);
        setClients(loadedClients);
        setServiceTypes(loadedServiceTypes);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    }
    void loadOptions();
  }, []);

  const selectedClient = clients.find((client) => client.id === form.clientId);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const order = await api<{ id: string }>("/orders", {
        method: "POST",
        body: JSON.stringify({ ...form, customerPrice: Number(form.customerPrice), workerPrice: Number(form.workerPrice), scheduledAt: new Date(form.scheduledAt).toISOString() })
      });
      if (publishNow) await api(`/orders/${order.id}/publish`, { method: "PATCH", body: JSON.stringify({ mode: "TODAS" }) });
      router.push("/ordens");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageTitle title="Nova ordem de serviço" subtitle="Cadastre a OS com cliente, agenda, valores e publique para diaristas se já estiver pronta para aceite." />
      {error && <div className="mb-5"><ErrorState message={error} /></div>}
      {loading && <LoadingState label="Carregando clientes e serviços..." />}
      {!loading && clients.length === 0 && <div className="mb-5"><ErrorState message="Cadastre ao menos um cliente com endereço antes de criar uma OS." /></div>}
      {!loading && serviceTypes.length === 0 && <div className="mb-5"><ErrorState message="Cadastre ao menos um tipo de serviço antes de criar uma OS." /></div>}
      <form onSubmit={submit} className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="panel grid gap-4 md:grid-cols-2">
          <label className="grid gap-1 text-sm font-bold text-stone-700">
            Cliente
            <select className="field" required value={form.clientId} onChange={(e) => setForm({ ...form, clientId: e.target.value, addressId: "" })}>
              <option value="">Selecione</option>
              {clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-bold text-stone-700">
            Endereço
            <select className="field" required value={form.addressId} onChange={(e) => setForm({ ...form, addressId: e.target.value })}>
              <option value="">Selecione</option>
              {selectedClient?.addresses.map((address) => <option key={address.id} value={address.id}>{address.street}, {address.number} - {address.district}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-bold text-stone-700">
            Tipo de serviço
            <select className="field" required value={form.serviceTypeId} onChange={(e) => setForm({ ...form, serviceTypeId: e.target.value })}>
              <option value="">Selecione</option>
              {serviceTypes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-bold text-stone-700">
            Data e hora
            <input className="field" required type="datetime-local" value={form.scheduledAt} onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })} />
          </label>
          <label className="grid gap-1 text-sm font-bold text-stone-700">
            Valor cobrado
            <input className="field" required min="0" step="0.01" type="number" value={form.customerPrice} onChange={(e) => setForm({ ...form, customerPrice: e.target.value })} />
          </label>
          <label className="grid gap-1 text-sm font-bold text-stone-700">
            Valor repasse
            <input className="field" required min="0" step="0.01" type="number" value={form.workerPrice} onChange={(e) => setForm({ ...form, workerPrice: e.target.value })} />
          </label>
          <label className="grid gap-1 text-sm font-bold text-stone-700 md:col-span-2">
            Observações
            <textarea className="textarea" placeholder="Instruções, materiais, restrições do local..." value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </label>
        </div>
        <aside className="panel h-fit">
          <h2 className="text-lg font-black text-ink">Publicação</h2>
          <label className="mt-4 grid gap-1 text-sm font-bold text-stone-700">
            Status inicial
            <select className="field" value={form.status} onChange={(e) => {
              setForm({ ...form, status: e.target.value });
              if (!["AGENDADO", "AGUARDANDO_DIARISTA"].includes(e.target.value)) setPublishNow(false);
            }}>
              {statuses.map((status) => <option key={status} value={status}>{status}</option>)}
            </select>
          </label>
          <label className="mt-4 flex items-start gap-3 rounded-md border border-stone-200 bg-stone-50 p-3 text-sm font-semibold text-stone-700">
            <input className="mt-1" type="checkbox" checked={publishNow} disabled={!["AGENDADO", "AGUARDANDO_DIARISTA"].includes(form.status)} onChange={(e) => setPublishNow(e.target.checked)} />
            Publicar agora para diaristas elegíveis e enfileirar WhatsApp.
          </label>
          {!["AGENDADO", "AGUARDANDO_DIARISTA"].includes(form.status) && <p className="mt-2 text-xs font-medium text-stone-500">Para publicar no cadastro, use status AGENDADO ou AGUARDANDO_DIARISTA.</p>}
          <button className="btn btn-primary mt-5 w-full" disabled={saving}>
            <Send size={16} />
            {saving ? "Salvando..." : "Criar ordem"}
          </button>
        </aside>
      </form>
    </>
  );
}
