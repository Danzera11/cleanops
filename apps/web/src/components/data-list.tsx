export function EmptyState({ label }: { label: string }) {
  return <div className="rounded-md border border-dashed border-stone-300 bg-stone-50 p-8 text-center text-sm font-medium text-stone-500">{label}</div>;
}

export function LoadingState({ label = "Carregando dados..." }: { label?: string }) {
  return <div className="rounded-md border border-stone-200 bg-white p-8 text-center text-sm font-bold text-stone-500">{label}</div>;
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-md border border-red-200 bg-red-50 p-5 text-sm text-red-700">
      <strong className="block text-red-800">Não foi possível carregar esta área.</strong>
      <span className="mt-1 block">{message}</span>
      {onRetry && <button className="btn btn-danger mt-4" onClick={onRetry}>Tentar novamente</button>}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const tones: Record<string, string> = {
    LEAD: "bg-stone-100 text-stone-700 ring-stone-200",
    ORCAMENTO_EM_ANALISE: "bg-zinc-100 text-zinc-700 ring-zinc-200",
    ORCAMENTO_ENVIADO: "bg-sky-50 text-sky-700 ring-sky-200",
    AGUARDANDO_APROVACAO_CLIENTE: "bg-orange-50 text-orange-800 ring-orange-200",
    APROVADO: "bg-indigo-50 text-indigo-700 ring-indigo-200",
    AGUARDANDO_AGENDAMENTO: "bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-200",
    AGUARDANDO_DIARISTA: "bg-amber-50 text-amber-800 ring-amber-200",
    PUBLICADO_PARA_DIARISTAS: "bg-lime-50 text-lime-800 ring-lime-200",
    DIARISTA_CONFIRMADA: "bg-cyan-50 text-cyan-700 ring-cyan-200",
    AGENDADO: "bg-blue-50 text-blue-700 ring-blue-200",
    EM_ANDAMENTO: "bg-violet-50 text-violet-700 ring-violet-200",
    FINALIZADO: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    CANCELADO: "bg-red-50 text-red-700 ring-red-200",
    RECUSADO: "bg-rose-50 text-rose-700 ring-rose-200",
    ACTIVE: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    INACTIVE: "bg-stone-100 text-stone-700 ring-stone-200",
    BLOCKED: "bg-red-50 text-red-700 ring-red-200",
    QUEUED: "bg-amber-50 text-amber-800 ring-amber-200",
    SENT: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    FAILED: "bg-red-50 text-red-700 ring-red-200",
    MOCKED: "bg-stone-100 text-stone-700 ring-stone-200"
  };
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-black ring-1 ${tones[status] ?? "bg-sky-50 text-sky-700 ring-sky-200"}`}>{status}</span>;
}

export function formatCurrency(value: string | number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(value));
}

export function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
}
