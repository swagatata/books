"use client";

import { useEffect, useRef, useState } from "react";
import type { Message } from "@/lib/db/queries";

const POLL_INTERVAL_MS = 5000;

export function ChatThread({
  requestId,
  currentUserId,
  initialMessages,
}: {
  requestId: string;
  currentUserId: string;
  initialMessages: Message[];
}) {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const messagesRef = useRef(messages);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    let cancelled = false;
    const poll = async () => {
      const lastId = messagesRef.current.at(-1)?.id;
      const url = lastId
        ? `/api/requests/${requestId}/messages?after=${lastId}`
        : `/api/requests/${requestId}/messages`;
      try {
        const res = await fetch(url);
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { messages: Message[] };
        if (data.messages.length > 0 && !cancelled) {
          setMessages((prev) => [...prev, ...data.messages]);
        }
      } catch {
        // Transient network hiccup — the next poll tick will retry.
      }
    };
    const interval = setInterval(poll, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [requestId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function send() {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch(`/api/requests/${requestId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: text }),
      });
      const data = (await res.json()) as { message?: Message; error?: string };
      if (!res.ok || !data.message) {
        setError(data.error ?? "Couldn't send. Try again.");
        return;
      }
      setMessages((prev) => [...prev, data.message!]);
      setDraft("");
    } catch {
      setError("Couldn't send. Check your connection.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex flex-col">
      <div className="h-[55dvh] space-y-2 overflow-y-auto px-4 py-3 sm:h-[60vh]">
        {messages.length === 0 && (
          <p className="py-8 text-center text-sm text-ink-400">Say hello to get things moving.</p>
        )}
        {messages.map((m) => {
          const mine = m.senderId === currentUserId;
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm ${
                  mine
                    ? "rounded-br-sm bg-shelf-600 text-white"
                    : "rounded-bl-sm bg-shelf-100 text-ink-800 dark:bg-ink-700 dark:text-shelf-50"
                }`}
              >
                {m.body}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {error && <p className="px-4 text-sm text-red-600 dark:text-red-400">{error}</p>}

      <div className="flex items-end gap-2 border-t border-shelf-200 p-3 dark:border-ink-800">
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          rows={1}
          placeholder="Message…"
          className="min-h-11 flex-1 resize-none rounded-xl border border-shelf-200 bg-white px-3.5 py-2.5 text-base outline-none focus:border-shelf-400 dark:border-ink-700 dark:bg-ink-900"
        />
        <button
          type="button"
          onClick={send}
          disabled={sending || !draft.trim()}
          className="min-h-11 shrink-0 rounded-xl bg-shelf-600 px-4 text-sm font-semibold text-white disabled:opacity-50"
        >
          Send
        </button>
      </div>
    </div>
  );
}
