import { env } from '../config/env.js';

/**
 * Curated whitelist of OpenRouter models the product allows the user to pick
 * from the chat. Keep the ids exactly as OpenRouter expects them
 * (https://openrouter.ai/models). Editing this array is the only place needed
 * to add/remove a selectable model. Ids verified against the live
 * GET https://openrouter.ai/api/v1/models catalog (2026-07-06).
 */
export const AVAILABLE_MODELS = [
  {
    id: 'deepseek/deepseek-chat-v3-0324',
    label: 'DeepSeek Chat v3',
    description: 'Buen balance calidad/costo. Modelo por defecto.',
  },
  {
    id: 'openai/gpt-4o-mini',
    label: 'GPT-4o mini',
    description: 'Rápido y económico de OpenAI.',
  },
  {
    id: 'google/gemini-2.5-flash-lite',
    label: 'Gemini 2.5 Flash Lite',
    description: 'Baja latencia de Google.',
  },
  {
    id: 'anthropic/claude-haiku-4.5',
    label: 'Claude Haiku 4.5',
    description: 'Respuestas concisas y rápidas de Anthropic.',
  },
  {
    id: 'meta-llama/llama-3.3-70b-instruct',
    label: 'Llama 3.3 70B',
    description: 'Modelo abierto de Meta.',
  },
];

/**
 * Curated whitelist of NVIDIA NIM chat models verified functional with this
 * account via POST /v1/chat/completions (GET /v1/models lists 33 models, but
 * several return 404/degraded or queue past the request timeout).
 */
export const NVIDIA_AVAILABLE_MODELS = [
  {
    id: 'poolside/laguna-xs-2.1',
    label: 'Laguna XS 2.1',
    description: 'Modelo por defecto de NVIDIA; verificado funcional y sin razonamiento extenso.',
  },
  {
    id: 'qwen/qwen4-35b-a3b',
    label: 'Qwen 4 35B A3B',
    description: 'Alternativa de mayor razonamiento; latencia elevada (~60-90s) en NVIDIA NIM.',
  },
];

export function getProviderModels(provider = env.AI_PROVIDER) {
  return provider === 'nvidia' ? NVIDIA_AVAILABLE_MODELS : AVAILABLE_MODELS;
}

export function getAvailableModels() {
  return getProviderModels();
}

export function isModelAllowed(id, models = getAvailableModels()) {
  return models.some((m) => m.id === id);
}

/**
 * Server-wide default when neither the request nor the user profile carries a
 * model. There is no global "current model" anymore: the selection is per
 * user/request (see modules/models and query.controller).
 */
export function getDefaultModel() {
  const fromEnv =
    env.AI_PROVIDER === 'nvidia' ? env.NVIDIA_MODEL : env.OPENROUTER_MODEL;
  const models = getAvailableModels();
  // If the env default isn't in the whitelist, fall back to the first allowed
  // model so the runtime never serves a model the UI can't display/select.
  return isModelAllowed(fromEnv, models) ? fromEnv : models[0].id;
}
