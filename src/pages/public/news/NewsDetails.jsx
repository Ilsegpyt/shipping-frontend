import PageSkeleton from "../../../components/common/PageSkeleton";
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import SharedCmsPageHero from '../../../components/common/SharedCmsPageHero';
import newsHeroImage from '../../../assets/website/news/06deaf3c-354a-4853-a3d6-9a2e79884141.webp';

import contentService from '../../../services/publicContentService';
import { cleanImageUrl, cleanHtmlImages, prioritizeContentImages } from '../../../utils/mediaUrl';
import { sanitizeCmsHtml } from '../../../utils/sanitizeCmsHtml';
import { CmsSeo } from '../../../seo/Seo';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "";

function getImageUrl(image) {
    return cleanImageUrl(image, API_BASE_URL);
}


function getContentTypeName(type) {
    if (typeof type === 'string') {
        return type;
    }

    const types = {
        1: 'Category',
        2: 'Page',
        3: 'Post',
        4: 'Link',
    };

    return types[type] ?? '';
}

function formatDate(value) {
    if (!value) {
        return '';
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return value;
    }

    return date
        .toLocaleDateString('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
        })
        .replace(/ /g, '-');
}

// Legacy title-based links: the backend applies the same slug rules the old
// client-side createSlug() used. A 404 means no post matches the slug.
async function getPostBySlug(slug) {
    try {
        const response = await contentService.getPostBySlug(slug);
        return response.data ?? null;
    } catch (err) {
        if (err?.response?.status === 404) return null;
        throw err;
    }
}

export default function NewsDetails() {
    const { slug } = useParams();

    const [content, setContent] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        window.scrollTo(0, 0);

        let cancelled = false;

        async function loadNews() {
            try {
                setLoading(true);
                setError('');

                let post = null;

                // News links normally contain a numeric or UUID content ID.
                const isContentId = /^\d+$/.test(slug) ||
                    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slug);

                // Both calls are cached by publicContentService.
                const candidate = isContentId
                    ? await contentService.getById(slug).then((response) => response.data?.data ?? response.data)
                    : await getPostBySlug(slug);

                if (candidate && getContentTypeName(candidate.type).toLowerCase() === 'post') {
                    post = candidate;
                }

                if (!post) {
                    throw new Error('News article not found.');
                }

                if (!cancelled) {
                    setContent(post);
                }
            } catch (err) {
                if (!cancelled) {
                    setError(
                        err?.message ||
                        'Failed to load the news article.'
                    );
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

        loadNews();

        return () => {
            cancelled = true;
        };
    }, [slug]);

    if (loading) {
        return <PageSkeleton variant="article" label="Loading news article..." />;
    }

    if (error || !content) {
        return <main className="min-h-screen bg-brand-surface">
            <SharedCmsPageHero label="Media Room" title="News article not found" image={newsHeroImage}>
                {error || 'The requested article could not be found.'}
            </SharedCmsPageHero>
        </main>;
    }

    const imageUrl = getImageUrl(content.featuredImage);
    const category = content.category || 'ILS News';
    const date = formatDate(content.publishedAt);

    return (
        <main className="min-h-screen bg-brand-surface">
            <CmsSeo content={content} article />
            <SharedCmsPageHero label="Media Room" title={content.title} image={newsHeroImage} />

            {/* ==================== Article ==================== */}
            <section className="bg-brand-surface py-16 sm:py-20">
                <div className="mx-auto max-w-5xl px-6 lg:px-8">
                    <div className="overflow-hidden border border-brand-primary-hover bg-brand-surface">
                        {imageUrl && (
                            <div className="aspect-[16/9] overflow-hidden bg-brand-surface">
                                <img loading="eager" fetchPriority="high" decoding="async"
                                    src={imageUrl}
                                    alt={content.title}
                                    className="h-full w-full object-cover"
                                />
                            </div>
                        )}

                        <article className="px-6 py-10 sm:px-10 sm:py-12 lg:px-14 lg:py-14">
                            <div className="mb-8 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm font-medium text-brand-primary-hover">
                                <span className="font-semibold text-brand-primary">{category}</span>
                                {date && <><span aria-hidden="true">·</span><time dateTime={content.publishedAt}>{date}</time></>}
                            </div>
                            <div
                                className="prose prose-slate max-w-3xl text-paragraph"
                                dangerouslySetInnerHTML={{
                                    __html: sanitizeCmsHtml(prioritizeContentImages(cleanHtmlImages(sanitizeCmsHtml(content.body), API_BASE_URL))),
                                }}
                            />

                            <div className="mt-10">
                                <Link
                                    to="/news"
                                    className="inline-flex items-center gap-2 bg-brand-primary px-6 py-3.5 text-sm font-semibold text-brand-surface transition hover:bg-brand-accent"
                                >
                                    Back to News
                                    <ArrowUpRight size={17} />
                                </Link>
                            </div>
                        </article>
                    </div>
                </div>
            </section>
        </main>
    );
}
