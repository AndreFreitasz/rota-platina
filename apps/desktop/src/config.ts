// Endereço da API que o app de PC pode chamar. Troque pelo domínio real antes de gerar o instalador
// (o mesmo valor de NEXT_PUBLIC_API_URL usado no build do web).
export const API_ORIGEM = process.env.RP_API_ORIGEM ?? "http://localhost:8000";

// Em desenvolvimento ("npm run dev"), o app abre o servidor do Next em vez dos arquivos do build.
export const URL_DEV = "http://localhost:3000";

export const ESQUEMA = "app";
export const HOST = "rota-platina";
