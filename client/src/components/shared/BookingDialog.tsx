/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import React, { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { formatINR, formatTimeInTz } from "../../../../shared/constants";
import { useAuth } from "../../contexts/AuthContext";
import { apiFetch, ApiError } from "../../lib/api";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface BookingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultCustomerId?: string;
  defaultDate?: string;
  onBooked?: () => void;
}

export default function BookingDialog({
  open,
  onOpenChange,
  defaultCustomerId,
  defaultDate,
  onBooked,
}: BookingDialogProps) {
  const { activeOrg, terminology } = useAuth();
  const qc = useQueryClient();

  const [customerId, setCustomerId] = useState(defaultCustomerId || "");
  const [creatingCustomer, setCreatingCustomer] = useState(false);
  const [newCustName, setNewCustName] = useState("");
  const [newCustPhone, setNewCustPhone] = useState("");

  const [serviceId, setServiceId] = useState("");
  const [staffId, setStaffId] = useState("any");
  const [date, setDate] = useState(defaultDate || new Date().toISOString().slice(0, 10));
  const [selectedSlot, setSelectedSlot] = useState<{
    startsAt: string;
    staffId: string;
    staffName: string;
  } | null>(null);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (defaultCustomerId) setCustomerId(defaultCustomerId);
    if (defaultDate) setDate(defaultDate);
  }, [defaultCustomerId, defaultDate, open]);

  const { data: custData } = useQuery({
    queryKey: ["customers", "picker"],
    queryFn: () =>
      apiFetch<{ data: Array<{ id: string; fullName: string; phone: string }> }>(
        "/api/v1/customers?pageSize=100"
      ),
    enabled: open,
  });

  const { data: svcData } = useQuery({
    queryKey: ["services"],
    queryFn: () =>
      apiFetch<{
        data: Array<{ id: string; name: string; durationMinutes: number; priceInr: number }>;
      }>("/api/v1/services"),
    enabled: open,
  });

  const { data: staffData } = useQuery({
    queryKey: ["staff"],
    queryFn: () =>
      apiFetch<{ data: Array<{ id: string; fullName: string; title: string }> }>(
        "/api/v1/team/staff"
      ),
    enabled: open,
  });

  useEffect(() => {
    if (!serviceId && svcData?.data?.[0]) {
      setServiceId(svcData.data[0].id);
    }
  }, [svcData, serviceId]);

  const { data: availData, isLoading: loadingSlots } = useQuery({
    queryKey: ["availability", serviceId, staffId, date],
    queryFn: () =>
      apiFetch<{
        data: Array<{ staffId: string; staffName: string; startsAt: string; endsAt: string; label: string }>;
      }>(
        `/api/v1/appointments/availability?serviceId=${serviceId}&date=${date}${
          staffId !== "any" ? `&staffId=${staffId}` : ""
        }`
      ),
    enabled: open && Boolean(serviceId && date),
  });

  const selectedService = svcData?.data.find((s) => s.id === serviceId);

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSlot) {
      toast.error("Pick an available time slot first.");
      return;
    }
    setSubmitting(true);
    try {
      let targetCustomerId = customerId;
      if (creatingCustomer) {
        if (!newCustName.trim() || !newCustPhone.trim()) {
          toast.error("Enter the customer's full name and phone number.");
          setSubmitting(false);
          return;
        }
        const created = await apiFetch<{ data: { id: string } }>("/api/v1/customers", {
          method: "POST",
          json: { fullName: newCustName.trim(), phone: newCustPhone.trim(), source: "manual" },
        });
        targetCustomerId = created.data.id;
      }

      if (!targetCustomerId) {
        toast.error(`Select a ${terminology.customerSingular.toLowerCase()} first.`);
        setSubmitting(false);
        return;
      }

      await apiFetch("/api/v1/appointments", {
        method: "POST",
        json: {
          customerId: targetCustomerId,
          serviceId,
          staffId: selectedSlot.staffId,
          startsAt: selectedSlot.startsAt,
          notes: notes.trim() || null,
          source: "staff",
        },
      });

      toast.success("Appointment booked and reminders scheduled.");
      await qc.invalidateQueries({ queryKey: ["appointments"] });
      await qc.invalidateQueries({ queryKey: ["dashboard"] });
      onBooked?.();
      onOpenChange(false);
      setSelectedSlot(null);
      setNotes("");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not book appointment.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Book {terminology.bookingSingular.toLowerCase()}</DialogTitle>
          <DialogDescription>
            Choose a {terminology.customerSingular.toLowerCase()}, service, and live open slot.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleBook} className="space-y-4 mt-2">
          {/* Customer */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label>{terminology.customerSingular}</Label>
              <button
                type="button"
                onClick={() => setCreatingCustomer((v) => !v)}
                className="text-xs font-medium text-[var(--primary)] hover:underline inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                {creatingCustomer ? "Select existing" : `New ${terminology.customerSingular.toLowerCase()}`}
              </button>
            </div>
            {creatingCustomer ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 rounded-[8px] bg-[var(--surface-2)] border border-[var(--border)]">
                <Input
                  placeholder="Full name"
                  value={newCustName}
                  onChange={(e) => setNewCustName(e.target.value)}
                  required
                />
                <Input
                  placeholder="+91 90000 00000"
                  value={newCustPhone}
                  onChange={(e) => setNewCustPhone(e.target.value)}
                  required
                />
              </div>
            ) : (
              <select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                required
                className="w-full h-10 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
              >
                <option value="">Select {terminology.customerSingular.toLowerCase()}...</option>
                {custData?.data.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName} ({c.phone})
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Service & Staff */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Service</Label>
              <select
                value={serviceId}
                onChange={(e) => {
                  setServiceId(e.target.value);
                  setSelectedSlot(null);
                }}
                required
                className="w-full h-10 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
              >
                {svcData?.data.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.durationMinutes}m · {formatINR(s.priceInr)})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label>{terminology.staffSingular}</Label>
              <select
                value={staffId}
                onChange={(e) => {
                  setStaffId(e.target.value);
                  setSelectedSlot(null);
                }}
                className="w-full h-10 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
              >
                <option value="any">Any available</option>
                {staffData?.data.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.fullName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Date */}
          <div className="space-y-1.5">
            <Label htmlFor="booking-date">Date</Label>
            <Input
              id="booking-date"
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setSelectedSlot(null);
              }}
              required
            />
          </div>

          {/* Available slots */}
          <div className="space-y-1.5">
            <Label>Available slots</Label>
            {loadingSlots ? (
              <div className="flex items-center gap-2 text-sm text-[var(--ink-2)] py-3">
                <Loader2 className="w-4 h-4 animate-spin" /> Checking real-time availability...
              </div>
            ) : !availData?.data.length ? (
              <div className="text-sm text-[var(--ink-2)] p-3 rounded-[8px] bg-[var(--surface-2)]">
                No free slots on this date. Try another day or choose "Any available".
              </div>
            ) : (
              <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto p-1">
                {availData.data.map((slot) => {
                  const isSelected =
                    selectedSlot?.startsAt === slot.startsAt &&
                    selectedSlot?.staffId === slot.staffId;
                  return (
                    <button
                      key={`${slot.staffId}-${slot.startsAt}`}
                      type="button"
                      onClick={() => setSelectedSlot(slot)}
                      className={`px-3 py-1.5 rounded-[8px] text-xs font-medium border transition-colors ${
                        isSelected
                          ? "bg-[var(--primary)] text-[var(--primary-fg)] border-[var(--primary)]"
                          : "bg-[var(--surface)] text-[var(--ink)] border-[var(--border)] hover:bg-[var(--surface-2)]"
                      }`}
                    >
                      {formatTimeInTz(slot.startsAt, activeOrg?.timezone)} · {slot.staffName.split(" ")[0]}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <Label htmlFor="booking-notes">Notes (optional)</Label>
            <Textarea
              id="booking-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any prep notes or customer preferences..."
            />
          </div>

          {selectedService && (
            <div className="text-xs text-[var(--ink-2)] flex justify-between px-3 py-2 rounded-[8px] bg-[var(--surface-2)]">
              <span>
                {selectedService.name} · {selectedService.durationMinutes} min
              </span>
              <span className="font-semibold text-[var(--ink)] tabular-nums">
                {formatINR(selectedService.priceInr)} (counter estimate)
              </span>
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting || !selectedSlot}>
              {submitting && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
              Book appointment
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
