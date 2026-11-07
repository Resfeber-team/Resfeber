import withPWAInit from "@ducanh2912/next-pwa";

const withPWA = withPWAInit({
  dest: "public",
  disable: process.env.NODE_ENV === "development",
  register: true,
  cacheOnFrontEndNav: true,
  aggressiveFrontEndNavCaching: true,
  reloadOnOnline: false,
  fallbacks: { document: "/offline" },
  workboxOptions: {
    skipWaiting: true,
    clientsClaim: true,
    runtimeCaching: [
      {
        // Supabase REST 조회 결과: 온라인이면 최신, 오프라인이면 캐시
        urlPattern: ({ url, request }) => url.hostname.endsWith(".supabase.co") && url.pathname.startsWith("/rest/v1/") && request.method === "GET",
        handler: "NetworkFirst",
        options: {
          cacheName: "supabase-rest",
          networkTimeoutSeconds: 5,
          expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 14 },
          cacheableResponse: { statuses: [0, 200] },
        },
      },
      {
        urlPattern: ({ url }) => url.pathname.startsWith("/api/weather") || url.pathname.startsWith("/api/exchange"),
        handler: "StaleWhileRevalidate",
        options: { cacheName: "app-api", expiration: { maxEntries: 50, maxAgeSeconds: 60 * 60 * 24 * 3 } },
      },
      {
        urlPattern: ({ url }) => url.hostname === "openweathermap.org",
        handler: "CacheFirst",
        options: { cacheName: "weather-icons", expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 30 } },
      },
    ],
  },
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    // 탭을 오갈 때 서버 왕복 없이 즉시 전환
    staleTimes: { dynamic: 60, static: 300 },
    optimizePackageImports: ["@phosphor-icons/react", "framer-motion", "date-fns"],
  },
};

export default withPWA(nextConfig);
