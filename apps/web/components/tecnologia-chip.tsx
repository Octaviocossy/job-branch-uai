import { cn } from "@/utilities/tailwind.utility";

export function TecnologiaChip({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[11px] text-foreground", className)}>{children}</span>;
}
