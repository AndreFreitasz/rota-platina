import type { Nivel, Trofeu } from "@/lib/tipos";

import { Capa } from "./Capa";
import { Emblema } from "./Emblema";
import { Icone } from "./Icones";
import { TextoDestaque, semMarcas } from "./TextoDestaque";

const NOME_NIVEL: Record<Nivel, string> = { bronze: "Bronze", prata: "Prata", ouro: "Ouro", platina: "Platina" };
const COR_NIVEL: Record<Nivel, string> = {
  bronze: "var(--bronze-vivo)",
  prata: "var(--prata-viva)",
  ouro: "var(--ouro-vivo)",
  platina: "var(--platina-viva)",
};

// "7/10" vira 0,7 para a barrinha; qualquer outro formato fica só no texto.
function fracao(progresso: string): number | null {
  const m = /^\s*(\d+)\s*\/\s*(\d+)\s*$/.exec(progresso);
  if (!m) return null;
  const [feito, meta] = [Number(m[1]), Number(m[2])];
  return meta > 0 ? Math.min(1, feito / meta) : null;
}

function porcentagem(valor: number): string {
  return `${valor.toLocaleString("pt-BR", { maximumFractionDigits: valor < 10 ? 1 : 0 })}%`;
}

function data(iso: string): string | null {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

// Um troféu do roteiro: ícone da PSN com o emblema do nível no canto, o que a PSN diz e,
// em destaque, o que fazer para conquistar (texto da IA, escrito do zero).
export function CartaoTrofeu({ trofeu: t, aoAbrir }: { trofeu: Trofeu; aoAbrir?: () => void }) {
  const perdivel = Boolean(t.perdivel) && !t.conquistado;
  const prog = !t.conquistado && t.progresso ? t.progresso : null;
  const fr = prog ? fracao(prog) : null;
  const quando = t.conquistado && t.conquistado_em ? data(t.conquistado_em) : null;
  const raridade = typeof t.raridade === "number" && Number.isFinite(t.raridade) && t.raridade >= 0 ? t.raridade : null;
  const classes = ["trofeu-cartao", t.conquistado && "trofeu-cartao--feito", perdivel && "trofeu-cartao--perdivel"].filter(Boolean).join(" ");

  return (
    <div className={classes} data-nivel={t.nivel}>
      <div className="trofeu-cartao__cabeca">
        {/* Bloco de tamanho fixo: sem ícone (ou se a imagem falhar) fica a cor do nível no mesmo lugar. */}
        <span className={t.icone ? "trofeu-cartao__midia" : "trofeu-cartao__midia trofeu-cartao__midia--emblema"}>
          {t.icone ? (
            <Capa src={t.icone} largura={128} cor={COR_NIVEL[t.nivel]} className="trofeu-cartao__icone" />
          ) : (
            <Emblema nivel={t.nivel} tamanho={30} decorativo />
          )}
          {t.icone && (
            <span className="trofeu-cartao__nivel">
              <Emblema nivel={t.nivel} tamanho={18} decorativo />
            </span>
          )}
        </span>
        <div className="trofeu-cartao__info">
          <h4 className="trofeu-cartao__nome">{t.nome}</h4>
          {t.descricao && <p className="trofeu-cartao__descricao">{t.descricao}</p>}
        </div>
        {t.conquistado && (
          <span className="trofeu-cartao__check" title="Conquistado">
            <Icone nome="check" tamanho={22} />
          </span>
        )}
      </div>

      <div className="trofeu-cartao__selos">
        <span className="selo selo--nivel">{NOME_NIVEL[t.nivel]}</span>
        {t.conquistado && <span className="selo selo--feito">{quando ? `Conquistado em ${quando}` : "Conquistado"}</span>}
        {perdivel && (
          <span className="selo selo--perdivel">
            <Icone nome="alerta" tamanho={13} />
            Perdível
          </span>
        )}
        {t.com_bug && !t.conquistado && <span className="selo selo--perdivel">Pode travar</span>}
        {prog && (
          <span className="selo selo--progresso">
            {fr !== null && (
              <span className="mini-barra" aria-hidden="true">
                <span style={{ transform: `scaleX(${fr})` }} />
              </span>
            )}
            <span className="sr-only">Progresso: </span>
            {prog}
          </span>
        )}
        {raridade !== null && (
          <span className="selo selo--raridade" title="Jogadores que têm este troféu">
            <Icone nome="pessoas" tamanho={13} />
            {porcentagem(raridade)} têm
          </span>
        )}
      </div>

      {t.como && !t.conquistado && (
        <div className="trofeu-cartao__como">
          <span className="trofeu-cartao__como-rotulo">
            <Icone nome="alvo" tamanho={14} />
            Como conquistar
          </span>
          <p>
            <TextoDestaque texto={t.como} />
          </p>
        </div>
      )}
      {aoAbrir && (
        <button type="button" className="botao trofeu-cartao__abrir" onClick={aoAbrir}>
          Abrir guia completo <span className="sr-only">de {t.nome}</span>
        </button>
      )}
    </div>
  );
}
