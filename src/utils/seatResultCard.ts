import type { Candidate, Seat } from '../services/firebase';
import { drawQrBadgeOnCanvas } from './qrCode';

const CLUB_LOGO_PRIMARY = '/assets/aistudio/KYC_logo_5f1c0457.jpg';
const CLUB_LOGO_FALLBACK = '/public/assets/aistudio/KYC_logo_5f1c0457.jpg';

// Exact middle pillar gradients sampled from the KYC logo:
// 4th pillar (Orange) = In-Person, 3rd pillar (Yellow) = Postal
export const IN_PERSON_BASE = '#C9531A';
export const IN_PERSON_TOP = '#F28C33';
export const POSTAL_BASE = '#E3A018';
export const POSTAL_TOP = '#F9DC6C';
const POSTAL_TEXT_DARK = '#1C1406';

// Metallic portrait border rings for top 3 slots (no stars)
const MEDAL_RINGS = [
  { border: '#F2C14E', subtleGlow: 'rgba(242, 193, 78, 0.35)' }, // Gold (1st)
  { border: '#CBD5E1', subtleGlow: 'rgba(203, 213, 225, 0.25)' }, // Silver (2nd)
  { border: '#CD7F32', subtleGlow: 'rgba(205, 127, 50, 0.25)' }, // Bronze (3rd)
];

const CREST_STRIPES = ['#C8372D', '#2E8B57', '#F9DC6C', '#F28C33', '#94A3B8'];

function extractDriveFileId(url: string): string | null {
  const match =
    url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/) ||
    url.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/) ||
    url.match(/drive\.google\.com\/uc\?(?:[^&]*&)*id=([a-zA-Z0-9_-]+)/) ||
    url.match(/drive\.google\.com\/thumbnail\?(?:[^&]*&)*id=([a-zA-Z0-9_-]+)/) ||
    url.match(/lh3\.googleusercontent\.com\/d\/([a-zA-Z0-9_-]+)/);
  return match ? match[1] : null;
}

function buildPhotoCandidateUrls(url?: string, size = 360): string[] {
  if (!url) return [];
  const trimmed = url.trim();
  if (!trimmed) return [];

  const fileId = extractDriveFileId(trimmed);
  if (fileId) {
    const lh3 = `https://lh3.googleusercontent.com/d/${fileId}=w${size}`;
    const thumb = `https://drive.google.com/thumbnail?id=${fileId}&sz=w${size}`;
    const uc = `https://drive.google.com/uc?export=view&id=${fileId}`;
    const weservLh3 = `https://images.weserv.nl/?url=${encodeURIComponent(lh3)}&w=${size}&h=${size}&fit=cover&output=png`;
    const weservThumb = `https://images.weserv.nl/?url=${encodeURIComponent(thumb)}&w=${size}&h=${size}&fit=cover&output=png`;
    const wsrvUc = `https://wsrv.nl/?url=${encodeURIComponent(uc)}&w=${size}&h=${size}&fit=cover&output=png`;
    return [lh3, thumb, weservLh3, weservThumb, wsrvUc];
  }

  return [
    trimmed,
    `https://images.weserv.nl/?url=${encodeURIComponent(trimmed)}&w=${size}&h=${size}&fit=cover&output=png`,
    `https://wsrv.nl/?url=${encodeURIComponent(trimmed)}&w=${size}&h=${size}&fit=cover&output=png`,
  ];
}

