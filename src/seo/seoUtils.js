import { SITE_NAME } from "./seoConfig.js";

// Detached template contents are inert: no scripts execute and no images load.
// Only text is read; no CMS HTML is inserted into the visible page.
export function plainText(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  const template = document.createElement("template");
  template.innerHTML = value.replace(/<\/(?:p|div|li|h[1-6]|section|td|tr|blockquote)>|<br\s*\/?>/gi, "$& ");
  template.content.querySelectorAll("script,style,noscript,template,iframe,object,svg").forEach((node) => node.remove());
  return (template.content.textContent || "").replace(/\s+/g, " ").trim();
}

export function shortenDescription(value, max = 160) {
  const text = value.trim();
  if (text.length <= max) return text;
  const prefix = text.slice(0, max - 1);
  const space = prefix.lastIndexOf(" ");
  return `${(space > 0 ? prefix.slice(0, space) : prefix).trimEnd()}…`;
}

function parseObject(value) {
  try {
    const data = typeof value === "string" ? JSON.parse(value) : value;
    return data && typeof data === "object" && !Array.isArray(data) ? data : null;
  } catch {
    return null;
  }
}

const list = (value) => Array.isArray(value) ? value : [];
const blockText = (blocks) => list(blocks).map((block) => block?.html || block?.text);

function pageCandidates(content) {
  const order = parseObject(content.pageContentOrder);
  const candidates = [order?.introLabel, content.pageIntroText];
  if (order?.version === 2) {
    for (const section of list(order.sections)) {
      candidates.push(section?.subtitle);
      for (const card of list(section?.cards)) candidates.push(...blockText(card?.blocks));
      candidates.push(...blockText(section?.blocks));
    }
    candidates.push(...blockText(order.blocks));
  } else if (order?.version === 1) {
    for (const item of list(order.items)) {
      candidates.push(item?.subtitle, ...blockText(item?.items));
    }
  }

  const body = typeof content.body === "string" ? content.body : "";
  const marker = ["<!--ILS_ABOUT_PAGE_V1-->", "<!--ILS_PHILOSOPHY_V1-->"].find((prefix) => body.startsWith(prefix));
  if (marker) {
    const legacy = parseObject(body.slice(marker.length));
    candidates.push(legacy?.introLabel, legacy?.introText);
    for (const section of [...list(legacy?.sections), ...list(legacy?.cards)]) {
      candidates.push(section?.subtitle, section?.text, ...blockText(section?.contentBlocks));
    }
  } else if (!/^\s*[\[{]/.test(body)) {
    candidates.push(body);
  }
  return candidates;
}

export function contentSeo(content, article = false) {
  if (!content) return null;
  const title = plainText(content.title);
  const candidates = article ? [content.body] : pageCandidates(content);
  let short = "";
  for (const candidate of candidates) {
    const text = plainText(candidate);
    if (!text) continue;
    if (text.length >= 35) return { title, description: shortenDescription(text) };
    if (!short) short = text;
  }
  // A known route's curated description is preferred to a very short label.
  return { title, description: "", fallbackDescription: short };
}

export function formatTitle(title = "") {
  const text = title.trim();
  if (!text) return SITE_NAME;
  if (text.toLowerCase().endsWith(SITE_NAME.toLowerCase())) return text;
  return `${text} | ${SITE_NAME}`;
}

export function resolveSeo(base, override) {
  return {
    title: formatTitle(override?.title || base.title),
    description: override?.description || base.description || override?.fallbackDescription || "",
  };
}

export function applySeo({ title, description }) {
  document.title = title;
  const existing = [...document.head.querySelectorAll('meta[name="description"]')];
  if (!description) {
    existing.forEach((tag) => tag.remove());
    return;
  }
  const tag = existing.shift() || document.createElement("meta");
  tag.name = "description";
  tag.content = description;
  if (!tag.parentNode) document.head.appendChild(tag);
  existing.forEach((duplicate) => duplicate.remove());
}
