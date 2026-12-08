/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bot,
  Calendar,
  CheckCircle2,
  Hand,
  Inbox as InboxIcon,
  Send,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { formatDateTimeInTz, formatTimeInTz } from "../../../shared/constants";
import { useAuth } from "../contexts/AuthContext";
import { apiFetch, ApiError } from "../lib/api";
import BookingDialog from "../components/shared/BookingDialog";
import {
  AvatarInitials,
  ChannelBadge,
  EmptyState,
  StatusPill,
} from "../components/shared/Primitives";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function InboxPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { activeOrg } = useAuth();
  const qc = useQueryClient();

  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const [bookOpen, setBookOpen] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const { data: listData } = useQuery({
    queryKey: ["inbox", activeOrg?.id, statusFilter],
    queryFn: () =>
      apiFetch<{ data: any[] }>(`/api/v1/inbox?status=${statusFilter}`),
    enabled: Boolean(activeOrg),
    refetchInterval: 4000,
  });

  const activeId = id || listData?.data?.[0]?.id;

  const { data: threadData } = useQuery({
    queryKey: ["inbox-thread", activeId],
    queryFn: () =>
      apiFetch<{
        conversation: any;
        customer: any;
        messages: any[];
        appointments: any[];
      }>(`/api/v1/inbox/${activeId}`),
    enabled: Boolean(activeId),
    refetchInterval: 4000,
  });

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [threadData?.messages?.length]);

  const filteredList = (listData?.data || []).filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (c.customerName || "").toLowerCase().includes(q) ||
      (c.lastMessagePreview || "").toLowerCase().includes(q)
    );
  });

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reply.trim() || !activeId) return;
    setSending(true);
    try {
      await apiFetch(`/api/v1/inbox/${activeId}/messages`, {
        method: "POST",
        json: { body: reply.trim() },
      });
      setReply("");
      await qc.invalidateQueries({ queryKey: ["inbox-thread", activeId] });
      await qc.invalidateQueries({ queryKey: ["inbox"] });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not send message.");
    } finally {
      setSending(false);
    }
  };

  const handleAction = async (action: "takeover" | "return-to-ai" | "resolve") => {
    if (!activeId) return;
    try {
      await apiFetch(`/api/v1/inbox/${activeId}/${action}`, { method: "POST" });
      toast.success(
        action === "takeover"
          ? "You took over this conversation. AI is paused."
          : action === "return-to-ai"
            ? "Returned to AI receptionist."
            : "Conversation marked resolved."
      );
      await qc.invalidateQueries({ queryKey: ["inbox-thread", activeId] });
      await qc.invalidateQueries({ queryKey: ["inbox"] });
      await qc.invalidateQueries({ queryKey: ["dashboard"] });
    } catch {
      toast.error("Action failed.");
    }
  };

  const conv = threadData?.conversation;

  return (
    <div className="max-w-7xl mx-auto h-[calc(100vh-7.5rem)] flex flex-col">
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
        {/* Left Pane: Conversations */}
        <div className="lg:col-span-3 border-r border-[var(--border)] flex flex-col min-h-0">
          <div className="p-3 border-b border-[var(--border)] space-y-2.5">
            <Input
              placeholder="Search inbox..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 text-sm"
            />
            <div className="flex gap-1 overflow-x-auto pb-0.5">
              {[
                { id: "all", label: "All" },
                { id: "needs_human", label: "Needs human" },
                { id: "open", label: "Open" },
                { id: "resolved", label: "Resolved" },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setStatusFilter(t.id)}
                  className={`px-2.5 py-1 rounded-[8px] text-xs font-medium whitespace-nowrap ${
                    statusFilter === t.id
                      ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                      : "bg-[var(--surface-2)] text-[var(--ink-2)]"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[var(--border)]">
            {!filteredList.length ? (
              <div className="p-6 text-center text-xs text-[var(--ink-2)]">
                No conversations match this filter.
              </div>
            ) : (
              filteredList.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => navigate(`/app/inbox/${c.id}`)}
                  className={`w-full text-left p-3.5 transition-colors hover:bg-[var(--surface-2)]/60 ${
                    c.id === activeId ? "bg-[var(--primary)]/8" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-sm truncate">
                      {c.customerName || "Visitor"}
                    </span>
                    {c.unreadCount > 0 && (
                      <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-[var(--attention)] text-[var(--attention-fg)]">
                        {c.unreadCount}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--ink-2)] mt-1 line-clamp-1">
                    {c.lastMessagePreview || "No messages yet"}
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-1">
                    <ChannelBadge channel={c.channel} />
                    <StatusPill status={c.status} />
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Center Pane: Message Thread */}
        <div className="lg:col-span-6 flex flex-col min-h-0 border-r border-[var(--border)]">
          {!conv ? (
            <div className="m-auto p-6">
              <EmptyState
                icon={<InboxIcon className="w-5 h-5" />}
                title="Select a conversation"
                description="Choose a thread from the left to view messages, take over from AI, or reply."
              />
            </div>
          ) : (
            <>
              <div className="px-4 py-3 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2 bg-[var(--surface)]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <AvatarInitials name={threadData?.customer?.fullName || "V"} size="sm" />
                  <div className="min-w-0">
                    <div className="font-semibold text-sm truncate">
                      {threadData?.customer?.fullName || "Visitor"}
                    </div>
                    <div className="text-xs text-[var(--ink-2)] flex items-center gap-2">
                      <span className="uppercase">{conv.language}</span> ·{" "}
                      <span>{conv.aiPaused ? "Staff handling" : "AI active"}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {conv.aiPaused ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs"
                      onClick={() => void handleAction("return-to-ai")}
                    >
                      <Bot className="w-3.5 h-3.5 mr-1" /> Return to AI
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs"
                      onClick={() => void handleAction("takeover")}
                    >
                      <Hand className="w-3.5 h-3.5 mr-1" /> Take over
                    </Button>
                  )}
                  {conv.status !== "resolved" && (
                    <Button
                      size="sm"
                      className="h-8 text-xs"
                      onClick={() => void handleAction("resolve")}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Resolve
                    </Button>
                  )}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[var(--bg)]">
                {(threadData?.messages || []).map((m) => {
                  const isCustomer = m.senderType === "customer";
                  const isAi = m.senderType === "ai";
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isCustomer ? "items-start" : "items-end"}`}
                    >
                      <div
                        className={`max-w-[82%] rounded-[12px] px-3.5 py-2.5 text-sm ${
                          isCustomer
                            ? "bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)]"
                            : isAi
                              ? "bg-[var(--primary)]/12 border border-[var(--primary)]/25 text-[var(--ink)]"
                              : "bg-[var(--primary)] text-[var(--primary-fg)]"
                        }`}
                      >
                        <div className="whitespace-pre-wrap">{m.body}</div>
                        <div
                          className={`text-[10px] mt-1 flex items-center gap-1.5 ${
                            !isCustomer && !isAi ? "text-[var(--primary-fg)]/80" : "text-[var(--ink-2)]"
                          }`}
                        >
                          {isAi && <Bot className="w-3 h-3" />}
                          {!isCustomer && !isAi && <User className="w-3 h-3" />}
                          <span>
                            {isCustomer ? "Customer" : isAi ? "AI receptionist" : "Staff"}
                          </span>
                          <span>·</span>
                          <span>{formatTimeInTz(m.createdAt, activeOrg?.timezone)}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>

              <form
                onSubmit={handleSend}
                className="p-3 border-t border-[var(--border)] bg-[var(--surface)] flex gap-2"
              >
                <Input
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder="Write a reply as front desk..."
                  className="flex-1"
                />
                <Button type="submit" disabled={sending || !reply.trim()}>
                  <Send className="w-4 h-4 mr-1.5" /> Send
                </Button>
              </form>
            </>
          )}
        </div>

        {/* Right Pane: Customer Context */}
        <div className="hidden lg:flex lg:col-span-3 flex-col overflow-y-auto p-4 space-y-4 bg-[var(--surface)]">
          {threadData?.customer ? (
            <>
              <div className="flex items-center gap-2.5">
                <AvatarInitials name={threadData.customer.fullName} />
                <div className="min-w-0">
                  <Link
                    to={`/app/customers/${threadData.customer.id}`}
                    className="font-semibold text-sm text-[var(--primary)] hover:underline truncate block"
                  >
                    {threadData.customer.fullName}
                  </Link>
                  <div className="text-xs text-[var(--ink-2)] tabular-nums">
                    {threadData.customer.phone}
                  </div>
                </div>
              </div>

              <Button
                size="sm"
                variant="outline"
                className="w-full"
                onClick={() => setBookOpen(true)}
              >
                <Calendar className="w-4 h-4 mr-1.5" /> Book appointment
              </Button>

              <div className="pt-3 border-t border-[var(--border)] space-y-2">
                <div className="text-xs font-semibold text-[var(--ink-2)]">
                  Recent appointments
                </div>
                {!threadData.appointments?.length ? (
                  <p className="text-xs text-[var(--ink-2)]">No appointments yet.</p>
                ) : (
                  threadData.appointments.slice(0, 5).map((a: any) => (
                    <div
                      key={a.id}
                      className="p-2.5 rounded-[8px] border border-[var(--border)] text-xs space-y-1"
                    >
                      <div className="font-medium">{a.serviceName}</div>
                      <div className="text-[var(--ink-2)]">
                        {formatDateTimeInTz(a.startsAt, activeOrg?.timezone)}
                      </div>
                      <StatusPill status={a.status} />
                    </div>
                  ))
                )}
              </div>
            </>
          ) : (
            <div className="text-xs text-[var(--ink-2)]">
              Customer details and booking history appear here.
            </div>
          )}
        </div>
      </div>

      <BookingDialog
        open={bookOpen}
        onOpenChange={setBookOpen}
        defaultCustomerId={threadData?.customer?.id}
      />
    </div>
  );
}
