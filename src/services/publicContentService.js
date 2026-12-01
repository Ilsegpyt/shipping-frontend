
import contentService from "./contentService";
import { getAccessToken } from "./api";

const CACHE_TTL = 5000;

const pending = new Map();
const cache = new Map();

function read(key, request, cacheResponse = false) {
  const token = getAccessToken() || "";
  const requestKey = JSON.stringify([token, key]);
  const now = Date.now();

  // Remove expired cache entries.
  for (const [key, entry] of cache) {
    if (entry.expiresAt <= now) {
      cache.delete(key);
    }
  }

  // Reuse a valid cached response.
  if (cacheResponse && cache.has(requestKey)) {
    return Promise.resolve(cache.get(requestKey).response);
  }

  // Reuse an ongoing request.
  if (pending.has(requestKey)) {
    return pending.get(requestKey);
  }

  const promise = request()
    .then((response) => {
      if (cacheResponse) {
        cache.set(requestKey, {
          response,
          expiresAt: Date.now() + CACHE_TTL,
        });
      }

      return response;
    })
    .finally(() => {
      pending.delete(requestKey);
    });

  pending.set(requestKey, promise);

  return promise;
}

export default {
  getRootContent: () =>
    read("root", () => contentService.getRootContent(), true),

  getChildren: (id) =>
    read(`children/${id}`, () => contentService.getChildren(id), true),

  getById: (id) =>
    read(`content/${id}`, () => contentService.getById(id)),
};
