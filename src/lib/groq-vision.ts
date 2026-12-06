import { fetchWithTimeout } from "@/lib/fetch-with-timeout";

const FETCH_TIMEOUT_MS = 25_000;
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
/** Current Groq vision model. Override with OPTIONS_PARSE_GROQ_MODEL. */
const DEFAULT_VISION_MODELS = ["qwen/qwen3.8-27b"] as const;
const RETIRED_VISION_MODELS = new Set([
  "meta-llama/llama-4-scout-17b-16e-instruct",
  "qwen/qwen3-32b",
  "qwen/qwen3.6-27b",
]);

type VisionContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

type VisionMessage = {
  role: "system" | "user" | "assistant";
  content: string | VisionContentPart[];
};

type GroqResponse = {
  choices?: Array<{ message?: { content?: string; reasoning?: string } }>;
  error?: { message?: string };
};

export function readGroqApiKey() {
  return process.env.GROQ_API_KEY?.trim() || "";
}

export async function callGroqVision(
  messages: VisionMessage[],
  options: { model?: string; temperature?: number } = {}
): Promise<string> {
  const apiKey = readGroqApiKey();
  if (!apiKey) {
    throw new Error(
      "Screenshot fill is not configured on this server (missing GROQ_API_KEY)."
    );
  }

  const models = [
    options.model,
    process.env.OPTIONS_PARSE_GROQ_MODEL?.trim(),
    ...DEFAULT_VISION_MODELS,
  ].filter((model, index, list): model is string => {
    if (!model) return false;
    return !RETIRED_VISION_MODELS.has(model) && list.indexOf(model) === index;
  });

  if (models.length === 0) {
    throw new Error("No Groq vision model is configured.");
  }

  let lastError = "Groq vision failed";
  for (const model of models) {
    const res = await fetchWithTimeout(
      GROQ_URL,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          temperature: options.temperature ?? 0,
          max_completion_tokens: 1200,
          reasoning_effort: "none",
          response_format: { type: "json_object" },
          messages,
        }),
      },
      FETCH_TIMEOUT_MS
    );

    const payload = (await res.json()) as GroqResponse;
    if (!res.ok) {
      lastError = payload.error?.message ?? `Groq vision failed (${res.status})`;
      continue;
    }

    const message = payload.choices?.[0]?.message;
    const content =
      message?.content?.trim() || message?.reasoning?.trim() || "";
    if (content) return content;
    lastError = "Vision model returned an empty response";
  }

  throw new Error(lastError);
}
