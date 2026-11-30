import { PDFDocument } from 'pdf-lib';

// Shared Dashboard PDF + Email helpers (FTL Airport, FCL Ocean Transport). Pure and domain-free: each dashboard
// collects its own snapshot. Same approach as Customs Clearance (lib/exporters.js): pages are drawn on a canvas
// (so Arabic and RTL text render correctly) and embedded as JPEG in an A4-landscape PDF; the email is either
// handed to window.ILS_MAIL.compose or downloaded as an unsent .eml draft with the PDF attached.

/**
 * snapshot: {
 *   brand: string,                 // header band, e.g. "ILS Egypt · FTL Airport"
 *   title: string, meta?: string, filters?: string,
 *   kpis: [{ label, value, sub? }], insights: [string],
 *   charts: [{ title, image }]     // image: data URL, <canvas> or <img>
 * }
 */

const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function saveBlob(blob, file) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = file;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

async function toImage(src) {
  if (!src) return null;
  if (typeof HTMLCanvasElement !== 'undefined' && src instanceof HTMLCanvasElement) return src;
  const img = new Image();
  img.src = typeof src === 'string' ? src : src.src;
  try {
    await img.decode();
    return img;
  } catch {
    return null;
  }
}

/** Builds the dashboard PDF (Blob). */
export async function buildDashboardPdf(snapshot, { rtl = false } = {}) {
  const pdf = await PDFDocument.create();
  const W = 1600, H = 1132, margin = 80;
  const font = 'Segoe UI,Tahoma,Arial,sans-serif';
  let canvas, ctx, y, pageNo = 0;

  const write = (text, x, yy, size = 25, color = '#16324a', bold = false) => {
    ctx.font = (bold ? 'bold ' : '') + size + 'px ' + font;
    ctx.fillStyle = color;
    ctx.direction = rtl ? 'rtl' : 'ltr';
    ctx.textAlign = rtl ? 'right' : 'left';
    ctx.fillText(String(text ?? ''), x, yy);
  };
  const wrap = (text, width, size = 24, bold = false) => {
    ctx.font = (bold ? 'bold ' : '') + size + 'px ' + font;
    const out = [];
    let line = '';
    for (const word of String(text ?? '').split(/\s+/)) {
      const next = line ? line + ' ' + word : word;
      if (ctx.measureText(next).width > width && line) {
        out.push(line);
        line = word;
      } else line = next;
    }
    if (line) out.push(line);
    return out;
  };
  const x = () => (rtl ? W - margin : margin);
  const newPage = () => {
    canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#062a4a';
    ctx.fillRect(0, 0, W, 108);
    write(snapshot.brand || 'ILS Egypt', x(), 65, 31, '#fff', true);
    y = 160;
    pageNo++;
  };
  const finish = async () => {
    write(pageNo, rtl ? margin : W - margin, H - 35, 18, '#66788c');
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.9));
    const image = await pdf.embedJpg(await blob.arrayBuffer());
    const p = pdf.addPage([841.89, 595.28]);
    p.drawImage(image, { x: 0, y: 0, width: 841.89, height: 595.28 });
  };
  const ensure = async (h) => {
    if (y + h > H - 70) {
      await finish();
      newPage();
    }
  };

  newPage();
  write(snapshot.title, x(), y, 33, '#0b4f7a', true);
  y += 48;
  for (const text of [snapshot.meta, snapshot.filters].filter(Boolean))
    for (const line of wrap(text, W - margin * 2, 21)) {
      await ensure(32);
      write(line, x(), y, 21, '#66788c');
      y += 29;
    }
  y += 20;

  // KPIs: two columns of "label : value" with the sub line under it.
  const kpis = snapshot.kpis || [];
  const colW = (W - margin * 2 - 40) / 2;
  for (let i = 0; i < kpis.length; i += 2) {
    await ensure(78);
    [kpis[i], kpis[i + 1]].forEach((k, col) => {
      if (!k) return;
      const cx = rtl ? W - margin - col * (colW + 40) : margin + col * (colW + 40);
      write(k.label + ' : ' + k.value, cx, y, 24, '#16324a', true);
      if (k.sub) write(wrap(k.sub, colW, 17)[0] || '', cx, y + 26, 17, '#66788c');
    });
    y += 70;
  }
  y += 10;

  if ((snapshot.insights || []).length) {
    await ensure(50);
    write(snapshot.insightsTitle || (rtl ? 'ملاحظات رئيسية' : 'Key observations'), x(), y, 26, '#0b4f7a', true);
    y += 40;
    for (const text of snapshot.insights)
      for (const [n, line] of wrap('• ' + text, W - margin * 2, 22).entries()) {
        await ensure(35);
        write(n ? '   ' + line : line, x(), y, 22);
        y += 33;
      }
  }

  for (const { title, image } of snapshot.charts || []) {
    const img = await toImage(image);
    if (!img || !img.width) continue;
    const w = W - margin * 2;
    const h = Math.min(440, (img.height * w) / img.width);
    const drawW = (img.width * h) / img.height;
    await ensure(h + 70);
    write(title, x(), y, 26, '#0b4f7a', true);
    y += 22;
    ctx.drawImage(img, rtl ? W - margin - drawW : margin, y, drawW, h);
    y += h + 45;
  }
  await finish();
  return new Blob([await pdf.save()], { type: 'application/pdf' });
}

