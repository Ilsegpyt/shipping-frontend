
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  SITE_NAME,
  SITE_ORIGIN,
  publicSeo,
  routeSeo,
} from "../src/seo/seoConfig.js";

import {
  formatTitle,
  shortenDescription,
  resolveSeo,
  contentCanonical,
  resolveCanonical,
  resolveRobots,
} from "../src/seo/seoUtils.js";

import {
  resolveStructuredData,
} from "../src/seo/structuredData.js";

// ==================================================
// Metadata
// ==================================================

test("SEO: empty title uses the site name", () => {
  assert.equal(formatTitle(""), SITE_NAME);
});

test("SEO: title includes the site name", () => {
  assert.equal(
    formatTitle("Sea Freight"),
    "Sea Freight | ILS Egypt"
  );
});

test("SEO: site name is not duplicated", () => {
  const title = "Sea Freight | ILS Egypt";
  assert.equal(formatTitle(title), title);
});

test("SEO: Home metadata is available", () => {
  const metadata = routeSeo("/");

  assert.ok(metadata.title);
  assert.ok(metadata.description);
});

test("SEO: all configured public routes have metadata", () => {
  for (const [path, entry] of Object.entries(publicSeo)) {
    assert.ok(entry[0].trim(), `${path}: missing title`);
    assert.ok(entry[1].trim(), `${path}: missing description`);
  }
});

test("SEO: CMS metadata overrides base metadata", () => {
  const result = resolveSeo(
    { title: "Base", description: "Base description" },
    { title: "CMS", description: "CMS description" }
  );

  assert.equal(result.title, "CMS | ILS Egypt");
  assert.equal(result.description, "CMS description");
});

test("SEO: descriptions respect the length limit", () => {
  const description = "Freight forwarding services ".repeat(20);
  const result = shortenDescription(description);

  assert.ok(result.length <= 160);
  assert.ok(result.endsWith("…"));
});

test("SEO: short descriptions are preserved", () => {
  assert.equal(
    shortenDescription("Air Freight Services"),
    "Air Freight Services"
  );
});

// ==================================================
// Canonical URLs
// ==================================================

test("Canonical: Home uses the production origin", () => {
  assert.equal(resolveCanonical("/"), `${SITE_ORIGIN}/`);
});

test("Canonical: public routes use absolute production URLs", () => {
  for (const path of Object.keys(publicSeo)) {
    assert.equal(resolveCanonical(path), SITE_ORIGIN + path);
  }
});

test("Canonical: trailing slash is normalized", () => {
  assert.equal(
    resolveCanonical("/solutions/sea-freight/"),
    `${SITE_ORIGIN}/solutions/sea-freight`
  );
});

test("Canonical: private routes are excluded", () => {
  for (const path of [
    "/login",
    "/forgot-password",
    "/reset-password",
    "/activate-account",
    "/dashboard",
  ]) {
    assert.equal(resolveCanonical(path), "");
  }
});

test("Canonical: unknown routes are excluded", () => {
  assert.equal(resolveCanonical("/unknown-page"), "");
});

test("Canonical: external URLs are rejected", () => {
  assert.equal(
    resolveCanonical("/cms/123", "https://example.com/page"),
    ""
  );
});

test("Canonical: known CMS alias is preserved", () => {
  assert.equal(
    contentCanonical("/pages/ils-solutions/sea-freight", {
      id: "123",
      title: "Sea Freight",
      publicPath: "/pages/ils-solutions/sea-freight",
    }),
    "/solutions/sea-freight"
  );
});

test("Canonical: stale CMS content is rejected", () => {
  assert.equal(
    contentCanonical("/pages/ils-solutions/air-freight", {
      id: "123",
      title: "Sea Freight",
      publicPath: "/pages/ils-solutions/sea-freight",
    }),
    ""
  );
});

test("Canonical: news uses its content ID", () => {
  assert.equal(
    contentCanonical("/news/shipping-update", {
      id: "123",
      title: "Shipping Update",
    }, true),
    "/news/123"
  );
});

test("Canonical: unrelated news content is rejected", () => {
  assert.equal(
    contentCanonical("/news/456", {
      id: "123",
      title: "Shipping Update",
    }, true),
    ""
  );
});

// ==================================================
// Robots
// ==================================================

test("Robots: configured public routes are indexable", () => {
  for (const path of Object.keys(publicSeo)) {
    assert.equal(resolveRobots(path), "");
  }
});

test("Robots: authentication routes are noindex", () => {
  for (const path of [
    "/login",
    "/forgot-password",
    "/activate-account",
    "/reset-password",
  ]) {
    assert.equal(resolveRobots(path), "noindex, follow");
  }
});

test("Robots: unknown and private routes are noindex", () => {
  assert.equal(resolveRobots("/dashboard"), "noindex, follow");
  assert.equal(resolveRobots("/unknown"), "noindex, follow");
});

test("Robots: public CMS routes can resolve asynchronously", () => {
  assert.equal(resolveRobots("/pages/example-page"), "");
  assert.equal(resolveRobots("/cms/123"), "");
  assert.equal(resolveRobots("/news/123"), "");
});

// ==================================================
// Organization and Website
// ==================================================

