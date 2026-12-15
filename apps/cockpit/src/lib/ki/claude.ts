import "server-only";
import Anthropic from "@anthropic-ai/sdk";

// Anbindung an Claude (Anthropic-API). Der Schlüssel steht nur in infra/.env auf dem Server
// (ANTHROPIC_API_KEY) und wird nur dem Worker-Container mitgegeben.
// Das Modell lässt sich mit KI_MODELL umstellen, z. B. auf claude-haiku-5-5 (deutlich günstiger).

export class KiNichtEingerichtet extends Error {}

export const STANDARD_MODELL = "claude-opus-5-5";

export function kiModell() {
  return process.env.KI_MODELL?.trim() || STANDARD_MODELL;
}

export function kiEingerichtet() {
  return !!process.env.ANTHROPIC_API_KEY?.trim();
}

let client: Anthropic | null = null;

function claude() {
  if (!kiEingerichtet()) throw new KiNichtEingerichtet("ANTHROPIC_API_KEY fehlt");
  client ??= new Anthropic({ timeout: 120_000 });
  return client;
}

/** Bei diesen Modellen springt bei einer Ablehnung serverseitig automatisch ein anderes Modell ein. */
function mitFallback(modell: string) {
  return /^claude-(opus-5|fable-5|sonnet-5-5)/.test(modell);
}

export type KiAntwort<T> = { daten: T | null; abgelehnt: boolean; modell: string; tokensEin: number; tokensAus: number; fehler?: string };

/**
 * Eine Frage an Claude, Antwort als JSON nach `schema`. Gibt `daten: null, abgelehnt: true`
 * zurück, wenn Claude die Anfrage ablehnt. Wirft bei Netz-/Schlüsselfehlern.
 */
export async function jsonFragen<T>(system: string, frage: string, schema: Record<string, unknown>): Promise<KiAntwort<T>> {
  const modell = kiModell();
  const antwort = await claude().beta.messages.create({
    model: modell,
    max_tokens: 8000,
    system,
    messages: [{ role: "user", content: frage }],
    output_config: { effort: "low", format: { type: "json_schema", schema } },
    ...(mitFallback(modell) ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
  });
  const tokensEin = antwort.usage.input_tokens + (antwort.usage.cache_read_input_tokens ?? 0) + (antwort.usage.cache_creation_input_tokens ?? 0);
  const basis = { modell: antwort.model, tokensEin, tokensAus: antwort.usage.output_tokens };
  if (antwort.stop_reason === "refusal") return { ...basis, daten: null, abgelehnt: true };
  if (antwort.stop_reason === "max_tokens") throw new Error("Antwort von Claude war zu lang (max_tokens)");
  const text = antwort.content.map((b) => (b.type === "text" ? b.text : "")).join("");
  return { ...basis, daten: JSON.parse(text) as T, abgelehnt: false };
}

/** Verständliche Fehlermeldung für die Worker-Anzeige. */
export function kiFehlertext(fehler: unknown) {
  if (fehler instanceof Anthropic.AuthenticationError) return "API-Schlüssel ungültig – ANTHROPIC_API_KEY in infra/.env prüfen";
  if (fehler instanceof Anthropic.PermissionDeniedError) return "Kein Zugriff – Guthaben oder Rechte im Anthropic-Konto prüfen";
  if (fehler instanceof Anthropic.RateLimitError) return "Zu viele Anfragen oder Ausgabenlimit erreicht – nächster Versuch beim nächsten Lauf";
  if (fehler instanceof Anthropic.BadRequestError) return `Anfrage abgelehnt: ${fehler.message}`;
  if (fehler instanceof Anthropic.APIError) return `Claude-Fehler ${fehler.status ?? ""}: ${fehler.message}`.trim();
  return fehler instanceof Error ? fehler.message : String(fehler);
}
