import { StrictMode, Suspense, lazy, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import './index.css'
import App from './App'
import { trackAppHeight } from './design/appHeight'
import { applySimulation } from './design/simulate'
import { guardSafeTop } from './design/safeTop'
import { LaunchScreen } from './appUpdate'
import { ensureSignedIn } from './firebase'
import { installErrorReporting } from './utils/errorReport'
import { installPreloadRecovery } from './utils/freshReload'

// ?safe=top,bottom: pretend the phone has a notch and a home indicator this tall, in px. The phone-size preview's
// frames use it (a browser only reports them on a real iPhone); every safe-area read in the app falls back from
// --pg-safe-top / --pg-safe-bottom to env(safe-area-inset-*).
const safe = new URLSearchParams(window.location.search).get('safe')
if (safe) {
  const [top, bottom] = safe.split(',').map(n => Math.max(0, Number(n) || 0))
  document.documentElement.style.setProperty('--pg-safe-top', `${top}px`)
  document.documentElement.style.setProperty('--pg-safe-bottom', `${bottom ?? 0}px`)
}

// Development tools › Simulate iPhone 14 size: the app in an iPhone 14-sized area on a bigger phone
if (!window.location.hash.startsWith('#/devices')) applySimulation()
// an iPhone home-screen app that reports no notch: the top inset it should have (design/safeTop.ts)
guardSafeTop()

trackAppHeight()
installErrorReporting()
installPreloadRecovery()

// Dev-only design-system gallery at /#/design (never in production builds).
const DesignPreview = import.meta.env.DEV ? lazy(() => import('./design/DesignPreview')) : null
// The app at several phone sizes side by side, at /#/devices (Development tools › Phone sizes).
const ViewportProbe = lazy(() => import('./screens/ViewportProbe'))
const DevicePreview = lazy(() => import('./screens/DevicePreview'))
// The DC motion lab at /#/dc-lab (and /#/dc-lab/jld for Justice League Dark): the game screen on a local table, in each
// situation Claude Design animated.
const DcMotionLab = lazy(() => import('./screens/DcMotionLab'))
// The Duel for Middle-earth lab at /#/lotr-lab: one real screen in a set situation, for the checks against design.
const LotrLab = lazy(() => import('./screens/LotrLab'))
// The 7 Wonders Duel motion lab at /#/duel-lab.
const DuelLab = lazy(() => import('./screens/DuelLab'))
// Blackest Night's parts at /#/bn-cards (design_handoff_blackest_night steps 1 to 3).
const BnCardsLab = lazy(() => import('./screens/BnCardsLab'))
// Every card a Blackest Night game plays, revised, new or as printed, at /#/bn-set (#271).
const BnSetList = lazy(() => import('./screens/BnSetList'))
// Harmonies' own animal cards at /#/harmonies-cards.
const HarmoniesLab = lazy(() => import('./screens/HarmoniesLab'))
const WingspanLab = lazy(() => import('./screens/WingspanLab'))
const TendLab = lazy(() => import('./screens/TendLab'))
// The Crucible lab at /#/crucible-lab (?s=<scenario>): the real screens on a table built from real play.
const CrucibleLab = lazy(() => import('./screens/CrucibleLab'))
const WingspanTable = lazy(() => import('./screens/WingspanTable'))
const HarmoniesCardsLab = lazy(() => import('./screens/HarmoniesCardsLab'))
// /#/labs: pick a game's motion lab.
// Heat's motion lab at /#/heat-motion: every animation as a situation to replay, with slow motion and a frame-time readout.
const HeatMotionLab = lazy(() => import('./screens/HeatMotionLab'))
const MotionLabs = lazy(() => import('./screens/MotionLabs'))
// The sound lab at /#/sound-lab: every game's sound pack and the haptics, as buttons.
const SoundLab = lazy(() => import('./screens/SoundLab'))
// /#/tutorials: every game's Learn to play; /#/tutorials/lotr: Duel for Middle-earth's; /#/tutorials/dc: the DC game's.
const Tutorials = lazy(() => import('./screens/Tutorials'))
const LotrTutorial = lazy(() => import('./screens/LotrTutorial'))
const DcTutorial = lazy(() => import('./screens/DcTutorial'))
// The app lab at /#/app-lab: the You sheet, recap, connection bar, error looks and a simulator run, on pretend data.
const AppLab = lazy(() => import('./screens/AppLab'))
// The changes lab at /#/changes: pick a commit and try what it changed.
const ChangesLab = lazy(() => import('./screens/ChangesLab'))
const HeatDesignLab = lazy(() => import('./screens/HeatDesignLab'))
const HeatPlayLab = lazy(() => import('./screens/HeatPlayLab'))
// The Home banners lab at /#/home-lab: Home's stack re-skinned in the All games art.
const HomeBannersLab = lazy(() => import('./screens/HomeBannersLab'))
// The dungeon builder prototype at /#/dungeon-lab (Hoard Rush's stepping stone).
const DungeonLab = lazy(() => import('./screens/DungeonLab'))

/** Holds the app back until the silent sign-in settles (a stored account comes back at once; a first launch takes a moment). Never longer than 6 s. */
function AuthGate({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let alive = true
    const done = () => { if (alive) setReady(true) }
    ensureSignedIn().then(done, done)
    const t = window.setTimeout(done, 6000)
    return () => { alive = false; window.clearTimeout(t) }
  }, [])
  return ready ? <>{children}</> : null
}

