import type { NextConfig } from "next";

// Exportação estática: o mesmo build vira site (Cloudflare Pages, Render static) e o app de PC (Electron).
const config: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
};

export default config;
