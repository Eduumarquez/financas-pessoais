import type { Metadata, Viewport } from "next";
import { Moldura } from "@/components/Moldura";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Finanças pessoais", template: "%s · Finanças" },
  description: "Controle de contas, gastos, cartões, orçamento e metas.",
  manifest: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/manifest.webmanifest`,
};

export const viewport: Viewport = { themeColor: "#059669", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen bg-zinc-50 text-zinc-900">
        <Moldura>{children}</Moldura>
      </body>
    </html>
  );
}