test("Schema: Home organization has the correct company data", () => {
  const data = resolveStructuredData({
    pathname: "/",
    canonical: `${SITE_ORIGIN}/`,
    robots: "",
    metadata: routeSeo("/"),
  });

  const organization = data["@graph"].find(
    (node) => node["@type"] === "Organization"
  );

  assert.ok(organization);
  assert.equal(organization.name, SITE_NAME);
  assert.equal(organization.legalName, "ILS Egypt Ltd.");
  assert.equal(organization.slogan, "We Make Shipping Easy");
  assert.equal(organization.url, `${SITE_ORIGIN}/`);

  assert.ok(organization.knowsAbout.includes("Sea Freight"));
  assert.ok(organization.knowsAbout.includes("Air Freight"));
  assert.ok(organization.knowsAbout.includes("Customs Clearance"));
});

test("Schema: Website references the organization", () => {
  const data = resolveStructuredData({
    pathname: "/",
    canonical: `${SITE_ORIGIN}/`,
    robots: "",
    metadata: routeSeo("/"),
  });

  const website = data["@graph"].find(
    (node) => node["@type"] === "WebSite"
  );

  assert.ok(website);
  assert.equal(
    website.publisher["@id"],
    `${SITE_ORIGIN}/#organization`
  );
});

test("Schema: non-indexable pages have no structured data", () => {
  assert.equal(
    resolveStructuredData({
      pathname: "/login",
      canonical: "",
      robots: "noindex, follow",
      metadata: routeSeo("/login"),
    }),
    null
  );
});

// ==================================================
// Service Schema
// ==================================================

test("Schema: rendered services include service and breadcrumb data", () => {
  const path = "/solutions/sea-freight";

  const data = resolveStructuredData({
    pathname: path,
    canonical: SITE_ORIGIN + path,
    robots: "",
    metadata: routeSeo(path),
    content: { title: "Sea Freight" },
  });

  const types = data["@graph"].map((node) => node["@type"]);

  assert.ok(types.includes("Service"));
  assert.ok(types.includes("BreadcrumbList"));
});

test("Schema: unresolved CMS services do not publish service data", () => {
  const path = "/solutions/sea-freight";

  assert.equal(
    resolveStructuredData({
      pathname: path,
      canonical: SITE_ORIGIN + path,
      robots: "",
      metadata: routeSeo(path),
    }),
    null
  );
});

// ==================================================
// News Schema
// ==================================================

test("Schema: valid news content includes article data", () => {
  const path = "/news/123";

  const data = resolveStructuredData({
    pathname: path,
    canonical: SITE_ORIGIN + path,
    robots: "",
    metadata: { description: "Shipping update" },
    content: {
      article: true,
      title: "Shipping Update",
      canonicalPath: path,
      publishedAt: "2026-12-01",
      featuredImage: "/uploads/news.webp",
    },
  });

  const article = data["@graph"].find(
    (node) => node["@type"] === "NewsArticle"
  );

  assert.ok(article);
  assert.equal(article.headline, "Shipping Update");
  assert.equal(article.datePublished, "2026-12-01");
  assert.deepEqual(article.image, [
    `${SITE_ORIGIN}/uploads/news.webp`,
  ]);
});

test("Schema: unsafe article images and invalid dates are omitted", () => {
  const path = "/news/123";

  const data = resolveStructuredData({
    pathname: path,
    canonical: SITE_ORIGIN + path,
    robots: "",
    metadata: {},
    content: {
      article: true,
      title: "Shipping Update",
      canonicalPath: path,
      publishedAt: "2026-02-30",
      featuredImage: "javascript:alert(1)",
    },
  });

  const article = data["@graph"].find(
    (node) => node["@type"] === "NewsArticle"
  );

  assert.ok(article);
  assert.equal(article.image, undefined);
  assert.equal(article.datePublished, undefined);
});

// ==================================================
// Sitemap and Robots Files
// ==================================================

const sitemap = readFileSync(
  new URL("../public/sitemap.xml", import.meta.url),
  "utf8"
);

const robotsFile = readFileSync(
  new URL("../public/robots.txt", import.meta.url),
  "utf8"
);

const sitemapUrls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)]
  .map((match) => match[1].trim());

test("Sitemap: URLs are not duplicated", () => {
  assert.ok(sitemapUrls.length > 0);
  assert.equal(new Set(sitemapUrls).size, sitemapUrls.length);
});

test("Sitemap: URLs use the production origin", () => {
  for (const url of sitemapUrls) {
    assert.equal(new URL(url).origin, SITE_ORIGIN);
  }
});

test("Sitemap: all configured public routes are included", () => {
  for (const path of Object.keys(publicSeo)) {
    assert.ok(
      sitemapUrls.includes(SITE_ORIGIN + path),
      `Missing sitemap URL: ${path}`
    );
  }
});

test("Sitemap: non-indexable routes are excluded", () => {
  for (const url of sitemapUrls) {
    assert.equal(resolveRobots(new URL(url).pathname), "");
  }
});

test("Robots file: production sitemap is declared", () => {
  assert.ok(
    robotsFile.includes(`Sitemap: ${SITE_ORIGIN}/sitemap.xml`)
  );
});
