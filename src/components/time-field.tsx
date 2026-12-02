"use client";

import { formatTimeThai } from "@/lib/datetime";

const HOURS = Array.from({ length: 24 }, (_, index) =>
  String(index).padStart(2, "0"),
);
const MINUTES = Array.from({ length: 60 }, (_, index) =>
  String(index).padStart(2, "0"),
);

interface TimeFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}

/**
 * ช่องเลือกเวลาแบบ 24 ชั่วโมง (16.00 น.)
 * ใช้แทน <input type="time"> เพราะเบราว์เซอร์บาง locale แสดงเป็น 04:00 PM
 */
export function TimeField({ id, label, value, onChange }: TimeFieldProps) {
  const [rawHour, rawMinute] = value.split(":");
  const hour = HOURS.includes(rawHour) ? rawHour : "00";
  const minute = MINUTES.includes(rawMinute) ? rawMinute : "00";
  const hourId = `${id}-hour`;
  const minuteId = `${id}-minute`;

  return (
    <div
      className="min-w-0"
      role="group"
      aria-label={`${label} ${formatTimeThai(value)} นาฬิกา`}
    >
      <label className="label" htmlFor={hourId}>
        {label}
      </label>
      <div className="input flex items-center justify-center gap-0.5 px-2 focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-500/10">
        <select
          id={hourId}
          aria-label={`${label} ชั่วโมง`}
          className="w-9 appearance-none bg-transparent text-center font-semibold outline-none"
          value={hour}
          onChange={(event) => onChange(`${event.target.value}:${minute}`)}
        >
          {HOURS.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        <span aria-hidden="true" className="font-bold text-ink-400">
          .
        </span>
        <select
          id={minuteId}
          aria-label={`${label} นาที`}
          className="w-9 appearance-none bg-transparent text-center font-semibold outline-none"
          value={minute}
          onChange={(event) => onChange(`${hour}:${event.target.value}`)}
        >
          {MINUTES.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        <span
          aria-hidden="true"
          className="pl-0.5 text-[11px] font-semibold text-ink-400"
        >
          น.
        </span>
      </div>
    </div>
  );
}
