import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { env } from '../config/env.js';
import { getDefaultModel, getProviderModels, isModelAllowed } from './model.registry.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
// The system prompt is source-of-truth code, co-located in the AI module.
// The whole file is the prompt (no markdown fence, no regex). docs/Prompt_IA.md
// only documents the rationale behind it.
const SYSTEM_PROMPT = readFileSync(join(__dirname, 'system-prompt.md'), 'utf-8').trim();

// Upstream (OpenRouter/NVIDIA) can hang or queue a request indefinitely.
// Without a server-side timeout the fetch never resolves and the whole HTTP
// request hangs. NVIDIA NIM's reasoning models (qwen/qwen4-35b-a3b) routinely
// take 60-85s for a full analytical answer, so allow enough headroom while
// staying under the frontend request timeout (see client.js).
const AI_TIMEOUT_MS = env.AI_PROVIDER === 'nvidia' ? 85_000 : 45_000;

const PROVIDERS = {
  openrouter: {
    url: 'https://openrouter.ai/api/v1/chat/completions',
    apiKey: () => env.OPENROUTER_API_KEY,
    label: 'OpenRouter',
  },
  nvidia: {
    url: 'https://integrate.api.nvidia.com/v1/chat/completions',
    apiKey: () => env.NVIDIA_API_KEY,
    label: 'NVIDIA',
  },
};

// Exported under the original name so existing callers/tests keep working;
// AI_PROVIDER selects the upstream (OpenRouter by default, NVIDIA when set).
export async function callOpenRouter(userMessage, model) {
  const provider = PROVIDERS[env.AI_PROVIDER] ?? PROVIDERS.openrouter;
  const apiKey = provider.apiKey();
  if (!apiKey) {
    return {
      role: 'assistant',
      content: `[MOCK] Basado en los datos proporcionados, se identificaron las siguientes brechas territoriales en la región consultada. **Sugerencia estratégica:** Se recomienda priorizar inversión en infraestructura 4G en las zonas identificadas antes de implementar programas de inclusión digital.\n\nCLUSTERS_DESTACADOS: ["SANTO_AMARO"]`,
    };
  }

  // A persisted preference from another provider must never be sent upstream.
  const allowedModels = getProviderModels(env.AI_PROVIDER);
  const resolvedModel = isModelAllowed(model, allowedModels) ? model : getDefaultModel();

  let response;
  try {
    response = await fetch(provider.url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        // Per-request model resolved by the caller (body > user preference).
        // Falls back to the server default (see model.registry.js).
        model: resolvedModel,
        // Cap length: the system prompt asks for ~120 words, but some models
        // (e.g. DeepSeek) ignore it and ramble, which raises latency and trips
        // the frontend request timeout. max_tokens is the hard guardrail.
        max_tokens: 700,
        temperature: 0.5,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userMessage },
        ],
      }),
      signal: AbortSignal.timeout(AI_TIMEOUT_MS),
    });
  } catch (err) {
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
      throw new Error(
        `${provider.label} request timed out after ${AI_TIMEOUT_MS / 1000}s (provider hung or queued)`,
        { cause: err }
      );
    }
    throw new Error(`${provider.label} request failed: ${err?.message ?? err}`, { cause: err });
  }

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(
      `${provider.label} error: ${response.status} ${response.statusText} — ${body || '(sin cuerpo)'}`
    );
  }

  const data = await response.json();
  const message = data?.choices?.[0]?.message;
  if (!message) {
    throw new Error(`${provider.label} returned no choices: ${JSON.stringify(data)}`);
  }
  return message;
}
