import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { LanguageProvider } from "./language-provider";

const inter = Inter({ subsets: ["latin", "cyrillic"], variable: "--font-inter" });
const plusJakartaSans = Plus_Jakarta_Sans({ subsets: ["latin", "cyrillic-ext"], variable: "--font-plus-jakarta" });

export const metadata: Metadata = {
  title: "Lingo — language learning, your way",
  description: "A thoughtful space to learn a language through content you care about.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className={`${inter.variable} ${plusJakartaSans.variable}`}>
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}