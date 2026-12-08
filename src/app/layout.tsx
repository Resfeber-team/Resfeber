import { DragScroll } from "@/components/ui/drag-scroll";
import { LanguageProvider } from "@/components/i18n/language-provider";
import { getServerLanguage, serverDictionary, translateServer } from "@/lib/i18n/server";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Toaster } from "sonner";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";

const jakarta = localFont({
  src: "./fonts/plus-jakarta-sans-latin.woff2",
  weight: "400 800",
  variable: "--font-jakarta",
  display: "swap",
});

export function generateMetadata():Metadata { return {
  title: { default: translateServer("마실"), template: `%s · ${translateServer("마실")}` },
  description: translateServer("친구와 함께 만드는 여행 지도"),
  applicationName: translateServer("마실"),
  appleWebApp: { capable: true, title: translateServer("마실"), statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
  icons: { apple: "/icons/apple-touch-icon.png" },
}; }

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#F5F6FA",
  interactiveWidget: "resizes-visual",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const language = getServerLanguage();
  return (
    <html lang={language} className={jakarta.variable}>
      <body className="min-h-dvh font-sans">
        <LanguageProvider initialLanguage={language} dictionary={serverDictionary(language)}>{children}</LanguageProvider>
        <DragScroll />
        <Toaster position="top-center" offset="calc(env(safe-area-inset-top) + 12px)" toastOptions={{ className: "!rounded-2xl !shadow-float !font-sans" }} />
      </body>
    </html>
  );
}
