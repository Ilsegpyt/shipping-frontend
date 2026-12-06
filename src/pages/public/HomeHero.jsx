import { preload } from "react-dom";
import { useEffect, useState, useRef } from "react";

import heroVideo from "../../assets/website/hero/ilsvideo.webm";

const desktopHeroPoster = "/hero/ilsvideo-poster.webp";
const mobileHeroPoster = "/hero/ilsvideo-poster-mobile.webp";

const mobilePosterQuery =
  "(max-width: 767px) and (max-aspect-ratio: 9/16)";

function getHeroPoster() {
  return window.matchMedia(mobilePosterQuery).matches
    ? mobileHeroPoster
    : desktopHeroPoster;
}

function HomeHero() {
  const [heroPoster, setHeroPoster] = useState(getHeroPoster);
  preload(heroPoster, { as: "image", fetchPriority: "high" });
  const heroPosterRef = useRef(null);
  const heroRef = useRef(null);
  const videoRef = useRef(null);
  const [shouldLoadHeroVideo, setShouldLoadHeroVideo] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  const [isHeroVisible, setIsHeroVisible] = useState(false);
  const [isTabVisible, setIsTabVisible] = useState(() => !document.hidden);
  const [hasStartedVideo, setHasStartedVideo] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let firstFrame;
    let secondFrame;
    let videoLoadTimer;

    const startHeroVideo = () => {
      if (cancelled) return;
      firstFrame = requestAnimationFrame(() => {
        secondFrame = requestAnimationFrame(() => {
          if (cancelled) return;

          // Give the initial mobile content time to paint before loading video.
          if (window.matchMedia("(max-width: 767px)").matches) {
            videoLoadTimer = window.setTimeout(() => {
              if (!cancelled) setShouldLoadHeroVideo(true);
            }, 1000);
          } else {
            setShouldLoadHeroVideo(true);
          }
        });
      });
    };

    const poster = heroPosterRef.current;
    if (poster && typeof poster.decode === "function") {
      poster.decode().then(startHeroVideo).catch(startHeroVideo);
    } else {
      startHeroVideo();
    }

    return () => {
      cancelled = true;
      cancelAnimationFrame(firstFrame);
      cancelAnimationFrame(secondFrame);
      window.clearTimeout(videoLoadTimer);
    };
  }, []);

  useEffect(() => {
    const media = window.matchMedia(mobilePosterQuery);
    const updatePoster = () => setHeroPoster(getHeroPoster());
    media.addEventListener("change", updatePoster);
    updatePoster();
    return () => media.removeEventListener("change", updatePoster);
  }, []);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotion = () => setPrefersReducedMotion(motion.matches);
    const updateTab = () => setIsTabVisible(!document.hidden);
    motion.addEventListener("change", updateMotion);
    document.addEventListener("visibilitychange", updateTab);
    updateMotion();
    updateTab();

    return () => {
      motion.removeEventListener("change", updateMotion);
      document.removeEventListener("visibilitychange", updateTab);
    };
  }, []);

  useEffect(() => {
    const hero = heroRef.current;
    if (!hero) return;
    if (!("IntersectionObserver" in window)) {
      setIsHeroVisible(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      setIsHeroVisible(entry.isIntersecting && entry.intersectionRatio > 0);
    });
    observer.observe(hero);
    return () => observer.disconnect();
  }, []);

  const canPlay = !prefersReducedMotion && isHeroVisible && isTabVisible;
  const renderVideo = !prefersReducedMotion && shouldLoadHeroVideo &&
    (hasStartedVideo || canPlay);

  useEffect(() => {
    if (prefersReducedMotion) setHasStartedVideo(false);
    else if (renderVideo) setHasStartedVideo(true);
  }, [renderVideo, prefersReducedMotion]);

  useEffect(() => {
    const video = videoRef.current;
    if (!renderVideo || !video) return;
    if (canPlay) {
      video.play().catch(() => {
        // Autoplay may be blocked; the poster remains available.
      });
    } else {
      video.pause();
    }
    return () => video.pause();
  }, [renderVideo, canPlay]);

  return (
    <section ref={heroRef} className="relative isolate min-h-screen overflow-hidden bg-white">
      <img
        ref={heroPosterRef}
        src={heroPoster}
        alt=""
        aria-hidden="true"
        loading="eager"
        fetchPriority="high"
        className="absolute inset-0 h-full w-full object-cover object-center"
      />

      {renderVideo && (
        <video
          ref={videoRef}
          className="absolute inset-0 h-full w-full object-cover object-center"
          src={heroVideo}
          poster={heroPoster}
          preload="auto"
          muted
          loop
          playsInline
          aria-hidden="true"
        />
      )}

        {/* Light gradient keeps the headline readable while showing the video. */}
        <div className="pointer-events-none absolute inset-0 " />

        {/* Hero Content */}
        <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-7xl items-center px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-162.5 ">
            <h1 className="max-w-162.5 text-[clamp(2.15rem,4vw,3.65rem)] font-bold leading-[1.12] tracking-[-0.035em] text-brand-surface">
              You grow your business. <span className="block">We'll take care of the logistics.</span>

            </h1>

            <p className="mt-5 max-w-140 text-sm leading-7 text-brand-surface sm:text-base">
              As the world of commerce is changing, it's time to change your
              business with it. Move your logistics service from offline to
              online. With ILS, shipment, tracking and managing your shipments
              is easy
            </p>

            <div className="mt-7 flex flex-wrap gap-3 sm:gap-4">
              <a
                href="#solutions"
                className="inline-flex min-h-11 items-center justify-center  bg-brand-primary px-6 py-3 text-center text-sm font-semibold text-white transition-colors hover:bg-brand-primary-hover"
              >
                Explore Solutions
              </a>

              <a
                href="#contact"
                className="inline-flex min-h-11 items-center justify-center  border border-brand-primary bg-white/85 px-6 py-3 text-center text-sm font-semibold text-brand-primary transition-colors hover:bg-white"
              >
                Talk to ILS
              </a>
            </div>
          </div>
        </div>
      </section>
  );
}

export default HomeHero;
