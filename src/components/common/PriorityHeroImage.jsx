import { useState } from "react";
import { preload } from "react-dom";
import Skeleton from "./Skeleton";

function HeroPlaceholder() {
  return (
    <div role="status" className="pointer-events-none absolute inset-0">
      <span className="sr-only">Loading hero image...</span>
      <Skeleton dark className="h-full w-full" />
    </div>
  );
}

function HeroImage({ src, className }) {
  const [settled, setSettled] = useState(false);

  return (
    <>
      <img
        ref={(node) => { if (node?.complete) setSettled(true); }}
        src={src}
        alt=""
        aria-hidden="true"
        loading="eager"
        fetchPriority="high"
        className={className}
        onLoad={() => setSettled(true)}
        onError={() => setSettled(true)}
      />
      {!settled && <HeroPlaceholder />}
    </>
  );
}

export default function PriorityHeroImage({ src, pending = false, className }) {
  if (pending) return <HeroPlaceholder />;
  if (src) preload(src, { as: "image", fetchPriority: "high" });
  return src ? <HeroImage key={src} src={src} className={className} /> : null;
}
