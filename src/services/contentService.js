
import api from "./api";
import { invalidatePublicContentCache } from "./contentCache";

// Content writes (Admin Content.jsx) must not leave the public cache stale.
const invalidateAfter = (request) =>
    request.finally(() => invalidatePublicContentCache());

const contentService = {
    getTree() {
        return api.get("/api/content/tree");
    },

    getRootContent() {
        return api.get("/api/content/root");
    },

    getChildren(contentId) {
        return api.get(`/api/content/${contentId}/children`);
    },

    getById(contentId) {
        return api.get(`/api/content/${contentId}`);
    },

    // PagedResult<PostListItemDto>; params: { category, page, pageSize } (max 100).
    getPosts(params = {}) {
        return api.get("/api/content/posts", { params });
    },

    // Full ContentDto for a legacy title-based /news/{slug} link.
    getPostBySlug(slug) {
        return api.get(`/api/content/posts/by-slug/${encodeURIComponent(slug)}`);
    },

    create(payload) {
        return invalidateAfter(api.post("/api/content", payload));
    },

    update(contentId, payload) {
        return invalidateAfter(api.put(`/api/content/${contentId}`, payload));
    },

    delete(contentId) {
        return invalidateAfter(api.delete(`/api/content/${contentId}`));
    },

    uploadImage(file) {
        const formData = new FormData();
        formData.append("file", file);

        return api.post("/api/content/upload-image", formData);
    },
};

export default contentService;
