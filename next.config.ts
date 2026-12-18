import type { NextConfig } from "next";

// Site estático. BASE_PATH é definido na publicação do GitHub Pages ("/financas-pessoais");
// em desenvolvimento fica vazio.
const basePath = process.env.BASE_PATH ?? "";

const nextConfig: NextConfig = {
  output: "export",
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
};

export default nextConfig;
