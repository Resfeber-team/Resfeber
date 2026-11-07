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

  let x = 0;
  if (lastPath && index >= 0 && lastIndex >= 0 && index !== lastIndex) x = index > lastIndex ? 24 : -24;
  else if (lastPath && depth !== lastDepth) x = depth > lastDepth ? 32 : -32;
  if (pathname !== lastPath) {
    lastPath = pathname;
    lastIndex = index;
  }

  if (reduce) return <>{children}</>;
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
