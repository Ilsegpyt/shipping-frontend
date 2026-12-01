
import { useEffect, useState } from "react";
import contentService from "../services/publicContentService";
import { cleanImageUrl } from "../utils/mediaUrl";

const normalize = (value) =>
  String(value || "").trim().toLowerCase();

const typeName = (type) =>
  typeof type === "string"
    ? type
    : ({ 1: "Category", 2: "Page" }[type] || "");

export default function useSolutionHeroImages(
  { waitForCms = false } = {}
) {
  const [images, setImages] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const rootsResponse =
          await contentService.getRootContent();

        const roots = Array.isArray(rootsResponse.data)
          ? rootsResponse.data
          : [];

        const category = roots.find(
          (item) =>
            typeName(item.type) === "Category" &&
            normalize(item.title) === "ils solutions"
        );

        if (!category?.id) return;

        const childrenResponse =
          await contentService.getChildren(category.id);

        const children = Array.isArray(childrenResponse.data)
          ? childrenResponse.data
          : [];

        const pages = children.filter(
          (item) =>
            typeName(item.type) === "Page" && item.id
        );

        const entries = pages.map((page) => [
          normalize(page.title),
          cleanImageUrl(
            page.featuredImage || "",
            import.meta.env.VITE_API_BASE_URL || ""
          ),
        ]);

        if (active) {
          setImages(Object.fromEntries(entries));
        }
      } catch (error) {
        console.error(
          "Failed to load solution images:",
          error
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    load();

    return () => {
      active = false;
    };
  }, []);

  const imageFor = (title, fallback) => {
    if (waitForCms && loading) {
      return null;
    }

    const key = normalize(title);

    const aliases =
      key === "project transport"
        ? ["ils projects transport"]
        : key === "warehousing and distribution"
          ? ["warehousing & distribution"]
          : [];

    const match = [key, ...aliases].find(
      (name) =>
        images[name] ||
        Object.keys(images).some(
          (titleKey) => titleKey.startsWith(`${name} -`)
        )
    );

    return (
      (match &&
        (images[match] ||
          Object.entries(images).find(
            ([name]) => name.startsWith(`${match} -`)
          )?.[1])) ||
      fallback
    );
  };

  return imageFor;
}
