"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Menu } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Logo, SidebarContent, UnreadBadge } from "@/components/sidebar-content";
import { codigoParaRuta } from "@/config/permissions.config";
import { useNoLeidas } from "@/hooks/use-no-leidas";
import { usePermissions } from "@/hooks/use-permissions";
import { cn } from "@/utilities/tailwind.utility";

/** Below `md`: a top bar whose button opens the menu over the page. */
export function MobileNav() {
  const [open, setOpen] = useState(false);
  const { can } = usePermissions();
  const noLeidas = useNoLeidas(can("notificacion.countUnread"));
  const codigo = codigoParaRuta("/notificaciones");
  const verAviso = noLeidas > 0 && codigo !== undefined && can(codigo);
  const close = () => setOpen(false);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <header className="flex h-14 shrink-0 items-center gap-2.5 border-b border-sidebar-border bg-sidebar px-4 md:hidden">
        <Logo />
        {verAviso && (
          <Link href="/notificaciones" className="ml-auto py-2 pl-2">
            <UnreadBadge count={noLeidas} />
          </Link>
        )}
        <DialogPrimitive.Trigger
          aria-label="Abrir menú"
          className={cn(
            "flex h-10 w-10 items-center justify-center rounded-md text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground",
            !verAviso && "ml-auto",
          )}
        >
          <Menu className="h-5 w-5" />
        </DialogPrimitive.Trigger>
      </header>
      {/* Not hidden from `md` up: a phone turned sideways while it is open would keep the page locked behind it. */}
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 left-0 z-50 flex w-64 max-w-[calc(100%-3rem)] flex-col border-r border-sidebar-border bg-sidebar shadow-lg"
        >
          <DialogPrimitive.Title className="sr-only">Menú</DialogPrimitive.Title>
          <SidebarContent onNavigate={close} />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
