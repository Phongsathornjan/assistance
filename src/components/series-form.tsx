"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icons";
import { TimeField } from "@/components/time-field";
import { apiRequest, ApiError } from "@/lib/api-client";
import {
  addDays,
  formatDateMedium,
  formatHours,
  minutesBetweenTimes,
  weekdayFull,
  weekdayShort,
} from "@/lib/datetime";
import {
  bahtToSatang,
  formatBaht,
  satangToBahtInput,
} from "@/lib/money";
import { computeSeriesPricing } from "@/lib/series";
import type { ScheduleSeries } from "@/types";

import type { ScheduleFormStudent } from "@/components/schedule-form";

export interface SeriesFormInitial {
  studentId: string;
  title: string;
  weekday: number;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  priceType: "per_hour" | "package";
  priceAmountSatang: number;
}

interface Props {
  mode: "create" | "edit";
  seriesId?: string;
  students: ScheduleFormStudent[];
  initial: SeriesFormInitial;
}

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 0];

function addMinutesToTime(time: string, minutes: number): string {
  const [hour, minute] = time.split(":").map(Number);
  const total = Math.min(hour * 60 + minute + minutes, 23 * 60 + 59);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(
    total % 60,
  ).padStart(2, "0")}`;
}

export function SeriesForm({
  mode,
  seriesId,
  students,
  initial,
}: Props) {
  const router = useRouter();
  const [studentOptions, setStudentOptions] = useState(students);
  const [studentId, setStudentId] = useState(
    initial.studentId || students[0]?.id || "",
  );
  const [title, setTitle] = useState(initial.title);
  const [weekday, setWeekday] = useState(initial.weekday);
  const [startDate, setStartDate] = useState(initial.startDate);
  const [endDate, setEndDate] = useState(initial.endDate);
  const [startTime, setStartTime] = useState(initial.startTime);
  const [endTime, setEndTime] = useState(initial.endTime);
  const [priceType, setPriceType] = useState<"per_hour" | "package">(
    initial.priceType,
  );
  const [priceText, setPriceText] = useState(
    initial.priceAmountSatang > 0
      ? satangToBahtInput(initial.priceAmountSatang)
      : "",
  );
  const [showAddStudent, setShowAddStudent] = useState(students.length === 0);
  const [newStudentName, setNewStudentName] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const priceTouched = useRef(false);

  useEffect(() => {
    if (mode !== "create" || !studentId || priceTouched.current) return;
    let active = true;
    apiRequest<{
      priceType: string | null;
      priceAmountSatang: number | null;
      source: string;
    }>(`/api/prefill?studentId=${encodeURIComponent(studentId)}`)
      .then((result) => {
        if (
          active &&
          !priceTouched.current &&
          result.priceType === "per_hour" &&
          result.priceAmountSatang !== null
        ) {
          setPriceType("per_hour");
          setPriceText(satangToBahtInput(result.priceAmountSatang));
        }
      })
      .catch(() => {
        /* prefill เป็นเพียงตัวช่วย */
      });
    return () => {
      active = false;
    };
  }, [studentId, mode]);

  const priceSatang = bahtToSatang(priceText || "0");
  const minutes = minutesBetweenTimes(startTime, endTime);
  const pricing = useMemo(
    () =>
      computeSeriesPricing({
        weekday,
        startDate,
        endDate,
        startTime,
        endTime,
        priceType,
        priceAmountSatang: Number.isFinite(priceSatang) ? priceSatang : 0,
      }),
    [weekday, startDate, endDate, startTime, endTime, priceType, priceSatang],
  );

  const perOccurrenceLabel =
    pricing.perOccurrenceSatang.length === 0
      ? formatBaht(0)
      : pricing.perOccurrenceSatang[0] ===
          pricing.perOccurrenceSatang[pricing.perOccurrenceSatang.length - 1]
        ? formatBaht(pricing.perOccurrenceSatang[0])
        : `${formatBaht(Math.min(...pricing.perOccurrenceSatang))}–${formatBaht(
            Math.max(...pricing.perOccurrenceSatang),
          )}`;

  async function handleAddStudent() {
    const name = newStudentName.trim();
    if (!name) return;
    setError("");
    try {
      const student = await apiRequest<{ id: string; name: string }>(
        "/api/students",
        { method: "POST", body: JSON.stringify({ name }) },
      );
      setStudentOptions((prev) => [...prev, student]);
      setStudentId(student.id);
      if (!title) setTitle(student.name);
      setNewStudentName("");
      setShowAddStudent(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "เพิ่มนักเรียนไม่สำเร็จ");
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (!studentId) {
      setError("กรุณาเลือกนักเรียน");
      return;
    }
    if (startDate > endDate) {
      setError("วันที่เริ่มต้องไม่หลังวันที่สิ้นสุด");
      return;
    }
    if (minutes <= 0) {
      setError("เวลาสิ้นสุดต้องหลังเวลาเริ่ม");
      return;
    }
    if (pricing.occurrenceCount === 0) {
      setError("ช่วงวันที่ที่เลือกไม่มีวันตรงกับวันที่ระบุ");
      return;
    }
    if (!Number.isFinite(priceSatang) || priceSatang < 0) {
      setError("กรุณากรอกราคาให้ถูกต้อง");
      return;
    }
    if (priceType === "package" && priceSatang <= 0) {
      setError("ราคาเหมาต้องมากกว่า 0");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        studentId,
        title: title.trim(),
        weekday,
        startDate,
        endDate,
        startTime,
        endTime,
        priceType,
        priceAmountSatang: priceSatang,
      };
      if (mode === "edit" && seriesId) {
        await apiRequest<{ series: ScheduleSeries }>(
          `/api/schedule-series/${seriesId}`,
          { method: "PATCH", body: JSON.stringify(payload) },
        );
        router.push(`/series/${seriesId}`);
      } else {
        const detail = await apiRequest<{ series: ScheduleSeries }>(
          "/api/schedule-series",
          { method: "POST", body: JSON.stringify(payload) },
        );
        router.push(`/series/${detail.series.id}`);
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "บันทึกไม่สำเร็จ");
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pb-4">
      <section className="card p-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="label mb-0">นักเรียน / เจ้าของคลาส</span>
          <button
            type="button"
            onClick={() => setShowAddStudent((value) => !value)}
            className="text-xs font-bold text-brand-700"
          >
            {showAddStudent ? "ปิด" : "+ นักเรียนใหม่"}
          </button>
        </div>
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {studentOptions.map((student) => (
            <button
              key={student.id}
              type="button"
              onClick={() => {
                setStudentId(student.id);
                if (!title.trim()) setTitle(student.name);
              }}
              className={`shrink-0 rounded-full border px-3.5 py-2 text-sm font-semibold transition ${
                studentId === student.id
                  ? "border-brand-600 bg-brand-600 text-white"
                  : "border-ink-200 bg-white text-ink-600"
              }`}
            >
              {student.name}
            </button>
          ))}
        </div>
        {showAddStudent ? (
          <div className="mt-2 flex gap-2">
            <input
              className="input"
              placeholder="ชื่อนักเรียน"
              value={newStudentName}
              onChange={(event) => setNewStudentName(event.target.value)}
              maxLength={100}
            />
            <button
              type="button"
              onClick={handleAddStudent}
              className="btn-secondary shrink-0 px-4"
            >
              เพิ่ม
            </button>
          </div>
        ) : null}
        <div className="mt-3">
          <label className="label" htmlFor="series-title">
            ชื่อคลาส (ไม่บังคับ)
          </label>
          <input
            id="series-title"
            className="input"
            placeholder="เช่น คลาสคณิต ม.3"
            maxLength={200}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </div>
      </section>

      <section className="card p-4">
        <span className="label">สอนทุกวัน</span>
        <div className="grid grid-cols-7 gap-1.5">
          {WEEKDAYS.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setWeekday(value)}
              aria-label={weekdayFull(value)}
              className={`rounded-xl py-2.5 text-xs font-bold transition ${
                weekday === value
                  ? "bg-brand-600 text-white"
                  : "bg-ink-50 text-ink-500"
              }`}
            >
              {weekdayShort(value)}
            </button>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="series-start-date">
              เริ่มวันที่
            </label>
            <input
              id="series-start-date"
              type="date"
              className="input"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
              required
            />
          </div>
          <div>
            <label className="label" htmlFor="series-end-date">
              ถึงวันที่
            </label>
            <input
              id="series-end-date"
              type="date"
              className="input"
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
              required
            />
          </div>
        </div>
        <p className="mt-1.5 text-xs font-medium text-brand-700">
          {formatDateMedium(startDate)} – {formatDateMedium(endDate)}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {[4, 8, 12].map((weeks) => {
            const target = addDays(startDate, weeks * 7 - 1);
            return (
              <button
                key={weeks}
                type="button"
                onClick={() => setEndDate(target)}
                className={`chip border ${
                  endDate === target
                    ? "border-brand-600 bg-brand-50 text-brand-700"
                    : "border-ink-200 text-ink-500"
                }`}
              >
                {weeks} สัปดาห์
              </button>
            );
          })}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <TimeField
            id="series-start-time"
            label="เวลาเริ่ม"
            value={startTime}
            onChange={setStartTime}
          />
          <TimeField
            id="series-end-time"
            label="เวลาจบ"
            value={endTime}
            onChange={setEndTime}
          />
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {[
            { label: "1 ชม.", minutes: 60 },
            { label: "1.5 ชม.", minutes: 90 },
            { label: "2 ชม.", minutes: 120 },
          ].map((preset) => {
            const target = addMinutesToTime(startTime, preset.minutes);
            return (
              <button
                key={preset.minutes}
                type="button"
                onClick={() => setEndTime(target)}
                className={`chip border ${
                  endTime === target
                    ? "border-brand-600 bg-brand-50 text-brand-700"
                    : "border-ink-200 text-ink-500"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </section>

      <section className="card p-4">
        <span className="label">รูปแบบราคา</span>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              { value: "per_hour", label: "ต่อชั่วโมง" },
              { value: "package", label: "เหมาทั้งคลาส" },
            ] as const
          ).map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => {
                priceTouched.current = true;
                setPriceType(option.value);
              }}
              className={`rounded-xl border px-3 py-3 text-sm font-bold transition ${
                priceType === option.value
                  ? "border-brand-600 bg-brand-50 text-brand-700"
                  : "border-ink-200 bg-white text-ink-500"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>

        <div className="mt-3">
          <label className="label" htmlFor="series-price">
            {priceType === "package"
              ? "ราคาเหมาทั้งคลาส (บาท)"
              : "ราคาต่อชั่วโมง (บาท)"}
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-ink-400">
              ฿
            </span>
            <input
              id="series-price"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              className="input pl-8"
              placeholder="0"
              value={priceText}
              onChange={(event) => {
                priceTouched.current = true;
                setPriceText(event.target.value);
              }}
            />
          </div>
        </div>
      </section>

      <section className="card overflow-hidden">
        <div className="border-b border-ink-100 bg-ink-50/60 px-4 py-3">
          <p className="text-xs font-bold text-ink-600">ตัวอย่างที่ระบบจะสร้าง</p>
        </div>
        <div className="grid grid-cols-2 gap-3 p-4">
          <PreviewItem
            label="จำนวนครั้ง"
            value={
              pricing.occurrenceCount > 0
                ? `${pricing.occurrenceCount} ครั้ง`
                : "—"
            }
          />
          <PreviewItem
            label="ชั่วโมงต่อครั้ง"
            value={
              minutes > 0
                ? formatHours(minutes)
                : "—"
            }
          />
          <PreviewItem
            label="รายได้ต่อครั้ง"
            value={
              pricing.occurrenceCount > 0 ? perOccurrenceLabel : "—"
            }
          />
          <PreviewItem
            label="ราคาต่อชั่วโมง"
            value={
              pricing.pricePerHourSatang > 0
                ? formatBaht(pricing.pricePerHourSatang)
                : "—"
            }
          />
          <PreviewItem
            label="รายได้รวมทั้งคลาส"
            value={pricing.totalSatang > 0 ? formatBaht(pricing.totalSatang) : "—"}
            highlight
          />
          <PreviewItem
            label="ช่วงวันที่"
            value={
              pricing.dates.length > 0
                ? `${formatDateMedium(pricing.dates[0])} – ${formatDateMedium(
                    pricing.dates[pricing.dates.length - 1],
                  )}`
                : "—"
            }
          />
        </div>
        {pricing.dates.length > 0 ? (
          <div className="flex flex-wrap gap-1.5 border-t border-ink-100 px-4 py-3">
            {pricing.dates.slice(0, 8).map((item) => (
              <span
                key={item}
                className="chip bg-brand-50 text-[11px] text-brand-700"
              >
                {formatDateMedium(item)}
              </span>
            ))}
            {pricing.dates.length > 8 ? (
              <span className="chip bg-ink-50 text-[11px] text-ink-500">
                +{pricing.dates.length - 8}
              </span>
            ) : null}
          </div>
        ) : null}
      </section>

      {error ? (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700">
          <Icon name="alert" size={18} className="mt-0.5 shrink-0" />
          {error}
        </div>
      ) : null}

      <button
        type="submit"
        className="btn-primary w-full"
        disabled={submitting || pricing.occurrenceCount === 0}
      >
        {submitting
          ? "กำลังบันทึก..."
          : mode === "edit"
            ? "บันทึกการแก้ไขทั้งคลาส"
            : "สร้างคลาสต่อเนื่อง"}
      </button>
    </form>
  );
}

function PreviewItem({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div>
      <p className="text-[11px] font-medium text-ink-400">{label}</p>
      <p
        className={`mt-0.5 text-sm font-bold ${
          highlight ? "text-brand-700" : "text-ink-800"
        }`}
      >
        {value}
      </p>
    </div>
  );
}
