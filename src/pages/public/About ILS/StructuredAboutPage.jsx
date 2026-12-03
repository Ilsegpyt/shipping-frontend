import PageSkeleton from "../../../components/common/PageSkeleton";

import { useEffect, useState } from "react";
import contentService from "../../../services/publicContentService";

import { StructuredAboutRenderer } from "../../../components/common/StructuredAboutContent";

const getTypeName = (type) =>
  typeof type === "string"
    ? type
    : ({ 1: "Category", 2: "Page", 3: "Post", 4: "Link" }[type] || "");

const normalizeTitle = (value = "") =>
  value.trim().toLowerCase().replace(/&/g, "and").replace(/\s+/g, " ");

// Searches the category, then its sub-categories (not Page parents), in the tree.
function findPageInCategory(tree, category, pageTitle, visited = new Set()) {
  if (!category?.id || visited.has(String(category.id))) return null;

  visited.add(String(category.id));

  const children = tree.childrenOf(category.id);

  const page = children.find(
    (item) =>
      getTypeName(item.type) === "Page" &&
      normalizeTitle(item.title) === normalizeTitle(pageTitle)
  );

  if (page) return page;

  for (const child of children) {
    if (getTypeName(child.type) !== "Category") continue;

    const found = findPageInCategory(tree, child, pageTitle, visited);
    if (found) return found;
  }

  return null;
}

export default function StructuredAboutPage({
  pageTitle,
  parentCategoryTitle = "About ILS",
  styleVariant = "about",
}) {
  const [page, setPage] = useState(null);
  const [parentTitle, setParentTitle] = useState(parentCategoryTitle);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        setLoading(true);
        setError("");
        setPage(null);

        const tree = await contentService.getTreeIndex();

        const category = tree.roots.find(
          (item) =>
            getTypeName(item.type) === "Category" &&
            normalizeTitle(item.title) === normalizeTitle(parentCategoryTitle),
        );

        if (!category?.id) {
          throw new Error(
            `Category "${parentCategoryTitle}" was not found in CMS.`,
          );
        }

        const summary = findPageInCategory(tree, category, pageTitle);

        if (!summary?.id) {
          throw new Error(
            `Page "${pageTitle}" was not found under "${parentCategoryTitle}".`,
          );
        }

        // Tree nodes omit page content; load the full ContentDto to render.
        const fullResponse = await contentService.getById(summary.id);

        if (!fullResponse?.data?.id) {
          throw new Error(`Could not load "${pageTitle}" from CMS.`);
        }

        if (active) {
          setPage(fullResponse.data);
          setParentTitle(category.title || parentCategoryTitle);
        }
      } catch (err) {
        if (active) setError(err?.message || `Unable to load ${pageTitle}.`);
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [pageTitle, parentCategoryTitle]);

  return (
    <>
      {loading ? (
        <PageSkeleton />
      ) : error ? (
        <main className="flex min-h-[60vh] items-center justify-center px-6">
          <p className="text-center text-red-600">{error}</p>
        </main>
      ) : (
        <StructuredAboutRenderer
          page={page}
          parentTitle={parentTitle}
          styleVariant={styleVariant}
        />
      )}
    </>
  );
}
