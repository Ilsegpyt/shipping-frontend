import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { routeSeo, searchSeo } from "./seoConfig";
import { applySeo, contentSeo, resolveSeo, contentCanonical, resolveCanonical, applyCanonical, resolveRobots, applyRobots } from "./seoUtils";

import { resolveStructuredData, applyStructuredData } from "./structuredData";

const SeoContext = createContext(null);

// One owner of the document title and description, including route transitions.
// index.html provides site-wide metadata until React resolves the current route.
export function SeoProvider({ children }) {
  const location = useLocation();
  const [override, setOverride] = useState(null);
  const register = useCallback((entry) => {
    setOverride(entry);
    return () => setOverride((current) => current === entry ? null : current);
  }, []);

  useEffect(() => {
    const base = routeSeo(location.pathname);
    const current = override?.key === location.key && override?.path === location.pathname
      ? override.metadata : null;
    const canonical = resolveCanonical(location.pathname, current?.canonicalPath);
    const targeted = searchSeo(canonical);
    const metadata = targeted ? resolveSeo(targeted, null) : resolveSeo(base, current);
    const robots = resolveRobots(location.pathname);
    applySeo(metadata);
    applyCanonical(canonical);
    applyRobots(robots);
    applyStructuredData(resolveStructuredData({
      pathname: location.pathname, canonical, robots, metadata, content: current,
    }));
  }, [location.key, location.pathname, override]);

  return <SeoContext.Provider value={register}>{children}</SeoContext.Provider>;
}

// Only mounted by successfully rendered public CMS pages and news articles.
export function CmsSeo({ content, article = false }) {
  const register = useContext(SeoContext);
  const location = useLocation();
  useEffect(() => {
    if (!register || !content) return;
    const metadata = contentSeo(content, article);
    if (!metadata) return;
    return register({ key: location.key, path: location.pathname, metadata: {
      ...metadata, canonicalPath: contentCanonical(location.pathname, content, article),
      ...(article ? { article: true, publishedAt: content.publishedAt, featuredImage: content.featuredImage } : {}),
    } });
  }, [register, location.key, location.pathname, content, article]);
  return null;
}
