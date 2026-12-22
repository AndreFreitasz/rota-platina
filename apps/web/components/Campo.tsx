"use client";

import { forwardRef, useId, useState } from "react";

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, "id"> & {
  rotulo: string;
  erro?: string | null;
  dica?: string;
};

export const Campo = forwardRef<HTMLInputElement, Props>(function Campo({ rotulo, erro, dica, type = "text", ...props }, ref) {
  const id = useId();
  const [ver, setVer] = useState(false);
  const senha = type === "password";
  const descricao = erro ? `${id}-erro` : dica ? `${id}-dica` : undefined;

  return (
    <div className={erro ? "campo campo--erro" : "campo"}>
      <label htmlFor={id}>{rotulo}</label>
      <div className="campo__caixa">
        <input ref={ref} id={id} type={senha && ver ? "text" : type} aria-invalid={erro ? true : undefined} aria-describedby={descricao} {...props} />
        {senha && (
          <button type="button" className="campo__ver" aria-pressed={ver} onClick={() => setVer((v) => !v)}>
            {ver ? "Ocultar" : "Mostrar"}
          </button>
        )}
      </div>
      {erro ? (
        <p id={`${id}-erro`} className="campo__erro">{erro}</p>
      ) : (
        dica && <p id={`${id}-dica`} className="campo__dica">{dica}</p>
      )}
    </div>
  );
});
