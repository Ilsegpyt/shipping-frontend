import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { prepareInitialHomeRoute } from './app/initialHomeRoute'
import { prepareInitialPublicRoute } from './app/routes'

// Keep the browser from restoring the previous scroll position on refresh.
if ('scrollRestoration' in window.history) {
  window.history.scrollRestoration = 'manual'
}

function renderApp() {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

if (window.location.pathname === '/') {
  prepareInitialHomeRoute().then(renderApp)
} else {
  const preparation = prepareInitialPublicRoute()
  if (preparation) {
    preparation.then(renderApp)
  } else {
    renderApp()
  }
}

// import { createRoot } from 'react-dom/client';
// import './index.css';
// import App from './App.jsx';

// createRoot(document.getElementById('root')).render(
//   <App />
// );