function loadImage(src: string, crossOrigin?: 'anonymous'): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (crossOrigin) img.crossOrigin = crossOrigin;
    img.referrerPolicy = 'no-referrer';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Image load failed: ${src}`));
    img.src = src;
  });
}

async function loadCorsSafeImage(
  urls: string[]
): Promise<{ img: HTMLImageElement; cleanup?: () => void } | null> {
  for (const url of urls) {
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 6500);
      const res = await fetch(url, {
        mode: 'cors',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: controller.signal,
      });
      window.clearTimeout(timeout);
      if (res.ok) {
        const blob = await res.blob();
        if (blob.type.startsWith('image/') && blob.size > 150) {
          const objUrl = URL.createObjectURL(blob);
          try {
            const img = await loadImage(objUrl);
            return { img, cleanup: () => URL.revokeObjectURL(objUrl) };
          } catch {
            URL.revokeObjectURL(objUrl);
          }
        }
      }
    } catch {
      // fall through
    }

    try {
      const img = await loadImage(url, 'anonymous');
      const probe = document.createElement('canvas');
      probe.width = 1;
      probe.height = 1;
      const pCtx = probe.getContext('2d');
      if (pCtx) {
        pCtx.drawImage(img, 0, 0, 1, 1);
        pCtx.getImageData(0, 0, 1, 1);
      }
      return { img };
    } catch {
      // try next URL
    }
  }
  return null;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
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

function getInitials(name: string): string {
  return (
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0].toUpperCase())
      .join('') || 'C'
  );
}

/**
 * Wraps a candidate name across up to `maxLines` lines while stepping down font size
 * as needed so the ENTIRE name is visible with zero "..." ellipsis truncation.
 */
function layoutFullName(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  startFontPx: number,
  minFontPx: number,
  maxLines: number,
  fontWeight: number
): { lines: string[]; fontPx: number; lineHeight: number } {
  const clean = text.trim().replace(/\s+/g, ' ');
  if (!clean) {
    return { lines: [''], fontPx: startFontPx, lineHeight: Math.round(startFontPx * 1.25) };
  }

  const words = clean.split(' ');
  const tryWrap = (fontPx: number): { lines: string[]; fits: boolean } => {
    ctx.font = `${fontWeight} ${fontPx}px "Noto Sans Bengali", "Plus Jakarta Sans", system-ui, sans-serif`;
    const lines: string[] = [];
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);

    const widestFits = lines.every((l) => ctx.measureText(l).width <= maxWidth * 1.04);
    return { lines, fits: lines.length <= maxLines && widestFits };
  };

  for (let px = startFontPx; px >= minFontPx; px -= 1) {
    const res = tryWrap(px);
    if (res.fits) {
      return { lines: res.lines, fontPx: px, lineHeight: Math.round(px * 1.28) };
    }
  }

  // Final fallback at minFontPx allowing grapheme-safe wrapping of single long words
  ctx.font = `${fontWeight} ${minFontPx}px "Noto Sans Bengali", "Plus Jakarta Sans", system-ui, sans-serif`;
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (ctx.measureText(word).width <= maxWidth) {
        current = word;
      } else {
        // Hard-break only if a single unbroken word exceeds column width
        let chunk = '';
        for (const ch of Array.from(word)) {
          if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
            lines.push(chunk);
            chunk = ch;
          } else {
            chunk += ch;
          }
        }
        current = chunk;
      }
    }
  }
  if (current) lines.push(current);

  return { lines, fontPx: minFontPx, lineHeight: Math.round(minFontPx * 1.26) };
}

function drawEditorialBackground(ctx: CanvasRenderingContext2D, w: number, h: number) {
  // Clean matte obsidian editorial canvas (zero starfield noise or loud glow blobs)
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#090D16');
  bg.addColorStop(0.5, '#0F1624');
  bg.addColorStop(1, '#080B13');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle single warm ambient wash in upper-center to lend gallery depth
  const wash = ctx.createRadialGradient(w * 0.5, h * 0.08, 40, w * 0.5, h * 0.08, w * 0.65);
  wash.addColorStop(0, 'rgba(242, 140, 51, 0.075)');
  wash.addColorStop(0.55, 'rgba(249, 220, 108, 0.03)');
  wash.addColorStop(1, 'rgba(15, 22, 36, 0)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, w, h);
}

interface AuroraAtmosphereOptions {
  x?: number;
  y?: number;
  w: number;
  h: number;
  glowIntensity?: number;
  particleCount?: number;
  particleScale?: number;
  particleAlphaScale?: number;
  seed?: number;
}

/**
 * Renders the Vote Casted photocard's deep obsidian gradient base, layered
 * crimson/gold/emerald radial aurora glows, and deterministic starfield specks
 * (without gold inner border or corner L-brackets).
 */
function drawAuroraAtmosphere(
  ctx: CanvasRenderingContext2D,
  {
    x = 0,
    y = 0,
    w,
    h,
    glowIntensity = 1,
    particleCount = 110,
    particleScale = 1,
    particleAlphaScale = 1,
    seed: initialSeed = 20201225,
  }: AuroraAtmosphereOptions
) {
  const maxDim = Math.max(w, h);

  // 1. Deep Obsidian Cosmic Base
  const bg = ctx.createLinearGradient(x, y, x + w, y + h);
  bg.addColorStop(0, '#070A12');
  bg.addColorStop(0.48, '#0D1422');
  bg.addColorStop(1, '#060A13');
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);

  // 2. Layered Atmospheric Aurora Glows (matching VoteCastedPhotocard proportions)
  const cX = x + w * 0.194;
  const cY = y + h * 0.194;
  const glowCrimson = ctx.createRadialGradient(
    cX,
    cY,
    maxDim * 0.018,
    cX,
    cY,
    maxDim * 0.5
  );
  glowCrimson.addColorStop(0, `rgba(200, 55, 45, ${(0.28 * glowIntensity).toFixed(4)})`);
  glowCrimson.addColorStop(0.55, `rgba(200, 55, 45, ${(0.08 * glowIntensity).toFixed(4)})`);
  glowCrimson.addColorStop(1, 'rgba(200, 55, 45, 0)');
  ctx.fillStyle = glowCrimson;
  ctx.fillRect(x, y, w, h);

  const gX = x + w * 0.796;
  const gY = y + h * 0.704;
  const glowGold = ctx.createRadialGradient(
    gX,
    gY,
    maxDim * 0.028,
    gX,
    gY,
    maxDim * 0.481
  );
  glowGold.addColorStop(0, `rgba(242, 193, 78, ${(0.22 * glowIntensity).toFixed(4)})`);
  glowGold.addColorStop(0.5, `rgba(232, 122, 62, ${(0.08 * glowIntensity).toFixed(4)})`);
  glowGold.addColorStop(1, 'rgba(242, 193, 78, 0)');
  ctx.fillStyle = glowGold;
  ctx.fillRect(x, y, w, h);

  const eX = x + w * 0.676;
  const eY = y + h * 0.5;
  const glowEmerald = ctx.createRadialGradient(
    eX,
    eY,
    maxDim * 0.009,
    eX,
    eY,
    maxDim * 0.315
  );
  glowEmerald.addColorStop(0, `rgba(59, 142, 85, ${(0.16 * glowIntensity).toFixed(4)})`);
  glowEmerald.addColorStop(1, 'rgba(59, 142, 85, 0)');
  ctx.fillStyle = glowEmerald;
  ctx.fillRect(x, y, w, h);

  // 3. Deterministic Starfield Specks
  let seed = initialSeed >>> 0;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < particleCount; i++) {
    const sx = x + rand() * w;
    const sy = y + rand() * h;
    const sr = (rand() * 1.65 + 0.35) * particleScale;
    const alpha = (rand() * 0.55 + 0.12) * particleAlphaScale;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fillStyle =
      i % 9 === 0
        ? `rgba(242, 193, 78, ${alpha.toFixed(4)})`
        : i % 13 === 0
          ? `rgba(110, 231, 183, ${(alpha * 0.85).toFixed(4)})`
          : `rgba(255, 255, 255, ${alpha.toFixed(4)})`;
    ctx.fill();
  }
}

function drawStackedLegend(
  ctx: CanvasRenderingContext2D,
  rightX: number,
  topY: number,
  scale = 1
) {
  const swatch = Math.round(14 * scale);
  const gapY = Math.round(24 * scale);
  const labelGap = Math.round(10 * scale);
  const fontPx = Math.round(16 * scale);

  ctx.save();
  ctx.font = `600 ${fontPx}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  const items = [
    { label: 'অনলাইন', c0: POSTAL_BASE, c1: POSTAL_TOP },
    { label: 'ব্যালট', c0: IN_PERSON_BASE, c1: IN_PERSON_TOP },
  ];

  // Align left edge of both swatches cleanly so stacked view forms a razor-sharp block
  const maxLabelW = Math.max(...items.map((it) => ctx.measureText(it.label).width));
  const startX = rightX - (swatch + labelGap + maxLabelW);

  items.forEach((item, idx) => {
    const cy = topY + swatch / 2 + idx * gapY;
    const g = ctx.createLinearGradient(startX, cy + swatch / 2, startX + swatch, cy - swatch / 2);
    g.addColorStop(0, item.c0);
    g.addColorStop(1, item.c1);
    drawRoundedRectPath(ctx, startX, cy - swatch / 2, swatch, swatch, Math.max(3, Math.round(3.5 * scale)));
    ctx.fillStyle = g;
    ctx.fill();

    ctx.fillStyle = '#E2E8F0';
    ctx.fillText(item.label, startX + swatch + labelGap, cy + 0.5);
  });

  ctx.restore();
}

