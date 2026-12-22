// Controle da preferência "reduzir movimento" nos testes.
//
// O jsdom 31 já tem window.matchMedia (sempre responde false), então o simulador de setup.ts não é
// instalado e o motion enxerga "movimento normal". Este apoio troca o matchMedia por um que dá para
// ligar e desligar. O motion lê a preferência ao montar o primeiro componente e escuta "change",
// então importe este arquivo antes de renderizar e chame reduzirMovimento() antes de cada render.
type Ouvinte = () => void;

const ouvintes = new Set<Ouvinte>();
let reduzir = false;

function consulta(media: string, responde: () => boolean): MediaQueryList {
  return {
    get matches() {
      return responde();
    },
    media,
    onchange: null,
    addEventListener: (_: string, f: Ouvinte) => ouvintes.add(f),
    removeEventListener: (_: string, f: Ouvinte) => ouvintes.delete(f),
    addListener: (f: Ouvinte) => ouvintes.add(f),
    removeListener: (f: Ouvinte) => ouvintes.delete(f),
    dispatchEvent: () => false,
  } as unknown as MediaQueryList;
}

window.matchMedia = (media: string) =>
  consulta(media, () => (media.includes("prefers-reduced-motion") ? (media.includes("no-preference") ? !reduzir : reduzir) : false));

export function reduzirMovimento(valor = true) {
  reduzir = valor;
  for (const f of ouvintes) f();
}
