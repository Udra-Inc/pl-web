import type { Metadata } from "next";

import { TopBar } from "@/components/shell/TopBar";
import { Toasts } from "@tpl/ui/molecules/Toasts";

import { Providers } from "./providers";

import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Udra Treasury Layer", template: "%s | Udra Treasury Layer" },
  description: "On-chain spending rules for a Safe treasury",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <Providers>
          <Toasts>
            <TopBar />
            {children}
          </Toasts>
        </Providers>
      </body>
    </html>
  );
}