function drawSeatColumnsChart(
  ctx: CanvasRenderingContext2D,
  opts: {
    x: number;
    y: number;
    w: number;
    h: number;
    candidates: Candidate[];
    publishedTallies: Record<string, number>;
    postalVotesByCandidate: Record<string, number>;
    paperTallies?: Record<string, number>;
    totalRegisteredVoters: number;
    avatarMap: Map<string, HTMLImageElement>;
    scale?: number;
  }
) {
  const {
    x,
    y,
    w,
    h,
    candidates,
    publishedTallies,
    postalVotesByCandidate,
    paperTallies,
    totalRegisteredVoters,
    avatarMap,
    scale = 1,
  } = opts;

  if (candidates.length === 0) {
    ctx.save();
    ctx.fillStyle = '#64748B';
    ctx.font = `500 ${Math.round(20 * scale)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('No candidates registered for this seat.', x + w / 2, y + h / 2);
    ctx.restore();
    return;
  }

  const hasPaperSource = Boolean(paperTallies && Object.keys(paperTallies).length > 0);
  const getCandidateVotes = (candId: string) => {
    const rawPostal = Math.max(0, Number(postalVotesByCandidate[candId] || 0));
    const rawPaper = Math.max(0, Number(paperTallies?.[candId] || 0));
    const rawPublished = Math.max(0, Number(publishedTallies[candId] || 0));
    const postalVotes = hasPaperSource ? rawPostal : Math.min(rawPublished, rawPostal);
    const inPersonVotes = hasPaperSource ? rawPaper : Math.max(0, rawPublished - postalVotes);
    const totalVotes = hasPaperSource ? postalVotes + inPersonVotes : rawPublished;
    return { postalVotes, inPersonVotes, totalVotes };
  };

  // Sort highest votes first, keep Gold/Silver/Bronze rings on top 3 slots
  const sorted = [...candidates].sort(
    (a, b) => getCandidateVotes(b.id).totalVotes - getCandidateVotes(a.id).totalVotes
  );
  const rankMap = new Map<string, number>();
  sorted.forEach((c, idx) => rankMap.set(c.id, idx));

  // Podium arrangement: 2nd left, 1st middle, 3rd right, rest after
  let podiumList = sorted;
  if (sorted.length >= 3) {
    podiumList = [sorted[1], sorted[0], sorted[2], ...sorted.slice(3)];
  } else if (sorted.length === 2) {
    podiumList = [sorted[1], sorted[0]];
  }

  const count = podiumList.length;
  const denominator = Math.max(0, totalRegisteredVoters);
  const centerX = x + w / 2;

  // Bottom readout reserve for "{total} | {pct}%"
  const footerReserve = Math.round(46 * scale);
  // Top headroom reserve for avatar + up to 3-line wrapped full Bangla name
  const avatarR = Math.round(
    (count >= 6 ? 25 : count === 5 ? 28 : count === 4 ? 33 : count === 3 ? 38 : 44) * scale
  );
  const nameStartPx = Math.round(
    (count >= 6 ? 15.5 : count === 5 ? 17.5 : count === 4 ? 19.5 : 22) * scale
  );
  const nameMinPx = Math.round((count >= 6 ? 11.5 : 13) * scale);
  const nameMaxH = Math.round(78 * scale);

  const trackBottomY = y + h - footerReserve;
  const trackHeight = Math.max(
    Math.round(140 * scale),
    h - footerReserve - avatarR * 2 - nameMaxH - Math.round(18 * scale)
  );

  const slotGap = Math.round(
    (count >= 6 ? 12 : count === 5 ? 16 : count === 4 ? 22 : 36) * scale
  );
  const maxColW = Math.round(
    (count >= 6 ? 136 : count === 5 ? 160 : count === 4 ? 190 : 230) * scale
  );
  const colW = Math.min(
    maxColW,
    (w - Math.max(0, count - 1) * slotGap) / Math.max(1, count)
  );

  // Slim, refined editorial bars instead of bulky pillars
  const slimBarW = Math.round(
    Math.min(
      colW * 0.44,
      (count >= 6 ? 48 : count === 5 ? 54 : count === 4 ? 62 : count === 3 ? 70 : 76) * scale
    )
  );
  const segFontPx = Math.round(
    (count >= 6 ? 15 : count === 5 ? 17 : count === 4 ? 18.5 : 20) * scale
  );
  const minSegPx = Math.round((count >= 6 ? 24 : 28) * scale);

  const totalRowW = count * colW + Math.max(0, count - 1) * slotGap;
  const startX = centerX - totalRowW / 2;

  for (let i = 0; i < count; i++) {
    const cand = podiumList[i];
    const colCx = startX + i * (colW + slotGap) + colW / 2;
    const barX = colCx - slimBarW / 2;

    const { totalVotes, postalVotes, inPersonVotes } = getCandidateVotes(cand.id);
    const shareRatio = denominator > 0 ? Math.min(1, totalVotes / denominator) : 0;
    const displayPct =
      denominator > 0
        ? `${Number((shareRatio * 100).toFixed(shareRatio * 100 < 10 && totalVotes > 0 ? 1 : 0))}%`
        : '0%';

    // Whisper-thin recessed editorial bar track
    drawRoundedRectPath(
      ctx,
      barX,
      trackBottomY - trackHeight,
      slimBarW,
      trackHeight,
      Math.round(10 * scale)
    );
    ctx.fillStyle = 'rgba(255, 255, 255, 0.032)';
    ctx.fill();
    ctx.lineWidth = Math.max(1, 1.2 * scale);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.11)';
    ctx.stroke();

    // Subtle dashed 25 / 50 / 75% guide lines
    ctx.save();
    ctx.setLineDash([4 * scale, 5 * scale]);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.075)';
    ctx.lineWidth = Math.max(0.8, scale);
    [0.25, 0.5, 0.75].forEach((frac) => {
      const ly = trackBottomY - trackHeight * frac;
      ctx.beginPath();
      ctx.moveTo(barX + 3 * scale, ly);
      ctx.lineTo(barX + slimBarW - 3 * scale, ly);
      ctx.stroke();
    });
    ctx.restore();

    // Stacked segment heights with readable minimum floor so numbers stay strictly INSIDE their color
    const targetTotalH = totalVotes > 0 ? Math.round(shareRatio * trackHeight) : 0;
    let ipH = 0;
    let pH = 0;

    if (totalVotes > 0) {
      if (inPersonVotes > 0 && postalVotes > 0) {
        ipH = Math.max(minSegPx, Math.round(targetTotalH * (inPersonVotes / totalVotes)));
        pH = Math.max(minSegPx, Math.round(targetTotalH * (postalVotes / totalVotes)));
        if (ipH + pH > trackHeight) {
          const factor = trackHeight / (ipH + pH);
          ipH = Math.max(Math.round(minSegPx * 0.85), Math.floor(ipH * factor));
          pH = Math.max(Math.round(minSegPx * 0.85), trackHeight - ipH);
        }
      } else if (inPersonVotes > 0) {
        ipH = Math.min(trackHeight, Math.max(minSegPx, targetTotalH));
      } else {
        pH = Math.min(trackHeight, Math.max(minSegPx, targetTotalH));
      }
    }

    const totalDrawnH = ipH + pH;
    const cornerR = Math.round(9 * scale);

    // Bottom Segment: In-Person (KYC Logo Orange Gradient) with bold white count inside
    if (ipH > 0) {
      const ipTopY = trackBottomY - ipH;
      const ipGrad = ctx.createLinearGradient(0, trackBottomY, 0, ipTopY);
      ipGrad.addColorStop(0, IN_PERSON_BASE);
      ipGrad.addColorStop(1, IN_PERSON_TOP);

      ctx.save();
      if (pH > 0) {
        // Clip bottom edge cleanly to track baseline, flat top where Postal meets it
        ctx.fillStyle = ipGrad;
        ctx.fillRect(barX, ipTopY, slimBarW, ipH);
      } else {
        drawRoundedRectPath(ctx, barX, ipTopY, slimBarW, ipH, cornerR);
        ctx.fillStyle = ipGrad;
        ctx.fill();
        ctx.fillRect(barX, trackBottomY - cornerR, slimBarW, cornerR);
      }
      ctx.restore();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 ${segFontPx}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(inPersonVotes), colCx, ipTopY + ipH / 2 + 0.5 * scale);
    }

    // Top Segment: Postal (KYC Logo Yellow Gradient) with dark charcoal count inside
    if (pH > 0) {
      const pTopY = trackBottomY - ipH - pH;
      const pGrad = ctx.createLinearGradient(0, trackBottomY - ipH, 0, pTopY);
      pGrad.addColorStop(0, POSTAL_BASE);
      pGrad.addColorStop(1, POSTAL_TOP);

      ctx.save();
      drawRoundedRectPath(ctx, barX, pTopY, slimBarW, pH, cornerR);
      ctx.fillStyle = pGrad;
      ctx.fill();
      if (ipH > 0) {
        ctx.fillRect(barX, pTopY + pH - cornerR, slimBarW, cornerR);
        ctx.strokeStyle = 'rgba(10, 14, 23, 0.45)';
        ctx.lineWidth = Math.max(1, 1.5 * scale);
        ctx.beginPath();
        ctx.moveTo(barX, trackBottomY - ipH);
        ctx.lineTo(barX + slimBarW, trackBottomY - ipH);
        ctx.stroke();
      } else {
        ctx.fillRect(barX, trackBottomY - cornerR, slimBarW, cornerR);
      }
      ctx.restore();

      ctx.fillStyle = POSTAL_TEXT_DARK;
      ctx.font = `800 ${segFontPx}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(postalVotes), colCx, pTopY + pH / 2 + 0.5 * scale);
    }

    // Crisp hairline base rule across bar bottom
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(barX - 4 * scale, trackBottomY, slimBarW + 8 * scale, Math.max(1, 1.5 * scale));

    // Zero-vote inline marker inside bottom of track (no floating text above empty bar)
    if (totalVotes === 0) {
      ctx.fillStyle = '#94A3B8';
      ctx.font = `700 ${Math.max(12, Math.round(segFontPx * 0.85))}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText('0', colCx, trackBottomY - 8 * scale);
    }

    // Top-riding Avatar with Metallic Ring (Gold / Silver / Bronze — NO stars)
    const rank = rankMap.get(cand.id) ?? 99;
    const medal = rank >= 0 && rank < 3 ? MEDAL_RINGS[rank] : null;
    const barTopY = trackBottomY - totalDrawnH;
    const avatarCy = barTopY - Math.round(12 * scale) - avatarR;
    const ringThickness = Math.max(2.5, Math.round(3.5 * scale));

    ctx.save();
    if (medal) {
      ctx.shadowColor = medal.subtleGlow;
      ctx.shadowBlur = Math.round(12 * scale);
    }
    ctx.beginPath();
    ctx.arc(colCx, avatarCy, avatarR + ringThickness, 0, Math.PI * 2);
    ctx.fillStyle = medal ? medal.border : 'rgba(255, 255, 255, 0.25)';
    ctx.fill();
    ctx.restore();

    const avatarImg = avatarMap.get(cand.id);
    if (avatarImg) {
      drawCoverImageInCircle(ctx, avatarImg, colCx, avatarCy, avatarR);
    } else {
      ctx.beginPath();
      ctx.arc(colCx, avatarCy, avatarR, 0, Math.PI * 2);
      ctx.fillStyle = '#1E293B';
      ctx.fill();
      ctx.fillStyle = '#F9DC6C';
      ctx.font = `700 ${Math.round(avatarR * 0.62)}px "Lora", Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(getInitials(cand.name), colCx, avatarCy + 1);
    }

    // Full Candidate Name directly above Avatar (multi-line wrap, ZERO "..." ellipsis)
    const nameWidthMax = Math.max(colW - 6 * scale, 70 * scale);
    const nameLayout = layoutFullName(
      ctx,
      cand.name,
      nameWidthMax,
      nameStartPx,
      nameMinPx,
      3,
      600
    );

    ctx.save();
    ctx.font = `600 ${nameLayout.fontPx}px "Noto Sans Bengali", "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillStyle = '#F8FAFC';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    const nameBottomY = avatarCy - avatarR - Math.round(10 * scale);
    for (let li = 0; li < nameLayout.lines.length; li++) {
      const lineFromBottom = nameLayout.lines.length - 1 - li;
      ctx.fillText(
        nameLayout.lines[li],
        colCx,
        nameBottomY - lineFromBottom * nameLayout.lineHeight
      );
    }
    ctx.restore();

    // Bottom readout strictly formatted as: "{total} | {pct}%"
    const readoutY = trackBottomY + Math.round(14 * scale);
    const readoutFontPx = Math.round((count >= 6 ? 14 : count === 5 ? 15.5 : 17.5) * scale);
    const totalStr = String(totalVotes);
    const sepStr = ' | ';
    const pctStr = displayPct;

    ctx.save();
    ctx.font = `700 ${readoutFontPx}px "JetBrains Mono", monospace`;
    const totalW = ctx.measureText(totalStr).width;
    ctx.font = `500 ${readoutFontPx}px "JetBrains Mono", monospace`;
    const sepW = ctx.measureText(sepStr).width;
    ctx.font = `600 ${readoutFontPx}px "JetBrains Mono", monospace`;
    const pctW = ctx.measureText(pctStr).width;
    let rx = colCx - (totalW + sepW + pctW) / 2;

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${readoutFontPx}px "JetBrains Mono", monospace`;
    ctx.fillText(totalStr, rx, readoutY);
    rx += totalW;

    ctx.fillStyle = 'rgba(249, 220, 108, 0.5)';
    ctx.font = `500 ${readoutFontPx}px "JetBrains Mono", monospace`;
    ctx.fillText(sepStr, rx, readoutY);
    rx += sepW;

    ctx.fillStyle = '#CBD5E1';
    ctx.font = `600 ${readoutFontPx}px "JetBrains Mono", monospace`;
    ctx.fillText(pctStr, rx, readoutY);
    ctx.restore();
  }
}

