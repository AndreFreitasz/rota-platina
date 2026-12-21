"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Reconhecimento de voz do navegador (Web Speech API). No Electron, o reconhecimento do Chromium
// depende de serviço do Google e pode não funcionar: ali, troque por gravação + transcrição na API.
type Reconhecedor = {
  lang: string;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};

export function useVoz() {
  const [suportado, setSuportado] = useState(false);
  const [ouvindo, setOuvindo] = useState(false);
  const ref = useRef<Reconhecedor | null>(null);

  useEffect(() => {
    const w = window as unknown as Record<string, (new () => Reconhecedor) | undefined>;
    const Classe = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (Classe) {
      ref.current = new Classe();
      setSuportado(true);
    }
  }, []);

  const ouvir = useCallback((aoOuvir: (texto: string) => void) => {
    const rec = ref.current;
    if (!rec) return;
    rec.lang = "pt-BR";
    rec.interimResults = false;
    rec.onresult = (e) => aoOuvir(e.results[0][0].transcript);
    rec.onend = () => setOuvindo(false);
    rec.onerror = () => setOuvindo(false);
    setOuvindo(true);
    rec.start();
  }, []);

  const falar = useCallback((texto: string) => {
    if (!("speechSynthesis" in window)) return;
    const fala = new SpeechSynthesisUtterance(texto);
    fala.lang = "pt-BR";
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(fala);
  }, []);

  return { suportado, ouvindo, ouvir, falar };
}
