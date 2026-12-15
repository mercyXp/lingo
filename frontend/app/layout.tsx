import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "./auth-provider";
import { LanguageProvider } from "./language-provider";

const inter = Inter({ subsets: ["latin", "cyrillic"], variable: "--font-inter" });
const plusJakartaSans = Plus_Jakarta_Sans({ subsets: ["latin", "cyrillic-ext"], variable: "--font-plus-jakarta" });

export const metadata: Metadata = {
  title: "Lingo — language learning, your way",
  description: "An AI-powered multilingual learning companion for reading, speaking, pronunciation, and vocabulary.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className={`${inter.variable} ${plusJakartaSans.variable}`}>
        <LanguageProvider>
          <AuthProvider>{children}</AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