async function preloadAvatarMap(
  candidates: Candidate[],
  size = 320
): Promise<{ avatarMap: Map<string, HTMLImageElement>; cleanup: () => void }> {
  const avatarMap = new Map<string, HTMLImageElement>();
  const cleanups: Array<() => void> = [];
  const urlResultCache = new Map<
    string,
    Promise<{ img: HTMLImageElement; cleanup?: () => void } | null>
  >();

  await Promise.all(
    candidates.map(async (cand) => {
      const rawUrl = cand.profile_image_url?.trim();
      if (!rawUrl) return;
      if (!urlResultCache.has(rawUrl)) {
        const urls = buildPhotoCandidateUrls(rawUrl, size);
        urlResultCache.set(rawUrl, urls.length > 0 ? loadCorsSafeImage(urls) : Promise.resolve(null));
      }
      const loaded = await urlResultCache.get(rawUrl);
      if (loaded) {
        avatarMap.set(cand.id, loaded.img);
        if (loaded.cleanup) cleanups.push(loaded.cleanup);
      }
    })
  );

  return {
    avatarMap,
    cleanup: () => {
      cleanups.forEach((fn) => fn());
    },
  };
}

async function drawClubLogoBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  radius: number
) {
  ctx.save();
  drawRoundedRectPath(ctx, x, y, size, size, radius);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, Math.round(size * 0.02));
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.stroke();
  ctx.clip();
  try {
    const logoImg = await loadImage(CLUB_LOGO_PRIMARY).catch(() => loadImage(CLUB_LOGO_FALLBACK));
    ctx.drawImage(logoImg, x, y, size, size);
  } catch {
    ctx.fillStyle = '#F9DC6C';
    ctx.font = `700 ${Math.round(size * 0.32)}px "Lora", Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('KYC', x + size / 2, y + size / 2);
  }
  ctx.restore();
}

export interface SeatResultPngOptions {
  seat: Seat;
  candidates: Candidate[];
  publishedTallies: Record<string, number>;
  postalVotesByCandidate: Record<string, number>;
  paperTallies?: Record<string, number>;
  totalRegisteredVoters: number;
}

/**
 * Generates an astonishing, editorial 1080×1080 single-seat Result PNG card.
 */
export async function generateSeatResultPngBlob({
  seat,
  candidates,
  publishedTallies,
  postalVotesByCandidate,
  paperTallies,
  totalRegisteredVoters,
}: SeatResultPngOptions): Promise<Blob> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // ignore font errors
    }
  }

  const SIZE = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  const hasPaperSource = Boolean(paperTallies && Object.keys(paperTallies).length > 0);
  const seatTotalVotes = candidates.reduce((sum, c) => {
    if (hasPaperSource) {
      return (
        sum +
        Math.max(0, Number(postalVotesByCandidate[c.id] || 0)) +
        Math.max(0, Number(paperTallies?.[c.id] || 0))
      );
    }
    return sum + Math.max(0, Number(publishedTallies[c.id] || 0));
  }, 0);
  const denominator = Math.max(0, totalRegisteredVoters);

  // 1. Deep Obsidian Aurora Glows + Seeded Particle Field (matching Vote Casted photocard)
  drawAuroraAtmosphere(ctx, {
    w: SIZE,
    h: SIZE,
    glowIntensity: 1,
    particleCount: 110,
    particleScale: 1,
    particleAlphaScale: 1,
    seed: 20201225,
  });

  // 2. Architectural Outer Frame + Thin 5-Color Crest Stripe
  const pad = 42;
  const panelW = SIZE - pad * 2;
  const panelH = SIZE - pad * 2;
  ctx.save();
  drawRoundedRectPath(ctx, pad, pad, panelW, panelH, 28);
  const panelFill = ctx.createLinearGradient(pad, pad, pad + panelW, pad + panelH);
  panelFill.addColorStop(0, 'rgba(255, 255, 255, 0.045)');
  panelFill.addColorStop(0.5, 'rgba(255, 255, 255, 0.015)');
  panelFill.addColorStop(1, 'rgba(255, 255, 255, 0.032)');
  ctx.fillStyle = panelFill;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.stroke();

  ctx.save();
  drawRoundedRectPath(ctx, pad, pad, panelW, panelH, 28);
  ctx.clip();
  const stripeW = panelW / CREST_STRIPES.length;
  CREST_STRIPES.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(pad + i * stripeW, pad, stripeW + 1, 7);
  });
  ctx.restore();
  ctx.restore();

  // 3. Masthead: KYC Logo + Editorial Attribution
  const marginX = 92;
  await drawClubLogoBox(ctx, marginX, 86, 68, 14);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#F9DC6C';
  ctx.font = '700 20px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('KALAIGOBINDOPUR YOUTH CLUB', marginX + 86, 115);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 13px "JetBrains Mono", monospace';
  ctx.fillText('EST. 2020  ·  EXECUTIVE ELECTION  ·  FINAL RESULT', marginX + 86, 139);

  // Masthead bottom hairline divider
  const dividerY = 178;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(marginX, dividerY);
  ctx.lineTo(SIZE - marginX, dividerY);
  ctx.stroke();

  // 4. Asymmetric Editorial Heading Row: Left Seat Title + Top-Right Stacked Legend
  const legendRightX = SIZE - marginX;
  drawStackedLegend(ctx, legendRightX, dividerY + 26, 1.0);

  const titleMaxW = SIZE - marginX * 2 - 175;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#F28C33';
  ctx.font = '700 16px "JetBrains Mono", monospace';
  ctx.fillText(`SEAT ${seat.order}`, marginX, dividerY + 42);

  // Dynamic sizing for Bangla seat title (never truncated)
  let seatTitlePx = 46;
  ctx.font = `700 ${seatTitlePx}px "Noto Sans Bengali", "Lora", Georgia, serif`;
  while (seatTitlePx > 28 && ctx.measureText(seat.title).width > titleMaxW) {
    seatTitlePx -= 2;
    ctx.font = `700 ${seatTitlePx}px "Noto Sans Bengali", "Lora", Georgia, serif`;
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(seat.title, marginX, dividerY + 42 + Math.round(seatTitlePx * 1.15));

  ctx.fillStyle = '#E2E8F0';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  const summaryLine =
    denominator > 0
      ? `${seatTotalVotes} Total Votes  ·  / ${denominator} voters`
      : `${seatTotalVotes} Total Votes`;
  ctx.fillText(summaryLine, marginX, dividerY + 42 + Math.round(seatTitlePx * 1.15) + 34);

  // 5. Slim Multicolored Stacked Chart Area
  const { avatarMap, cleanup } = await preloadAvatarMap(candidates, 320);
  try {
    drawSeatColumnsChart(ctx, {
      x: 78,
      y: 344,
      w: SIZE - 156,
      h: 516,
      candidates,
      publishedTallies,
      postalVotesByCandidate,
      paperTallies,
      totalRegisteredVoters: denominator,
      avatarMap,
      scale: 1.0,
    });
  } finally {
    cleanup();
  }

  // 6. Editorial Footer: Left Commission Attribution + Right Rounded QR Badge
  const footRuleY = 870;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(marginX, footRuleY);
  ctx.lineTo(SIZE - marginX, footRuleY);
  ctx.stroke();

  // Accent diamond tick at left of footer
  ctx.save();
  ctx.translate(marginX + 6, footRuleY + 72);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#F9DC6C';
  ctx.fillRect(-4, -4, 8, 8);
  ctx.restore();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 16px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('KYC ELECTION COMMISSION', marginX + 22, footRuleY + 65);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 13px "JetBrains Mono", monospace';
  ctx.fillText('FINAL CERTIFIED RESULT  ·  SCAN TO VERIFY LIVE', marginX + 22, footRuleY + 90);

  // Crisp Rounded-Outline QR Code at Bottom-Right
  drawQrBadgeOnCanvas(ctx, {
    rightX: SIZE - marginX,
    bottomY: 1012,
    size: 118,
    padding: 8,
    radius: 14,
    hintFontSize: 10.5,
    borderColor: 'rgba(249, 220, 108, 0.55)',
    hintColor: '#94A3B8',
  });

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Could not export seat result PNG.'));
      },
      'image/png',
      1.0
    );
  });
}

export interface AllResultsBoardPngOptions {
  seats: Seat[];
  candidates: Record<string, Candidate>;
  publishedTallies: Record<string, number>;
  postalVotesByCandidate: Record<string, number>;
  paperTallies?: Record<string, number>;
  totalRegisteredVoters: number;
  totalPostalVoters: number;
  totalInPersonVoters: number;
  turnoutPct: string;
  title?: string;
}

/**
 * Generates an ultra-high-resolution combined All Results Board PNG (`3000px` wide)
 * topped with "ফলাফল বিবরণী" and displaying every seat card in a crisp 3-column editorial sheet.
 */
export async function generateAllResultsBoardPngBlob({
  seats,
  candidates,
  publishedTallies,
  postalVotesByCandidate,
  paperTallies,
  totalRegisteredVoters,
  totalPostalVoters,
  totalInPersonVoters,
  turnoutPct,
  title = 'ফলাফল বিবরণী',
}: AllResultsBoardPngOptions): Promise<Blob> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // ignore font errors
    }
  }

  const sortedSeats = [...seats].sort((a, b) => a.order - b.order);
  const cols = sortedSeats.length <= 2 ? Math.max(1, sortedSeats.length) : 3;
  const rows = Math.max(1, Math.ceil(sortedSeats.length / cols));

  // Safe ultra-sharp resolution (3000 x ~3100 = ~9.3M px, comfortably under Safari's 16.7M px cap)
  const WIDTH = 3000;
  const OUTER_PAD = 76;
  const INNER_MARGIN = 112;
  const MASTHEAD_H = 388;
  const GRID_GAP_X = 44;
  const GRID_GAP_Y = 44;
  const TILE_H = 770;
  const FOOTER_H = 264;
  const HEIGHT = MASTHEAD_H + rows * TILE_H + Math.max(0, rows - 1) * GRID_GAP_Y + FOOTER_H;

  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  // 1. Matte Editorial Canvas + Architectural Frame
  drawEditorialBackground(ctx, WIDTH, HEIGHT);

  const frameW = WIDTH - OUTER_PAD * 2;
  const frameH = HEIGHT - OUTER_PAD * 2;
  ctx.save();
  drawRoundedRectPath(ctx, OUTER_PAD, OUTER_PAD, frameW, frameH, 42);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.02)';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.stroke();

  ctx.save();
  drawRoundedRectPath(ctx, OUTER_PAD, OUTER_PAD, frameW, frameH, 42);
  ctx.clip();
  const stripeW = frameW / CREST_STRIPES.length;
  CREST_STRIPES.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(OUTER_PAD + i * stripeW, OUTER_PAD, stripeW + 1, 14);
  });
  ctx.restore();
  ctx.restore();

  // 2. Masthead: KYC Crest + Prominent "ফলাফল বিবরণী" + Summary Ribbon
  await drawClubLogoBox(ctx, INNER_MARGIN, 134, 124, 24);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#F9DC6C';
  ctx.font = '700 28px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('KALAIGOBINDOPUR YOUTH CLUB', INNER_MARGIN + 154, 169);

  // Main Requested Title: ফলাফল বিবরণী
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 84px "Noto Sans Bengali", "Lora", Georgia, serif';
  ctx.fillText(title, INNER_MARGIN + 154, 254);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 20px "JetBrains Mono", monospace';
  ctx.fillText(
    `EST. 2020  ·  EXECUTIVE ELECTION  ·  ALL ${sortedSeats.length} SEAT RESULTS`,
    INNER_MARGIN + 154,
    290
  );

  // Right-side summary metrics capsule (crisp unboxed architectural stats separated by hairlines)
  const summaryStats = [
    { label: 'TOTAL VOTERS', value: String(totalRegisteredVoters), color: '#FFFFFF' },
    { label: 'POSTAL', value: String(totalPostalVoters), color: '#F9DC6C' },
    { label: 'IN-PERSON', value: String(totalInPersonVoters), color: '#F28C33' },
    { label: 'TURNOUT', value: `${turnoutPct}%`, color: '#E2E8F0' },
  ];

  const statBoxW = 720;
  const statBoxH = 120;
  const statBoxX = WIDTH - INNER_MARGIN - statBoxW;
  const statBoxY = 148;
  drawRoundedRectPath(ctx, statBoxX, statBoxY, statBoxW, statBoxH, 20);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.stroke();

  const cellW = statBoxW / summaryStats.length;
  summaryStats.forEach((st, idx) => {
    const scx = statBoxX + idx * cellW + cellW / 2;
    if (idx > 0) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(statBoxX + idx * cellW, statBoxY + 24);
      ctx.lineTo(statBoxX + idx * cellW, statBoxY + statBoxH - 24);
      ctx.stroke();
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#94A3B8';
    ctx.font = '700 14px "JetBrains Mono", monospace';
    ctx.fillText(st.label, scx, statBoxY + 42);

    ctx.fillStyle = st.color;
    ctx.font = '700 40px "JetBrains Mono", monospace';
    ctx.fillText(st.value, scx, statBoxY + 92);
  });

  // Hairline divider under masthead
  const mastheadLineY = 324;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(INNER_MARGIN, mastheadLineY);
  ctx.lineTo(WIDTH - INNER_MARGIN, mastheadLineY);
  ctx.stroke();

  // Shared stacked color legend right-aligned cleanly below header divider
  drawStackedLegend(ctx, WIDTH - INNER_MARGIN, mastheadLineY + 14, 1.15);

  // Small caption left-aligned on the same band
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillText(
    `SCALE: LINEAR / ${totalRegisteredVoters} REGISTERED VOTERS  ·  COUNTS SHOWN INSIDE BARS`,
    INNER_MARGIN,
    mastheadLineY + 34
  );

  // 3. Preload all unique candidate avatars concurrently (deduplicated)
  const allCandidates = Object.values(candidates);
  const { avatarMap, cleanup } = await preloadAvatarMap(allCandidates, 300);

  try {
    const gridW = WIDTH - INNER_MARGIN * 2;
    const tileW = (gridW - (cols - 1) * GRID_GAP_X) / cols;

    for (let idx = 0; idx < sortedSeats.length; idx++) {
      const seat = sortedSeats[idx];
      const row = Math.floor(idx / cols);
      const col = idx % cols;
      const tx = INNER_MARGIN + col * (tileW + GRID_GAP_X);
      const ty = MASTHEAD_H + 16 + row * (TILE_H + GRID_GAP_Y);

      const seatCandidates = allCandidates.filter((c) => c.seat_id === seat.id);
      const hasPaperSource = Boolean(paperTallies && Object.keys(paperTallies).length > 0);
      const seatTotalVotes = seatCandidates.reduce((sum, c) => {
        if (hasPaperSource) {
          return (
            sum +
            Math.max(0, Number(postalVotesByCandidate[c.id] || 0)) +
            Math.max(0, Number(paperTallies?.[c.id] || 0))
          );
        }
        return sum + Math.max(0, Number(publishedTallies[c.id] || 0));
      }, 0);

      // Seat card tile with subtle, scaled-down clipped aurora glows & particles
      ctx.save();
      drawRoundedRectPath(ctx, tx, ty, tileW, TILE_H, 28);
      ctx.clip();

      drawAuroraAtmosphere(ctx, {
        x: tx,
        y: ty,
        w: tileW,
        h: TILE_H,
        glowIntensity: 0.62,
        particleCount: 44,
        particleScale: 0.9,
        particleAlphaScale: 0.65,
        seed: 20201225 + seat.order * 7919,
      });

      const tileGlass = ctx.createLinearGradient(tx, ty, tx + tileW, ty + TILE_H);
      tileGlass.addColorStop(0, 'rgba(255, 255, 255, 0.038)');
      tileGlass.addColorStop(0.5, 'rgba(255, 255, 255, 0.012)');
      tileGlass.addColorStop(1, 'rgba(255, 255, 255, 0.028)');
      ctx.fillStyle = tileGlass;
      ctx.fillRect(tx, ty, tileW, TILE_H);

      // Subtle orange/yellow hairline top accent bar inside tile
      const topBarGrad = ctx.createLinearGradient(tx, ty, tx + tileW, ty);
      topBarGrad.addColorStop(0, 'rgba(242, 140, 51, 0.65)');
      topBarGrad.addColorStop(1, 'rgba(249, 220, 108, 0.65)');
      ctx.fillStyle = topBarGrad;
      ctx.fillRect(tx, ty, tileW, 4);
      ctx.restore();

      // Crisp rounded border drawn above clipped atmosphere
      ctx.save();
      drawRoundedRectPath(ctx, tx, ty, tileW, TILE_H, 28);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.stroke();
      ctx.restore();

      // Tile Header: Seat Order + Title + Total Votes
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#F28C33';
      ctx.font = '700 18px "JetBrains Mono", monospace';
      ctx.fillText(`SEAT ${seat.order}`, tx + tileW / 2, ty + 48);

      let tTitlePx = 42;
      ctx.font = `700 ${tTitlePx}px "Noto Sans Bengali", "Lora", Georgia, serif`;
      while (tTitlePx > 26 && ctx.measureText(seat.title).width > tileW - 60) {
        tTitlePx -= 2;
        ctx.font = `700 ${tTitlePx}px "Noto Sans Bengali", "Lora", Georgia, serif`;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(seat.title, tx + tileW / 2, ty + 100);

      ctx.fillStyle = '#CBD5E1';
      ctx.font = '600 20px "JetBrains Mono", monospace';
      ctx.fillText(
        totalRegisteredVoters > 0
          ? `${seatTotalVotes} Total Votes  ·  / ${totalRegisteredVoters}`
          : `${seatTotalVotes} Total Votes`,
        tx + tileW / 2,
        ty + 136
      );

      // Divider rule inside tile
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(tx + 34, ty + 158);
      ctx.lineTo(tx + tileW - 34, ty + 158);
      ctx.stroke();

      // Draw slim orange/yellow stacked candidate columns using shared painter
      drawSeatColumnsChart(ctx, {
        x: tx + 26,
        y: ty + 182,
        w: tileW - 52,
        h: TILE_H - 208,
        candidates: seatCandidates,
        publishedTallies,
        postalVotesByCandidate,
        paperTallies,
        totalRegisteredVoters,
        avatarMap,
        scale: 1.04,
      });
    }
  } finally {
    cleanup();
  }

  // 4. Footer Rule + Left Commission Attribution + Right Rounded QR Badge
  const footRuleY = HEIGHT - FOOTER_H + 38;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(INNER_MARGIN, footRuleY);
  ctx.lineTo(WIDTH - INNER_MARGIN, footRuleY);
  ctx.stroke();

  ctx.save();
  ctx.translate(INNER_MARGIN + 10, footRuleY + 86);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#F9DC6C';
  ctx.fillRect(-7, -7, 14, 14);
  ctx.restore();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 28px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('kYC ELECTION COMMISSION', INNER_MARGIN + 38, footRuleY + 82);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 20px "JetBrains Mono", monospace';
  ctx.fillText(
    'KALAIGOBINDOPUR YOUTH CLUB  ·  FINAL CERTIFIED RESULTS BOARD  ·  SCAN QR TO VERIFY',
    INNER_MARGIN + 38,
    footRuleY + 118
  );

  // High-res Rounded-Outline QR Code at Bottom-Right
  drawQrBadgeOnCanvas(ctx, {
    rightX: WIDTH - INNER_MARGIN, //0
    bottomY: HEIGHT - OUTER_PAD - 5, //52
    size: 138,
    padding: 12,
    radius: 20,
    hintFontSize: 16,
    borderColor: 'rgba(249, 220, 108, 0.6)',
    hintColor: '#94A3B8',
  });

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Could not export full results PNG sheet.'));
      },
      'image/png',
      1.0
    );
  });
}
