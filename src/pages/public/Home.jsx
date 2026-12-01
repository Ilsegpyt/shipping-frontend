import { lazy, Suspense } from "react";
import HomeHero from "./HomeHero";

const HomeBelowFold = lazy(() => import("./HomeBelowFold"));

function Home() {
  return (
    <main className="ils-website bg-white">
      <HomeHero />

      <Suspense
        fallback={
          <div className="min-h-screen" aria-hidden="true" />
        }
      >
        <HomeBelowFold />
      </Suspense>
    </main>
  );
}

export default Home;
