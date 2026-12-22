"use client";

import Link from "next/link";
import { useRef, useState } from "react";

import { Acesso } from "@/components/Acesso";
import { Campo } from "@/components/Campo";
import { erroEmail } from "@/lib/formulario";
import { useSessao } from "@/lib/sessao";

export default function Entrar() {
  const { entrar } = useSessao();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erros, setErros] = useState<{ email?: string | null; senha?: string | null }>({});
  const [falha, setFalha] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const refEmail = useRef<HTMLInputElement>(null);
  const refSenha = useRef<HTMLInputElement>(null);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    const novos = { email: erroEmail(email), senha: senha ? null : "Digite sua senha." };
    setErros(novos);
    setFalha(null);
    if (novos.email) return refEmail.current?.focus();
    if (novos.senha) return refSenha.current?.focus();
    setEnviando(true);
    try {
      await entrar({ email: email.trim(), senha });
      // A Guarda leva para o Início (ou para onde a pessoa queria ir).
    } catch (erro) {
      setFalha((erro as Error).message);
      setEnviando(false);
    }
  }

  return (
    <Acesso acesas={4} titulo="Entre na sua conta" subtitulo="Seus guias continuam de onde você parou.">
      <form className="formulario" onSubmit={enviar} noValidate>
        <Campo ref={refEmail} rotulo="E-mail" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} erro={erros.email} />
        <Campo ref={refSenha} rotulo="Senha" type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} erro={erros.senha} />
        {falha && <p className="formulario__falha" role="alert">{falha}</p>}
        <button type="submit" className="botao botao--claro" disabled={enviando}>
          {enviando ? "Entrando…" : "Entrar"}
        </button>
      </form>
      <p className="acesso__troca">
        Ainda não tem conta? <Link href="/cadastro/">Criar conta</Link>
      </p>
    </Acesso>
  );
}
