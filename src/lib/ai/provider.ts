import "server-only";
import Anthropic from "@anthropic-ai/sdk";

/**
 * Provider-neutral AI gateway. All AI calls happen here, on the server only.
 * The provider is chosen with AI_PROVIDER (gemini | anthropic | openai) and AI_MODEL.
 * API keys are read from server-only env vars and never sent to the browser.
 */

export type AiImage = { mediaType: string; base64: string };
export type AiMessage = { role: "user" | "assistant"; text: string; images?: AiImage[] };
export type AiRequest = {
  system: string;
  messages: AiMessage[];
  maxTokens?: number;
  /** Ask the model to answer with a single JSON object */
  json?: boolean;
};
export type AiResult = { text: string; provider: string; model: string };

export class AiError extends Error {
  constructor(
    public userMessage: string,
    public status = 502
  ) {
    super(userMessage);
  }
}

type Provider = "gemini" | "anthropic" | "openai";

const DEFAULT_MODELS: Record<Provider, string> = {
  gemini: "gemini-2.5-flash",
  anthropic: "claude-opus-5-5",
  openai: "gpt-4o-mini",
};

function getConfig() {
  const provider = (process.env.AI_PROVIDER ?? "gemini").toLowerCase() as Provider;
  const valid: Provider[] = ["gemini", "anthropic", "openai"];
  const p = valid.includes(provider) ? provider : "gemini";
  const key =
    p === "gemini"
      ? process.env.GEMINI_API_KEY
      : p === "anthropic"
        ? process.env.ANTHROPIC_API_KEY
        : process.env.OPENAI_API_KEY;
  return { provider: p, model: process.env.AI_MODEL || DEFAULT_MODELS[p], key: key ?? "" };
}

/** Safe-to-display status (never includes the key). */
export function aiStatus() {
  const { provider, model, key } = getConfig();
  return { configured: key.length > 10, provider, model };
}

export async function generateAi(req: AiRequest): Promise<AiResult> {
  const { provider, model, key } = getConfig();
  if (!key) {
    throw new AiError(
      "AI is not configured on this server. Add an AI provider key to .env.local (see README).",
      503
    );
  }
  const maxTokens = req.maxTokens ?? 4000;
  try {
    let text: string;
    if (provider === "anthropic") text = await callAnthropic(key, model, req, maxTokens);
    else if (provider === "openai") text = await callOpenAI(key, model, req, maxTokens);
    else text = await callGemini(key, model, req, maxTokens);
    if (!text.trim()) throw new AiError("The AI returned an empty response. Please try again.");
    return { text, provider, model };
  } catch (err) {
    if (err instanceof AiError) throw err;
    // Log only the provider and error type — never prompts, images or user data.
    console.error(`[ai] ${provider} request failed:`, err instanceof Error ? err.name : "unknown");
    throw new AiError("The AI service is temporarily unavailable. Please try again in a moment.");
  }
}

// ---------------------------------------------------------------- Anthropic
async function callAnthropic(apiKey: string, model: string, req: AiRequest, maxTokens: number) {
  const client = new Anthropic({ apiKey, timeout: 90_000, maxRetries: 1 });
  const messages = req.messages.map((m) => ({
    role: m.role,
    content: [
      ...(m.images ?? []).map((img) => ({
        type: "image" as const,
        source: {
          type: "base64" as const,
          media_type: img.mediaType as "image/jpeg" | "image/png" | "image/webp",
          data: img.base64,
        },
      })),
      { type: "text" as const, text: m.text },
    ],
  }));
  // Server-side refusal fallback is only accepted by some models.
  const supportsFallback = /^claude-(opus-5|fable-5|sonnet-5-5)/.test(model);
  try {
    const response = await client.beta.messages.create({
      model,
      max_tokens: maxTokens,
      system: req.system,
      messages,
      ...(supportsFallback
        ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
        : {}),
    });
    if (response.stop_reason === "refusal") {
      throw new AiError("The AI declined to answer this request. Try rephrasing your question.", 422);
    }
    return response.content
      .map((b) => (b.type === "text" ? b.text : ""))
      .join("")
      .trim();
  } catch (error) {
    if (error instanceof AiError) throw error;
    if (error instanceof Anthropic.AuthenticationError)
      throw new AiError("The Anthropic API key is invalid. Check ANTHROPIC_API_KEY.", 503);
    if (error instanceof Anthropic.RateLimitError)
      throw new AiError("The AI provider is rate limiting requests. Please wait and retry.", 429);
    if (error instanceof Anthropic.BadRequestError)
      throw new AiError("The AI provider rejected the request (check AI_MODEL and image format).", 400);
    throw error;
  }
}

// ---------------------------------------------------------------- Gemini
async function callGemini(apiKey: string, model: string, req: AiRequest, maxTokens: number) {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      signal: AbortSignal.timeout(90_000),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: req.system }] },
        contents: req.messages.map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [
            ...(m.images ?? []).map((img) => ({
              inlineData: { mimeType: img.mediaType, data: img.base64 },
            })),
            { text: m.text },
          ],
        })),
        generationConfig: {
          // Gemini 2.5 "thinking" tokens count toward this limit, so keep it generous.
          maxOutputTokens: Math.max(maxTokens, 8192),
          ...(req.json ? { responseMimeType: "application/json" } : {}),
        },
      }),
    }
  );
  if (res.status === 400) throw new AiError("Gemini rejected the request (check AI_MODEL).", 400);
  if (res.status === 401 || res.status === 403)
    throw new AiError("The Gemini API key is invalid. Check GEMINI_API_KEY.", 503);
  if (res.status === 429) throw new AiError("Gemini quota exceeded. Please wait and retry.", 429);
  if (!res.ok) throw new Error(`gemini_http_${res.status}`);
  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
    promptFeedback?: { blockReason?: string };
  };
  if (data.promptFeedback?.blockReason) {
    throw new AiError("The AI declined to process this request.", 422);
  }
  const parts = data.candidates?.[0]?.content?.parts ?? [];
  return parts
    .filter((p) => !p.thought)
    .map((p) => p.text ?? "")
    .join("")
    .trim();
}

// ---------------------------------------------------------------- OpenAI
async function callOpenAI(apiKey: string, model: string, req: AiRequest, maxTokens: number) {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    signal: AbortSignal.timeout(90_000),
    body: JSON.stringify({
      model,
      max_completion_tokens: maxTokens,
      ...(req.json ? { response_format: { type: "json_object" } } : {}),
      messages: [
        { role: "system", content: req.system },
        ...req.messages.map((m) =>
          m.role === "assistant"
            ? { role: "assistant", content: m.text }
            : {
                role: "user",
                content: [
                  { type: "text", text: m.text },
                  ...(m.images ?? []).map((img) => ({
                    type: "image_url",
                    image_url: { url: `data:${img.mediaType};base64,${img.base64}` },
                  })),
                ],
              }
        ),
      ],
    }),
  });
  if (res.status === 401) throw new AiError("The OpenAI API key is invalid. Check OPENAI_API_KEY.", 503);
  if (res.status === 429) throw new AiError("OpenAI rate limit or quota exceeded.", 429);
  if (res.status === 400) throw new AiError("OpenAI rejected the request (check AI_MODEL).", 400);
  if (!res.ok) throw new Error(`openai_http_${res.status}`);
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return (data.choices?.[0]?.message?.content ?? "").trim();
}