/** HTML summary for the email body (KPI table + observations). */
export function dashboardSummaryHtml(snapshot) {
  return (
    '<h2>' + esc(snapshot.brand) + '</h2><h3>' + esc(snapshot.title) + '</h3>' +
    (snapshot.meta ? '<p>' + esc(snapshot.meta) + '</p>' : '') +
    (snapshot.filters ? '<p style="color:#66788c">' + esc(snapshot.filters) + '</p>' : '') +
    '<table style="font:13px Arial;border-collapse:collapse">' +
    (snapshot.kpis || [])
      .map(
        (k) =>
          '<tr><td style="padding:7px;border-bottom:1px solid #eee">' + esc(k.label) +
          '</td><td style="padding:7px;font-weight:bold;border-bottom:1px solid #eee">' + esc(k.value) + '</td></tr>',
      )
      .join('') +
    '</table><ul>' + (snapshot.insights || []).map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>'
  );
}

export async function blobB64(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let str = '';
  for (let i = 0; i < bytes.length; i += 32768) str += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(str);
}

const uid = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);

/** Unsent .eml draft (X-Unsent: 1) with text, html and attachments. m: { to: [..], subject, text, html, attachments: [{ name, mime, blob }] } */
export async function emlBlob(m) {
  const boundary = 'ILS-' + uid();
  const alt = 'ALT-' + uid();
  const utf = (v) => btoa(String.fromCharCode(...new TextEncoder().encode(v)));
  const fold = (v) => v.match(/.{1,76}/g)?.join('\r\n') || '';
  let s =
    'To: ' + m.to.join(', ') +
    '\r\nSubject: =?UTF-8?B?' + utf(m.subject) +
    '?=\r\nDate: ' + new Date().toUTCString() +
    '\r\nMIME-Version: 1.0\r\nX-Unsent: 1\r\nContent-Type: multipart/mixed; boundary="' + boundary +
    '"\r\n\r\n--' + boundary +
    '\r\nContent-Type: multipart/alternative; boundary="' + alt + '"\r\n\r\n';
  for (const [mime, value] of [['text/plain', m.text], ['text/html', m.html]])
    s += '--' + alt + '\r\nContent-Type: ' + mime + '; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n' + fold(await blobB64(new Blob([value]))) + '\r\n';
  s += '--' + alt + '--\r\n';
  for (const a of m.attachments || [])
    s +=
      '--' + boundary + '\r\nContent-Type: ' + a.mime + '; name="' + a.name +
      '"\r\nContent-Disposition: attachment; filename="' + a.name +
      '"\r\nContent-Transfer-Encoding: base64\r\n\r\n' + fold(await blobB64(a.blob)) + '\r\n';
  return new Blob([s + '--' + boundary + '--\r\n'], { type: 'message/rfc822' });
}

