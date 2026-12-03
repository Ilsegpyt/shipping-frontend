// Helpers over the flat /api/content/tree response (one node per Content row,
// linked by parentId). Nodes carry no Body/PageIntroText/PageContentOrder:
// load a page with getById(id) before rendering it.

export const contentTypeName = (type) =>
  typeof type === "string"
    ? type
    : ({ 1: "Category", 2: "Page", 3: "Post", 4: "Link" }[type] || "");

const indexes = new WeakMap();

// Builds (once per response array) roots, children-by-parent and by-id lookups,
// keeping the server's order within each level.
export function buildContentTreeIndex(nodes) {
  const list = Array.isArray(nodes) ? nodes : [];

  if (indexes.has(list)) return indexes.get(list);

  const byId = new Map();
  const childrenByParent = new Map();
  const roots = [];

  for (const node of list) {
    if (!node?.id) continue;

    byId.set(String(node.id), node);

    if (node.parentId == null) {
      roots.push(node);
      continue;
    }

    const parentKey = String(node.parentId);
    if (!childrenByParent.has(parentKey)) childrenByParent.set(parentKey, []);
    childrenByParent.get(parentKey).push(node);
  }

  const index = {
    roots,
    byId,
    childrenOf: (id) => childrenByParent.get(String(id)) || [],
  };

  indexes.set(list, index);

  return index;
}
