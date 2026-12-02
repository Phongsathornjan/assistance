"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icons";
import { apiRequest, ApiError } from "@/lib/api-client";
import { bahtToSatang, satangToBahtInput } from "@/lib/money";
import type { PriceType } from "@/types";

interface Props {
  displayName: string;
  defaultPriceType: PriceType | null;
  defaultPriceAmountSatang: number | null;
}

export function SettingsForm({
  displayName,
  defaultPriceType,
  defaultPriceAmountSatang,
}: Props) {
  const router = useRouter();
  const [name, setName] = useState(displayName);
  const [priceType, setPriceType] = useState<"none" | "per_hour" | "per_session">(
    defaultPriceType === "per_session" ? "per_session" : defaultPriceType ? "per_hour" : "none",
  );
  const [priceText, setPriceText] = useState(
    defaultPriceAmountSatang === null
      ? ""
      : satangToBahtInput(defaultPriceAmountSatang),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setSaved(false);

    const priceSatang = bahtToSatang(priceText || "0");
    if (priceType !== "none" && (!Number.isFinite(priceSatang) || priceSatang < 0)) {
      setError("กรุณากรอกราคาเริ่มต้นให้ถูกต้อง");
      return;
    }

    setSaving(true);
    try {
      await apiRequest("/api/me", {
        method: "PATCH",
        body: JSON.stringify({
          displayName: name.trim(),
          defaultPriceType: priceType === "none" ? null : priceType,
          defaultPriceAmountSatang:
            priceType === "none" ? null : priceSatang,
        }),
      });
      setSaved(true);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "บันทึกไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <section className="card p-4">
        <h2 className="section-title mb-3">โปรไฟล์</h2>
        <label className="label" htmlFor="display-name">
          ชื่อที่ใช้แสดง
        </label>
        <input
          id="display-name"
          className="input"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={100}
          required
        />
      </section>

      <section className="card p-4">
        <h2 className="section-title mb-1">ราคาเริ่มต้น</h2>
        <p className="mb-3 text-[11px] leading-relaxed text-ink-400">
          ใช้เป็นค่า prefill เมื่อนักเรียนคนนั้นยังไม่เคยมีตารางสอน
          (ถ้ามีประวัติ ระบบจะใช้ราคาล่าสุดของนักเรียนก่อน)
        </p>

        <span className="label">รูปแบบราคาเริ่มต้น</span>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { value: "none", label: "ไม่ตั้ง" },
              { value: "per_hour", label: "ต่อชั่วโมง" },
              { value: "per_session", label: "ต่อครั้ง" },
            ] as const
          ).map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setPriceType(option.value)}
              className={`rounded-xl border px-2 py-2.5 text-xs font-bold transition ${
                priceType === option.value
                  ? "border-brand-600 bg-brand-50 text-brand-700"
                  : "border-ink-200 bg-white text-ink-500"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>

        {priceType !== "none" ? (
          <div className="mt-3">
            <label className="label" htmlFor="default-price">
              ราคาเริ่มต้น (บาท)
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-ink-400">
                ฿
              </span>
              <input
                id="default-price"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                className="input pl-8"
                value={priceText}
                onChange={(event) => setPriceText(event.target.value)}
                placeholder="0"
              />
            </div>
          </div>
        ) : null}
      </section>

      {error ? (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
          <Icon name="alert" size={15} className="mt-0.5 shrink-0" />
          {error}
        </div>
      ) : null}

      {saved ? (
        <div className="flex items-center gap-2 rounded-xl bg-brand-50 px-3.5 py-2.5 text-xs font-semibold text-brand-800">
          <Icon name="check" size={15} /> บันทึกแล้ว
        </div>
      ) : null}

      <button type="submit" className="btn-primary w-full" disabled={saving}>
        บันทึก
      </button>
    </form>
  );
}
