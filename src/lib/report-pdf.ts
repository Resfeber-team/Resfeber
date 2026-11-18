/** 리포트 카드와 상세 블록을 이미지로 그려 A4 PDF 파일로 저장한다 (한글 폰트 임베딩 없이 화면 그대로) */
export async function saveReportPdf({ card, detail, fileName }: { card: HTMLElement; detail: HTMLElement | null; fileName: string }) {
  const [{ toCanvas }, { jsPDF }] = await Promise.all([import("html-to-image"), import("jspdf")]);
  const pdf = new jsPDF({ unit: "pt", format: "a4", compress: true });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 36;
  const contentW = pageW - margin * 2;
  const contentH = pageH - margin * 2;

  // 1쪽: 리포트 카드를 가운데에 맞춰 배치
  const cardCanvas = await toCanvas(card, { pixelRatio: 3, cacheBust: true, backgroundColor: "#1E1B4B" });
  const fit = Math.min(contentW / cardCanvas.width, contentH / cardCanvas.height);
  const cw = cardCanvas.width * fit;
  const ch = cardCanvas.height * fit;
  pdf.addImage(cardCanvas.toDataURL("image/jpeg", 0.92), "JPEG", (pageW - cw) / 2, (pageH - ch) / 2, cw, ch);

  // 2쪽부터: 블록 단위로 쌓고, 넘치면 다음 쪽으로 (블록이 쪽 경계에서 잘리지 않게)
  const blocks = detail ? Array.from(detail.querySelectorAll<HTMLElement>("[data-pdf-block]")) : [];
  let y = pageH;
  for (const block of blocks) {
    const canvas = await toCanvas(block, { pixelRatio: 2, cacheBust: true, backgroundColor: "#ffffff" });
    const scale = contentW / canvas.width;
    const h = canvas.height * scale;
    if (y + h > margin + contentH) {
      pdf.addPage();
      y = margin;
    }
    if (h <= contentH) {
      pdf.addImage(canvas.toDataURL("image/jpeg", 0.9), "JPEG", margin, y, contentW, h);
      y += h + 8;
      continue;
    }
    // 한 쪽보다 긴 블록은 쪽 높이로 잘라서 이어 붙인다
    const slicePx = Math.floor(contentH / scale);
    for (let top = 0; top < canvas.height; top += slicePx) {
      if (top > 0) {
        pdf.addPage();
        y = margin;
      }
      const part = document.createElement("canvas");
      part.width = canvas.width;
      part.height = Math.min(slicePx, canvas.height - top);
      part.getContext("2d")?.drawImage(canvas, 0, top, canvas.width, part.height, 0, 0, canvas.width, part.height);
      pdf.addImage(part.toDataURL("image/jpeg", 0.9), "JPEG", margin, y, contentW, part.height * scale);
      y += part.height * scale + 8;
    }
  }
  pdf.save(fileName);
}
