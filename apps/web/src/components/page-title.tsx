export function PageTitle({ title, subtitle, action }: { title: string; subtitle: string; action?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-col justify-between gap-3 md:flex-row md:items-end">
      <div>
        <h1 className="text-2xl font-black tracking-tight text-ink">{title}</h1>
        <p className="mt-1 max-w-3xl text-sm text-stone-600">{subtitle}</p>
      </div>
      {action}
    </div>
  );
}
