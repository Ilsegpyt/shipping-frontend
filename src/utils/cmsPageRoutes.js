import { resolveCmsLinkDestination } from "./staticLinkPages.js";
import { contentTypeName } from "./contentTree.js";

// Public CMS URLs are derived from the category hierarchy and page title.
export const cmsSlug = (value) => String(value || "").trim().toLowerCase()
  .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
  .replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-")
  .replace(/^-|-$/g, "");

export const cmsPagePath = (categoryTitles, page) => {
  const parts = [...categoryTitles, page?.slug || page?.title].map(cmsSlug).filter(Boolean);
  return parts.length ? `/pages/${parts.join("/")}` : `/cms/${page.id}`;
};

// Lists every public Page (and Link, if requested) reachable through Category
// parents, with its /pages/... path. Pages are leaves here: content under a
// Page parent is not given a public CMS route. `tree` is buildContentTreeIndex().
// Items are tree nodes (no Body/PageContentOrder): use getById to render one.
export const collectCmsPages = (tree, includeLinks = false) => {
  const pages = [];
  const visited = new Set();

  function walk(item, parents = []) {
    if (!item?.id || visited.has(String(item.id))) return;

    visited.add(String(item.id));

    const type = contentTypeName(item.type);

    if (type === "Page" || (includeLinks && type === "Link")) {
      pages.push({ ...item, publicPath: cmsPagePath(parents, item) });
      return;
    }

    if (type !== "Category") return;

    const nextParents = [...parents, item.title];

    for (const child of tree.childrenOf(item.id)) {
      walk(child, nextParents);
    }
  }

  for (const root of tree.roots) {
    walk(root);
  }

  return pages;
};

const comparablePath = (path) => path.replace(/\/$/, "").toLowerCase();

// Resolve old /cms/:id or /pages/... URLs for Link records, without redirect loops.
export function resolveCmsRecordLink(record, records) {
  const visited = new Set();
  let current = record;
  while (current) {
    if (visited.has(String(current.id))) return null;
    visited.add(String(current.id));
    const destination = resolveCmsLinkDestination(current);
    if (!destination || destination.href) return destination;
    const pathname = new URL(destination.to, window.location.origin).pathname;
    const path = comparablePath(pathname);
    const linked = records.find(item =>
      comparablePath(item.publicPath) === path || `/cms/${String(item.id).toLowerCase()}` === path
    );
    if (!linked || !["link", "4"].includes(String(linked.type).toLowerCase())) return destination;
    current = linked;
  }
  return null;
}
