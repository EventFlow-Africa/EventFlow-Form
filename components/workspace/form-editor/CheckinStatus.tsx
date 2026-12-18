"use client";

/* The "Check-in" column of the Responses table: whether each guest reached EventFlow Check-in, with a Resend button. */

import { useCallback, useEffect, useState } from "react";
import { fetchCheckinDeliveries, resendCheckin, type CheckinDelivery } from "@/lib/checkin-client";
import { notifyError, toast } from "@/lib/toast";

export type CheckinDeliveries = ReturnType<typeof useCheckinDeliveries>;

/** Loads the delivery status of this form's responses. `enabled` is false when Check-in isn't used, so the column stays hidden. */
export function useCheckinDeliveries(formId: string, responseCount: number) {
  const [enabled, setEnabled] = useState(false);
  const [items, setItems] = useState<Record<string, CheckinDelivery>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await fetchCheckinDeliveries(formId);
      setEnabled(d.enabled);
      setItems(Object.fromEntries(d.items.map((i) => [i.responseId, i])));
    } catch {
      /* if it can't load, the column simply stays hidden */
    }
  }, [formId]);

  useEffect(() => {
    void load();
  }, [load, responseCount]);

  const resend = async (responseId: string) => {
    setBusyId(responseId);
    try {
      const r = await resendCheckin(formId, responseId);
      if (r.delivery) setItems((m) => ({ ...m, [responseId]: r.delivery as CheckinDelivery }));
      if (r.status === "sent") toast.success("Sent to Check-in.");
      else if (r.status === "duplicate") toast.success("Already registered in Check-in.");
      else if (r.status === "retrying") toast.error("Check-in didn't answer. We'll try again shortly.");
      else toast.error(r.delivery?.reason || "Couldn't send to Check-in.");
    } catch (err) {
      notifyError(err, "Couldn't send to Check-in.");
    } finally {
      setBusyId(null);
    }
  };

  return { enabled, items, busyId, resend };
}

export function CheckinCell({ checkin, responseId }: { checkin: CheckinDeliveries; responseId: string }) {
  const d = checkin.items[responseId];
  if (!d) return <span className="text-[#9aa3b5]">—</span>;

  const pill = (cls: string, text: string) => <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${cls}`}>{text}</span>;
  return (
    <div className="space-y-1">
      {d.status === "sent" && pill("bg-green-50 text-green-700", d.registrationStatus === "pending" ? "Sent · awaiting approval" : "Sent")}
      {d.status === "duplicate" && pill("bg-[#eaf0fd] text-[#14246b]", "Already registered")}
      {d.status === "retrying" && pill("bg-amber-50 text-amber-700", "Retrying…")}
      {d.status === "failed" && pill("bg-red-50 text-red-700", "Failed")}

      {(d.status === "sent" || d.status === "duplicate") && (d.code || d.ticketUrl) && (
        <p className="text-xs text-[#5b6478]">
          {d.code && <>Code {d.code}</>}
          {d.code && d.ticketUrl && " · "}
          {d.ticketUrl && /^https:\/\//i.test(d.ticketUrl) && (
            <a href={d.ticketUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-[#14246b] underline">
              Ticket
            </a>
          )}
        </p>
      )}
      {(d.status === "failed" || d.status === "retrying") && d.reason && <p className="max-w-[16rem] text-xs text-[#5b6478]">{d.reason}</p>}
      {d.status === "failed" && (
        <button
          type="button"
          onClick={() => void checkin.resend(responseId)}
          disabled={checkin.busyId === responseId}
          className="text-xs font-medium text-[#14246b] underline disabled:opacity-60"
        >
          {checkin.busyId === responseId ? "Sending…" : "Resend"}
        </button>
      )}
    </div>
  );
}