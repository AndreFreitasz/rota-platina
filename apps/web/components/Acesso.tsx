import { usandoExemplo } from "@/lib/api";

import { ArteRota } from "./ArteRota";
import { Logo } from "./Logo";

// Moldura das telas de Entrar, Criar conta e Conectar PSN.
export function Acesso({
  acesas,
  titulo,
  subtitulo,
  children,
}: {
  acesas: number;
  titulo: string;
  subtitulo: string;
  children: React.ReactNode;
}) {
  return (
    <div className="acesso">
      <aside className="acesso__arte">
        <Logo />
        <ArteRota acesas={acesas} />
        <p className="acesso__frase">Toda platina tem uma rota.</p>
      </aside>
      <section className="acesso__painel">
        <h1>{titulo}</h1>
        <p className="acesso__sub">{subtitulo}</p>
        {children}
        {usandoExemplo && (
          <p className="acesso__demo">Modo demonstração: qualquer e-mail e senha funcionam, e nada sai deste aparelho.</p>
        )}
      </section>
    </div>
  );
}
