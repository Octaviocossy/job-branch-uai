"use client";

import { AlertTriangle, Bell, Building2, CheckCircle2, ChevronRight, Clock, Copy, Linkedin, Mail, MessageSquare, Send, Settings2, User, Zap } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { completarPlantilla, PLANTILLAS_FOLLOWUP, type PlantillaFollowup } from "@/features/followup/followup-templates";
import { useFollowups } from "@/hooks/use-followups";
import { useMarkFollowupDone } from "@/hooks/use-mark-followup-done";
import { usePermissions } from "@/hooks/use-permissions";
import { useSession } from "@/hooks/use-session";
import { EResult, type FollowupItem, type FollowupUrgency } from "@/models";
import { cn } from "@/utilities/tailwind.utility";

const URGENCY_CONFIG: Record<FollowupUrgency, { label: string; color: string; bg: string; border: string; icon: typeof CheckCircle2 }> = {
  ok: { label: "Al día", color: "text-emerald-400", bg: "bg-emerald-400/10", border: "border-emerald-400/20", icon: CheckCircle2 },
  warn: { label: "Follow-up", color: "text-amber-400", bg: "bg-amber-400/10", border: "border-amber-400/20", icon: Clock },
  critical: { label: "Ghosting", color: "text-red-400", bg: "bg-red-400/10", border: "border-red-400/20", icon: AlertTriangle },
};

