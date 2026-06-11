import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

/**
 * Shows the Telegram native BackButton on mount, hides it on unmount.
 * Falls back gracefully when not running inside Telegram WebApp.
 * Returns true if the native button is available (so pages can hide a fallback arrow).
 */
export function useTelegramBackButton(): boolean {
  const navigate = useNavigate();

  useEffect(() => {
    const backBtn = window.Telegram?.WebApp?.BackButton;
    if (!backBtn) return;

    const handler = () => navigate(-1);
    backBtn.show();
    backBtn.onClick(handler);

    return () => {
      backBtn.offClick(handler);
      backBtn.hide();
    };
  }, [navigate]);

  return !!window.Telegram?.WebApp?.BackButton;
}
