"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Markdown } from "@/components/markdown";
import { Icon } from "@/components/icons";
import { Alert, Button, Select, Spinner, cn } from "@/components/ui";
import type { Vehicle } from "@/lib/types";

export type ChatMessage = { id: string; role: "user" | "assistant"; content: string; safety?: boolean };

const SUGGESTIONS = [
  "Why is my car vibrating while braking?",
  "Why is my mileage decreasing?",
  "What could cause a clicking sound while starting?",
  "My car loses power while accelerating. What should I check?",
  "When might my next service be due?",
  "Is it safe to keep driving with the engine light on?",
];

export function Chat({
  conversationId,
  initialMessages,
  vehicles,
  defaultVehicleId,
  lockedVehicleLabel,
}: {
  conversationId: string | null;
  initialMessages: ChatMessage[];
  vehicles: Pick<Vehicle, "id" | "make" | "model" | "year" | "nickname">[];
  defaultVehicleId: string | null;
  lockedVehicleLabel?: string | null;
}) {
  const router = useRouter();
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [input, setInput] = useState("");
  const [vehicleId, setVehicleId] = useState(defaultVehicleId ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, loading]);

  async function send(text: string) {
    const message = text.trim();
    if (!message || loading) return;
    setError(null);
    setInput("");
    const optimistic: ChatMessage = { id: `local-${crypto.randomUUID()}`, role: "user", content: message };
    setMessages((m) => [...m, optimistic]);
    setLoading(true);
    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId, vehicleId: vehicleId || null, message }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        conversationId?: string;
        reply?: string;
        safety?: boolean;
        error?: string;
      };
      if (!res.ok || !data.reply) throw new Error(data.error ?? "The assistant could not reply.");
      setMessages((m) => [
        ...m.map((x) => (x.id === optimistic.id ? { ...x, safety: data.safety } : x)),
        { id: `ai-${crypto.randomUUID()}`, role: "assistant", content: data.reply!, safety: data.safety },
      ]);
      if (!conversationId && data.conversationId) {
        router.replace(`/assistant/${data.conversationId}`);
      } else {
        router.refresh();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setInput(message);
      setMessages((m) => m.filter((x) => x.id !== optimistic.id));
    } finally {
      setLoading(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    send(input);
  }

  const showSafety = messages.some((m) => m.safety);

  return (
    <div className="flex min-h-[60vh] flex-col rounded-2xl border border-white/12">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 p-4">
        {conversationId ? (
          <p className="text-sm text-white/60">{lockedVehicleLabel ? `Vehicle: ${lockedVehicleLabel}` : "General conversation"}</p>
        ) : (
          <div className="flex w-full items-center gap-3 sm:w-auto">
            <label htmlFor="chat-vehicle" className="shrink-0 text-sm text-white/60">
              Vehicle
            </label>
            <Select id="chat-vehicle" value={vehicleId} onChange={(e) => setVehicleId(e.target.value)} className="sm:w-72">
              <option value="">No specific vehicle</option>
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.nickname ? `${v.nickname} — ` : ""}
                  {v.year} {v.make} {v.model}
                </option>
              ))}
            </Select>
          </div>
        )}
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-4 md:p-6" aria-live="polite">
        {showSafety && (
          <Alert tone="critical" title="Safety first">
            Your message mentions a potentially dangerous symptom (brakes, steering, smoke, fuel, overheating). If the car
            is unsafe, stop when it is safe to do so, switch off the engine, and get professional inspection or towing.
            Emergency: 112.
          </Alert>
        )}
        {messages.length === 0 && (
          <div>
            <p className="text-sm text-white/60">
              Ask about a symptom, a sound, a warning light or maintenance. The assistant uses your vehicle profile and
              history, asks follow-up questions, and explains its uncertainty.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => send(s)}
                  className="rounded-full border border-white/15 px-3.5 py-2 text-left text-xs text-white/75 hover:border-white hover:text-white"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m) => (
          <div key={m.id} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
            <div
              className={cn(
                "max-w-[90%] rounded-2xl px-4 py-3 md:max-w-[80%]",
                m.role === "user" ? "bg-white text-sm text-black" : "border border-white/12 bg-white/[0.02]"
              )}
            >
              {m.role === "user" ? <p className="whitespace-pre-wrap">{m.content}</p> : <Markdown text={m.content} />}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex items-center gap-2 text-sm text-white/50">
            <Spinner /> Thinking about your car…
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form onSubmit={onSubmit} className="border-t border-white/10 p-3 md:p-4">
        {error && (
          <div className="mb-3">
            <Alert tone="warning">{error}</Alert>
          </div>
        )}
        <div className="flex items-end gap-2">
          <label htmlFor="chat-input" className="sr-only">
            Message
          </label>
          <textarea
            id="chat-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(input);
              }
            }}
            rows={1}
            maxLength={4000}
            placeholder="Describe the problem…"
            className="max-h-40 min-h-11 flex-1 resize-none rounded-xl border border-white/15 bg-black px-3.5 py-2.5 text-sm text-white placeholder:text-white/30 focus:border-white focus:outline-none"
          />
          <Button type="submit" disabled={loading || !input.trim()} aria-label="Send message" className="h-11 w-11 px-0">
            <Icon name="send" className="h-4 w-4" />
          </Button>
        </div>
        <p className="mt-2 text-[11px] text-white/35">
          AI suggestions are not a diagnosis. Enter to send, Shift+Enter for a new line.
        </p>
      </form>
    </div>
  );
}