/** Recipients from "a@x.com; b@y.com" or null when any address is invalid / none given. */
export function parseRecipients(value) {
  const list = String(value || '').split(/[;,]/).map((v) => v.trim()).filter(Boolean);
  if (!list.length || list.some((v) => !/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(v))) return null;
  return list;
}

/**
 * Emails the dashboard: builds the PDF, then window.ILS_MAIL.compose (opens the returned https draft URL)
 * or downloads `${fileBase}.eml`. Returns "compose" | "eml".
 */
export async function emailDashboard({ snapshot, rtl, to, subject, body, fileBase }) {
  const pdf = await buildDashboardPdf(snapshot, { rtl });
  const attachment = { name: fileBase + '.pdf', mime: 'application/pdf', blob: pdf };
  const html =
    '<!doctype html><html dir="' + (rtl ? 'rtl' : 'ltr') + '"><body style="font:14px Segoe UI,Arial;color:#12263a">' +
    esc(body).replace(/\n/g, '<br>') + dashboardSummaryHtml(snapshot) + '</body></html>';
  const message = { to, subject, text: body, html, attachments: [attachment] };

  if (typeof window.ILS_MAIL?.compose === 'function') {
    const wire = { ...message, attachments: [{ name: attachment.name, mime: attachment.mime, contentBytes: await blobB64(pdf) }] };
    const result = await window.ILS_MAIL.compose(wire);
    if (!result?.url) throw Error(rtl ? 'ربط البريد لم يرجع رابط المسودة.' : 'Email integration did not return a draft URL.');
    const u = new URL(result.url);
    if (u.protocol !== 'https:') throw Error(rtl ? 'رابط مسودة غير صحيح.' : 'Invalid email draft link.');
    window.open(u.href, '_blank', 'noopener');
    return 'compose';
  }
  saveBlob(await emlBlob(message), fileBase + '.eml');
  return 'eml';
}

/* ---------- HTML chart cards -> image (dashboards whose charts are DOM, not canvas) ---------- */

const STYLE_PROPS = [
  'display', 'position', 'top', 'right', 'bottom', 'left', 'inset', 'z-index', 'box-sizing',
  'width', 'height', 'min-width', 'min-height', 'max-width', 'max-height',
  'margin', 'padding', 'border', 'border-radius', 'border-top', 'border-bottom', 'border-left', 'border-right',
  'background-color', 'background-image', 'color', 'opacity', 'overflow', 'transform', 'transform-origin',
  'font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing', 'text-align', 'text-transform',
  'white-space', 'text-overflow', 'direction', 'vertical-align',
  'flex', 'flex-direction', 'flex-wrap', 'flex-grow', 'flex-shrink', 'flex-basis', 'align-items', 'align-self',
  'justify-content', 'gap', 'row-gap', 'column-gap',
  'grid-template-columns', 'grid-template-rows', 'grid-column', 'grid-row',
  'fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-dashoffset', 'stroke-linecap',
];

function inlineStyles(source, clone) {
  const cs = getComputedStyle(source);
  clone.setAttribute('style', STYLE_PROPS.map((p) => `${p}:${cs.getPropertyValue(p)}`).join(';'));
  const a = source.children, b = clone.children;
  for (let i = 0; i < a.length && i < b.length; i++) inlineStyles(a[i], b[i]);
}

/**
 * Renders an on-screen element (e.g. an HTML/SVG chart card) to a PNG data URL through an SVG foreignObject
 * with its computed styles inlined. Returns null when the browser refuses (the caller then skips the image).
 */
export async function elementToImage(el, { scale = 2, background = '#ffffff' } = {}) {
  if (!el) return null;
  try {
    const rect = el.getBoundingClientRect();
    const w = Math.ceil(rect.width), h = Math.ceil(rect.height);
    if (!w || !h) return null;
    const clone = el.cloneNode(true);
    inlineStyles(el, clone);
    clone.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
    const xml = new XMLSerializer().serializeToString(clone);
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">` +
      `<foreignObject x="0" y="0" width="100%" height="100%">${xml}</foreignObject></svg>`;
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = w * scale;
    canvas.height = h * scale;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png'); // throws if the browser tainted the canvas
  } catch {
    return null;
  }
}
