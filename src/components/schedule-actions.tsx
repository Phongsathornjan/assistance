"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiRequest, ApiError } from "@/lib/api-client";
import { Icon } from "@/components/icons";

interface Props {
  scheduleId: string;
  status: "scheduled" | "cancelled";
  variant?: "detail" | "card";
  redirectAfterDelete?: string;
}

export function ScheduleActions({
  scheduleId,
  status,
  variant = "detail",
  redirectAfterDelete,
}: Props) {
  const router = useRouter();
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function run(action: "cancel" | "uncancel" | "delete") {
    if (action === "delete") {
      const ok = window.confirm(
        "ลบตารางนี้ถาวร? การลบไม่สามารถย้อนกลับได้ (แนะนำให้ใช้ยกเลิกแทนหากต้องการเก็บประวัติ)",
      );
      if (!ok) return;
    }
    if (action === "cancel") {
      const ok = window.confirm(
        "ยกเลิกตารางนี้? ตารางจะยังอยู่ในประวัติแต่ไม่ถูกนับในรายได้",
      );
      if (!ok) return;
    }

    setError("");
    setPending(action);
    try {
      if (action === "delete") {
        await apiRequest(`/api/schedules/${scheduleId}`, { method: "DELETE" });
        router.push(redirectAfterDelete ?? "/schedules");
      } else {
        await apiRequest(`/api/schedules/${scheduleId}/${action}`, {
          method: "POST",
        });
        router.refresh();
      }
      setPending(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "ดำเนินการไม่สำเร็จ");
      setPending(null);
    }
  }

  if (variant === "card") {
    return (
      <div className="flex items-center gap-1">
        {status === "scheduled" ? (
          <button
            type="button"
            onClick={() => run("cancel")}
            disabled={pending !== null}
            className="rounded-lg px-2 py-1 text-[11px] font-semibold text-ink-400 transition hover:bg-rose-50 hover:text-rose-600"
          >
            {pending === "cancel" ? "..." : "ยกเลิก"}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => run("uncancel")}
            disabled={pending !== null}
            className="rounded-lg px-2 py-1 text-[11px] font-semibold text-brand-600 transition hover:bg-brand-50"
          >
            {pending === "uncancel" ? "..." : "เลิกยกเลิก"}
          </button>
        )}
        <button
          type="button"
          onClick={() => run("delete")}
          disabled={pending !== null}
          aria-label="ลบตาราง"
          className="rounded-lg p-1.5 text-ink-300 transition hover:bg-rose-50 hover:text-rose-600"
        >
          <Icon name="trash" size={14} />
        </button>
        {error ? (
          <span className="text-[10px] text-rose-600">{error}</span>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => run(status === "scheduled" ? "cancel" : "uncancel")}
          disabled={pending !== null}
          className={
            status === "scheduled"
              ? "btn-secondary w-full text-rose-600"
              : "btn-primary w-full"
          }
        >
          <Icon
            name={status === "scheduled" ? "close" : "repeat"}
            size={18}
          />
          {pending ? "กำลังดำเนินการ..." : status === "scheduled" ? "ยกเลิกตาราง" : "เลิกยกเลิก"}
        </button>
        <button
          type="button"
          onClick={() => run("delete")}
          disabled={pending !== null}
          className="btn-secondary w-full text-ink-500"
        >
          <Icon name="trash" size={17} />
          ลบถาวร
        </button>
      </div>
      {error ? (
        <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
