import { useState, useEffect } from 'react';

const MESSAGES = [
  'Приобретаем реагенты...',
  'Реагенты в пути...',
  'Реагенты прибыли на склад...',
  'Загружаем в анализатор...',
  'Ожидаем результатов тестов...',
  'Почти готово...',
];

export function LoadingScreen({ visible }: { visible: boolean }) {
  const [msgIdx, setMsgIdx] = useState(0);
  const [fading, setFading] = useState(false);
  const [mounted, setMounted] = useState(true);

  useEffect(() => {
    const t = setInterval(() => setMsgIdx(i => (i + 1) % MESSAGES.length), 1500);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!visible) {
      setFading(true);
      const t = setTimeout(() => setMounted(false), 420);
      return () => clearTimeout(t);
    }
  }, [visible]);

  if (!mounted) return null;

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 9999,
      background: '#fff',
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      transition: 'opacity 0.4s ease',
      opacity: fading ? 0 : 1,
    }}>
      <div style={{
        fontFamily: "'DM Sans', system-ui, sans-serif",
        fontWeight: 800, fontSize: 22,
        color: '#1B2D8F', letterSpacing: '-0.3px',
        marginBottom: 6,
      }}>
        Albatros Health Care
      </div>
      <div style={{
        fontFamily: "'Inter', system-ui, sans-serif",
        fontSize: 12, color: '#6B7A99',
        letterSpacing: '0.08em', textTransform: 'uppercase',
        marginBottom: 40,
      }}>
        Медицинское оборудование и реагенты
      </div>

      <div style={{
        width: 56, height: 56, borderRadius: '50%',
        background: 'linear-gradient(135deg, #1B2D8F 0%, #2B55C5 100%)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 26, marginBottom: 36,
        boxShadow: '0 8px 24px rgba(43,85,197,0.25)',
      }}>
        ⚕
      </div>

      <div style={{ width: 220 }}>
        <div style={{
          height: 4, background: '#DDE2EE',
          borderRadius: 99, overflow: 'hidden',
          marginBottom: 18,
        }}>
          <div className="loading-bar" />
        </div>
        <div style={{
          fontSize: 13, color: '#6B7A99',
          textAlign: 'center',
          fontFamily: "'Inter', system-ui, sans-serif",
          height: 20,
          transition: 'opacity 0.3s ease',
        }}>
          {MESSAGES[msgIdx]}
        </div>
      </div>
    </div>
  );
}
