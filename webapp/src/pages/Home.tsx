import { useNavigate } from 'react-router-dom';

const DEPARTMENTS = [
  { id: 'maglumi-x6',   label: 'ИХЛА',          tonal: 'a' },
  { id: 'biossays-240', label: 'БИОХИМИЯ',       tonal: 'b' },
  { id: 'dh-615',       label: 'ГЕМАТОЛОГИЯ',    tonal: 'a' },
  { id: 'coming-soon',  label: 'ГЕМОСТАЗ',       tonal: 'b' },
  { id: 'coming-soon2', label: 'МИКРОБИОЛОГИЯ',  tonal: 'a' },
  { id: 'coming-soon3', label: 'ВКК',            tonal: 'b' },
] as const;

const ANALYZER_IDS: Record<string, string> = {
  'maglumi-x6':   '/analyzer/maglumi-x6',
  'biossays-240': '/analyzer/biossays-240',
  'dh-615':       '/analyzer/dh-615',
};

export function Home() {
  const navigate = useNavigate();
  // Прогрев каталога делает App.tsx (apiFetch('/products')) — здесь не дублируем

  function handleCard(id: string) {
    const route = ANALYZER_IDS[id];
    if (route) navigate(route);
  }

  return (
    <div style={{ paddingBottom: 'calc(70px + env(safe-area-inset-bottom))' }}>
      {/* Blue gradient banner */}
      <div className="home-banner">
        <div className="home-banner__title">КАТАЛОГ</div>
        <div className="home-banner__sub">ВСЕХ РЕАГЕНТОВ И РАСХОДНЫХ МАТЕРИАЛОВ</div>
        <div className="home-banner__pills">
          <span className="home-banner__pill">ИХЛА</span>
          <span className="home-banner__pill">БИОХИМИЯ</span>
          <span className="home-banner__pill">ГЕМАТОЛОГИЯ</span>
        </div>
      </div>

      <div style={{ textAlign: 'center', margin: '16px 0 12px' }}>
        <button
          className="btn-outline"
          style={{ width: 'fit-content', padding: '8px 20px' }}
          onClick={() => navigate('/history')}
        >
          История заказов
        </button>
      </div>

      {/* Department card grid */}
      <div className="dept-grid">
        {DEPARTMENTS.map(dept => (
          <button
            key={dept.id + dept.label}
            className={`dept-card dept-card--${dept.tonal} ${!ANALYZER_IDS[dept.id] ? 'dept-card--disabled' : ''}`}
            onClick={() => handleCard(dept.id)}
            disabled={!ANALYZER_IDS[dept.id]}
          >
            <span className="dept-card__label">{dept.label}</span>
            {!ANALYZER_IDS[dept.id] && (
              <span className="dept-card__soon">Скоро</span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
