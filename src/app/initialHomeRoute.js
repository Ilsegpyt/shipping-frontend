export const loadWebsiteLayout = () => import("../layouts/WebsiteLayout");
export const loadHome = () => import("../pages/public/Home");

// Set once, before React mounts, only on a direct Home page visit.
export const initialHomeRoute = {
  WebsiteLayout: null,
  Home: null,
};

export async function prepareInitialHomeRoute() {
  try {
    const [layout, home] = await Promise.all([
      loadWebsiteLayout(),
      loadHome(),
    ]);

    initialHomeRoute.WebsiteLayout = layout.default;
    initialHomeRoute.Home = home.default;
  } catch {
    // If preloading fails, retain the original React.lazy route handling.
  }
}
