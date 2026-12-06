import { SITE_NAME, SITE_ORIGIN, publicSeo } from "./seoConfig.js";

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

export function resolveStructuredData({ pathname, canonical, robots, metadata, content }) {
  if (!canonical || robots || !canonical.startsWith(`${SITE_ORIGIN}/`)) return null;
  const path = canonical.slice(SITE_ORIGIN.length);
  const nodes = [];

  if (pathname === "/" && path === "/") {
    nodes.push({
      "@type": "Organization",
      "@id": organizationId,
      name: SITE_NAME,
      url: homeUrl,
      logo: `${SITE_ORIGIN}/seo/ils-logo.png`,
      description: publicSeo["/"][1],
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
