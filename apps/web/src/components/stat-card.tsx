import { LucideIcon } from "lucide-react";

export function StatCard({ label, value, icon: Icon, hint }: { label: string; value: string | number; icon: LucideIcon; hint?: string }) {
  return (
    <div className="panel">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-black uppercase text-stone-500">{label}</p>
          <div className="mt-2 text-3xl font-black text-ink">{value}</div>
        </div>
        <div className="rounded-md bg-mint p-2 text-moss">
          <Icon size={20} />
        </div>
      </div>
      {hint && <p className="mt-3 text-xs font-medium text-stone-500">{hint}</p>}
    </div>
  );
}
