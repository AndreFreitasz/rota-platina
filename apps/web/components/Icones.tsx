// Ícones de linha próprios do Rota Platina (sem biblioteca). Traço de 1,8 px, pontas redondas,
// cor do texto ao redor. São sempre decorativos: o texto ao lado diz o que significam.
export type NomeIcone =
  | "relogio"
  | "jogadas"
  | "alerta"
  | "globo"
  | "local"
  | "check"
  | "dica"
  | "play"
  | "externo"
  | "microfone"
  | "enviar"
  | "som"
  | "alvo"
  | "link"
  | "pessoas"
  | "medidor"
  | "seta"
  | "busca"
  | "trofeu"
  | "controle"
  | "cadeado"
  | "lapis"
  | "ampulheta"
  | "estrela"
  | "imagem";

const desenhos: Record<NomeIcone, React.ReactNode> = {
  relogio: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  jogadas: (
    <>
      <path d="M4.5 11a7.5 7.5 0 0 1 13-4.6L19.5 8" />
      <path d="M19.5 4v4h-4" />
      <path d="M19.5 13a7.5 7.5 0 0 1-13 4.6L4.5 16" />
      <path d="M4.5 20v-4h4" />
    </>
  ),
  alerta: (
    <>
      <path d="M10.3 4.2 2.9 17.5A2 2 0 0 0 4.6 20.5h14.8a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0Z" />
      <path d="M12 9.5v4.2" />
      <path d="M12 17h.01" />
    </>
  ),
  globo: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17" />
      <path d="M12 3.5c2.4 2.3 3.6 5.1 3.6 8.5s-1.2 6.2-3.6 8.5c-2.4-2.3-3.6-5.1-3.6-8.5S9.6 5.8 12 3.5Z" />
    </>
  ),
  local: (
    <>
      <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" />
      <circle cx="12" cy="10" r="2.4" />
    </>
  ),
  check: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m8.3 12.2 2.5 2.5 5-5.2" />
    </>
  ),
  dica: (
    <>
      <path d="M9 17.5h6" />
      <path d="M10 20.5h4" />
      <path d="M8.2 14.2A6 6 0 1 1 15.8 14.2c-.8.7-1.3 1.6-1.3 2.6V17.5h-5v-.7c0-1-.5-1.9-1.3-2.6Z" />
    </>
  ),
  play: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M10.3 8.8v6.4l5.2-3.2-5.2-3.2Z" />
    </>
  ),
  externo: (
    <>
      <path d="M13.5 5.5h5v5" />
      <path d="m18.5 5.5-7.5 7.5" />
      <path d="M17.5 14v3.5a1.5 1.5 0 0 1-1.5 1.5H7a1.5 1.5 0 0 1-1.5-1.5V8.5A1.5 1.5 0 0 1 7 7h3.5" />
    </>
  ),
  microfone: (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0" />
      <path d="M12 17.5V21" />
    </>
  ),
  enviar: (
    <>
      <path d="M12 19V5.5" />
      <path d="m6 11.5 6-6 6 6" />
    </>
  ),
  som: (
    <>
      <path d="M4.5 9.5h3l4.5-4v13l-4.5-4h-3Z" />
      <path d="M15.5 9a4.2 4.2 0 0 1 0 6" />
      <path d="M18 6.5a7.8 7.8 0 0 1 0 11" />
    </>
  ),
  alvo: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="0.6" />
    </>
  ),
  link: (
    <>
      <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
    </>
  ),
  pessoas: (
    <>
      <circle cx="9" cy="8.5" r="3" />
      <path d="M3.5 19a5.5 5.5 0 0 1 11 0" />
      <path d="M15.5 5.8a3 3 0 0 1 0 5.4" />
      <path d="M17 14.2a5.5 5.5 0 0 1 3.5 4.8" />
    </>
  ),
  medidor: (
    <>
      <path d="M4 16a8 8 0 1 1 16 0" />
      <path d="m12 16 3.5-4.5" />
      <path d="M4 16h2M18 16h2" />
    </>
  ),
  seta: <path d="m6 9 6 6 6-6" />,
  busca: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4 4" />
    </>
  ),
  trofeu: (
    <>
      <path d="M7.5 4.5h9v5a4.5 4.5 0 0 1-9 0v-5Z" />
      <path d="M7.5 6.5H4.8a3 3 0 0 0 3.4 4.3" />
      <path d="M16.5 6.5h2.7a3 3 0 0 1-3.4 4.3" />
      <path d="M12 14v3.5" />
      <path d="M8.5 20h7l-.8-2.5H9.3L8.5 20Z" />
    </>
  ),
  controle: (
    <>
      <path d="M7.2 7.5h9.6a4 4 0 0 1 3.9 3.2l.8 4.3a2.6 2.6 0 0 1-4.5 2.2L15.3 15.5H8.7L7 17.2a2.6 2.6 0 0 1-4.5-2.2l.8-4.3a4 4 0 0 1 3.9-3.2Z" />
      <path d="M8 10.3v3M6.5 11.8h3" />
      <path d="M15.8 10.6h.01M17.4 12.4h.01" />
    </>
  ),
  cadeado: (
    <>
      <rect x="5.5" y="10.5" width="13" height="9.5" rx="2" />
      <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
    </>
  ),
  lapis: (
    <>
      <path d="M4.5 19.5 5.3 15.6 15.6 5.3a2 2 0 0 1 2.8 0l.3.3a2 2 0 0 1 0 2.8L8.4 18.7l-3.9.8Z" />
      <path d="m13.8 7.1 3.1 3.1" />
    </>
  ),
  ampulheta: (
    <>
      <path d="M6.5 3.5h11M6.5 20.5h11" />
      <path d="M8 3.5v2.8a4 4 0 0 0 1.6 3.2L12 11.5l2.4-2A4 4 0 0 0 16 6.3V3.5" />
      <path d="M8 20.5v-2.8a4 4 0 0 1 1.6-3.2l2.4-2 2.4 2a4 4 0 0 1 1.6 3.2v2.8" />
    </>
  ),
  estrela: <path d="M12 3.5 14 10l6.5 2-6.5 2-2 6.5-2-6.5-6.5-2 6.5-2 2-6.5Z" />,
  imagem: (
    <>
      <rect x="3.5" y="5" width="17" height="14" rx="2.5" />
      <circle cx="9" cy="10" r="1.6" />
      <path d="m4.5 17.5 5-4.5 3.5 3 2.5-2 4 3.5" />
    </>
  ),
};

export function Icone({ nome, tamanho = 18, className }: { nome: NomeIcone; tamanho?: number; className?: string }) {
  return (
    <svg
      width={tamanho}
      height={tamanho}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className ? `icone ${className}` : "icone"}
    >
      {desenhos[nome]}
    </svg>
  );
}
