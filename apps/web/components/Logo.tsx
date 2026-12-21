// Marca: a rota com três pedras (bronze, prata, ouro) chegando ao diamante.
function Lasca({ x, y, clara, escura }: { x: number; y: number; clara: string; escura: string }) {
  const r = 4.2;
  return (
    <>
      <polygon points={`${x},${y - r} ${x - r},${y} ${x},${y + r}`} fill={clara} />
      <polygon points={`${x},${y - r} ${x + r},${y} ${x},${y + r}`} fill={escura} />
    </>
  );
}

export function MarcaRota({ tamanho = 24, claro = false }: { tamanho?: number; claro?: boolean }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 48 48" aria-hidden="true">
      <path d="M6 42 L26 22" stroke={claro ? "#C9CED8" : "#3A4150"} strokeWidth="2" strokeLinecap="round" />
      <Lasca x={7} y={41} clara="#F0B58E" escura="#B06A40" />
      <Lasca x={14.5} y={33.5} clara="#F7F9FB" escura="#9AA3AF" />
      <Lasca x={22} y={26} clara="#FFE39A" escura="#D99A22" />
      <g transform="translate(19 -2) scale(.6)">
        <polygon points="6,20 14,12 19,20" fill="#F2F8FF" />
        <polygon points="14,12 34,12 24,20" fill="#CFE5FF" />
        <polygon points="14,12 24,20 19,20" fill="#E1EEFF" />
        <polygon points="34,12 29,20 24,20" fill="#A9D0FF" />
        <polygon points="34,12 42,20 29,20" fill="#8EC2FF" />
        <polygon points="6,20 19,20 24,42" fill="#8EC2FF" />
        <polygon points="19,20 29,20 24,42" fill="#5E9BFF" />
        <polygon points="29,20 42,20 24,42" fill="#3F78E0" />
      </g>
    </svg>
  );
}

export function Logo({ tamanho = 22 }: { tamanho?: number }) {
  return (
    <span className="logo">
      <MarcaRota tamanho={tamanho} />
      Rota Platina
    </span>
  );
}
