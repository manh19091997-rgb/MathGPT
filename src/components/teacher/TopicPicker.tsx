"use client";

import { useCallback, useEffect, useState } from "react";

import { confirmDialog } from "@/components/ui/ConfirmDialog";
import { OTHER_TOPIC } from "@/lib/topics";

interface Topic {
  id: string;
  name: string;
}

const ADD_NEW = "__add_new__";

const inputClass =
  "rounded-2xl border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-sm text-blue-950 focus:border-blue-400 focus:bg-white focus:outline-none";

async function callApi(url: string, init?: RequestInit) {
  const response = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json" },
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error?.message ?? "Có lỗi xảy ra, vui lòng thử lại.");
  }
  return data;
}

export default function TopicPicker({
  grade,
  value,
  onChange,
}: {
  grade: number | undefined;
  value: string;
  onChange: (topic: string) => void;
}) {
  const [loaded, setLoaded] = useState<{ grade: number; topics: Topic[] } | null>(
    null,
  );
  const [adding, setAdding] = useState(false);
  const [managing, setManaging] = useState(false);
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  const topics = loaded && loaded.grade === grade ? loaded.topics : null;

  const fetchTopics = useCallback(async (): Promise<Topic[]> => {
    const data = await callApi(`/api/teacher/topics?grade=${grade}`);
    return data.topics;
  }, [grade]);

  const reload = async () => {
    if (grade) setLoaded({ grade, topics: await fetchTopics() });
  };

  useEffect(() => {
    if (!grade) return;
    let cancelled = false;
    fetchTopics()
      .then((list) => {
        if (cancelled) return;
        setMessage(null);
        setLoaded({ grade, topics: list });
      })
      .catch((error: Error) => {
        if (!cancelled) setMessage(error.message);
      });
    return () => {
      cancelled = true;
    };
  }, [grade, fetchTopics]);

  const attempt = async (action: () => Promise<void>) => {
    setMessage(null);
    try {
      await action();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Có lỗi xảy ra.");
    }
  };

  const addTopic = () =>
    attempt(async () => {
      const data = await callApi("/api/teacher/topics", {
        method: "POST",
        body: JSON.stringify({ grade, name: newName }),
      });
      await reload();
      onChange(data.topic.name);
      setNewName("");
      setAdding(false);
    });

  const renameTopic = (topic: Topic) =>
    attempt(async () => {
      await callApi(`/api/teacher/topics/${topic.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name: editName }),
      });
      if (value === topic.name) onChange(editName.trim());
      setEditingId(null);
      await reload();
    });

  const removeTopic = (topic: Topic) =>
    attempt(async () => {
      const { assignmentCount } = await callApi(
        `/api/teacher/topics/${topic.id}`,
      );
      const confirmed = await confirmDialog({
        title: `Xóa dạng bài "${topic.name}"?`,
        message:
          assignmentCount > 0
            ? `${assignmentCount} bài tập đang dùng dạng này sẽ chuyển về "Chưa chọn".`
            : "Dạng bài này chưa có bài tập nào dùng.",
        confirmLabel: "Xóa",
        danger: true,
      });
      if (!confirmed) return;
      await callApi(`/api/teacher/topics/${topic.id}`, { method: "DELETE" });
      if (value === topic.name) onChange("");
      await reload();
    });

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-blue-900">Dạng bài</span>
        {grade ? (
          <button
            type="button"
            onClick={() => setManaging((open) => !open)}
            className="text-xs font-medium text-blue-600 hover:underline"
          >
            {managing ? "Đóng quản lý" : "Quản lý dạng bài"}
          </button>
        ) : null}
      </div>

      <select
        value={adding ? ADD_NEW : value}
        onChange={(event) => {
          if (event.target.value === ADD_NEW) {
            setAdding(true);
            return;
          }
          setAdding(false);
          onChange(event.target.value);
        }}
        className={inputClass}
      >
        <option value="">Chưa chọn</option>
        {topics?.map((topic) => (
          <option key={topic.id} value={topic.name}>
            {topic.name}
          </option>
        ))}
        {topics && value && value !== OTHER_TOPIC && !topics.some((t) => t.name === value) ? (
          <option value={value}>{value} (không còn trong danh sách)</option>
        ) : null}
        <option value={OTHER_TOPIC}>{OTHER_TOPIC}</option>
        <option value={ADD_NEW}>+ Thêm dạng bài mới…</option>
      </select>

      {adding ? (
        <div className="flex gap-2">
          <input
            autoFocus
            value={newName}
            maxLength={100}
            placeholder="Tên dạng bài mới"
            onChange={(event) => setNewName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                addTopic();
              }
            }}
            className={`${inputClass} flex-1`}
          />
          <button
            type="button"
            onClick={addTopic}
            className="rounded-2xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Thêm
          </button>
          <button
            type="button"
            onClick={() => {
              setAdding(false);
              setNewName("");
            }}
            className="rounded-2xl border border-blue-200 px-4 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50"
          >
            Hủy
          </button>
        </div>
      ) : null}

      {managing ? (
        <ul className="flex flex-col gap-1 rounded-2xl border border-blue-100 bg-blue-50/40 p-3">
          {(topics ?? []).map((topic) => (
            <li key={topic.id} className="flex items-center gap-2 text-sm">
              {editingId === topic.id ? (
                <>
                  <input
                    autoFocus
                    value={editName}
                    maxLength={100}
                    onChange={(event) => setEditName(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") renameTopic(topic);
                      if (event.key === "Escape") setEditingId(null);
                    }}
                    className={`${inputClass} flex-1 py-1.5`}
                  />
                  <button
                    type="button"
                    onClick={() => renameTopic(topic)}
                    className="text-xs font-semibold text-blue-600 hover:underline"
                  >
                    Lưu
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="text-xs text-blue-500 hover:underline"
                  >
                    Hủy
                  </button>
                </>
              ) : (
                <>
                  <span className="flex-1 text-blue-950">{topic.name}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(topic.id);
                      setEditName(topic.name);
                    }}
                    className="text-xs font-semibold text-blue-600 hover:underline"
                  >
                    Sửa
                  </button>
                  <button
                    type="button"
                    onClick={() => removeTopic(topic)}
                    className="text-xs font-semibold text-red-600 hover:underline"
                  >
                    Xóa
                  </button>
                </>
              )}
            </li>
          ))}
          {topics?.length === 0 ? (
            <li className="text-sm text-blue-600">Chưa có dạng bài nào.</li>
          ) : null}
        </ul>
      ) : null}

      {message ? <p className="text-xs text-red-600">{message}</p> : null}
    </div>
  );
}
