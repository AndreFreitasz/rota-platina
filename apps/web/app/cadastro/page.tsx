"use client";

import Link from "next/link";
import { useRef, useState } from "react";

import { Acesso } from "@/components/Acesso";
import { Campo } from "@/components/Campo";
import { erroEmail, erroNome, erroSenhaNova } from "@/lib/formulario";
import { useSessao } from "@/lib/sessao";

export default function Cadastro() {
  const { cadastrar } = useSessao();
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erros, setErros] = useState<{ nome?: string | null; email?: string | null; senha?: string | null }>({});
  const [falha, setFalha] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const refs = { nome: useRef<HTMLInputElement>(null), email: useRef<HTMLInputElement>(null), senha: useRef<HTMLInputElement>(null) };

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    const novos = { nome: erroNome(nome), email: erroEmail(email), senha: erroSenhaNova(senha) };
    setErros(novos);
    setFalha(null);
    const primeiro = (["nome", "email", "senha"] as const).find((c) => novos[c]);
    if (primeiro) return refs[primeiro].current?.focus();
    setEnviando(true);
    try {
      await cadastrar({ nome: nome.trim(), email: email.trim(), senha });
      // A Guarda leva para Conectar PSN.
    } catch (erro) {
      setFalha((erro as Error).message);
      setEnviando(false);
    }
  }

  return (
    <Acesso acesas={1} titulo="Crie sua conta" subtitulo="É grátis. Em seguida você conecta sua ID da PSN e o app lê seus troféus.">
      <form className="formulario" onSubmit={enviar} noValidate>
        <Campo ref={refs.nome} rotulo="Como quer ser chamado" autoComplete="nickname" maxLength={40} value={nome} onChange={(e) => setNome(e.target.value)} erro={erros.nome} />
        <Campo ref={refs.email} rotulo="E-mail" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} erro={erros.email} />
        <Campo ref={refs.senha} rotulo="Senha" type="password" autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} erro={erros.senha} dica="Pelo menos 8 caracteres." />
        {falha && <p className="formulario__falha" role="alert">{falha}</p>}
        <button type="submit" className="botao botao--claro" disabled={enviando}>
          {enviando ? "Criando conta…" : "Criar conta"}
        </button>
      </form>
      <p className="acesso__troca">
        Já tem conta? <Link href="/entrar/">Entrar</Link>
      </p>
    </Acesso>
  );
}
