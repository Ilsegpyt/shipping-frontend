
import contentService from "./contentService";
import { readThroughCache } from "./contentCache";
import { buildContentTreeIndex } from "../utils/contentTree";

// Public CMS data is the same for every visitor, so the cache key does not
// include the access token (a token refresh must not empty the cache).

const hasItems = (response) =>
  Array.isArray(response?.data) && response.data.length > 0;

const isList = (response) => Array.isArray(response?.data);

const isContentRecord = (response) =>
  response?.data != null &&
  typeof response.data === "object" &&
  response.data.id != null;

const isPagedResult = (response) => Array.isArray(response?.data?.items);

// Stable cache key: same params in any order (and without empty values) share one entry.
const serializeParams = (params = {}) =>
  Object.keys(params)
    .filter((key) => params[key] != null && params[key] !== "")
    .sort()
    .map((key) => `${key}=${String(params[key])}`)
    .join("&");

const publicContentService = {
  // Empty tree/root responses are never cached: they usually mean a
  // transient backend/database problem rather than an empty CMS.
  getTree: () =>
    readThroughCache("tree", () => contentService.getTree(), hasItems),

  // Lookup helpers (roots, childrenOf, byId) over the single cached tree call.
  getTreeIndex: async () => {
    const response = await publicContentService.getTree();
    return buildContentTreeIndex(response?.data);
  },

  getRootContent: () =>
    readThroughCache("root", () => contentService.getRootContent(), hasItems),

  getChildren: (id) =>
    readThroughCache(
      `children/${id}`,
      () => contentService.getChildren(id),
      isList,
    ),

  getById: (id) =>
    readThroughCache(
      `content/${id}`,
      () => contentService.getById(id),
      isContentRecord,
    ),

  getPosts: (params = {}) =>
    readThroughCache(
      `posts?${serializeParams(params)}`,
      () => contentService.getPosts(params),
      isPagedResult,
    ),

  getPostBySlug: (slug) =>
    readThroughCache(
      `posts/by-slug/${slug}`,
      () => contentService.getPostBySlug(slug),
      isContentRecord,
    ),
};

export default publicContentService;
