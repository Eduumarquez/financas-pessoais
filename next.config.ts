import type { NextConfig } from "next";

// Site estático: todos os dados ficam no navegador (localStorage).
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
