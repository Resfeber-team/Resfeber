import { DragScroll } from "@/components/ui/drag-scroll";
import { ViewportHeight } from "@/components/ui/viewport-height";
import { LanguageProvider } from "@/components/i18n/language-provider";
import { getServerLanguage, serverDictionary, translateServer } from "@/lib/i18n/server";
import type { Metadata, Viewport } from "next";
import { BRAND } from "@/lib/brand";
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
  title: { default: BRAND, template: `%s · ${BRAND}` },
  description: translateServer("친구와 함께 만드는 여행 지도"),
  applicationName: BRAND,
  // 반투명(black-translucent)이면 iOS가 상태 표시줄 아래 콘텐츠를 흐리게 덮어 제목·검색창 글자가 흐려진다.
  // 불투명으로 두고 콘텐츠를 상태 표시줄 아래에서 시작한다.
  appleWebApp: { capable: true, title: BRAND, statusBarStyle: "default" },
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
      <head>
        {/* 지도 스크립트·타일 서버에 미리 연결해 지도가 뜨는 시간을 줄인다 */}
        <link rel="preconnect" href="https://maps.googleapis.com" />
        <link rel="preconnect" href="https://maps.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body className="min-h-dvh font-sans">
        <LanguageProvider initialLanguage={language} dictionary={serverDictionary(language)}>{children}</LanguageProvider>
        <DragScroll />
        <ViewportHeight />
        <Toaster position="top-center" offset="calc(env(safe-area-inset-top) + 12px)" toastOptions={{ className: "!rounded-2xl !shadow-float !font-sans" }} />
      </body>
    </html>
  );
}
