"use client";

import { useQueryClient } from "@tanstack/react-query";
import { ChevronRight, GitBranch, LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ThemeToggle } from "@/components/theme-toggle";
import { codigoParaRuta, NAV_ITEMS, type NavItem } from "@/config/permissions.config";
import { useLogout } from "@/hooks/use-logout";
import { useNoLeidas } from "@/hooks/use-no-leidas";
import { usePermissions } from "@/hooks/use-permissions";
import { useSession } from "@/hooks/use-session";
import { clearAuthToken } from "@/utilities/auth-token.utility";
import { cn } from "@/utilities/tailwind.utility";

function getInitials(nombreCompleto: string | undefined): string {
  if (!nombreCompleto) return "?";

  const initials = nombreCompleto
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("");

  return initials ? initials.toUpperCase() : "?";
}

/** A section stays marked on the pages under it; the Dashboard, at the root, only on its own. */
function isActive(href: string, pathname: string): boolean {
  return pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
}

export function Logo() {
  return (
    <>
      <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary">
        <GitBranch className="h-4 w-4 text-primary-foreground" />
      </div>
      <span className="text-sm font-semibold tracking-tight text-sidebar-foreground">JobBranch</span>
    </>
  );
}

export function UnreadBadge({ count, className }: { count: number; className?: string }) {
  return (
    <span className={cn("rounded-full bg-primary px-1.5 text-[10px] font-semibold text-primary-foreground", className)}>
      {count > 99 ? "99+" : count} <span className="sr-only">sin leer</span>
    </span>
  );
}

interface SidebarLinkProps {
  item: NavItem;
  active: boolean;
  /** Unread notifications; 0 shows no badge. */
  badge: number;
  onNavigate?: () => void;
}

function SidebarLink({ item: { href, icon: Icon, label }, active, badge, onNavigate }: SidebarLinkProps) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      className={cn(
        "group flex items-center gap-2.5 rounded-md px-2 py-2 text-sm transition-colors",
        active ? "bg-sidebar-accent font-medium text-sidebar-foreground" : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground",
      )}
    >
      <Icon className={cn("h-4 w-4 shrink-0", active ? "text-primary" : "group-hover:text-primary")} />
      {label} {badge > 0 && <UnreadBadge count={badge} className="ml-auto" />}
      {active && badge === 0 && <ChevronRight className="ml-auto h-3 w-3 text-muted-foreground" />}
    </Link>
  );
}

/** The menu itself, in whichever container holds it: the fixed column or the drawer of a phone. */
export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, isPending } = useSession();
  const { can } = usePermissions();
  const logout = useLogout();
  const noLeidas = useNoLeidas(can("notificacion.countUnread"));

  const visibleItems = isPending
    ? []
    : NAV_ITEMS.filter(({ href }) => {
        const codigo = codigoParaRuta(href);

        return codigo !== undefined && can(codigo);
      });

  const mainItems = visibleItems.filter(({ footer }) => !footer);
  const footerItems = visibleItems.filter(({ footer }) => footer);

  const renderItem = (item: NavItem) => (
    <li key={item.href}>
      <SidebarLink item={item} active={isActive(item.href, pathname)} badge={item.href === "/notificaciones" ? noLeidas : 0} onNavigate={onNavigate} />
    </li>
  );

  const handleLogout = async () => {
    // The token may already be dead (a 401 result): the local sign-out below runs either way.
    await logout.mutateAsync();
    clearAuthToken();
    // Everything cached belongs to whoever just left, not to the next one to sign in here.
    queryClient.clear();
    onNavigate?.();
    router.push("/signin");
  };

  return (
    <>
      <div className="flex h-14 shrink-0 items-center gap-2.5 border-b border-sidebar-border px-4">
        <Logo />
        <span className="ml-auto rounded border border-border px-1 font-mono text-[10px] text-muted-foreground">beta</span>
        <ThemeToggle />
      </div>

      <nav className="flex-1 overflow-y-auto px-2 py-3">
        <p className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Principal</p>
        <ul className="space-y-0.5">{mainItems.map(renderItem)}</ul>
      </nav>

      {footerItems.length > 0 && <ul className="px-2 pb-2">{footerItems.map(renderItem)}</ul>}

      <div className="border-t border-sidebar-border px-2 py-3">
        <div className="px-2">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/20 text-[10px] font-semibold text-primary">{getInitials(user?.nombreCompleto)}</div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-sidebar-foreground">{isPending ? "Cargando…" : (user?.nombreCompleto ?? "Invitado")}</p>
              <p className="truncate text-[10px] text-muted-foreground">{isPending ? "" : (user?.email ?? "")}</p>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          disabled={logout.isPending}
          className="group mt-2 flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-left text-sm text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
        >
          <LogOut className="h-4 w-4 group-hover:text-destructive" />
          Cerrar sesión
        </button>
      </div>
    </>
  );
}
