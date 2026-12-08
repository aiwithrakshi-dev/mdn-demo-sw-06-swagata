/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import React, { useState } from "react";
import {
  AlertCircle,
  Globe,
  Instagram,
  MessageCircle,
  Phone,
  RefreshCw,
  Table2,
  BarChart3,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pb-5 border-b border-[var(--border)]">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink)]">{title}</h1>
        {description && <p className="text-sm text-[var(--ink-2)] mt-1">{description}</p>}
      </div>
      {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
    </div>
  );
}

export function StatusPill({ status }: { status: string }) {
  const map: Record<string, { label: string; className: string }> = {
    booked: {
      label: "Booked",
      className: "bg-[var(--primary)]/12 text-[var(--primary)] border border-[var(--primary)]/25",
    },
    confirmed: {
      label: "Confirmed",
      className: "bg-[var(--success)]/12 text-[var(--success)] border border-[var(--success)]/25",
    },
    checked_in: {
      label: "Checked in",
      className: "bg-[var(--info)]/12 text-[var(--info)] border border-[var(--info)]/25",
    },
    completed: {
      label: "Completed",
      className: "bg-[var(--surface-2)] text-[var(--ink-2)] border border-[var(--border)]",
    },
    cancelled: {
      label: "Cancelled",
      className: "bg-[var(--danger)]/10 text-[var(--danger)] border border-[var(--danger)]/25 line-through",
    },
    no_show: {
      label: "No-show",
      className: "bg-transparent text-[var(--danger)] border border-[var(--danger)]",
    },
    needs_human: {
      label: "Needs human",
      className: "bg-[var(--attention)] text-[var(--attention-fg)] font-semibold",
    },
    open: {
      label: "Open",
      className: "bg-[var(--primary)]/12 text-[var(--primary)] border border-[var(--primary)]/25",
    },
    resolved: {
      label: "Resolved",
      className: "bg-[var(--surface-2)] text-[var(--ink-2)] border border-[var(--border)]",
    },
    scheduled: {
      label: "Scheduled",
      className: "bg-[var(--info)]/12 text-[var(--info)] border border-[var(--info)]/25",
    },
    sent: {
      label: "Sent",
      className: "bg-[var(--success)]/12 text-[var(--success)] border border-[var(--success)]/25",
    },
    skipped: {
      label: "Skipped",
      className: "bg-[var(--attention)]/20 text-[var(--ink)] border border-[var(--attention)]/40",
    },
    missed: {
      label: "Missed",
      className: "bg-[var(--danger)]/12 text-[var(--danger)] border border-[var(--danger)]/25",
    },
    answered: {
      label: "Answered",
      className: "bg-[var(--surface-2)] text-[var(--ink-2)] border border-[var(--border)]",
    },
    handed_off: {
      label: "Handed off",
      className: "bg-[var(--attention)] text-[var(--attention-fg)] font-semibold",
    },
    rescheduled: {
      label: "Rescheduled",
      className: "bg-[var(--info)]/12 text-[var(--info)] border border-[var(--info)]/25",
    },
  };

  const style = map[status] || {
    label: status.replace(/_/g, " "),
    className: "bg-[var(--surface-2)] text-[var(--ink-2)] border border-[var(--border)]",
  };

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-[8px] text-xs font-medium whitespace-nowrap ${style.className}`}
    >
      {style.label}
    </span>
  );
}

export function ChannelBadge({ channel }: { channel: string }) {
  const map: Record<string, { label: string; icon: React.ReactNode }> = {
    whatsapp: { label: "WhatsApp", icon: <MessageCircle className="w-3.5 h-3.5 text-[var(--success)]" /> },
    web_chat: { label: "Web chat", icon: <Globe className="w-3.5 h-3.5 text-[var(--primary)]" /> },
    instagram: { label: "Instagram", icon: <Instagram className="w-3.5 h-3.5 text-[var(--ink-2)]" /> },
    sms: { label: "SMS", icon: <MessageCircle className="w-3.5 h-3.5 text-[var(--info)]" /> },
    email: { label: "Email", icon: <Globe className="w-3.5 h-3.5 text-[var(--ink-2)]" /> },
    call: { label: "Phone call", icon: <Phone className="w-3.5 h-3.5 text-[var(--primary)]" /> },
    ai_call: { label: "AI call", icon: <Phone className="w-3.5 h-3.5 text-[var(--primary)]" /> },
    ai_chat: { label: "AI chat", icon: <MessageCircle className="w-3.5 h-3.5 text-[var(--primary)]" /> },
  };
  const item = map[channel] || { label: channel, icon: <Globe className="w-3.5 h-3.5" /> };
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-[var(--ink-2)] bg-[var(--surface-2)] px-2 py-0.5 rounded-[8px] border border-[var(--border)]">
      {item.icon}
      <span>{item.label}</span>
    </span>
  );
}

export function KpiTile({
  label,
  value,
  delta,
  highlight,
}: {
  label: string;
  value: string | number;
  delta?: string;
  highlight?: "attention" | "primary";
}) {
  return (
    <div
      className={`rounded-[12px] border p-4 bg-[var(--surface)] ${
        highlight === "attention" ? "border-[var(--attention)]" : "border-[var(--border)]"
      }`}
    >
      <div className="text-sm text-[var(--ink-2)] font-medium">{label}</div>
      <div className="mt-2 flex items-baseline justify-between gap-2">
        <div className="text-3xl font-semibold tracking-tight tabular-nums text-[var(--ink)]">
          {value}
        </div>
        {delta && <div className="text-xs text-[var(--ink-2)] tabular-nums">{delta}</div>}
      </div>
    </div>
  );
}

export function AvatarInitials({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  const parts = (name || "?").trim().split(/\s+/);
  const initials = ((parts[0]?.[0] || "") + (parts[1]?.[0] || parts[0]?.[1] || "")).toUpperCase();
  const sz =
    size === "sm" ? "w-7 h-7 text-xs" : size === "lg" ? "w-11 h-11 text-base" : "w-9 h-9 text-sm";
  return (
    <div
      aria-hidden="true"
      className={`${sz} rounded-full bg-[var(--primary)]/12 text-[var(--primary)] border border-[var(--primary)]/20 font-semibold inline-flex items-center justify-center shrink-0`}
    >
      {initials || "?"}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-[12px] border border-dashed border-[var(--border)] bg-[var(--surface)] px-6 py-12 text-center">
      {icon && (
        <div className="mx-auto mb-3 w-10 h-10 rounded-full bg-[var(--surface-2)] flex items-center justify-center text-[var(--ink-2)]">
          {icon}
        </div>
      )}
      <h3 className="text-base font-semibold text-[var(--ink)]">{title}</h3>
      <p className="text-sm text-[var(--ink-2)] mt-1 max-w-md mx-auto">{description}</p>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function ErrorState({
  message = "We couldn't load this data right now.",
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-[12px] border border-[var(--danger)]/30 bg-[var(--danger)]/5 px-6 py-8 text-center"
    >
      <AlertCircle className="w-6 h-6 text-[var(--danger)] mx-auto mb-2" />
      <p className="text-sm font-medium text-[var(--ink)]">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-3 gap-1.5" onClick={onRetry}>
          <RefreshCw className="w-3.5 h-3.5" /> Try again
        </Button>
      )}
    </div>
  );
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
      <Skeleton className="h-8 w-full rounded-[8px]" />
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-11 w-full rounded-[8px]" />
      ))}
    </div>
  );
}

export function ChartCard({
  title,
  subtitle,
  children,
  tableHeaders,
  tableRows,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  tableHeaders?: string[];
  tableRows?: Array<Array<string | number>>;
}) {
  const [showTable, setShowTable] = useState(false);

  return (
    <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-5">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-base font-semibold text-[var(--ink)]">{title}</h3>
          {subtitle && <p className="text-xs text-[var(--ink-2)] mt-0.5">{subtitle}</p>}
        </div>
        {tableHeaders && tableRows && (
          <Button
            variant="outline"
            size="sm"
            className="h-8 text-xs gap-1.5 shrink-0"
            onClick={() => setShowTable((v) => !v)}
          >
            {showTable ? <BarChart3 className="w-3.5 h-3.5" /> : <Table2 className="w-3.5 h-3.5" />}
            {showTable ? "Show chart" : "Show as table"}
          </Button>
        )}
      </div>

      {showTable && tableHeaders && tableRows ? (
        <div className="overflow-x-auto max-h-64">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--surface-2)] text-left">
                {tableHeaders.map((h) => (
                  <th key={h} className="px-3 py-2 font-medium text-[var(--ink-2)]">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tableRows.map((row, idx) => (
                <tr key={idx} className="border-b border-[var(--border)] last:border-0">
                  {row.map((cell, ci) => (
                    <td
                      key={ci}
                      className={`px-3 py-2 text-[var(--ink)] ${
                        typeof cell === "number" ? "tabular-nums text-right" : ""
                      }`}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        children
      )}
    </div>
  );
}
