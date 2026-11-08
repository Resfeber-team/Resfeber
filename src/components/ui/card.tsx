"use client";
import { useTranslation } from "@/components/i18n/language-provider";
import * as React from "react";
import { cn } from "@/lib/utils";
export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
    return <div className={cn("rounded-2xl bg-white p-4 shadow-card", className)} {...props}/>;
}
export function Badge({ className, color, ...props }: React.HTMLAttributes<HTMLSpanElement> & {
    color?: string;
}) {
    return (<span className={cn("inline-flex items-center gap-1 rounded-full bg-primary/[0.08] px-2.5 py-0.5 text-xs font-semibold text-primary", className)} style={color ? { backgroundColor: `${color}1A`, color } : undefined} {...props}/>);
}
export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
    return (<div className={cn("relative overflow-hidden rounded-xl bg-ink/[0.05]", className)} aria-hidden="true" {...props}>
      <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.4s_infinite] bg-gradient-to-r from-transparent via-white/60 to-transparent motion-reduce:hidden"/>
    </div>);
}
/**
 * 비어 있는 상태. 무엇을 하는 곳인지와 다음 행동을 함께 보여준다.
 * align="start" 는 카드 안에서 왼쪽 정렬로 쓸 때.
 */
export function EmptyState({ icon, title, description, action, className, align = "center", }: {
    icon?: React.ReactNode;
    title: string;
    description?: React.ReactNode;
    action?: React.ReactNode;
    className?: string;
    align?: "center" | "start";
}) {
    const translateUI = useTranslation();
    const center = align === "center";
    return (<div className={cn("flex flex-col gap-1.5", center ? "items-center px-6 py-10 text-center" : "items-start px-5 py-6 text-left", className)}>
      {translateUI(icon && <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-fill text-ink-muted [&_svg]:h-6 [&_svg]:w-6">{translateUI(icon)}</div>)}
      <p className="text-[17px] font-bold tracking-tight">{translateUI(title)}</p>
      {translateUI(description && <p className={cn("text-sm leading-relaxed text-ink-muted", center && "max-w-[280px]")}>{translateUI(description)}</p>)}
      {translateUI(action && <div className={cn("mt-4", center && "w-full max-w-[280px]")}>{translateUI(action)}</div>)}
    </div>);
}
/** 불러오기 실패: 무엇이 안 됐는지와 다시 시도 버튼 */
export function ErrorState({ title = "불러오지 못했어요", description = "연결 상태를 확인하고 다시 시도해 주세요.", onRetry, retrying, className, }: {
    title?: string;
    description?: React.ReactNode;
    onRetry?: () => void;
    retrying?: boolean;
    className?: string;
}) {
    const translateUI = useTranslation();
    return (<div role="alert" className={cn("flex flex-col items-center gap-1.5 px-6 py-10 text-center", className)}>
      <p className="text-[17px] font-bold tracking-tight">{translateUI(title)}</p>
      <p className="max-w-[280px] text-sm leading-relaxed text-ink-muted">{translateUI(description)}</p>
      {translateUI(onRetry && (<button type="button" onClick={onRetry} disabled={retrying} className="mt-3 h-11 rounded-xl bg-fill px-5 text-sm font-semibold text-ink transition-colors active:bg-ink/10 disabled:opacity-50">
          {translateUI(retrying ? "다시 불러오는 중…" : "다시 시도")}
        </button>))}
    </div>);
}
/** 섹션 제목: 목록 위 작은 회색 제목과 오른쪽 보조 정보 */
export function SectionTitle({ children, right, className, as: Tag = "h2", }: {
    children: React.ReactNode;
    right?: React.ReactNode;
    className?: string;
    as?: "h2" | "h3";
}) {
    const translateUI = useTranslation();
    return (<div className={cn("mb-2 flex min-h-6 items-end justify-between gap-2 px-1", className)}>
      <Tag className="text-[13px] font-semibold text-ink-muted">{translateUI(children)}</Tag>
      {translateUI(right && <div className="text-[13px] text-ink-subtle">{translateUI(right)}</div>)}
    </div>);
}
/** 목록 그룹 (iOS 스타일 inset grouped list) */
export function ListGroup({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
    return <div className={cn("divide-y divide-border/70 overflow-hidden rounded-2xl bg-white shadow-card", className)} {...props}/>;
}
