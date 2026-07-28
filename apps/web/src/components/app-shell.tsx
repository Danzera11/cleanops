"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { CalendarDays, ClipboardList, Home, LogOut, Menu, MessageSquare, Settings, Sparkles, Users, UserRoundCheck, X } from "lucide-react";
import { clsx } from "clsx";
import { SessionUser, getToken, getUser, logout } from "@/lib/api";

type NavItem = { href: string; label: string; icon: typeof Home; roles: SessionUser["role"][] };

const nav: NavItem[] = [
  { href: "/", label: "Dashboard", icon: Home, roles: ["ADMIN", "OPERATOR"] },
  { href: "/ordens", label: "Ordens de Serviço", icon: ClipboardList, roles: ["ADMIN", "OPERATOR"] },
  { href: "/clientes", label: "Clientes", icon: Users, roles: ["ADMIN", "OPERATOR"] },
  { href: "/diaristas", label: "Diaristas", icon: UserRoundCheck, roles: ["ADMIN", "OPERATOR"] },
  { href: "/tipos-servico", label: "Tipos de serviço", icon: Sparkles, roles: ["ADMIN", "OPERATOR"] },
  { href: "/agenda", label: "Agenda", icon: CalendarDays, roles: ["ADMIN", "OPERATOR"] },
  { href: "/whatsapp", label: "WhatsApp Logs", icon: MessageSquare, roles: ["ADMIN", "OPERATOR"] },
  { href: "/configuracoes", label: "Configurações", icon: Settings, roles: ["ADMIN", "OPERATOR"] },
  { href: "/portal-diarista", label: "Portal da Diarista", icon: UserRoundCheck, roles: ["WORKER"] }
];

const workerAllowedRoutes = ["/portal-diarista", "/servicos-disponiveis"];
const managementAllowedRoutes = ["/", "/ordens", "/clientes", "/diaristas", "/agenda", "/whatsapp", "/configuracoes", "/tipos-servico"];

function isPublicRoute(pathname: string) {
  return pathname === "/login" || pathname === "/solicitar-orcamento" || pathname.startsWith("/agendar/");
}

function Sidebar({ pathname, user, onNavigate }: { pathname: string; user: SessionUser | null; onNavigate?: () => void }) {
  const visibleNav = nav.filter((item) => item.roles.includes(user?.role ?? "ADMIN"));
  return (
    <div className="flex h-full flex-col">
      <div className="mb-7 rounded-lg bg-ink p-4 text-white">
        <div className="text-xl font-black">CleanOps</div>
        <div className="mt-1 text-xs font-medium text-white/70">Gestão operacional de limpeza</div>
      </div>
      <nav className="flex-1 space-y-1">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={clsx(
                "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-bold transition",
                active ? "bg-mint text-moss" : "text-stone-600 hover:bg-stone-50 hover:text-ink"
              )}
            >
              <Icon size={18} />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="rounded-md border border-stone-200 bg-stone-50 p-3 text-xs text-stone-600">
        <strong className="block text-ink">MVP Demo</strong>
        OS, aceite seguro, agenda e logs assíncronos.
      </div>
    </div>
  );
}

function isAllowed(pathname: string, user: SessionUser | null) {
  if (!user) return false;
  if (user.role === "WORKER") return workerAllowedRoutes.some((route) => pathname === route || pathname.startsWith(`${route}/`));
  return managementAllowedRoutes.some((route) => pathname === route || (route !== "/" && pathname.startsWith(`${route}/`)));
}

function targetFor(user: SessionUser | null) {
  return user?.role === "WORKER" ? "/portal-diarista" : "/";
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    try {
      if (isPublicRoute(pathname)) {
        setReady(true);
        return;
      }
      const currentUser = getUser();
      setUser(currentUser);
      if (!getToken() || !currentUser) {
        router.replace("/login");
        return;
      }
      if (!isAllowed(pathname, currentUser)) router.replace(targetFor(currentUser));
    } finally {
      setReady(true);
    }
  }, [pathname, router]);

  const pageLabel = useMemo(() => nav.find((item) => pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href)))?.label ?? "CleanOps", [pathname]);

  if (isPublicRoute(pathname)) return <>{children}</>;

  if (!ready) {
    return <div className="flex min-h-screen items-center justify-center text-sm font-bold text-stone-500">Carregando operação...</div>;
  }

  return (
    <div className="min-h-screen text-ink">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 border-r border-stone-200 bg-white/95 p-4 shadow-sm backdrop-blur lg:block">
        <Sidebar pathname={pathname} user={user} />
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button className="absolute inset-0 bg-ink/30" aria-label="Fechar menu" onClick={() => setMobileOpen(false)} />
          <aside className="relative h-full w-80 max-w-[86vw] bg-white p-4 shadow-xl">
            <button className="btn btn-secondary mb-4 w-full" onClick={() => setMobileOpen(false)}>
              <X size={16} />
              Fechar menu
            </button>
            <Sidebar pathname={pathname} user={user} onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}
      <main className="lg:pl-72">
        <header className="sticky top-0 z-20 border-b border-stone-200 bg-white/90 px-4 py-3 backdrop-blur lg:px-8">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button className="btn btn-secondary px-3 lg:hidden" aria-label="Abrir menu" onClick={() => setMobileOpen(true)}>
                <Menu size={18} />
              </button>
              <div>
                <div className="text-sm font-black text-ink">{pageLabel}</div>
                <div className="text-xs font-medium text-stone-500">Operação em localhost</div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="hidden text-right sm:block">
                <div className="text-sm font-bold text-ink">{user?.name ?? "Sessão local"}</div>
                <div className="text-xs text-stone-500">{user?.role ?? "Faça login para operar"}</div>
              </div>
              <button className="btn btn-secondary" onClick={logout}>
                <LogOut size={16} />
                Sair
              </button>
            </div>
          </div>
        </header>
        <div className="mx-auto max-w-7xl px-4 py-6 lg:px-8">{children}</div>
      </main>
    </div>
  );
}
