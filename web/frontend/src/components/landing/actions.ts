"use server";

import { apiFetch, clientHeaders } from "@/lib/api";

export type VisitorMessage = { role: "user" | "assistant"; content: string };
export type VisitorAnswer = { reply: string | null; escalate: boolean; message?: string };

const ASSISTANT_WAIT_MS = 75_000; // l'API attend l'assistant jusqu'à ASSISTANT_TIMEOUT_SECONDS

/** Bulle « Une question ? » de la landing : question libre d'un visiteur, posée à l'assistant du support. */
export async function askVisitorAssistant(messages: VisitorMessage[]): Promise<VisitorAnswer> {
  const history = messages
    .map((m) => ({ role: m.role, content: m.content.trim().slice(0, 1000) }))
    .filter((m) => m.content)
    .slice(-12);
  if (history.at(-1)?.role !== "user") return { reply: null, escalate: false };
  try {
    const response = await apiFetch("/v1/questions/visitor", {
      method: "POST",
      body: JSON.stringify({ messages: history }),
      headers: await clientHeaders(),
      timeoutMs: ASSISTANT_WAIT_MS,
    });
    if (response.status === 429) {
      const { detail } = (await response.json()) as { detail: { message: string } };
      return { reply: null, escalate: false, message: detail.message };
    }
    if (!response.ok) return { reply: null, escalate: false };
    return (await response.json()) as VisitorAnswer;
  } catch {
    return { reply: null, escalate: false };
  }
}