export function FollowupView() {
  const [selectedRamaId, setSelectedRamaId] = useState<string | null>(null);
  const followupsQuery = useFollowups();
  const markFollowupDone = useMarkFollowupDone();

  if (followupsQuery.isPending || !followupsQuery.data) {
    return <div className="p-6 text-sm text-muted-foreground">Cargando seguimientos…</div>;
  }

  const result = followupsQuery.data;

  if (result.type === EResult.ERROR) {
    return <div className="p-6 text-sm text-destructive">{result.value.getUserMessage()}</div>;
  }

  const { items, summary, thresholds } = result.value;
  const critical = items.filter((item) => item.urgency === "critical");
  const warn = items.filter((item) => item.urgency === "warn");
  const ok = items.filter((item) => item.urgency === "ok");
  // The API sends the longest wait first, which is where the writing starts.
  const selected = items.find((item) => item.ramaId === selectedRamaId) ?? items[0];
  const acciones = { selectedRamaId: selected?.ramaId, onWrite: setSelectedRamaId, onDone: (ramaId: string) => markFollowupDone.mutate(ramaId) };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Follow-up &amp; Anti-Ghosting</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">Gestiona el tiempo de respuesta de tus aplicaciones activas</p>
        </div>
        <div className="flex items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-sm text-muted-foreground">
          <Settings2 className="h-4 w-4" />
          <span>
            Alerta a los {thresholds.warn} días · crítico a los {thresholds.critical}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {(["critical", "warn", "ok"] as const).map((urgency) => {
          const config = URGENCY_CONFIG[urgency];
          return (
            <div key={urgency} className={cn("flex items-center gap-3 rounded-lg border p-4", config.border, config.bg)}>
              <config.icon className={cn("h-4 w-4", config.color)} />
              <div>
                <p className={cn("text-xl font-bold", config.color)}>{summary[urgency]}</p>
                <p className="text-xs text-muted-foreground">{config.label}</p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
        <div className={cn("space-y-4", selected ? "lg:col-span-3" : "lg:col-span-5")}>
          {critical.length > 0 && <FollowupSection title="Ghosting crítico" subtitle="Sin actividad prolongada" urgency="critical" items={critical} {...acciones} />}
          {warn.length > 0 && <FollowupSection title="Follow-up recomendado" subtitle="Requiere seguimiento" urgency="warn" items={warn} {...acciones} />}
          {ok.length > 0 && <FollowupSection title="Al día" subtitle="Actividad reciente" urgency="ok" items={ok} {...acciones} />}
          {items.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Bell className="mb-3 h-10 w-10 text-muted-foreground/40" />
              <p className="text-sm font-medium text-muted-foreground">No hay aplicaciones activas</p>
            </div>
          )}
        </div>

        {selected && (
          <div className="space-y-4 lg:col-span-2">
            <TemplatesPanel item={selected} />
          </div>
        )}
      </div>
    </div>
  );
}

/** The templates that go from whoever works on the branch to its contact, already filled in. */
function TemplatesPanel({ item }: { item: FollowupItem }) {
  const [templateId, setTemplateId] = useState<PlantillaFollowup["id"]>("seguimiento");
  const [copy, setCopy] = useState<{ body: string; done: boolean } | null>(null);
  const { user } = useSession();
  const { canDo } = usePermissions();

  const { contacto } = item;
  // Only an external branch can lack a contact, and there the Postulante writes to a recruiter they have no name for.
  const plantillas = PLANTILLAS_FOLLOWUP[contacto?.rol ?? "recruiter"];
  const plantilla = plantillas.find((candidate) => candidate.id === templateId) ?? plantillas[0];
  const datos = { nombre: contacto?.nombre ?? "equipo de selección", rol: item.role, empresa: item.company, firmante: user?.nombreCompleto ?? "" };
  const subject = completarPlantilla(plantilla.subject, datos);
  const body = completarPlantilla(plantilla.body, datos);

  const copyBody = async () => {
    try {
      await navigator.clipboard.writeText(body);
      setCopy({ body, done: true });
    } catch {
      setCopy({ body, done: false });
    }
  };
  // What was copied is no longer on screen once the template or the branch changes.
  const copyLabel = copy?.body !== body ? "Copiar texto" : copy.done ? "Texto copiado" : "No se pudo copiar";

  return (
    <div className="sticky top-6 rounded-lg border border-border bg-card p-5">
      <div className="mb-1 flex items-center gap-2">
        <Zap className="h-4 w-4 text-primary" />
        <h2 className="text-sm font-semibold text-foreground">Plantillas de Follow-up</h2>
      </div>
      <p className="mb-4 truncate text-xs text-muted-foreground">
        {contacto ? `Para ${contacto.nombre}` : "Sin contacto cargado"} · {item.company}
      </p>
      <div className="mb-4 space-y-2">
        {plantillas.map((candidate) => (
          <button
            key={candidate.id}
            type="button"
            aria-pressed={plantilla.id === candidate.id}
            onClick={() => setTemplateId(candidate.id)}
            className={cn(
              "w-full rounded-md border px-3 py-2.5 text-left text-sm transition-colors",
              plantilla.id === candidate.id ? "border-primary/50 bg-primary/10 text-foreground" : "border-border text-muted-foreground hover:bg-secondary hover:text-foreground",
            )}
          >
            {candidate.label}
          </button>
        ))}
      </div>
      {/* `output`, because a label can only name a form element. */}
      <div className="space-y-3">
        <div>
          <label className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground" htmlFor="followup-template-subject">
            Asunto
          </label>
          <output id="followup-template-subject" className="mt-1 block rounded-md border border-border bg-secondary px-3 py-2 font-mono text-xs text-foreground">
            {subject}
          </output>
        </div>
        <div>
          <label className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground" htmlFor="followup-template-body">
            Cuerpo
          </label>
          <output
            id="followup-template-body"
            className="mt-1 block whitespace-pre-wrap rounded-md border border-border bg-secondary px-3 py-2 text-xs leading-relaxed text-muted-foreground"
          >
            {body}
          </output>
        </div>
      </div>
      <div className="mt-4 space-y-2">
        {contacto?.email ? (
          <Button asChild className="w-full" size="sm">
            <a href={`mailto:${contacto.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}>
              <Send className="h-3.5 w-3.5" />
              Abrir en el correo
            </a>
          </Button>
        ) : (
          <Button type="button" className="w-full" size="sm" onClick={copyBody}>
            <Copy className="h-3.5 w-3.5" />
            {copyLabel}
          </Button>
        )}
        {/* A Postulante is the contact only of a published branch, which has its chat. */}
        {contacto?.rol === "postulante" && canDo("viewChat") && (
          <Button asChild className="w-full" size="sm" variant="outline">
            <Link href={`/branches/${item.ramaId}`}>
              <MessageSquare className="h-3.5 w-3.5" />
              Ir al chat
            </Link>
          </Button>
        )}
      </div>
    </div>
  );
}

interface FollowupSectionProps {
  title: string;
  subtitle: string;
  urgency: FollowupUrgency;
  items: FollowupItem[];
  selectedRamaId: string | undefined;
  onWrite: (ramaId: string) => void;
  onDone: (ramaId: string) => void;
}

function FollowupSection({ title, subtitle, urgency, items, selectedRamaId, onWrite, onDone }: FollowupSectionProps) {
  const config = URGENCY_CONFIG[urgency];
  const { canDo } = usePermissions();

  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <config.icon className={cn("h-4 w-4", config.color)} />
        <div>
          <span className={cn("text-sm font-semibold", config.color)}>{title}</span>
          <span className="ml-2 text-xs text-muted-foreground">{subtitle}</span>
        </div>
      </div>
      <div className="space-y-2">
        {items.map((item) => (
          <div key={item.ramaId} className={cn("flex flex-wrap items-center gap-3 rounded-lg border bg-card p-3.5 transition-all sm:flex-nowrap", config.border)}>
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-secondary">
              <Building2 className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
                <p className="truncate text-sm font-semibold text-foreground">{item.company}</p>
                <StatusBadge status={item.status} size="sm" />
              </div>
              <p className="truncate text-xs text-muted-foreground">{item.role}</p>
              {item.contacto && (
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="flex items-center gap-1 text-[11px] text-muted-foreground/70">
                    <User className="h-3 w-3" /> {item.contacto.nombre}
                  </span>
                  {item.contacto.email && (
                    <a href={`mailto:${item.contacto.email}`} className="flex items-center gap-1 text-[11px] text-blue-400 hover:text-blue-300">
                      <Mail className="h-3 w-3" /> Email
                    </a>
                  )}
                  {item.contacto.linkedin && (
                    <a
                      href={`https://${item.contacto.linkedin}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-[11px] text-blue-400 hover:text-blue-300"
                    >
                      <Linkedin className="h-3 w-3" /> LinkedIn
                    </a>
                  )}
                </div>
              )}
            </div>
            <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:shrink-0 sm:flex-col sm:items-end sm:justify-normal">
              <span className={cn("font-mono text-xs font-semibold", config.color)}>{item.daysSince}d</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onWrite(item.ramaId)}
                  aria-label={`Escribir sobre ${item.company}`}
                  aria-pressed={item.ramaId === selectedRamaId}
                  className={cn(
                    "rounded border px-2 py-0.5 text-[11px] transition-colors",
                    item.ramaId === selectedRamaId ? "border-primary/50 bg-primary/10 text-foreground" : "border-border text-muted-foreground hover:text-foreground",
                  )}
                >
                  Escribir
                </button>
                {/* Nothing to silence before the warning period is over. */}
                {urgency !== "ok" && canDo("resolveFollowup") && (
                  <button
                    type="button"
                    onClick={() => onDone(item.ramaId)}
                    className="rounded border border-border px-2 py-0.5 text-[11px] text-muted-foreground transition-colors hover:border-emerald-400/40 hover:text-emerald-400"
                  >
                    Hecho
                  </button>
                )}
                <Link href={`/branches/${item.ramaId}`} className="rounded p-1 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground">
                  <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
