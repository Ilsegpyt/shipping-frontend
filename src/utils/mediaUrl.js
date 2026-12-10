const LEGACY_LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);
const IMAGE_DATA_URL = /^data:image\/[a-z0-9.+-]+(?:;[^,]*)?,/i;
const URL_SCHEME = /^[a-z][a-z0-9+.-]*:/i;


/**
 * Strips localhost / 127.0.0.1 and ensures proper relative path or prefixed URL.
 * @param {string} url - The URL or path to clean.
 * @param {string} [apiBase=""] - Optional base URL to prepend.
 * @returns {string} Cleaned URL.
 */
// Frontend assets belong to Vite, not the API server.
const isFrontendAsset = (path) =>
  /^(?:\/src\/assets\/|\/assets\/|\/public\/)/i.test(path);

export function cleanImageUrl(url = "", apiBase = "") {
  if (!url || typeof url !== "string") return "";
  const value = url.trim();
  if (!value) return "";

  // Keep image data and temporary preview URLs compatible with the CMS.
  if (/^data:/i.test(value)) return IMAGE_DATA_URL.test(value) ? value : "";
  if (value.includes("\\") || /[\u0000-\u001f\u007f]/u.test(value) || value.startsWith("//")) return "";

  let cleaned = value;
  if (URL_SCHEME.test(value)) {
    if (!/^(?:https?:\/\/|blob:)/i.test(value)) return "";
    try {
      const parsed = new URL(value);
      if (parsed.protocol === "blob:") return value;
      if (parsed.username || parsed.password) return "";
      if (!LEGACY_LOCAL_HOSTS.has(parsed.hostname)) return value;
      cleaned = `${parsed.pathname}${parsed.search}${parsed.hash}`;
    } catch {
      return "";
    }
  }
  if (!cleaned.startsWith("/")) cleaned = `/${cleaned}`;
  // Reject paths that become ambiguous after browser normalization.
  if (cleaned.startsWith("//")) return "";
  try {
    const parsed = new URL(cleaned, "https://media.invalid");
    if (parsed.origin !== "https://media.invalid" || parsed.pathname.startsWith("//")) return "";
  } catch {
    return "";
  }

  // Never send frontend assets to the backend API.
  if (isFrontendAsset(cleaned)) return cleaned;

  const base = (apiBase || "").replace(/\/$/, "");
  return base ? `${base}${cleaned}` : cleaned;
}

/** Normalize image src attributes without modifying unrelated HTML. */
export function cleanHtmlImages(html = "", apiBase = "") {
  if (!html || typeof html !== "string") return "";
  return html.replace(/(\bsrc\s*=\s*)(["'])(.*?)\2/gi, (match, prefix, quote, url) =>
    `${prefix}${quote}${cleanImageUrl(url, apiBase)}${quote}`
  );
}


/** Apply browser image priorities only to rendered public content, not stored CMS HTML. */
export function prioritizeContentImages(html = "") {
  if (!html || typeof document === "undefined") return html;
  const template = document.createElement("template");
  template.innerHTML = html;
  template.content.querySelectorAll("img").forEach((image) => {
    image.setAttribute("loading", "lazy");
    image.setAttribute("fetchpriority", "low");
    image.setAttribute("decoding", "async");
  });
  return template.innerHTML;
}
