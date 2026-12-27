import QRCode from 'qrcode';

export const ELECTION_PORTAL_URL = 'https://executive-election-kyc.pages.dev/';
export const ELECTION_PORTAL_SHORT_HINT = 'executive-election-kyc.pages.dev';

let cachedQrDataUrlPromise: Promise<string> | null = null;

/**
 * Generates and caches a crisp local QR code data URL (zero external network/CORS dependency).
 */
export function getElectionPortalQrDataUrl(): Promise<string> {
  if (!cachedQrDataUrlPromise) {
    cachedQrDataUrlPromise = QRCode.toDataURL(ELECTION_PORTAL_URL, {
      errorCorrectionLevel: 'M',
      margin: 1,
      width: 320,
      color: {
        dark: '#0A0E17',
        light: '#FFFFFF',
      },
    }).catch((err) => {
      cachedQrDataUrlPromise = null;
      throw err;
    });
  }
  return cachedQrDataUrlPromise;
}

function roundedRectPath(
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

export interface DrawQrBadgeOptions {
  /** Right edge X coordinate of the QR frame */
  rightX: number;
  /** Bottom edge Y coordinate of the QR frame itself (URL hint renders neatly below) */
  bottomY: number;
  /** Square outer frame size in canvas pixels */
  size: number;
  /** Inner padding around QR matrix */
  padding?: number;
  /** Outer rounded corner radius */
  radius?: number;
  /** Tiny URL hint font size below the badge */
  hintFontSize?: number;
  /** Border stroke color */
  borderColor?: string;
  /** Hint text color */
  hintColor?: string;
  /** Optional custom URL hint text */
  hintText?: string;
  /** Set false to omit hint below badge */
  showHint?: boolean;
}

/**
 * Draws a crisp scannable vector-module QR code inside a rounded white badge
 * with a refined rounded outline border and tiny URL hint right beneath it.
 */
export function drawQrBadgeOnCanvas(
  ctx: CanvasRenderingContext2D,
  options: DrawQrBadgeOptions
) {
  const {
    rightX,
    bottomY,
    size,
    padding = Math.max(6, Math.round(size * 0.1)),
    radius = Math.max(8, Math.round(size * 0.16)),
    hintFontSize = Math.max(10, Math.round(size * 0.125)),
    borderColor = 'rgba(242, 193, 78, 0.58)',
    hintColor = '#94A3B8',
    hintText = ELECTION_PORTAL_SHORT_HINT,
    showHint = false,
  } = options;

  const boxX = rightX - size;
  const boxY = bottomY - size;

  ctx.save();

  // Outer rounded outline border slightly inset around crisp white pad
  roundedRectPath(ctx, boxX, boxY, size, size, radius);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, Math.round(size * 0.025));
  ctx.strokeStyle = borderColor;
  ctx.stroke();

  // Draw sharp matrix modules directly from QRCode.create (zero blur at any scale)
  const qr = QRCode.create(ELECTION_PORTAL_URL, { errorCorrectionLevel: 'M' });
  const moduleCount = qr.modules.size;
  const innerSize = size - padding * 2;
  const cellSize = innerSize / moduleCount;

  ctx.fillStyle = '#0A0E17';
  for (let row = 0; row < moduleCount; row++) {
    for (let col = 0; col < moduleCount; col++) {
      if (qr.modules.get(row, col)) {
        const mx = boxX + padding + col * cellSize;
        const my = boxY + padding + row * cellSize;
        // Tiny overlap prevents hairline anti-alias gaps between adjacent dark cells
        ctx.fillRect(mx, my, cellSize + 0.35, cellSize + 0.35);
      }
    }
  }

  // Tiny URL hint right-aligned under the QR badge
  if (showHint && hintText) {
    ctx.fillStyle = hintColor;
    ctx.font = `500 ${hintFontSize}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(hintText, rightX, bottomY + Math.max(5, Math.round(size * 0.08)));
  }

  ctx.restore();
}
