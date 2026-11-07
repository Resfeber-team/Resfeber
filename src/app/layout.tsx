import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { Toaster } from "sonner";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Resfeber", template: "%s · Resfeber" },
  description: "친구와 함께 만드는 여행 지도",
  applicationName: "Resfeber",
  appleWebApp: { capable: true, title: "Resfeber", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
  icons: { apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#F5F6FA",
  interactiveWidget: "resizes-visual",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko" className={jakarta.variable}>
      <body className="min-h-dvh font-sans">
        {children}
        <Toaster position="top-center" offset="calc(env(safe-area-inset-top) + 12px)" toastOptions={{ className: "!rounded-2xl !shadow-float !font-sans" }} />
      </body>
    </html>
  );
}