function Root() {
  const [hash, setHash] = useState(window.location.hash)
  useEffect(() => {
    const on = () => setHash(window.location.hash)
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  if (hash.startsWith('#/launch')) return <LaunchScreen ready={false} preview />
  if (hash.startsWith('#/viewport')) return <Suspense fallback={null}><ViewportProbe /></Suspense>
  if (hash.startsWith('#/devices')) return <Suspense fallback={null}><DevicePreview /></Suspense>
  if (hash.startsWith('#/dc-lab') || hash.startsWith('#/ed-lab')) return <Suspense fallback={null}><DcMotionLab /></Suspense>
  if (hash.startsWith('#/lotr-lab')) return <Suspense fallback={null}><LotrLab /></Suspense>
  if (hash.startsWith('#/duel-lab')) return <Suspense fallback={null}><DuelLab /></Suspense>
  if (hash.startsWith('#/harmonies-lab')) return <Suspense fallback={null}><HarmoniesLab /></Suspense>
  if (hash.startsWith('#/tend-lab')) return <Suspense fallback={null}><TendLab /></Suspense>
  if (hash.startsWith('#/crucible-lab')) return <Suspense fallback={null}><CrucibleLab /></Suspense>
  if (hash.startsWith('#/wingspan-table')) return <Suspense fallback={null}><WingspanTable /></Suspense>
  if (hash.startsWith('#/wingspan-lab')) return <Suspense fallback={null}><WingspanLab /></Suspense>
  if (hash.startsWith('#/bn-set')) return <Suspense fallback={null}><BnSetList /></Suspense>
  if (hash.startsWith('#/bn-cards')) return <Suspense fallback={null}><BnCardsLab /></Suspense>
  if (hash.startsWith('#/harmonies-cards')) return <Suspense fallback={null}><HarmoniesCardsLab /></Suspense>
  if (hash.startsWith('#/heat-motion')) return <Suspense fallback={null}><HeatMotionLab /></Suspense>
  if (hash.startsWith('#/heat-play')) return <Suspense fallback={null}><HeatPlayLab /></Suspense>
  if (hash.startsWith('#/heat-designs')) return <Suspense fallback={null}><HeatDesignLab /></Suspense>
  if (hash.startsWith('#/sound-lab')) return <Suspense fallback={null}><SoundLab /></Suspense>
  if (hash.startsWith('#/labs')) return <Suspense fallback={null}><MotionLabs /></Suspense>
  if (hash.startsWith('#/app-lab')) return <Suspense fallback={null}><AppLab /></Suspense>
  if (hash.startsWith('#/changes')) return <Suspense fallback={null}><ChangesLab /></Suspense>
  if (hash.startsWith('#/home-lab')) return <Suspense fallback={null}><HomeBannersLab /></Suspense>
  if (hash.startsWith('#/dungeon-lab')) return <Suspense fallback={null}><DungeonLab /></Suspense>
  if (hash.startsWith('#/tutorials/lotr')) return <Suspense fallback={null}><LotrTutorial /></Suspense>
  if (hash.startsWith('#/tutorials/dc')) return <Suspense fallback={null}><DcTutorial /></Suspense>
  if (hash.startsWith('#/tutorials')) return <Suspense fallback={null}><Tutorials /></Suspense>
  if (DesignPreview && hash.startsWith('#/design')) return <Suspense fallback={null}><DesignPreview /></Suspense>
  return (
    <AuthGate>
      <HashRouter>
        <App />
      </HashRouter>
    </AuthGate>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
