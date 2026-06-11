interface Props {
  title: string;
}

export function ComingSoon({ title }: Props) {
  return (
    <div className="coming-soon">
      <div className="coming-soon__icon">🚧</div>
      <div className="coming-soon__title">{title}</div>
      <p>Раздел находится в разработке.<br />Скоро будет доступен.</p>
    </div>
  );
}
