export interface DetailedStatus {
  order_id: string;
  stage: number;
  substatus: string;
  paid: boolean;
  warehouse_accepted: boolean;
  in_transit: boolean;
  delivered: boolean;
  archived: boolean;
}

interface StageSpec {
  label: string;
  subLabel?: (s: DetailedStatus) => string | null;
}

const STAGES: StageSpec[] = [
  { label: 'Заказ создан' },
  {
    label: 'Заказ обрабатывается',
    subLabel: s =>
      s.substatus === 'paid'
        ? 'Оплачено ✓'
        : s.stage === 2
        ? 'Ожидается оплата для передачи на склад'
        : null,
  },
  { label: 'Принят складом' },
  { label: 'Заказ в пути' },
  { label: 'Доставлено' },
];

function activeIndex(s: DetailedStatus): number {
  if (s.delivered || s.archived) return 4;
  if (s.in_transit)              return 3;
  if (s.warehouse_accepted)      return 2;
  return 1;
}

const LEGACY_STAGE: Record<string, number> = {
  sent: 1, accepted: 2, delivered: 4,
};

interface Props {
  status?: string;
  detailedStatus?: DetailedStatus | null;
}

export function DeliveryTracker({ status, detailedStatus }: Props) {
  const ds = detailedStatus ?? null;
  const activeIdx = ds ? activeIndex(ds) : LEGACY_STAGE[status ?? 'sent'] ?? 1;

  return (
    <div className="tracker5">
      {STAGES.map((stage, i) => {
        const isDone   = i < activeIdx;
        const isActive = i === activeIdx;
        const sub = ds ? (stage.subLabel?.(ds) ?? null) : null;

        return (
          <div key={i} className="tracker5__item">
            <div className="tracker5__left">
              <div
                className={[
                  'tracker5__dot',
                  isDone   ? 'tracker5__dot--done'   : '',
                  isActive ? 'tracker5__dot--active' : '',
                ].join(' ')}
              >
                {isDone ? '✓' : i + 1}
              </div>
              {i < STAGES.length - 1 && (
                <div className={['tracker5__line', isDone ? 'tracker5__line--done' : ''].join(' ')} />
              )}
            </div>
            <div className="tracker5__text">
              <div
                className={[
                  'tracker5__label',
                  isActive ? 'tracker5__label--active' : '',
                  isDone   ? 'tracker5__label--done'   : '',
                ].join(' ')}
              >
                {stage.label}
              </div>
              {isActive && sub && (
                <div
                  className="tracker5__sublabel"
                  style={ds?.substatus === 'paid' ? { color: 'var(--success)', fontWeight: 600 } : {}}
                >
                  {sub}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
