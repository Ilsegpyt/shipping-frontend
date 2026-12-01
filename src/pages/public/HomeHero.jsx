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
  const [shouldLoadHeroVideo, setShouldLoadHeroVideo] = useState(false);

  useEffect(() => {
  let cancelled = false;
  let firstFrame;
  let secondFrame;

  const startHeroVideo = () => {
    if (cancelled) return;

    firstFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() => {
        if (!cancelled) {
          setShouldLoadHeroVideo(true);
        }
      });
    });
  };

  const poster = heroPosterRef.current;

  if (poster) {
    poster.decode()
      .then(startHeroVideo)
      .catch(startHeroVideo);
  } else {
    startHeroVideo();
  }

  return () => {
    cancelled = true;
    cancelAnimationFrame(firstFrame);
    cancelAnimationFrame(secondFrame);
  };
}, []);

useEffect(() => {
  const media = window.matchMedia(mobilePosterQuery);

  const updatePoster = () => {
    setHeroPoster(getHeroPoster());
  };

  media.addEventListener("change", updatePoster);

  updatePoster();

  return () => {
    media.removeEventListener("change", updatePoster);
  };
}, []);

  return (
    <section className="relative isolate min-h-screen overflow-hidden bg-white">
        
<img
  ref={heroPosterRef}
  src={heroPoster}
  alt=""
  aria-hidden="true"
  loading="eager"
  fetchPriority="high"
  className="absolute inset-0 h-full w-full object-cover object-center"
/>

{shouldLoadHeroVideo && (
  <video
    className="absolute inset-0 h-full w-full object-cover object-center"
    src={heroVideo}
    poster={heroPoster}
    preload="auto"
    autoPlay
    muted
    loop
    playsInline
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
