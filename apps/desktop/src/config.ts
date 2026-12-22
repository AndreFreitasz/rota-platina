// Endereço da API que o app de PC pode chamar (entra na CSP). É o mesmo de NEXT_PUBLIC_API_URL no build do web.
// RP_API_ORIGEM só serve para desenvolvimento local (ex.: http://localhost:8000).
export const API_ORIGEM = process.env.RP_API_ORIGEM ?? "https://rota-platina-api.vercel.app";

// Em desenvolvimento ("npm run dev"), o app abre o servidor do Next em vez dos arquivos do build.
export const URL_DEV = "http://localhost:3000";

export const ESQUEMA = "app";
export const HOST = "rota-platina";
