"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiRequest, ApiError } from "@/lib/api-client";
import { Icon } from "@/components/icons";

export function SeriesActions({ seriesId }: { seriesId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function handleDelete() {
    const ok = window.confirm(
      "ลบคลาสนี้ทั้งชุด?\sตารางทุกครั้งในคลาสจะถูกลบถาวร และไม่สามารถย้อนกลับได้",
    );
    if (!ok) return;
    setPending(true);
    setError("");
    try {
      await apiRequest(`/api/schedule-series/${seriesId}`, {
        method: "DELETE",
      });
      router.push("/schedules");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "ลบไม่สำเร็จ");
      setPending(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={handleDelete}
        disabled={pending}
        className="btn-secondary w-full text-rose-600"
      >
        <Icon name="trash" size={17} />
        {pending ? "กำลังลบ..." : "ลบคลาสทั้งชุด"}
      </button>
      {error ? (
        <p className="mt-2 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
