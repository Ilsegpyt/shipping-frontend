import createDOMPurify from "dompurify";

const purifier = typeof window !== "undefined" ? createDOMPurify(window) : null;

const CMS_HTML_POLICY = {
  USE_PROFILES: { html: true },
  FORBID_TAGS: ["style", "iframe", "object", "embed", "form", "input", "button", "select", "textarea", "template"],
  ADD_ATTR: ["loading", "fetchpriority", "decoding", "target"],
  ALLOW_DATA_ATTR: true,
};

// Retain existing link targets without giving new windows access to the opener.
purifier?.addHook("afterSanitizeAttributes", (node) => {
  if (node.tagName !== "A" || !node.hasAttribute("target")) return;
  const rel = (node.getAttribute("rel") || "").split(/\s+/)
    .filter((token) => token && token.toLowerCase() !== "opener");
  if (!rel.some((token) => token.toLowerCase() === "noopener")) rel.push("noopener");
  node.setAttribute("rel", rel.join(" "));
});

/** Sanitize display HTML only; retain image layout metadata and inline styles. */
export function sanitizeCmsHtml(html = "") {
  if (typeof html !== "string" || !html || !purifier?.isSupported) return "";
  return purifier.sanitize(html, CMS_HTML_POLICY);
}
