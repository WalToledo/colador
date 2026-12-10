// Marca de Colador: un colador visto desde arriba. Seis agujeros sellados y uno que filtra.
const AGUJEROS: [number, number][] = [
  [28, 32], [38, 32], [23, 40.66], [18, 32], [23, 23.34], [33, 23.34],
];

export function Logo({ size = 28, fondo }: { size?: number; fondo?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      {fondo && <rect width="64" height="64" rx="14" fill={fondo} />}
      <circle cx="28" cy="32" r="19" fill="none" stroke="#e4ebe0" strokeWidth="4.5" />
      <rect x="46" y="29.75" width="15" height="4.5" rx="2.25" fill="#e4ebe0" />
      {AGUJEROS.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="3.4" fill="#52e08c" />
      ))}
      <circle cx="33" cy="40.66" r="5.5" fill="#ff5a45" opacity="0.3" />
      <circle cx="33" cy="40.66" r="3.4" fill="#ff5a45" />
    </svg>
  );
}
