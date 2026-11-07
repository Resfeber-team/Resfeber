"use client";

import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { tabIndexOf } from "@/components/layout/bottom-nav";

let lastPath = "";
let lastIndex = -1;

/** 탭 전환 시 방향에 맞춰 부드럽게 들어오는 화면 전환 */
export default function TripTemplate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const index = tabIndexOf(pathname);
  const depth = pathname.split("/").length;
  const lastDepth = lastPath.split("/").length;

  // 서버에서는 모듈 상태를 쓰지 않는다 (요청 간 공유 + 하이드레이션 불일치 방지)
  const isClient = typeof window !== "undefined";
  let x = 0;
  if (isClient && lastPath && index >= 0 && lastIndex >= 0 && index !== lastIndex) x = index > lastIndex ? 24 : -24;
  else if (isClient && lastPath && depth !== lastDepth) x = depth > lastDepth ? 32 : -32;
  if (isClient && pathname !== lastPath) {
    lastPath = pathname;
    lastIndex = index;
  }

  // 지도·루트 재생은 무거운 지도 렌더링과 겹치지 않도록 전환 효과 없이 바로 보여준다
  const heavy = /\/(map|story)(\/|$)/.test(pathname);
  if (reduce || heavy) return <>{children}</>;
  return (
    <motion.div
      key={pathname}
      initial={{ opacity: 0, x }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ type: "spring", stiffness: 420, damping: 40, mass: 0.8 }}
    >
      {children}
    </motion.div>
  );
}
