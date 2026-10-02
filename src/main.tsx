import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import './index.css'
import App from './App'
import { trackAppHeight } from './design/appHeight'

trackAppHeight()

// Dev-only design-system gallery at /#/design (never in production builds).
const DesignPreview = import.meta.env.DEV ? lazy(() => import('./design/DesignPreview')) : null
const showDesignPreview = DesignPreview !== null && window.location.hash.startsWith('#/design')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {showDesignPreview && DesignPreview ? (
      <Suspense fallback={null}><DesignPreview /></Suspense>
    ) : (
      <HashRouter>
        <App />
      </HashRouter>
    )}
  </StrictMode>,
)
