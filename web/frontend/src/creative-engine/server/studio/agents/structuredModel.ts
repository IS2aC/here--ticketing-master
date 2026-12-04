import { z } from "zod";
import type { Budget } from "../policy.ts";

// Adaptateur LLM du studio V2 : un appel, une sortie JSON validée par Zod. Pas de conversation entre agents,
// pas d'outil, pas de code exécuté. Une sortie illisible ou hors schéma a droit à UNE réparation de format
// (le modèle reçoit l'erreur), puis l'agent échoue. Chaque appel est réservé dans le budget avant de partir.

export type AgentRole = "art-director" | "design-planner" | "prompt-architect" | "art-critic";

export interface StructuredRequest<T> {
  readonly role: AgentRole;
  readonly system: string;
  /** Données de l'appel (JSON). Le contenu venu de l'organisateur y est une donnée, jamais une consigne. */
  readonly user: string;
  readonly schema: z.ZodType<T>;
  /** Nom du schéma pour le fournisseur (lettres, chiffres, tirets). */
  readonly name: string;
  /** Images jointes au message (Art Critic) : l'aperçu avec l'invité d'exemple, jamais une photo privée. */
  readonly images?: readonly { readonly mimeType: "image/jpeg" | "image/png"; readonly bytes: Uint8Array }[];
}

/** Port : le studio ne connaît que ça. Les tests fournissent un modèle simulé. */
export interface StructuredModel {
  complete<T>(request: StructuredRequest<T>, budget: Budget, signal?: AbortSignal): Promise<T>;
}

export type AgentErrorCode = "invalid_output" | "provider" | "timeout" | "aborted";

export class AgentError extends Error {
  constructor(
    readonly role: AgentRole,
    readonly code: AgentErrorCode,
    detail: string,
  ) {
    super(`${role} : ${detail}`);
    this.name = "AgentError";
  }
}

export interface ChatConfig {
  readonly baseUrl: string;
  readonly apiKey: string | null;
  readonly model: string;
  readonly timeoutMs: number;
}

const TEMPERATURE: Record<AgentRole, number> = { "art-director": 0.9, "design-planner": 0.4, "prompt-architect": 0.4, "art-critic": 0.2 };

type Outcome<T> = { ok: true; value: T } | { ok: false; error: string };

function parse<T>(schema: z.ZodType<T>, content: unknown): Outcome<T> {
  let json: unknown = content;
  if (typeof content === "string") {
    try {
      // Certains modèles entourent le JSON d'un bloc de code malgré la consigne.
      json = JSON.parse(content.replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, ""));
    } catch {
      return { ok: false, error: "la réponse n'est pas du JSON" };
    }
  }
  const parsed = schema.safeParse(json);
  if (parsed.success) return { ok: true, value: parsed.data };
  return { ok: false, error: parsed.error.issues.slice(0, 5).map((i) => `${i.path.join(".") || "racine"} : ${i.message}`).join(" ; ") };
}

/** Modèle compatible OpenAI (OpenRouter, ou serveur local), sortie structurée stricte. */
export function createChatModel(config: ChatConfig, fetchImpl: typeof fetch = fetch): StructuredModel {
  return {
    async complete<T>(request: StructuredRequest<T>, budget: Budget, signal?: AbortSignal): Promise<T> {
      const schema = z.toJSONSchema(request.schema, { target: "draft-7" });
      const user =
        request.images && request.images.length > 0
          ? [
              { type: "text", text: request.user },
              ...request.images.map((i) => ({ type: "image_url", image_url: { url: `data:${i.mimeType};base64,${Buffer.from(i.bytes).toString("base64")}` } })),
            ]
          : request.user;
      const messages: { role: "system" | "user" | "assistant"; content: unknown }[] = [
        { role: "system", content: request.system },
        { role: "user", content: user },
      ];
      for (let attempt = 0; attempt < 2; attempt++) {
        budget.reserve("llm");
        const started = Date.now();
        let response: Response;
        try {
          const timeout = AbortSignal.timeout(config.timeoutMs);
          response = await fetchImpl(`${config.baseUrl}/chat/completions`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}),
              "X-Title": "Here! Creative Engine V2",
            },
            signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
            body: JSON.stringify({
              model: config.model,
              temperature: TEMPERATURE[request.role],
              messages,
              response_format: { type: "json_schema", json_schema: { name: request.name, strict: true, schema } },
            }),
          });
        } catch (error) {
          if (signal?.aborted) throw new AgentError(request.role, "aborted", "annulé");
          const timedOut = error instanceof DOMException && error.name === "TimeoutError";
          // Pas de nouvel essai automatique : l'appel a pu être facturé.
          throw new AgentError(request.role, timedOut ? "timeout" : "provider", timedOut ? "délai dépassé" : "fournisseur injoignable");
        }
        // Journal sans donnée personnelle : rôle, statut, durée.
        console.info(`Studio V2 · ${request.role} · ${response.status} · ${Date.now() - started} ms`);
        if (!response.ok) throw new AgentError(request.role, "provider", `le fournisseur répond ${response.status}`);
        const body = (await response.json().catch(() => null)) as { choices?: { message?: { content?: unknown } }[] } | null;
        const content = body?.choices?.[0]?.message?.content;
        const outcome = parse(request.schema, content);
        if (outcome.ok) return outcome.value;
        if (attempt === 1) throw new AgentError(request.role, "invalid_output", outcome.error);
        messages.push(
          { role: "assistant", content: typeof content === "string" ? content.slice(0, 8000) : JSON.stringify(content ?? null).slice(0, 8000) },
          { role: "user", content: `Ta réponse ne respecte pas le schéma : ${outcome.error}. Renvoie uniquement le JSON corrigé.` },
        );
      }
      throw new AgentError(request.role, "invalid_output", "réponse invalide");
    },
  };
}
