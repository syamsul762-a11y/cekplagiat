import { jsPDF } from 'jspdf';
import type { AnalysisResult } from '../types/analysis.ts';

export function formatSummaryForClipboard(result: AnalysisResult): string {
  const dateStr = new Date(result.analyzedAt).toLocaleString('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const lines: string[] = [
    'LAPORAN ANALISIS VERITEXT',
    `Tanggal: ${dateStr}`,
    `Status: ${result.verdict}`,
    '',
    `Skor Plagiarisme: ${result.plagiarismScore}% (Orisinalitas: ${result.originalityScore}%)`,
    `Skor Deteksi AI: ${result.aiScore}% (Manusia: ${result.humanScore}%)`,
    result.aiSourceAttribution?.isAiDetected
      ? `Perkiraan Sumber AI: ${result.aiSourceAttribution.primaryEstimate} (${result.aiSourceAttribution.vendor} · ${result.aiSourceAttribution.confidence}%)`
      : 'Perkiraan Sumber AI: Tidak terdeteksi generator AI dominan',
    '',
    'Metrik Linguistik:',
    `- Jumlah Kata: ${result.metrics.wordCount}`,
    `- Jumlah Kalimat: ${result.metrics.sentenceCount}`,
    `- Rata-rata Panjang Kalimat: ${result.metrics.avgSentenceLength} kata`,
    `- Perplexity: ${result.metrics.perplexityEstimate}`,
    `- Burstiness: ${result.metrics.burstinessIndex}/100`,
    `- Keragaman Leksikal: ${result.metrics.lexicalDiversity}%`,
    '',
    `Ringkasan: ${result.summary}`,
  ];

  if (result.sources.length > 0) {
    lines.push('', 'Sumber Kemiripan Terdeteksi:');
    for (const src of result.sources) {
      lines.push(`- ${src.title} (${src.matchPercentage}% · ${src.url})`);
    }
  } else {
    lines.push('', 'Sumber Kemiripan: Tidak ditemukan kecocokan sumber eksternal.');
  }

  return lines.join('\n');
}

