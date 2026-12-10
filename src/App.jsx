import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './auth/AuthProvider';
import ScrollToTop from "./components/website/ScrollToTop";
import AppRoutes from "./app/routes";
import { SeoProvider } from "./seo/Seo";

function App() {
  return (
    <BrowserRouter>
      <SeoProvider>
        <AuthProvider>
          <ScrollToTop />
          <AppRoutes />
        </AuthProvider>
      </SeoProvider>
    </BrowserRouter>
  );
}

export default App;