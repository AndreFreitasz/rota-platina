"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { Acesso } from "@/components/Acesso";
import { Campo } from "@/components/Campo";
import { erroOnlineId } from "@/lib/formulario";
import { primeiroNome, useSessao } from "@/lib/sessao";

export default function ConectarPsn() {
  const { usuario, conectarPsn, sair } = useSessao();
  const router = useRouter();
  const trocando = Boolean(usuario?.psn_online_id);
  const [id, setId] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [falha, setFalha] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const ref = useRef<HTMLInputElement>(null);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    const problema = erroOnlineId(id);
    setErro(problema);
    setFalha(null);
    if (problema) return ref.current?.focus();
    setEnviando(true);
    try {
      await conectarPsn(id.trim());
      router.replace(trocando ? "/perfil/" : "/");
    } catch (erro) {
      setFalha((erro as Error).message);
      setEnviando(false);
    }
  }

  const nome = primeiroNome(usuario);
  return (
    <Acesso
      acesas={3}
      titulo={trocando ? "Trocar ID da PSN" : nome ? `${nome}, qual é a sua ID online?` : "Qual é a sua ID online?"}
      subtitulo={
        trocando
          ? `Hoje o app lê os troféus de ${usuario?.psn_online_id}. Digite a nova ID.`
          : "É o nome do seu perfil na PlayStation. Com ela o app lê seus troféus e monta seus guias."
      }
    >
      <form className="formulario" onSubmit={enviar} noValidate>
        <Campo
          ref={ref}
          rotulo="ID online da PSN"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={16}
          placeholder="SeuNomeNaPSN"
          value={id}
          onChange={(e) => setId(e.target.value)}
          erro={erro}
        />
        <details className="ajuda">
          <summary>Seus troféus precisam estar visíveis</summary>
          <p>
            No PS5, abra Configurações, depois Usuários e contas, Privacidade e as configurações de privacidade. Em Troféus, escolha
            Qualquer pessoa. Também dá para mudar no site da PlayStation, em Gerenciamento de conta.
          </p>
        </details>
        {falha && <p className="formulario__falha" role="alert">{falha}</p>}
        <button type="submit" className="botao botao--claro" disabled={enviando}>
          {enviando ? "Conferindo na PSN…" : "Conectar"}
        </button>
      </form>
      <p className="acesso__troca">
        {trocando ? (
          <Link href="/perfil/">Voltar ao perfil</Link>
        ) : (
          <>
            Entrou com a conta errada?{" "}
            <button type="button" className="link-botao" onClick={() => void sair()}>
              Sair
            </button>
          </>
        )}
      </p>
    </Acesso>
  );
}
