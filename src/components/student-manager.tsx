"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icons";
import { apiRequest, ApiError } from "@/lib/api-client";
import { formatBaht } from "@/lib/money";
import type { StudentWithStats } from "@/server/repositories/student-repository";

interface Props {
  students: StudentWithStats[];
}

export function StudentManager({ students }: Props) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [showNote, setShowNote] = useState(false);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editNote, setEditNote] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    if (!search) return students;
    return students.filter(
      (student) =>
        student.name.toLowerCase().includes(search) ||
        student.note.toLowerCase().includes(search),
    );
  }, [students, query]);

  async function handleAdd(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    setAdding(true);
    setError("");
    try {
      await apiRequest("/api/students", {
        method: "POST",
        body: JSON.stringify({ name: name.trim(), note: note.trim() }),
      });
      setName("");
      setNote("");
      setShowNote(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "เพิ่มนักเรียนไม่สำเร็จ");
    } finally {
      setAdding(false);
    }
  }

  function startEdit(student: StudentWithStats) {
    setEditingId(student.id);
    setEditName(student.name);
    setEditNote(student.note);
  }

  async function saveEdit(studentId: string) {
    if (!editName.trim()) return;
    setBusyId(studentId);
    setError("");
    try {
      await apiRequest(`/api/students/${studentId}`, {
        method: "PATCH",
        body: JSON.stringify({ name: editName.trim(), note: editNote.trim() }),
      });
      setEditingId(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "แก้ไขไม่สำเร็จ");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(student: StudentWithStats) {
    const ok = window.confirm(
      `ลบ “${student.name}”? นักเรียนที่มีตารางสอนอยู่จะลบไม่ได้`,
    );
    if (!ok) return;
    setBusyId(student.id);
    setError("");
    try {
      await apiRequest(`/api/students/${student.id}`, { method: "DELETE" });
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "ลบไม่สำเร็จ");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <section className="card mb-4 p-4">
        <h2 className="section-title mb-2">เพิ่มนักเรียน</h2>
        <form onSubmit={handleAdd} className="space-y-2">
          <div className="flex gap-2">
            <input
              className="input"
              placeholder="ชื่อนักเรียน เช่น น้องมิว"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={100}
              required
            />
            <button
              type="submit"
              className="btn-primary shrink-0 px-4"
              disabled={adding}
            >
              <Icon name="plus" size={18} />
              {adding ? "..." : "เพิ่ม"}
            </button>
          </div>
          {showNote ? (
            <input
              className="input"
              placeholder="หมายเหตุ เช่น เรียนวันอังคาร/พฤหัส"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={500}
            />
          ) : (
            <button
              type="button"
              onClick={() => setShowNote(true)}
              className="text-[11px] font-semibold text-ink-400"
            >
              + เพิ่มหมายเหตุ
            </button>
          )}
        </form>
      </section>

      {error ? (
        <div className="mb-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
          <Icon name="alert" size={15} className="mt-0.5 shrink-0" />
          {error}
        </div>
      ) : null}

      <div className="mb-3 flex items-center gap-2">
        <div className="relative flex-1">
          <Icon
            name="search"
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-300"
          />
          <input
            className="input py-2.5 pl-9"
            placeholder="ค้นหานักเรียน"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <span className="chip bg-ink-100 text-ink-500">
          {filtered.length} คน
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="card px-5 py-8 text-center">
          <p className="text-sm font-bold">
            {students.length === 0 ? "ยังไม่มีนักเรียน" : "ไม่พบนักเรียนที่ค้นหา"}
          </p>
          <p className="mt-1 text-xs text-ink-400">
            เพิ่มนักเรียนด้านบนเพื่อเริ่มลงตารางสอน
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((student) => (
            <div key={student.id} className="card p-3.5">
              {editingId === student.id ? (
                <div className="space-y-2">
                  <input
                    className="input"
                    value={editName}
                    onChange={(event) => setEditName(event.target.value)}
                    maxLength={100}
                  />
                  <input
                    className="input"
                    value={editNote}
                    onChange={(event) => setEditNote(event.target.value)}
                    placeholder="หมายเหตุ"
                    maxLength={500}
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => saveEdit(student.id)}
                      className="btn-primary flex-1 py-2 text-sm"
                      disabled={busyId === student.id}
                    >
                      บันทึก
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="btn-secondary flex-1 py-2 text-sm"
                    >
                      ยกเลิก
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-700">
                    {student.name.slice(0, 1)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">{student.name}</p>
                    <p className="truncate text-[11px] text-ink-400">
                      {student.sessionCount > 0
                        ? `${student.sessionCount} คาบ · ${formatBaht(
                            student.revenueSatang,
                          )}`
                        : student.note || "ยังไม่มีตารางสอน"}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Link
                      href={`/schedules/new?studentId=${student.id}`}
                      aria-label={`ลงตารางให้ ${student.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700"
                    >
                      <Icon name="plus" size={16} />
                    </Link>
                    <button
                      type="button"
                      onClick={() => startEdit(student)}
                      aria-label="แก้ไข"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-400 hover:bg-ink-100"
                    >
                      <Icon name="edit" size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(student)}
                      disabled={busyId === student.id}
                      aria-label="ลบ"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-300 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Icon name="trash" size={15} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
