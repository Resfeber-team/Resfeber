"use client";
import { useEffect } from "react";

/**
 * 홈 화면에 추가한 웹앱(iOS)에서는 탭을 오가면 화면 높이를 실제보다 작게 잡아
 * 아래에 고정한 지도·탭바가 위로 떠 버린다. 웹앱일 때는 기기 화면 크기로 높이를 고정한다.
 * (--app-h 기본값은 globals.css 의 100lvh)
 */
export function ViewportHeight() {
  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
    if (!standalone) return;
    const root = document.documentElement;
    const update = () => {
      const landscape = window.matchMedia("(orientation: landscape)").matches;
      const screenH = landscape ? Math.min(screen.width, screen.height) : Math.max(screen.width, screen.height);
      root.style.setProperty("--app-h", `${Math.max(screenH, window.innerHeight)}px`);
    };
    update();
    const onVisible = () => document.visibilityState === "visible" && update();
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    window.addEventListener("pageshow", update);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
      window.removeEventListener("pageshow", update);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  return null;
}
