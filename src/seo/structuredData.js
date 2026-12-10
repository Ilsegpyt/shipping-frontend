import { SITE_NAME, SITE_ORIGIN, publicSeo, cmsCanonicalAliases } from "./seoConfig.js";

const homeUrl = `${SITE_ORIGIN}/`;
const organizationId = `${homeUrl}#organization`;
const servicePaths = new Set([
  "/solutions/air-freight",
  "/solutions/sea-freight",
  "/solutions/road-transportation",
  "/solutions/customs-clearance",
  "/solutions/project-transport",
  "/solutions/warehousing-distribution",
  "/solutions/consolidations",
  "/solutions/cargo-insurance",
]);

// Only publish real navigable ancestors; menu categories are not all routes.
const cmsBackedPaths = new Set(Object.values(cmsCanonicalAliases).map(([path]) => path));
const hasPublicPath = (path) => Object.hasOwn(publicSeo, path);
const isNewsPath = (path) => /^\/news\/(?:\d+|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.test(path);

function articleImage(value) {
  if (typeof value !== "string" || !value.trim() || /[\\\x00-\x20]/.test(value.trim())) return "";
  const raw = value.trim();
  if (raw.startsWith("//")) return "";
  try {
    let url = new URL(raw, homeUrl);
    if (["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
      if (!url.pathname.startsWith("/uploads/")) return "";
      url = new URL(url.pathname + url.search, homeUrl);
    }
    if (url.protocol !== "https:" || url.username || url.password) return "";
    // Relative CMS images are published under /uploads/, not Vite source paths.
    if (url.origin === SITE_ORIGIN && !url.pathname.startsWith("/uploads/")) return "";
    url.hash = "";
    return url.href;
  } catch { return ""; }
}

function publicationDate(value) {
  if (typeof value !== "string") return "";
  const date = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?)?$/.test(date)) return "";
  const day = date.slice(0, 10);
  const midnight = new Date(`${day}T00:00:00Z`);
  if (!Number.isFinite(midnight.getTime()) || midnight.toISOString().slice(0, 10) !== day || !Number.isFinite(Date.parse(date))) return "";
  return date; // Keep the source timezone; never invent one.
}

function breadcrumb(canonical, path, title) {
  const entries = [["Home", homeUrl]];
  if (path.startsWith("/solutions/")) entries.push(["ILS Solutions", `${SITE_ORIGIN}/solutions`]);
  if (isNewsPath(path)) entries.push(["News", `${SITE_ORIGIN}/news`]);
  entries.push([title, canonical]);
  return {
    "@type": "BreadcrumbList",
    "@id": `${canonical}#breadcrumb`,
    itemListElement: entries.map(([name, item], index) => ({
      "@type": "ListItem", position: index + 1, name, item,
    })),
  };
}

export function resolveStructuredData({ pathname, canonical, robots, metadata, content }) {
  if (!canonical || robots || !canonical.startsWith(`${SITE_ORIGIN}/`)) return null;
  const path = canonical.slice(SITE_ORIGIN.length);
  const nodes = [];

  if (pathname === "/" && path === "/") {
    nodes.push({
      "@type": "Organization",
      "@id": organizationId,
      name: SITE_NAME,
      legalName: "ILS Egypt Ltd.",
      url: homeUrl,
      logo: `${SITE_ORIGIN}/seo/ils-logo.png`,
      description: publicSeo["/"][1],
      slogan: "We Make Shipping Easy",
      knowsAbout: [
        "Freight Forwarding",
        "International Shipping",
        "Logistics",
        "Air Freight",
        "Sea Freight",
        "Road Transportation",
        "Customs Clearance",
        "Project Cargo Transportation",
        "Warehousing and Distribution",
        "Cargo Consolidation",
        "Cargo Insurance",
      ],
    }, {
      "@type": "WebSite",
      "@id": `${homeUrl}#website`,
      name: SITE_NAME,
      url: homeUrl,
      publisher: { "@id": organizationId },
      inLanguage: "en",
    });
  } else if (servicePaths.has(path) && content?.title) {
    // Only describe services whose CMS content has actually rendered.
    const name = publicSeo[path][0];
    nodes.push({
      "@type": "Service",
      "@id": `${canonical}#service`,
      name,
      serviceType: name,
      url: canonical,
      description: metadata.description || publicSeo[path][1],
      provider: {
        "@type": "Organization",
        "@id": organizationId,
        name: SITE_NAME,
        url: homeUrl,
      },
    });
  }

  if (isNewsPath(path) && content?.article && content.title && content.canonicalPath === path) {
    const image = articleImage(content.featuredImage);
    const datePublished = publicationDate(content.publishedAt);
    nodes.push({
      "@type": "NewsArticle",
      "@id": `${canonical}#article`,
      headline: content.title,
      url: canonical,
      mainEntityOfPage: { "@type": "WebPage", "@id": canonical },
      ...(metadata.description ? { description: metadata.description } : {}),
      ...(image ? { image: [image] } : {}),
      ...(datePublished ? { datePublished } : {}),
      publisher: { "@type": "Organization", "@id": organizationId, name: SITE_NAME, url: homeUrl },
      inLanguage: "en",
    });
  }

  if (path !== "/") {
    const title = content?.title || (hasPublicPath(path) ? publicSeo[path][0] : "");
    const ready = isNewsPath(path)
      ? content?.article && content.canonicalPath === path
      : hasPublicPath(path)
        ? !cmsBackedPaths.has(path) || Boolean(content?.title)
        : path.startsWith("/pages/") && content?.canonicalPath === path;
    if (ready && title) nodes.push(breadcrumb(canonical, path, title));
  }

  return nodes.length ? { "@context": "https://schema.org", "@graph": nodes } : null;
}

// Manage only our own JSON-LD. Never inject CMS strings as executable HTML.
export function applyStructuredData(data) {
  const tags = [...document.head.querySelectorAll('script[data-ils-structured-data]')];
  if (!data) {
    tags.forEach((tag) => tag.remove());
    return;
  }
  const tag = tags.shift() || document.createElement("script");
  tag.type = "application/ld+json";
  tag.setAttribute("data-ils-structured-data", "");
  tag.textContent = JSON.stringify(data).replace(/</g, "\\u003c");
  if (!tag.parentNode) document.head.appendChild(tag);
  tags.forEach((duplicate) => duplicate.remove());
}
