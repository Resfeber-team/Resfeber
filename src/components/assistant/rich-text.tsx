"use client";
import { Fragment, type ReactNode } from "react";

/**
 * 비서 답변의 가벼운 마크다운(목록·굵게·제목)을 React 요소로 렌더링한다.
 * innerHTML 을 쓰지 않으므로 모델 출력에 HTML 이 섞여도 그대로 글자로만 보인다.
 */
function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|__(.+?)__|`([^`]+)`/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[3] != null) out.push(<code key={`${key}-${i++}`} className="rounded bg-fill px-1 py-0.5 text-[13px]">{m[3]}</code>);
    else out.push(<strong key={`${key}-${i++}`} className="font-bold">{m[1] ?? m[2]}</strong>);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  // 짝이 맞지 않아 남은 * 는 지운다 (스트리밍 중간 상태 포함)
  return out.map((n) => (typeof n === "string" ? n.replace(/\*{1,3}/g, "") : n));
}

type Block = { kind: "p"; lines: string[] } | { kind: "ul" | "ol"; items: string[] } | { kind: "h"; text: string };

function parse(src: string): Block[] {
  const blocks: Block[] = [];
  for (const raw of src.replace(/\r/g, "").split("\n")) {
    const line = raw.trimEnd();
    const last = blocks[blocks.length - 1];
    if (!line.trim()) { blocks.push({ kind: "p", lines: [] }); continue; }
    if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) continue;
    const heading = line.match(/^\s*#{1,6}\s+(.*)$/);
    if (heading) { blocks.push({ kind: "h", text: heading[1] }); continue; }
    const bullet = line.match(/^\s*[-*•·]\s+(.*)$/);
    if (bullet) {
      if (last?.kind === "ul") last.items.push(bullet[1]);
      else blocks.push({ kind: "ul", items: [bullet[1]] });
      continue;
    }
    const num = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (num) {
      if (last?.kind === "ol") last.items.push(num[1]);
      else blocks.push({ kind: "ol", items: [num[1]] });
      continue;
    }
    if (last?.kind === "p") last.lines.push(line.trim());
    else blocks.push({ kind: "p", lines: [line.trim()] });
  }
  return blocks.filter((b) => b.kind !== "p" || b.lines.length);
}

export function RichText({ text, trailing }: { text: string; trailing?: ReactNode }) {
  const blocks = parse(text);
  return (<div className="space-y-2.5 break-words text-[15px] leading-7">
      {blocks.map((b, bi) => {
        const end = bi === blocks.length - 1 ? trailing : null;
        if (b.kind === "h") return <p key={bi} className="font-bold">{inline(b.text, `h${bi}`)}{end}</p>;
        if (b.kind === "p") return <p key={bi}>{b.lines.map((l, li) => <Fragment key={li}>{li > 0 && <br/>}{inline(l, `p${bi}-${li}`)}</Fragment>)}{end}</p>;
        const List = b.kind === "ul" ? "ul" : "ol";
        return (<List key={bi} className={`space-y-1 pl-5 ${b.kind === "ul" ? "list-disc marker:text-ink-subtle" : "list-decimal marker:font-semibold marker:text-ink-muted"}`}>
            {b.items.map((it, ii) => <li key={ii} className="pl-0.5">{inline(it, `l${bi}-${ii}`)}{ii === b.items.length - 1 ? end : null}</li>)}
          </List>);
      })}
    </div>);
}