export function exportAnalysisToPdf(result: AnalysisResult, fileNameLabel?: string): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 18;
  const maxWidth = pageWidth - margin * 2;
  let cursorY = 20;

  const ensureSpace = (neededHeight: number) => {
    if (cursorY + neededHeight > pageHeight - 18) {
      doc.addPage();
      cursorY = 20;
    }
  };

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text('VeriText — Laporan Analisis Dokumen', margin, cursorY);
  cursorY += 7;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(100, 116, 139);
  const formattedDate = new Date(result.analyzedAt).toLocaleString('id-ID', {
    dateStyle: 'long',
    timeStyle: 'short',
  });
  const metaLine = fileNameLabel
    ? `Dokumen: ${fileNameLabel}  |  Dipindai: ${formattedDate}`
    : `Dipindai: ${formattedDate}`;
  doc.text(metaLine, margin, cursorY);
  cursorY += 6;

  doc.setDrawColor(226, 232, 240);
  doc.line(margin, cursorY, pageWidth - margin, cursorY);
  cursorY += 8;

  // Verdict & Summary
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text(result.verdict, margin, cursorY);
  cursorY += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  const summaryLines = doc.splitTextToSize(result.summary, maxWidth) as string[];
  doc.text(summaryLines, margin, cursorY);
  cursorY += summaryLines.length * 5 + 6;

  // Score Boxes
  const boxWidth = (maxWidth - 6) / 2;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, cursorY, boxWidth, 24, 2, 2, 'FD');
  doc.roundedRect(margin + boxWidth + 6, cursorY, boxWidth, 24, 2, 2, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text('Skor Plagiarisme', margin + 5, cursorY + 7);
  doc.text('Probabilitas Konten AI', margin + boxWidth + 11, cursorY + 7);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(220, 38, 38);
  doc.text(`${result.plagiarismScore}%`, margin + 5, cursorY + 16);
  doc.setTextColor(79, 70, 229);
  doc.text(`${result.aiScore}%`, margin + boxWidth + 11, cursorY + 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Orisinal: ${result.originalityScore}%`, margin + 28, cursorY + 16);
  doc.text(`Manusia: ${result.humanScore}%`, margin + boxWidth + 34, cursorY + 16);
  cursorY += 32;

  // Linguistic Metrics
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Metrik Linguistik', margin, cursorY);
  cursorY += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  const metricsText = [
    `Kata: ${result.metrics.wordCount}   |   Kalimat: ${result.metrics.sentenceCount}   |   Rata-rata Kalimat: ${result.metrics.avgSentenceLength} kata`,
    `Perplexity: ${result.metrics.perplexityEstimate}   |   Burstiness: ${result.metrics.burstinessIndex}/100   |   Keragaman Leksikal: ${result.metrics.lexicalDiversity}%`,
  ];
  for (const line of metricsText) {
    doc.text(line, margin, cursorY);
    cursorY += 5;
  }
  cursorY += 4;

  // AI Source Attribution
  if (result.aiSourceAttribution) {
    ensureSpace(22);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('Perkiraan Sumber AI', margin, cursorY);
    cursorY += 5.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    const aiAttributionTitle = result.aiSourceAttribution.isAiDetected
      ? `Indikasi Utama: ${result.aiSourceAttribution.primaryEstimate} (${result.aiSourceAttribution.vendor} · Kecocokan ${result.aiSourceAttribution.confidence}%)`
      : 'Indikasi Utama: Tidak terdeteksi generator AI dominan (Tulisan Manusia)';
    const aiTitleLines = doc.splitTextToSize(aiAttributionTitle, maxWidth) as string[];
    doc.text(aiTitleLines, margin, cursorY);
    cursorY += aiTitleLines.length * 4.5 + 1;

    const aiSummaryLines = doc.splitTextToSize(result.aiSourceAttribution.summary, maxWidth) as string[];
    doc.setFontSize(8.8);
    doc.setTextColor(100, 116, 139);
    doc.text(aiSummaryLines, margin, cursorY);
    cursorY += aiSummaryLines.length * 4.2 + 5;
  }

  // Sources
  ensureSpace(20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Daftar Sumber Kemiripan', margin, cursorY);
  cursorY += 6;

  if (result.sources.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Tidak ditemukan kecocokan sumber eksternal.', margin, cursorY);
    cursorY += 8;
  } else {
    for (const src of result.sources) {
      ensureSpace(18);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42);
      const titleLines = doc.splitTextToSize(
        `• ${src.title} (${src.matchPercentage}% · ${src.matchedWords} kata)`,
        maxWidth
      ) as string[];
      doc.text(titleLines, margin, cursorY);
      cursorY += titleLines.length * 4.5;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(79, 70, 229);
      doc.text(src.url, margin + 3, cursorY);
      cursorY += 6;
    }
  }

  // Flagged Sentences
  ensureSpace(20);
  cursorY += 2;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Rincian Kalimat Terdeteksi', margin, cursorY);
  cursorY += 6;

  const flagged = result.sentences.filter((s) => s.classification !== 'human');
  if (flagged.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(22, 163, 74);
    doc.text('Seluruh kalimat dinilai alami dan tidak menunjukkan indikasi kuat plagiarisme maupun AI.', margin, cursorY);
  } else {
    for (const s of flagged) {
      const label =
        s.classification === 'both'
          ? `[Plagiat ${s.plagiarismScore}% & AI ${s.aiProbability}%]`
          : s.classification === 'plagiarism'
            ? `[Plagiat ${s.plagiarismScore}%]`
            : `[Indikasi AI ${s.aiProbability}%]`;

      const textLines = doc.splitTextToSize(`${label} ${s.text}`, maxWidth) as string[];
      const reasonLines = doc.splitTextToSize(`Catatan: ${s.reason}`, maxWidth - 4) as string[];
      ensureSpace((textLines.length + reasonLines.length) * 4.5 + 5);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      if (s.classification === 'plagiarism' || s.classification === 'both') {
        doc.setTextColor(190, 18, 60);
      } else {
        doc.setTextColor(67, 56, 202);
      }
      doc.text(textLines, margin, cursorY);
      cursorY += textLines.length * 4.3;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text(reasonLines, margin + 3, cursorY);
      cursorY += reasonLines.length * 4 + 3.5;
    }
  }

  const stamp = new Date().toISOString().slice(0, 10);
  doc.save(`VeriText-Laporan-${stamp}.pdf`);
}
