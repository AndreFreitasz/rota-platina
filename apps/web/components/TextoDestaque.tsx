import { Fragment } from "react";

// Texto da IA com **negrito** virando destaque. Só isso: nada de HTML vindo da API.
export function TextoDestaque({ texto }: { texto: string }) {
  const partes = texto.split("**");
  return (
    <>
      {partes.map((parte, i) => (i % 2 === 1 && i < partes.length - 1 ? <strong key={i}>{parte}</strong> : <Fragment key={i}>{parte}</Fragment>))}
    </>
  );
}

// Para leitura em voz alta e para títulos: só o texto, sem as marcas.
export function semMarcas(texto: string): string {
  return texto.replaceAll("**", "");
}
