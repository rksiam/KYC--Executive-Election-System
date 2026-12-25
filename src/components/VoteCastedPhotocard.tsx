import React, { useEffect, useState } from 'react';
import { Award, Check, Download, Loader2 } from 'lucide-react';
import type { Voter } from '../services/firebase';

const CLUB_LOGO_PRIMARY = '/assets/aistudio/KYC_logo_5f1c0457.jpg';
const CLUB_LOGO_FALLBACK = '/public/assets/aistudio/KYC_logo_5f1c0457.jpg';

function normalizePhotocardDriveUrl(url?: string, size = 800): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  const fileIdMatch =
    trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/) ||
    trimmed.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/) ||
    trimmed.match(/drive\.google\.com\/uc\?(?:[^&]*&)*id=([a-zA-Z0-9_-]+)/);
  if (fileIdMatch && fileIdMatch[1]) {
    return `https://drive.google.com/thumbnail?id=${fileIdMatch[1]}&sz=w${size}`;
  }
  return trimmed;
}

function getInitials(name: string): string {
  return (
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0].toUpperCase())
      .join('') || 'V'
  );
}

function loadImage(src: string, crossOrigin?: 'anonymous'): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (crossOrigin) {
      img.crossOrigin = crossOrigin;
    }
    img.referrerPolicy = 'no-referrer';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${src}`));
    img.src = src;
  });
}

function drawCoverImageInCircle(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cx: number,
  cy: number,
  radius: number
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const diameter = radius * 2;
  let drawW = diameter;
  let drawH = diameter;
  if (imgRatio > 1) {
    drawW = diameter * imgRatio;
  } else {
    drawH = diameter / imgRatio;
  }
  ctx.drawImage(img, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
  ctx.restore();
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawMonogramMedallion(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  initials: string
) {
  const grad = ctx.createRadialGradient(
    cx - radius * 0.3,
    cy - radius * 0.3,
    radius * 0.1,
    cx,
    cy,
    radius
  );
  grad.addColorStop(0, '#3D2228');
  grad.addColorStop(0.55, '#1D1824');
  grad.addColorStop(1, '#0A0E17');

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.font = `700 ${Math.round(radius * 0.62)}px "Lora", Georgia, serif`;
  ctx.fillStyle = '#F6D98B';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(initials, cx, cy + 4);
  ctx.restore();
}

function drawVoteCastedSeal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((-11 * Math.PI) / 180);

  // Soft outer drop shadow & ambient emerald-gold glow
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 12;
  ctx.beginPath();
  ctx.arc(0, 0, outerR, 0, Math.PI * 2);
  ctx.fillStyle = '#091417';
  ctx.fill();
  ctx.restore();

  // Deep radial stamp background
  const sealBg = ctx.createRadialGradient(-20, -28, 10, 0, 0, outerR);
  sealBg.addColorStop(0, '#123829');
  sealBg.addColorStop(0.65, '#0B1D1B');
  sealBg.addColorStop(1, '#070F12');
  ctx.beginPath();
  ctx.arc(0, 0, outerR, 0, Math.PI * 2);
  ctx.fillStyle = sealBg;
  ctx.fill();

  // Outer metallic gold-emerald ring
  const ringGrad = ctx.createLinearGradient(-outerR, -outerR, outerR, outerR);
  ringGrad.addColorStop(0, '#F7DC88');
  ringGrad.addColorStop(0.45, '#3B8E55');
  ringGrad.addColorStop(1, '#E5B84B');
  ctx.lineWidth = 5;
  ctx.strokeStyle = ringGrad;
  ctx.beginPath();
  ctx.arc(0, 0, outerR - 3, 0, Math.PI * 2);
  ctx.stroke();

  // Inner dashed official ink ring
  ctx.save();
  ctx.setLineDash([7, 6]);
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = 'rgba(242, 193, 78, 0.65)';
  ctx.beginPath();
  ctx.arc(0, 0, outerR - 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Crisp inner ring
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.beginPath();
  ctx.arc(0, 0, outerR - 23, 0, Math.PI * 2);
  ctx.stroke();

  // Subtle decorative stars top & bottom
  ctx.fillStyle = '#F2C14E';
  ctx.font = '700 18px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★  ★  ★', 0, -outerR + 40);
  ctx.fillText('OFFICIAL', 0, outerR - 41);

  // Checkmark stroke above text
  ctx.save();
  ctx.strokeStyle = '#6EE7B7';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-14, -29);
  ctx.lineTo(-4, -19);
  ctx.lineTo(16, -39);
  ctx.stroke();
  ctx.restore();

  // Main stacked seal words
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 31px "Lora", Georgia, serif';
  ctx.fillText('VOTE', 0, 5);

  ctx.fillStyle = '#F7DC88';
  ctx.font = '800 24px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('CASTED', 0, 35);

  ctx.restore();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return ['Voter'];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        const rest = words.slice(i).join(' ');
        current = rest;
        break;
      }
    }
  }
  lines.push(current);
  return lines.slice(0, maxLines);
}

async function generatePhotocardPngBlob(
  voter: Voter,
  countryLabel: string,
  countryFlag: string
): Promise<Blob> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Continue with fallback fonts if font loading fails
    }
  }

  const SIZE = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  // 1. Deep Obsidian Cosmic Base
  const bg = ctx.createLinearGradient(0, 0, SIZE, SIZE);
  bg.addColorStop(0, '#070A12');
  bg.addColorStop(0.48, '#0D1422');
  bg.addColorStop(1, '#060A13');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, SIZE, SIZE);

  // 2. Layered Atmospheric Aurora Glows
  const glowCrimson = ctx.createRadialGradient(210, 210, 20, 210, 210, 540);
  glowCrimson.addColorStop(0, 'rgba(200, 55, 45, 0.28)');
  glowCrimson.addColorStop(0.55, 'rgba(200, 55, 45, 0.08)');
  glowCrimson.addColorStop(1, 'rgba(200, 55, 45, 0)');
  ctx.fillStyle = glowCrimson;
  ctx.fillRect(0, 0, SIZE, SIZE);

  const glowGold = ctx.createRadialGradient(860, 760, 30, 860, 760, 520);
  glowGold.addColorStop(0, 'rgba(242, 193, 78, 0.22)');
  glowGold.addColorStop(0.5, 'rgba(232, 122, 62, 0.08)');
  glowGold.addColorStop(1, 'rgba(242, 193, 78, 0)');
  ctx.fillStyle = glowGold;
  ctx.fillRect(0, 0, SIZE, SIZE);

  const glowEmerald = ctx.createRadialGradient(730, 540, 10, 730, 540, 340);
  glowEmerald.addColorStop(0, 'rgba(59, 142, 85, 0.16)');
  glowEmerald.addColorStop(1, 'rgba(59, 142, 85, 0)');
  ctx.fillStyle = glowEmerald;
  ctx.fillRect(0, 0, SIZE, SIZE);

  // 3. Deterministic Subtle Starfield Specks
  let seed = 20201225;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < 110; i++) {
    const sx = rand() * SIZE;
    const sy = rand() * SIZE;
    const sr = rand() * 1.65 + 0.35;
    const alpha = rand() * 0.55 + 0.12;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fillStyle =
      i % 9 === 0
        ? `rgba(242, 193, 78, ${alpha})`
        : i % 13 === 0
          ? `rgba(110, 231, 183, ${alpha * 0.85})`
          : `rgba(255, 255, 255, ${alpha})`;
    ctx.fill();
  }

  // 4. Outer Glass Panel Card
  const pad = 42;
  const panelSize = SIZE - pad * 2;
  ctx.save();
  drawRoundedRectPath(ctx, pad, pad, panelSize, panelSize, 38);
  const panelFill = ctx.createLinearGradient(pad, pad, SIZE - pad, SIZE - pad);
  panelFill.addColorStop(0, 'rgba(255, 255, 255, 0.055)');
  panelFill.addColorStop(0.5, 'rgba(255, 255, 255, 0.02)');
  panelFill.addColorStop(1, 'rgba(255, 255, 255, 0.04)');
  ctx.fillStyle = panelFill;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.stroke();

  // Clip 5-color ribbon inside outer card radius
  ctx.save();
  drawRoundedRectPath(ctx, pad, pad, panelSize, panelSize, 38);
  ctx.clip();
  const stripeColors = ['#C8372D', '#3B8E55', '#F2C14E', '#E87A3E', '#94A3B8'];
  const stripeW = panelSize / stripeColors.length;
  stripeColors.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(pad + i * stripeW, pad, stripeW + 1, 10);
  });
  ctx.restore();

  // Inner Hairline Gold-Tinted Editorial Frame
  drawRoundedRectPath(ctx, pad + 20, pad + 24, panelSize - 40, panelSize - 44, 24);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(242, 193, 78, 0.18)';
  ctx.stroke();

  // Delicate Corner Registration Marks
  const t = 18;
  const m = pad + 34;
  ctx.strokeStyle = 'rgba(242, 193, 78, 0.55)';
  ctx.lineWidth = 2;
  // top-left
  ctx.beginPath();
  ctx.moveTo(m, m + t);
  ctx.lineTo(m, m);
  ctx.lineTo(m + t, m);
  // top-right
  ctx.moveTo(SIZE - m - t, m);
  ctx.lineTo(SIZE - m, m);
  ctx.lineTo(SIZE - m, m + t);
  // bottom-left
  ctx.moveTo(m, SIZE - m - t);
  ctx.lineTo(m, SIZE - m);
  ctx.lineTo(m + t, SIZE - m);
  // bottom-right
  ctx.moveTo(SIZE - m - t, SIZE - m);
  ctx.lineTo(SIZE - m, SIZE - m);
  ctx.lineTo(SIZE - m, SIZE - m - t);
  ctx.stroke();
  ctx.restore();

  // 5. Top-Left Club Logo + Wordmark
  const logoX = 104;
  const logoY = 104;
  const logoBox = 86;
  ctx.save();
  drawRoundedRectPath(ctx, logoX, logoY, logoBox, logoBox, 18);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.stroke();
  ctx.clip();

  try {
    const logoImg = await loadImage(CLUB_LOGO_PRIMARY).catch(() =>
      loadImage(CLUB_LOGO_FALLBACK)
    );
    ctx.drawImage(logoImg, logoX, logoY, logoBox, logoBox);
  } catch {
    ctx.fillStyle = '#F2C14E';
    ctx.font = '700 28px "Lora", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('KYC', logoX + logoBox / 2, logoY + logoBox / 2);
  }
  ctx.restore();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#F2C14E';
  ctx.font = '700 21px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('KALAIGOBINDOPUR YOUTH CLUB', logoX + logoBox + 22, logoY + 38);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.fillText('EST. 2020  ·  EXECUTIVE ELECTION', logoX + logoBox + 22, logoY + 67);

  // Subtle decorative horizontal divider below header
  const headerLineY = 224;
  const headerLineGrad = ctx.createLinearGradient(104, headerLineY, SIZE - 104, headerLineY);
  headerLineGrad.addColorStop(0, 'rgba(242, 193, 78, 0.35)');
  headerLineGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.16)');
  headerLineGrad.addColorStop(1, 'rgba(242, 193, 78, 0.05)');
  ctx.strokeStyle = headerLineGrad;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(104, headerLineY);
  ctx.lineTo(SIZE - 104, headerLineY);
  ctx.stroke();

  // 6. Centerpiece Circular Portrait with Concentric Halos
  const cx = SIZE / 2;
  const cy = 446;
  const photoR = 166;

  // Wide subtle outer compass ring
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, photoR + 34, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 10]);
  ctx.stroke();
  ctx.restore();

  // Soft portrait halo glow
  const portraitGlow = ctx.createRadialGradient(cx, cy, photoR - 10, cx, cy, photoR + 68);
  portraitGlow.addColorStop(0, 'rgba(242, 193, 78, 0.28)');
  portraitGlow.addColorStop(0.5, 'rgba(200, 55, 45, 0.15)');
  portraitGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = portraitGlow;
  ctx.beginPath();
  ctx.arc(cx, cy, photoR + 68, 0, Math.PI * 2);
  ctx.fill();

  // Gradient metallic ring
  const frameGrad = ctx.createLinearGradient(
    cx - photoR,
    cy - photoR,
    cx + photoR,
    cy + photoR
  );
  frameGrad.addColorStop(0, '#F7DC88');
  frameGrad.addColorStop(0.5, '#C8372D');
  frameGrad.addColorStop(1, '#3B8E55');
  ctx.beginPath();
  ctx.arc(cx, cy, photoR + 12, 0, Math.PI * 2);
  ctx.fillStyle = frameGrad;
  ctx.fill();

  // Dark matte spacer ring
  ctx.beginPath();
  ctx.arc(cx, cy, photoR + 5, 0, Math.PI * 2);
  ctx.fillStyle = '#090D16';
  ctx.fill();

  // Load voter portrait safely with CORS -> verify on a disposable canvas so main canvas is never tainted
  let drewPhoto = false;
  const candidatePhotoUrl = normalizePhotocardDriveUrl(voter.pr_url, 800);
  if (candidatePhotoUrl) {
    try {
      const voterImg = await loadImage(candidatePhotoUrl, 'anonymous');
      const probeCanvas = document.createElement('canvas');
      probeCanvas.width = 1;
      probeCanvas.height = 1;
      const probeCtx = probeCanvas.getContext('2d');
      if (probeCtx) {
        probeCtx.drawImage(voterImg, 0, 0, 1, 1);
        probeCtx.getImageData(0, 0, 1, 1);
      }
      drawCoverImageInCircle(ctx, voterImg, cx, cy, photoR);
      drewPhoto = true;
    } catch {
      drewPhoto = false;
    }
  }
  if (!drewPhoto) {
    drawMonogramMedallion(ctx, cx, cy, photoR, getInitials(voter.name));
  }

  // Subtle inner glass rim over portrait
  ctx.beginPath();
  ctx.arc(cx, cy, photoR, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.stroke();

  // 7. Official Tilted "VOTE CASTED" Seal overlapping lower-right portrait rim
  drawVoteCastedSeal(ctx, cx + 148, cy + 126, 98);

  // 8. Voter Name (Auto-sized Editorial Typography)
  const maxNameWidth = 840;
  let nameFontSize = 62;
  ctx.font = `700 ${nameFontSize}px "Lora", Georgia, serif`;
  let nameLines = wrapLines(ctx, voter.name, maxNameWidth, 2);

  while (
    nameFontSize > 38 &&
    (nameLines.some((line) => ctx.measureText(line).width > maxNameWidth) ||
      nameLines.length > 2)
  ) {
    nameFontSize -= 4;
    ctx.font = `700 ${nameFontSize}px "Lora", Georgia, serif`;
    nameLines = wrapLines(ctx, voter.name, maxNameWidth, 2);
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#FFFFFF';
  const nameStartY = nameLines.length === 1 ? 748 : 728;
  nameLines.forEach((line, idx) => {
    ctx.fillText(line, cx, nameStartY + idx * (nameFontSize * 1.15));
  });

  // 9. Country + Flag Capsule
  const countryY = nameLines.length === 1 ? 810 : 836;
  const countryText = `${countryLabel}  ${countryFlag}`;
  ctx.font = '600 28px "Plus Jakarta Sans", system-ui, sans-serif';
  const textW = ctx.measureText(countryText).width;
  const pillW = Math.min(820, Math.max(240, textW + 76));
  const pillH = 58;
  const pillX = cx - pillW / 2;
  const pillY = countryY - 38;

  ctx.save();
  drawRoundedRectPath(ctx, pillX, pillY, pillW, pillH, 29);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(242, 193, 78, 0.35)';
  ctx.stroke();

  ctx.fillStyle = '#F8FAFC';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(countryText, cx, pillY + pillH / 2 + 1);
  ctx.restore();

  // 10. Editorial Bottom Rule & Commission Attribution
  const footY = 924;
  const footGrad = ctx.createLinearGradient(140, footY, SIZE - 140, footY);
  footGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  footGrad.addColorStop(0.3, 'rgba(242, 193, 78, 0.4)');
  footGrad.addColorStop(0.7, 'rgba(242, 193, 78, 0.4)');
  footGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.strokeStyle = footGrad;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(140, footY);
  ctx.lineTo(SIZE - 140, footY);
  ctx.stroke();

  // Tiny center diamond on divider
  ctx.save();
  ctx.translate(cx, footY);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#F2C14E';
  ctx.fillRect(-5, -5, 10, 10);
  ctx.restore();

  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 17px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(
    'OFFICIAL ELECTION COMMISSION  ·  VERIFIED POSTAL BALLOT',
    cx,
    968
  );

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Could not generate PNG image.'));
        }
      },
      'image/png',
      1.0
    );
  });
}

export interface VoteCastedPhotocardProps {
  voter: Voter;
  countryFlag: string;
  onWatchLiveResults: () => void;
  eyebrowLabel?: string;
}

export default function VoteCastedPhotocard({
  voter,
  countryFlag,
  onWatchLiveResults,
  eyebrowLabel,
}: VoteCastedPhotocardProps) {
  const [imgError, setImgError] = useState(false);
  const [logoSrc, setLogoSrc] = useState(CLUB_LOGO_PRIMARY);
  const [downloadState, setDownloadState] = useState<
    'idle' | 'generating' | 'done' | 'error'
  >('idle');
  const [downloadError, setDownloadError] = useState<string>('');

  const resolvedPhotoUrl = normalizePhotocardDriveUrl(voter.pr_url, 800);
  const countryLabel = voter.voter_country?.trim() || 'Bangladesh';
  const initials = getInitials(voter.name);

  useEffect(() => {
    setImgError(false);
  }, [voter.pr_url]);

  const handleDownload = async () => {
    setDownloadState('generating');
    setDownloadError('');
    try {
      const blob = await generatePhotocardPngBlob(
        voter,
        countryLabel,
        countryFlag
      );
      const url = URL.createObjectURL(blob);
      const safeId = (voter.id || 'voter').replace(/[^a-zA-Z0-9_-]/g, '');
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `vote-casted-${safeId}.png`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setDownloadState('done');
      window.setTimeout(() => setDownloadState('idle'), 3000);
    } catch {
      setDownloadState('error');
      setDownloadError('Could not export image. Please try again.');
    }
  };

  return (
    <div className="space-y-5 w-full max-w-[460px] mx-auto">
      {eyebrowLabel && (
        <p className="text-center text-xs font-semibold uppercase tracking-widest text-emerald-300">
          {eyebrowLabel}
        </p>
      )}

      {/* Square 1:1 Editorial Social Media Photocard Preview */}
      <div className="relative aspect-square w-full rounded-[26px] p-[3%] bg-gradient-to-br from-[#070A12] via-[#0D1422] to-[#060A13] border border-white/20 shadow-[0_24px_70px_rgba(0,0,0,0.75)] overflow-hidden select-none">
        {/* Ambient Radial Aurora Glows */}
        <div className="absolute -top-[12%] -left-[12%] w-[65%] h-[65%] rounded-full bg-[#C8372D]/25 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-[14%] -right-[10%] w-[62%] h-[62%] rounded-full bg-[#F2C14E]/20 blur-3xl pointer-events-none" />
        <div className="absolute top-[38%] right-[14%] w-[42%] h-[42%] rounded-full bg-[#3B8E55]/15 blur-3xl pointer-events-none" />

        {/* Subtle Starfield Dots */}
        <div
          className="absolute inset-0 pointer-events-none opacity-65"
          style={{
            backgroundImage:
              'radial-gradient(circle at 12% 18%, rgba(255,255,255,0.7) 1px, transparent 1.5px), radial-gradient(circle at 82% 24%, rgba(242,193,78,0.8) 1.2px, transparent 1.8px), radial-gradient(circle at 26% 78%, rgba(255,255,255,0.5) 1px, transparent 1.4px), radial-gradient(circle at 90% 72%, rgba(255,255,255,0.6) 1px, transparent 1.5px), radial-gradient(circle at 64% 12%, rgba(110,231,183,0.65) 1px, transparent 1.6px), radial-gradient(circle at 8% 58%, rgba(242,193,78,0.5) 1px, transparent 1.6px)',
          }}
        />

        {/* Inner Glass Frame + 5-Color Top Ribbon */}
        <div className="relative h-full w-full rounded-[20px] bg-white/[0.035] border border-white/15 overflow-hidden flex flex-col justify-between">
          {/* Signature 5-Color Strip */}
          <div className="h-[4px] w-full flex shrink-0">
            <div className="bg-[#C8372D] flex-1" />
            <div className="bg-[#3B8E55] flex-1" />
            <div className="bg-[#F2C14E] flex-1" />
            <div className="bg-[#E87A3E] flex-1" />
            <div className="bg-[#94A3B8] flex-1" />
          </div>

          {/* Inner Hairline Gold Border + Corner Ticks */}
          <div className="pointer-events-none absolute inset-[2.6%] rounded-[14px] border border-[#F2C14E]/20" />
          <div className="pointer-events-none absolute top-[4.4%] left-[4.4%] w-3 h-3 border-t-2 border-l-2 border-[#F2C14E]/55" />
          <div className="pointer-events-none absolute top-[4.4%] right-[4.4%] w-3 h-3 border-t-2 border-r-2 border-[#F2C14E]/55" />
          <div className="pointer-events-none absolute bottom-[4.4%] left-[4.4%] w-3 h-3 border-b-2 border-l-2 border-[#F2C14E]/55" />
          <div className="pointer-events-none absolute bottom-[4.4%] right-[4.4%] w-3 h-3 border-b-2 border-r-2 border-[#F2C14E]/55" />

          {/* Header: Club Logo + Wordmark */}
          <div className="relative z-10 px-[6.5%] pt-[5.5%] pb-[3.5%] border-b border-white/10 flex items-center gap-3">
            <div className="w-[10.5%] aspect-square min-w-[36px] rounded-xl bg-white/10 border border-white/25 overflow-hidden shrink-0 shadow-md">
              <img
                src={logoSrc}
                onError={() => {
                  if (logoSrc !== CLUB_LOGO_FALLBACK) {
                    setLogoSrc(CLUB_LOGO_FALLBACK);
                  }
                }}
                alt="Kalaigobindopur Youth Club Logo"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] sm:text-xs font-bold tracking-[0.12em] text-[#F2C14E] uppercase truncate leading-tight">
                Kalaigobindopur Youth Club
              </p>
              <p className="text-[8px] sm:text-[9px] font-tabular font-semibold tracking-[0.14em] text-slate-300 uppercase truncate mt-0.5">
                Est. 2020 · Executive Election
              </p>
            </div>
          </div>

          {/* Centerpiece Portrait + Official Overlapping "VOTE CASTED" Seal */}
          <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-[6%] py-[2%]">
            <div className="relative w-[42%] max-w-[178px] aspect-square flex items-center justify-center">
              {/* Outer Dashed Ring */}
              <div className="absolute -inset-[12%] rounded-full border border-dashed border-white/15 pointer-events-none" />
              {/* Gradient Metallic Halo */}
              <div className="absolute -inset-[4%] rounded-full bg-gradient-to-br from-[#F7DC88] via-[#C8372D] to-[#3B8E55] p-[3px] shadow-[0_0_40px_rgba(242,193,78,0.25)]">
                <div className="w-full h-full rounded-full bg-[#090D16] p-[3px]">
                  <div className="w-full h-full rounded-full overflow-hidden border border-white/25 flex items-center justify-center bg-gradient-to-br from-[#3D2228] via-[#1D1824] to-[#0A0E17]">
                    {resolvedPhotoUrl && !imgError ? (
                      <img
                        src={resolvedPhotoUrl}
                        alt={voter.name}
                        referrerPolicy="no-referrer"
                        onError={() => setImgError(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="font-editorial font-bold text-3xl sm:text-4xl text-[#F6D98B]">
                        {initials}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Official Tilted "VOTE CASTED" Stamp Seal */}
              <div
                className="absolute -bottom-[12%] -right-[24%] w-[52%] aspect-square rounded-full -rotate-12 bg-gradient-to-br from-[#123829] via-[#0B1D1B] to-[#070F12] border-[2.5px] border-[#F2C14E]/80 shadow-[0_12px_28px_rgba(0,0,0,0.85)] flex items-center justify-center p-[5px]"
                aria-label="Vote Casted Seal"
              >
                <div className="w-full h-full rounded-full border border-dashed border-[#F2C14E]/65 flex flex-col items-center justify-center text-center leading-none gap-0.5">
                  <span className="text-[7px] sm:text-[8px] text-[#F2C14E] tracking-[0.2em]">
                    ★★★
                  </span>
                  <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-300 stroke-[3]" />
                  <span className="font-editorial font-bold text-[11px] sm:text-[13px] text-white tracking-wide">
                    VOTE
                  </span>
                  <span className="font-bold text-[8px] sm:text-[10px] text-[#F7DC88] tracking-[0.14em]">
                    CASTED
                  </span>
                  <span className="text-[6px] sm:text-[7px] text-[#F2C14E]/90 font-semibold tracking-[0.18em] mt-0.5">
                    OFFICIAL
                  </span>
                </div>
              </div>
            </div>

            {/* Voter Name & Country Flag */}
            <div className="mt-[9%] text-center w-full space-y-2">
              <h3 className="font-editorial font-bold text-xl sm:text-2xl text-white leading-tight tracking-tight break-words line-clamp-2 px-2">
                {voter.name}
              </h3>

              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/[0.08] border border-[#F2C14E]/35 text-xs sm:text-sm font-semibold text-slate-100 max-w-full">
                <span className="truncate">{countryLabel}</span>
                <span className="text-base leading-none shrink-0" aria-hidden="true">
                  {countryFlag}
                </span>
              </div>
            </div>
          </div>

          {/* Editorial Footer Divider */}
          <div className="relative z-10 px-[8%] pb-[5%] pt-[2%] text-center space-y-2">
            <div className="relative flex items-center justify-center">
              <div className="h-px w-full bg-gradient-to-r from-transparent via-[#F2C14E]/45 to-transparent" />
              <div className="absolute w-1.5 h-1.5 rotate-45 bg-[#F2C14E]" />
            </div>
            <p className="text-[8px] sm:text-[9px] font-tabular font-semibold tracking-[0.14em] text-slate-400 uppercase">
              Official Election Commission · Verified Postal Ballot
            </p>
          </div>
        </div>
      </div>

      {downloadError && (
        <p className="text-center text-xs text-rose-300">{downloadError}</p>
      )}

      {/* Action Buttons: Download + Watch Live Results */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={handleDownload}
          disabled={downloadState === 'generating'}
          className="px-4 py-3 bg-white text-black text-xs sm:text-sm font-semibold rounded-xl hover:bg-slate-200 disabled:opacity-70 transition-all shadow-lg flex items-center justify-center gap-2 cursor-pointer"
        >
          {downloadState === 'generating' ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Preparing...</span>
            </>
          ) : downloadState === 'done' ? (
            <>
              <Check className="w-4 h-4 text-emerald-700" />
              <span>Saved PNG</span>
            </>
          ) : (
            <>
              <Download className="w-4 h-4" />
              <span>Download</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onWatchLiveResults}
          className="px-4 py-3 bg-gradient-to-r from-[#C8372D] to-[#E87A3E] text-white text-xs sm:text-sm font-semibold rounded-xl hover:brightness-110 transition-all shadow-lg flex items-center justify-center gap-2 cursor-pointer"
        >
          <Award className="w-4 h-4 shrink-0" />
          <span className="truncate">Watch Live Results</span>
        </button>
      </div>
    </div>
  );
}
