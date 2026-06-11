/**
 * Центральный API-клиент.
 *
 * Базовый URL: VITE_API_URL (дефолт — наш FastAPI на :8002).
 * Авторизация (наш бэкенд):
 *   prod — X-Telegram-Init-Data (подписанная initData из Telegram)
 *   dev  — X-Dev-Telegram-Id (VITE_DEV_TG_ID, работает при DEV_MODE=true на бэке)
 */
export const API_URL: string =
  import.meta.env.VITE_API_URL ?? 'http://localhost:8002';

export const DEV_TG_ID: string = import.meta.env.VITE_DEV_TG_ID ?? '';

export function authHeaders(): Record<string, string> {
  const initData = window.Telegram?.WebApp?.initData ?? '';
  if (initData) return { 'X-Telegram-Init-Data': initData };
  if (DEV_TG_ID) return { 'X-Dev-Telegram-Id': DEV_TG_ID };
  return {};
}

/** fetch с базовым URL и заголовками авторизации нашего бэкенда. */
export function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  return fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      ...authHeaders(),
      ...(init?.headers as Record<string, string> | undefined),
    },
  });
}
