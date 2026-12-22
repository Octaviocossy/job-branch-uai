"use client";

import { SidebarContent } from "@/components/sidebar-content";
import { useNotificacionesSocket } from "@/hooks/use-notificaciones-socket";
import { usePermissions } from "@/hooks/use-permissions";

/** The menu as a fixed column from `md` up. Below that it is only hidden, so it stays the one owner of the socket. */
export function Sidebar() {
  const { can } = usePermissions();
  useNotificacionesSocket(can("notificacion.countUnread"));

  return (
    <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col border-r border-sidebar-border bg-sidebar md:flex">
      <SidebarContent />
    </aside>
  );
}
