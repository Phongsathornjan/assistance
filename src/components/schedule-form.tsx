"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icons";
import { TimeField } from "@/components/time-field";
import { apiRequest, ApiError } from "@/lib/api-client";
import {
  addDays,
  formatDateHeading,
  formatHours,
  minutesBetweenTimes,
} from "@/lib/datetime";
import {
  bahtToSatang,
  calcScheduleRevenueSatang,
  formatBaht,
  satangToBahtInput,
} from "@/lib/money";
import type { PriceType, Schedule } from "@/types";

export interface ScheduleFormStudent {
  id: string;
  name: string;
}

export interface ScheduleFormInitial {
  studentId: string;
  date: string;
  startTime: string;
  endTime: string;
  priceType: "per_hour" | "per_session";
  priceAmountSatang: number;
  note: string;
}

interface Props {
  mode: "create" | "edit";
  scheduleId?: string;
  students: ScheduleFormStudent[];
  initial: ScheduleFormInitial;
  today: string;
}

function addMinutesToTime(time: string, minutes: number): string {
  const [hour, minute] = time.split(":").map(Number);
  const total = Math.min(hour * 60 + minute + minutes, 23 * 60 + 59);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(
    total % 60,
  ).padStart(2, "0")}`;
}

const DURATION_PRESETS = [
  { label: "1 ชม.", minutes: 60 },
  { label: "1.5 ชม.", minutes: 90 },
  { label: "2 ชม.", minutes: 120 },
  { label: "3 ชม.", minutes: 180 },
];

export function ScheduleForm({
  mode,
  scheduleId,
  students,
  initial,
  today,
}: Props) {
  const router = useRouter();
  const [studentOptions, setStudentOptions] = useState(students);
  const [studentId, setStudentId] = useState(
    initial.studentId || students[0]?.id || "",
  );
  const [date, setDate] = useState(initial.date);
  const [startTime, setStartTime] = useState(initial.startTime);
  const [endTime, setEndTime] = useState(initial.endTime);
  const [priceType, setPriceType] = useState<"per_hour" | "per_session">(
    initial.priceType,
  );
  const [priceText, setPriceText] = useState(
    initial.priceAmountSatang > 0
      ? satangToBahtInput(initial.priceAmountSatang)
      : "",
  );
  const [note, setNote] = useState(initial.note);
  const [prefillHint, setPrefillHint] = useState("");
  const [showAddStudent, setShowAddStudent] = useState(students.length === 0);
  const [newStudentName, setNewStudentName] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const requestRef = useRef(0);

  const minutes = minutesBetweenTimes(startTime, endTime);
  const priceSatang = bahtToSatang(priceText || "0");
  const previewRevenue =
    Number.isFinite(priceSatang) && minutes > 0
      ? calcScheduleRevenueSatang(priceType, priceSatang, minutes)
      : 0;

  const durationLabel = formatHours(minutes);

  useEffect(() => {
    if (mode !== "create" || !studentId) return;
    const current = ++requestRef.current;
    apiRequest<{
      priceType: PriceType | null;
      priceAmountSatang: number | null;
      source: "student" | "default" | "none";
    }>(`/api/prefill?studentId=${encodeURIComponent(studentId)}`)
      .then((result) => {
        if (requestRef.current !== current) return;
        if (result.priceType === "per_hour" || result.priceType === "per_session") {
          setPriceType(result.priceType);
        }
        if (result.priceAmountSatang !== null) {
          setPriceText(satangToBahtInput(result.priceAmountSatang));
        }
        setPrefillHint(
          result.source === "student"
            ? "เติมราคาล่าสุดของนักเรียนคนนี้ให้แล้ว"
            : result.source === "default"
              ? "เติมราคาเริ่มต้นของคุณให้แล้ว"
              : "",
        );
      })
      .catch(() => {
        /* prefill เป็นเพียงตัวช่วย ไม่ควรบล็อกการกรอก */
      });
  }, [studentId, mode]);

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
    if (minutes <= 0) {
      setError("เวลาสิ้นสุดต้องหลังเวลาเริ่ม");
      return;
    }
    if (!Number.isFinite(priceSatang) || priceSatang < 0) {
      setError("กรุณากรอกราคาให้ถูกต้อง");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        studentId,
        date,
        startTime,
        endTime,
        priceType,
        priceAmountSatang: priceSatang,
        note: note.trim(),
      };
      if (mode === "edit" && scheduleId) {
        await apiRequest<Schedule>(`/api/schedules/${scheduleId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        router.push(`/schedules/${scheduleId}`);
      } else {
        await apiRequest<Schedule>("/api/schedules", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        router.push(`/schedules?date=${date}`);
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
          <span className="label mb-0">นักเรียน</span>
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
              onClick={() => setStudentId(student.id)}
              className={`shrink-0 rounded-full border px-3.5 py-2 text-sm font-semibold transition ${
                studentId === student.id
                  ? "border-brand-600 bg-brand-600 text-white"
                  : "border-ink-200 bg-white text-ink-600"
              }`}
            >
              {student.name}
            </button>
          ))}
          {studentOptions.length === 0 && !showAddStudent ? (
            <p className="px-1 py-2 text-xs text-ink-400">
              ยังไม่มีนักเรียน กด “+ นักเรียนใหม่”
            </p>
          ) : null}
        </div>

        {showAddStudent ? (
          <div className="mt-2 flex gap-2">
            <input
              className="input"
              placeholder="ชื่อนักเรียน เช่น น้องมิว"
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

        {prefillHint ? (
          <p className="mt-2 flex items-center gap-1 text-[11px] font-medium text-brand-700">
            <Icon name="sparkles" size={12} /> {prefillHint}
          </p>
        ) : null}
      </section>

      <section className="card p-4">
        <label className="label" htmlFor="schedule-date">
          วันที่สอน
        </label>
        <input
          id="schedule-date"
          type="date"
          className="input"
          value={date}
          onChange={(event) => setDate(event.target.value)}
          required
        />
        <p className="mt-1.5 text-xs font-medium text-brand-700">
          {formatDateHeading(date)}
        </p>
        <div className="mt-2 flex gap-2">
          <button
            type="button"
            onClick={() => setDate(today)}
            className={`chip border ${
              date === today
                ? "border-brand-600 bg-brand-50 text-brand-700"
                : "border-ink-200 text-ink-500"
            }`}
          >
            วันนี้
          </button>
          <button
            type="button"
            onClick={() => setDate(addDays(today, 1))}
            className={`chip border ${
              date === addDays(today, 1)
                ? "border-brand-600 bg-brand-50 text-brand-700"
                : "border-ink-200 text-ink-500"
            }`}
          >
            พรุ่งนี้
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <TimeField
            id="start-time"
            label="เริ่ม"
            value={startTime}
            onChange={setStartTime}
          />
          <TimeField
            id="end-time"
            label="จบ"
            value={endTime}
            onChange={setEndTime}
          />
        </div>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {DURATION_PRESETS.map((preset) => {
            const target = addMinutesToTime(startTime, preset.minutes);
            const active = endTime === target && minutes > 0;
            return (
              <button
                key={preset.minutes}
                type="button"
                onClick={() => setEndTime(target)}
                className={`chip border ${
                  active
                    ? "border-brand-600 bg-brand-50 text-brand-700"
                    : "border-ink-200 text-ink-500"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <p className="mt-2 flex items-center gap-1 text-xs text-ink-400">
          <Icon name="clock" size={13} />
          {minutes > 0 ? `รวม ${durationLabel}` : "เลือกเวลาเริ่ม–จบ"}
        </p>
      </section>

      <section className="card p-4">
        <span className="label">รูปแบบราคา</span>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              { value: "per_hour", label: "ต่อชั่วโมง" },
              { value: "per_session", label: "ต่อครั้ง" },
            ] as const
          ).map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setPriceType(option.value)}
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
          <label className="label" htmlFor="price">
            ราคา (บาท)
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-ink-400">
              ฿
            </span>
            <input
              id="price"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              className="input pl-8"
              placeholder="0"
              value={priceText}
              onChange={(event) => setPriceText(event.target.value)}
            />
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between rounded-xl bg-brand-50/70 px-3.5 py-3">
          <span className="text-xs font-semibold text-brand-800">
            รายได้ที่คำนวณได้
          </span>
          <span className="text-base font-extrabold text-brand-800">
            {formatBaht(previewRevenue)}
          </span>
        </div>
      </section>

      <section className="card p-4">
        <label className="label" htmlFor="note">
          หมายเหตุ (ไม่บังคับ)
        </label>
        <textarea
          id="note"
          className="input min-h-20 resize-y"
          placeholder="เช่น เตรียมชีทบทที่ 3"
          maxLength={1000}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </section>

      {error ? (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700">
          <Icon name="alert" size={18} className="mt-0.5 shrink-0" />
          {error}
        </div>
      ) : null}

      <button type="submit" className="btn-primary w-full" disabled={submitting}>
        {submitting ? "กำลังบันทึก..." : mode === "edit" ? "บันทึกการแก้ไข" : "บันทึกตารางสอน"}
      </button>
    </form>
  );
}
