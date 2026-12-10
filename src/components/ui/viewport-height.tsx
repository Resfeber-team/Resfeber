"use client";
import { useEffect } from "react";

/**
 * 홈 화면에 추가한 웹앱(iOS)에서 반투명 상태 표시줄로 설치된 경우, 화면 높이를 실제보다 작게 잡아
 * 아래에 고정한 지도·탭바가 위로 떠 버린다. 그때만 기기 화면 크기로 높이를 고정한다.
 * 불투명 상태 표시줄(현재 설정)로 설치하면 웹 화면 높이가 그대로 맞으므로 손대지 않는다.
 * (--app-h 기본값은 globals.css 의 100lvh)
 */
export function ViewportHeight() {
  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
    // 상태 표시줄이 반투명이면(콘텐츠가 상태 표시줄 밑까지) 보정한다.
    // 안전 영역 값은 앱 시작 직후 0으로 잡히는 경우가 있어 판단에 쓰지 않는다 (그게 바로 이 버그의 증상)
    const translucent = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')?.getAttribute("content") === "black-translucent";
    if (!standalone || !translucent) return;
    const root = document.documentElement;
    const update = () => {
      const landscape = window.matchMedia("(orientation: landscape)").matches;
      const screenH = landscape ? Math.min(screen.width, screen.height) : Math.max(screen.width, screen.height);
      root.style.setProperty("--app-h", `${Math.max(screenH, window.innerHeight)}px`);
    };
    root.dataset.appHeight = "screen";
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
      delete root.dataset.appHeight;
    };
  }, []);
  return null;
}
