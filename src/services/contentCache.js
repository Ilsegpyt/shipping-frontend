// Shared store for cached public CMS reads. It lives in its own module so
// contentService (admin mutations) can invalidate it without importing
// publicContentService, which itself imports contentService.

export const PUBLIC_CONTENT_CACHE_TTL = 5 * 60 * 1000;

const cache = new Map();
const pending = new Map();

// Bumped on every invalidation; a request that started under an older
// generation never writes its (possibly stale) response into the cache.
let generation = 0;

function pruneExpired(now) {
  for (const [key, entry] of cache) {
    if (entry.expiresAt <= now) cache.delete(key);
  }
}

// Returns a cached response, joins an in-flight request, or starts one.
// Only responses accepted by isCacheable are stored; failures never are.
export function readThroughCache(key, request, isCacheable = () => true) {
  const now = Date.now();
  pruneExpired(now);

  const cached = cache.get(key);
  if (cached) return Promise.resolve(cached.response);

  const inFlight = pending.get(key);
  if (inFlight) return inFlight;

  const startedGeneration = generation;

  const promise = request()
    .then((response) => {
      if (startedGeneration === generation && isCacheable(response)) {
        cache.set(key, {
          response,
          expiresAt: Date.now() + PUBLIC_CONTENT_CACHE_TTL,
        });
      }

      return response;
    })
    .finally(() => {
      // An invalidation may already have replaced this entry.
      if (pending.get(key) === promise) pending.delete(key);
    });

  pending.set(key, promise);

  return promise;
}

export function invalidatePublicContentCache() {
  generation += 1;
  cache.clear();
  pending.clear();
}
