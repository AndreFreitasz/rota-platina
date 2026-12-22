// Validações do lado do app. O servidor valida de novo: estas existem só para responder rápido.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function erroEmail(email: string): string | null {
  if (!email.trim()) return "Digite seu e-mail.";
  if (!EMAIL.test(email.trim())) return "Confira o e-mail: falta algo como nome@exemplo.com.";
  return null;
}

export function erroSenhaNova(senha: string): string | null {
  if (senha.length < 8) return "Use pelo menos 8 caracteres.";
  if (senha.length > 128) return "Use no máximo 128 caracteres.";
  return null;
}

export function erroNome(nome: string): string | null {
  if (!nome.trim()) return "Diga como quer ser chamado.";
  if (nome.trim().length > 40) return "Use no máximo 40 caracteres.";
  return null;
}

export function erroOnlineId(id: string): string | null {
  const limpo = id.trim();
  if (!limpo) return "Digite sua ID online.";
  if (!/^[A-Za-z][A-Za-z0-9_-]{2,15}$/.test(limpo)) {
    return "A ID tem de 3 a 16 caracteres, começa com letra e usa só letras, números, - e _.";
  }
  return null;
}
