"use client";
import { useEffect } from "react";

/**
 * 홈 화면에 추가한 웹앱(iOS)에서 반투명 상태 표시줄로 설치된 경우, 화면 높이를 실제보다 작게 잡아
 * 아래에 고정한 지도·탭바가 위로 떠 버린다. 그때만 기기 화면 크기로 높이를 고정한다.
 * 불투명 상태 표시줄(현재 설정)로 설치하면 웹 화면 높이가 그대로 맞으므로 손대지 않는다.
 * (--app-h 기본값은 globals.css 의 100lvh)
 */
function safeTop() {
  const probe = document.createElement("div");
  probe.style.cssText = "position:fixed;top:0;left:0;width:0;height:env(safe-area-inset-top);visibility:hidden;pointer-events:none";
  document.body.appendChild(probe);
  const h = probe.getBoundingClientRect().height;
  probe.remove();
  return h;
}
export function ViewportHeight() {
  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
    // 콘텐츠가 상태 표시줄 밑까지 그려지는(반투명) 설치본에서만 보정한다
    if (!standalone || safeTop() < 20) return;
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
