import { wlbSpectrum, wlbSvLocked, wlbSvPriceNow, wlbSvReigns, wlbSvVp } from '../utils/dc/wol'
import { HelperLayer } from '../helper/HelperLayer'
import { useHelper } from '../helper/useHelper'
import { DC_HELP } from '../helper/content/dc'
import { WOL_HELP } from '../helper/content/wol'
import { SR_HELP } from '../helper/content/saltroad'
import { DC_HELPER_SKIN } from '../components/dc/HelperSkin'
import { DcHelperContext } from '../components/dc/helperContext'
import { dcHelperCtx } from '../utils/helper/dcHelperCtx'
import { memo, Profiler, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import type { useGame } from '../hooks/useGame'
import type { DcAnswer, DcPrompt, DcState } from '../types/dc'
import type { HeroId } from '../components/dc/types'
import type { LineUpProps } from '../components/dc/LineUp'
import { agesViewOf } from '../components/dc/ages/agesView'
import { AGES_RULES, agesCanSalvage, agesCoveredBy, agesSalvage, agesTakesLeft } from '../utils/dc/wolAges'
import { camelsOf, canHitch, caravanOf, caravanOnly, srCanReserve, srInscribeTiers, srMoves, srToll, vowText } from '../utils/dc/saltroad'
import type { HintPage } from '../components/dc/hintAnchors'
import { ConfirmRoomExit } from '../components/shared'
import { useIsAway } from '../design/roomCodeContext'
import { viewH, viewW } from '../design/simulate'
import { color, dcSkin, dcWord, font, typeLabel } from '../components/dc/tokens'
import { buzz } from '../components/dc/Frame'
import { armSound, dcAuto, dcCue, lobbySeen, markPlaying } from '../components/dc/sound'
import { DcSoundView } from '../components/dc/SoundView'
import { heroCue } from '../audio/derive/dcCues'
import { fadeScene } from '../audio/engine'
import { DcNight } from '../components/dc/night'
import { LocationChips } from '../components/dc/LocationChips'
import { ChampionHint, HintRing, type WhyAsk, type WhyLines } from '../components/dc/ChampionHint'
import { forgetOddsAfter, useWinOdds } from '../components/dc/winOdds'
import { LOG_PAGE, useFullLog } from '../components/dc/fullLog'
import { momentKey, redactFor } from '../utils/dc/ml/moment'
import { HintSlot } from '../components/dc/hintSlot'
import { draftAdvice } from '../utils/dc/ml/draftAdvice'
import { useChampionHints, type HintState } from '../components/dc/useChampionHints'
import { PrimaryButton, SecondaryButton, WaitingButton } from '../components/dc/BottomBar'
import { AnswerBand, AttackAnswers, Thumb } from '../components/dc/RoundA'
import { KnockSheet } from '../components/dc/KnockSheet'
import type { KnockFoe } from '../components/dc/KnockSheet'
import type { AnswerRow } from '../components/dc/RoundA'
import type { ResultTag } from '../components/dc/view'
import { LogRows, LogSheet, NewsSheet, NotAScratch, OwnNewsBanner, ShownScreen, TurnRecap } from '../components/dc/NewsViews'
import type { ShownCard } from '../components/dc/NewsViews'
import { AbilityChip, CharactersView, ScoreMedal, SealToast, SpellSheet, SpreadView, TransformView, WatchNight, ZoneSheet } from '../components/dc/JldViews'
import type { SpreadPile } from '../components/dc/JldViews'
import { JLD_TRANSFORMED } from '../data/dcJldCards'
import type { CharacterChoice } from '../components/dc/JldViews'
import {
  AttackView, ConfirmedView, CardView, ChoiceView, DeckPeek, DraftView, HandView, HeroView, MenuView, HeroesDealtView, PilesView, PlayerView, RackView, RevealView, WatchView, YourTurnBanner,
} from '../components/dc/Views'
import type { ChoiceCard, PileTab, TableCard } from '../components/dc/Views'
import { EdCall } from '../components/dc/EdCall'
// the flying commander call is off: it played on top of the original call takeover (the user, 2026-12-10: keep the one underneath)
const ED_FLY_CALL = false
import { EdIntro } from '../components/dc/EdIntro'
import { MotionRoot, MotionMonitor, monitor, motionDebug, useDcMotion, useExit, EXIT, A, T, ms, ScreenFx } from '../components/dc/motion'
import type { DcMotionApi } from '../components/dc/motion'
import { StripTalkContext, TalkSettingsContext, useTableTalk, useTalkSettings } from '../components/dc/emotes/useTableTalk'
import { EmotePicker, TalkLayer } from '../components/dc/emotes/TalkLayer'
import { ChatPane, TalkSetRow } from '../components/dc/emotes/ChatPane'
import { useCrowdOn } from '../components/crowd/crowdPrefs'
import {
  actOf, andList, askingCardOf, attackText, defenseLine, faceOf, happenedTo, heroName, heroText, logLine, logTurns, playerLabel, seatsOf, takeItLine,
  ownBanners, ownTurnNews, promptWaitsForPlay, scratchItem, setForgeView, setWolView, shownItem, turnRecap, unmovedBy, untouchedBy, zonesHash,
} from '../components/dc/view'
import type { HappenedItem, OwnBanner, TurnRecapData } from '../components/dc/view'
import { BlackLanternView, CryptPickerView, DiscardSheet, HauntsSheet, PileRail, RisePayView, RoseBand, SurveilView } from '../components/dc/BnViews'
import { CryptMark, HauntMark } from '../components/dc/bnMarks'
import { CardFace } from '../components/dc/CardFace'
import { TypeMark, VpMark } from '../components/dc/marks'
import { HowTag, PillBars, PillNote } from '../components/dc/PillBars'
import { barsOf, batteryOf2, wlbCommanderRows } from '../components/dc/barsData'
import { Battery, CommandersSheet } from '../components/dc/Battery'
import { wlbOn } from '../utils/dc/wolPatch'
import { wlbModeOptions } from '../components/dc/view'
import { wlbReturnCards } from '../utils/dc/wolb'
import { EdDeckCaption } from '../components/dc/EdDeck'
import type { DeckCardLite } from '../components/dc/EdDeck'
import { knownTopOf } from '../utils/dc/core'
import { wlCardOrNull } from '../data/dcWolCards'
import { wlInfo } from '../data/dcWolCards'
import { cmdShort, cmdWords } from '../components/dc/pills'
import { BONE, CORPS, WL_TAG } from '../components/dc/wlLook'
import { BatteryMark } from '../components/dc/wlMarks'
import { batteryOf, batterySlots, forgeMoves } from '../utils/dc/forge'
import { PassiveDraft, usePassiveDraft } from '../components/dc/passiveDraft'
import { OnTopPanel, PassiveBannerBar, PassiveMoments } from '../components/dc/PassiveViews'
import { passiveBanner, svChips } from '../components/dc/passiveView'
import { dcCard } from '../data/dcCards'
import {
  answerDc, answerForAway, kickNeed, voteKick, attackOn, baseId, hauntWent, wolCallCost, wolCommanderInst, buyCard, canAct, undoTo, undoable, UNDO_MAX, cardOf, dcPatch, endTurn, foesOf, nextPlayAll, nextToPlay, passAway, playCard, promptOf, riddlerGain,
  settleDc, superVillainCost, trackSettler, dcAbilities, activateDcAbility, transformReady, transformSource, vpIn, vpOf, waitingOn, WL_RULES, wolSvExtra,
  priceOf, passiveCryptPrice, wolPassive, draftOf, draftPool, playsNth, hasRise, risesFree, threshold, thresholdLine, wolPileTypeList, wolDeliriumLess, wolMillCount, wolTithe, wolWorksFromPile, wolCanCycle, wolCycle, WL_CYCLE_COST, WL_SWEEP, wolUndyingPlayable, wolUndyingCards, wolUndyingLeft, wolLocked, wolPlagueTo,
  hintsOn, gradesOn,
} from '../utils/dcLogic'
import { forgetGradesAfter, markAt, noteGradeMove, seedGallery, turnMarkAt, useMoveGrades } from '../components/dc/moveGrades'
import { GRADE_LOOK, GradeBadge, MoveGradePop } from '../components/dc/MoveGrade'
import type { GradeKind } from '../utils/dc/ml/grades'
import { revisedIn, setRevisedView } from '../data/dcBnRevised'
import { CHAMPION_SETS, lobbySetOf } from '../utils/dc/bots/levels'
import type { DcRulesSet } from '../data/dcRulings'

type GameHook = ReturnType<typeof useGame>

/** A choice that comes with your play may turn in over the last of its beats, this long before they end (ms at 1×). */
const PROMPT_TAIL = 440
/** Play All: how long after one card the next is played (its motion starts beside the last card's), and how often it
 *  looks whether it can go (ms). */
const PLAY_ALL_GAP = 300
/** The panel of what was done to you waits for the motion that did it, at most this long (ms). */
const NEWS_WAIT = 900
/** ... and nothing shows less than this after a takeover (or the news arriving), so what the takeover held back starts first (ms). */
const AFTER_TAKEOVER = 250
/** The own-turn banner's gap after a takeover or full screen goes, and how old it may be when it finally shows (ms). */
const BANNER_GAP = 600
const BANNER_STALE_MS = 6000
const PLAY_ALL_POLL = 60
/** War of Light: what the hand, Undying and a card read in full say once Krona's clock has struck on your turn */
const KRONA_LOCK = 'KRONA: NO MORE CARDS THIS TURN'
const lastN = (st: DcState, pred: (e: DcState['log'][number]) => boolean) => [...st.log].reverse().find(pred)?.n ?? 0

/**
 * The DC Deck-Building Game (HANDOFF_DC.md S2–S7): your turn split over two screens (your hand, then the rack),
 * someone else's turn watched live, and the takeovers that come out of turn (an attack, a choice a card asks for, a
 * new Super-Villain). Moves go through the engine (utils/dcLogic.ts) and are written with dcPatch. Every phone settles
 * a prompt once everyone has answered (the engine is deterministic, so they agree). An away player is never answered for
 * on a timer: the game waits for them; on their own turn the host can press Skip.
 */
/** The motion lab (/#/dc-lab) starts a situation on the rack, or with reduced motion; the game never passes these.
 *  `monitor: false`: no motion monitor (Claude Design's previews of the real screen). */
export interface DcLabOptions { view?: 'hand' | 'rack'; reduced?: boolean; monitor?: false
  /** a Champion hint as given, with no net behind it */
  hints?: HintState
  /** "Why?" open on this row of the hint, with these lines (the lab's, with no net behind it) */
  hintWhy?: { row: number; lines: WhyLines }
  /** War of Light's move grades: every mark on your last log rows, and one kept popped up (the lab's gallery) */
  grades?: 'gallery'
  /** War of Light: the passive look (banner, moments, introductions; live since 2026-11-29); false brings back the tile's chips (the motion lab's box) */
  pvDraft?: boolean
  /** a card read in full as the situation opens, with its rulings up when `rulings` (the card lookup) */
  zoom?: DcLabZoom
  /** Play several: the hand in pick mode with these cards picked, or (`run`) these being played in this order */
  pickPlay?: DcLabPickPlay
  /** War of Light Balanced: the commanders' sheet open as the situation starts */
  cmds?: boolean
  /** Emerald Dawn: play the opening as the situation starts (and again on each Run) */
  intro?: boolean }
/** The lab's Play several: the order picked, and whether it's already being played. */
export interface DcLabPickPlay { order: string[]; run?: boolean }

/** A card read in full (S6a): the instance, where it was opened from, and for the lab whether its rulings are up. */
export interface DcLabZoom { inst: string; from: DcZoomFrom; index?: number; owner?: string; rulings?: boolean }
/** The Super-Villain on top: the price to show (War of Light Balanced shows it even while he Reigns) and his VP this game. */
const svShown = (gs: DcState, sv: string): number => superVillainCost(gs) ?? wlbSvPriceNow(gs) ?? cardOf(sv).cost
const svWorth = (gs: DcState, sv: string): { vp?: number } => { const vp = wlbSvVp(gs, sv); return vp === undefined ? {} : { vp } }

type DcZoomFrom = 'hand' | 'lineUp' | 'kick' | 'superVillain' | 'look' | 'crypt' | 'cmd' | 'loc'
type DcZoom = { inst: string; from: DcZoomFrom; index?: number; owner?: string }

export function DcGameScreen({ game, lab, onSettled, spectator, onCalm }: { game: GameHook; lab?: DcLabOptions
  /** the tutorial (/#/tutorials/dc) waits for this: no beat playing */
  onSettled?: (settled: boolean) => void
  /** A watcher looking at one seat (screens/watch/DcLiveWatch.tsx, decision 637): read only, in this one place. Nothing is
   *  written (save returns at once; the bots, the settlers and every answer are skipped), the Helper is off, personal sounds
   *  and haptics are off, and action buttons do nothing. Look-only taps (hand and rack, reading a card, LOG) still work.
   *  The room it is given has the Champion hints and grades switched off. */
  spectator?: boolean
  /** a watcher: true while nothing is moving and no takeover, sheet or card is up, so a followed turn may move the view */
  onCalm?: (calm: boolean) => void }) {
  const { dcGameState: gs, myPlayerId: me } = game
  // the faces read the revised base set in a Blackest Night game (data/dcBnRevised.ts), before anything is drawn
  setRevisedView(revisedIn(gs))
  setWolView(!!gs?.wol, gs?.wlEvolve, gs?.wlWeapons, gs?.wlPool === 'saltroad')
  setForgeView(!!gs?.wol && gs?.wlPool === 'forge')
  const motion = useDcMotion({
    log: gs?.log, me, seats: gs?.seatOrder ?? [],
    face: inst => faceOf(inst), isWeakness: inst => baseId(inst).startsWith('weakness'),
    lineUp: gs?.lineUp ?? [], hand: gs?.players[me]?.hand ?? [], turn: gs?.turn?.pid ?? '',
    heroName: pid => heroName(gs?.players[pid]?.hero ?? ''),
    heroOf: pid => gs?.players[pid]?.hero ?? '',
    nameOf: pid => gs?.players[pid]?.name ?? '',
    night: gs?.set === 'jld',
    cryptOf: inst => ((gs?.bn || gs?.wol) ? Object.keys(gs.players).find(pid => (gs.players[pid].crypt ?? []).includes(inst)) : undefined),
  })
  // The motion monitor (components/dc/motion/monitor.tsx): in solo test mode, the lab, or with ?dcmotion
  const [watch] = useState(() => (!!lab && lab.monitor !== false && !spectator) || game.isSoloMode || motionDebug())
  // noted as the new room renders (before the screen's layout effect plans its beats), so the move's timeline is in order
  const seenGs = useRef(gs)
  if (watch && seenGs.current !== gs) { seenGs.current = gs; monitor.room() }
  // the screen says when a takeover or a choice is up, so the news waits for it; and which cards you picked yourself
  const takeover = useRef(false)
  // the cards you picked yourself, each with the log count when you answered: only what that answer did is left out of
  // the news (a card picked once was left out for good, so a later mill or Dredge of it went unsaid)
  const picks = useRef(new Map<string, number>())
  // Defenses you've just played on an Attack, so NOT A SCRATCH! shows at once and not when the last foe has answered
  const blocks = useRef<{ attack: string; defense: string; by: string }[]>([])
  const [logOpen, setLogOpen] = useState(false)
  const [shownUp, setShownUp] = useState(false)
  // a Black Lantern flip is on screen: the news and shown cards take their turn after it (one screen at a time)
  const [flipUp, setFlipUp] = useState(false)
  // the passive draft: a passive's moment or introduction is up (the news and shown cards wait behind it)
  const [momentUp, setMomentUp] = useState(false)
  // Table talk (final_A/dc-chat): emotes and bubbles over the game, CHAT in the LOG sheet, the picker on a hold of YOU.
  // The LOG sheet opens on CHAT if anything is unread, else on the tab used last.
  const [logTab, setLogTab] = useState<'log' | 'chat'>('log')
  const talk = useTableTalk({ talk: game.dcTalk, me, turn: gs?.turn?.pid ?? '', chatOnScreen: logOpen && logTab === 'chat' })
  const unreadRef = useRef(0)
  unreadRef.current = talk.unread
  // the LOG holds the whole game (this phone's copy, fullLog.ts), the newest LOG_PAGE turns at a time
  const [logShown, setLogShown] = useState(LOG_PAGE)
  const openLog = useCallback((open: boolean) => { if (open && unreadRef.current > 0) setLogTab('chat'); if (open) setLogShown(LOG_PAGE); setLogOpen(open) }, [])
  const fullLog = useFullLog(gs)
  const logAll = useMemo(() => (logOpen && gs ? logTurns({ ...gs, log: fullLog }, me) : []), [logOpen, gs, fullLog, me])
  const logByN = useMemo(() => (logOpen ? new Map(fullLog.map(e => [e.n, e])) : null), [logOpen, fullLog])
  const [covered, setCovered] = useState(false)
  // War of Light's move grades: this phone's marks for its own seat
  const marks = useMoveGrades(gs)
  const gradesHere = !!gs && gradesOn(gs)
  const galleryDone = useRef(false)
  useEffect(() => {
    if (lab?.grades !== 'gallery' || !gs || !gradesHere || galleryDone.current) return
    galleryDone.current = true
    seedGallery(gs, Object.keys(GRADE_LOOK) as GradeKind[])
  }, [lab?.grades, gs, gradesHere])
  const logMark = gradesHere && gs ? {
    row: (n: number) => { const e = logByN?.get(n) ?? gs.log.find(x => x.n === n); const m = e ? markAt(e, marks) : null; return m ? <GradeBadge kind={m.kind} size={17} /> : null },
    turn: (n: number) => { const m = turnMarkAt(n, marks); return m ? <GradeBadge kind={m.kind} size={18} /> : null },
  } : undefined
  const players = useMemo(() => Object.fromEntries((gs?.seatOrder ?? []).map(id => [id, { name: gs?.players[id]?.name ?? '', hero: gs?.players[id]?.hero || undefined }])), [gs?.seatOrder, gs?.players])
  const myHero = gs?.players[me]?.hero || undefined
  useEffect(() => { onSettled?.(!motion.busy) }, [motion.busy]) // eslint-disable-line react-hooks/exhaustive-deps
  // a watcher's follow waits for this: no motion, no takeover, no sheet or shown card, no flip or moment, no LOG
  const calm = !motion.busy && !covered && !shownUp && !flipUp && !momentUp && !logOpen && !takeover.current
  const calmSent = useRef<boolean | null>(null)
  useEffect(() => { if (onCalm && calmSent.current !== calm) { calmSent.current = calm; onCalm(calm) } })
  // The Helper (src/helper): first-game tips and what's new, never in a lab, the tutorial or solo test mode
  const myP = gs?.players[me]
  const salt = gs?.wlPool === 'saltroad'
  const helperCtx = dcHelperCtx({
    playing: gs?.phase === 'playing' && !!gs.turn, myTurn: gs?.turn?.pid === me, canEnd: !!gs?.turn && !gs.turn.ending, power: gs?.turn?.power ?? 0,
    defending: !!gs && promptOf(gs, me)?.prompt.kind === 'defend', hasWeakness: !!myP?.hand.some(c => baseId(c).startsWith('weakness') || baseId(c) === 'srThirst'),
    wol: !!gs?.wol, crypt: myP?.crypt?.length ?? 0,
    black: Object.keys(gs?.wlEvolve ?? {}).length > 0,
    surcharge: !!gs?.wol && !!gs.players[me] && wolSvExtra(gs, me).n > 0, ed: !!gs && wlbOn(gs),
    passive: gs?.wol ? wolPassive(gs) : undefined,
    hints: !!gs && hintsOn(gs),
    grades: !!gs && gradesOn(gs),
    keywords: gs?.wol && myP ? [...new Set([...myP.hand, ...myP.discard].flatMap(c => cardOf(c).text.toLowerCase().match(salt ? /\b(trail|align|mirage|offer|cache|unearth)\b/g : /\b(devour|resurrect|dredge|tithe|madness|undying|mill|delirium)\b/g) ?? []))] : [],
    ...(salt && gs && myP ? { sr: {
      hitch: myP.hand.some(canHitch), full: caravanOf(gs, me).length >= camelsOf(gs, me), omens: (myP.srOmen ?? 0) > 0,
      inscribe: srInscribeTiers(gs, me).length > 0, reserve: srCanReserve(gs, me),
    } } : {}),
  })
  const helper = useHelper(salt ? SR_HELP : gs?.wol ? WOL_HELP : DC_HELP, helperCtx, {
    roomKey: gs ? `${gs.roomCode}:${gs.createdAt}` : '', enabled: typeof window !== 'undefined' && !!gs && !onSettled && !spectator && !game.isSoloMode && (!lab || /[?&]helper/.test(window.location?.hash ?? '')),
    settled: !motion.busy && !covered && !shownUp && !flipUp && !logOpen,
  })
  // Emerald Dawn's opening: once, over the first turn, for a phone that stood in the lobby (or when the address says intro=1)
  const [introOn, setIntroOn] = useState(false)
  const introTried = useRef(false)
  useEffect(() => {
    if (introTried.current || !gs?.turn) return
    introTried.current = true
    if (wlbOn(gs) && (lab?.intro || /[?&]intro=1/.test(window.location.hash) || (lobbySeen.has(gs.roomCode) && gs.logCount <= 1))) setIntroOn(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!gs?.turn])
  return (
    <DcNight.Provider value={gs?.set === 'jld'}>
    <PassiveDraft.Provider value={lab?.pvDraft ?? true}>
    <DcHelperContext.Provider value={helper}>
    <TalkSettingsContext.Provider value={talk.enabled ? talk.settings : null}>
    <StripTalkContext.Provider value={talk.enabled ? talk.strip : null}>
      <MotionRoot {...motion.root} reduced={lab?.reduced}>
        {/* React's own timing of the screen's redraw, for the monitor (reported by development builds only) */}
        {watch ? (
          <Profiler id="dc" onRender={(_id, _phase, ms) => monitor.rendered(ms)}>
            <DcGameBody game={game} motion={motion.api} initialView={lab?.view} hintFixed={lab?.hints} whyFixed={lab?.hintWhy} zoomFixed={lab?.zoom} pickFixed={lab?.pickPlay} cmdsFixed={lab?.cmds} playAllOnly={!!onSettled} spectator={!!spectator} takeover={takeover} picks={picks} blocks={blocks} onLog={openLog} onCovered={setCovered} />
          </Profiler>
        ) : <DcGameBody game={game} motion={motion.api} initialView={lab?.view} hintFixed={lab?.hints} whyFixed={lab?.hintWhy} zoomFixed={lab?.zoom} pickFixed={lab?.pickPlay} cmdsFixed={lab?.cmds} playAllOnly={!!onSettled} spectator={!!spectator} takeover={takeover} picks={picks} blocks={blocks} onLog={openLog} onCovered={setCovered} />}
        {/* Blackest Night's flips: inside the motion root, whose animations they use */}
        {(gs?.bn || gs?.wol) ? <BnFlips gs={gs} me={me} wait={shownUp || momentUp} onUp={setFlipUp} /> : null}
        {(lab?.pvDraft ?? true) && gs?.wol && !gs.draft ? <PassiveMoments gs={gs} me={me} wait={shownUp || flipUp} takeover={takeover} motionLeft={motion.api.timeLeft} onUp={setMomentUp} /> : null}
      </MotionRoot>
      {gs ? <TableNews gs={gs} me={me} takeover={takeover} picks={picks} blocks={blocks} motionLeft={motion.api.timeLeft} hold={shownUp || flipUp || momentUp} /> : null}
      {gradesHere ? <MoveGradePop marks={marks} {...(lab?.grades === 'gallery' && marks.length ? { pinned: marks[marks.length - 1] } : {})} /> : null}
      {introOn && gs?.turn ? <EdIntro seats={gs.seatOrder.filter(id => gs.players[id]).map(id => ({ id, name: gs.players[id].name }))} first={gs.players[gs.turn.pid]?.name ?? ''} onDone={() => setIntroOn(false)} /> : null}
      {ED_FLY_CALL && gs && wlbOn(gs) && gs.turn && !introOn ? <EdCall gs={gs} me={me} /> : null}
      {gs ? <TableShown gs={gs} me={me} takeover={takeover} motionLeft={motion.api.timeLeft} onUp={setShownUp} behind={flipUp || momentUp} /> : null}
      {/* not over the hero draft: it has no seats for the bubbles and the tip to point at */}
      {gs && gs.turn && talk.enabled ? <TalkLayer talk={talk} players={players} seatOrder={gs.seatOrder} me={me} covered={covered || shownUp || flipUp || momentUp || logOpen || introOn} takeover={takeover} /> : null}
      {talk.enabled && talk.picker.open ? <EmotePicker hero={myHero} heroName={heroName(myHero ?? '')} coolLeft={talk.picker.coolLeft} onSend={talk.picker.send} onClose={talk.picker.close}
        tab={talk.picker.tab} onTab={talk.picker.setTab} /> : null}
      {logOpen && gs ? <LogSheet turns={logAll.slice(0, logShown)} onClose={() => setLogOpen(false)} set={gs.wol ? 'wol' : gs.set === 'jld' ? 'jld' : gs.bn ? 'bn' : 'base'} heroOf={pid => gs.players[pid]?.hero || undefined} mark={logMark}
        {...(logAll.length > logShown ? { earlier: { left: logAll.length - logShown, onMore: () => setLogShown(k => k + LOG_PAGE) } } : {})}
        chat={talk.enabled ? { tab: logTab, onTab: setLogTab, unread: talk.unread, pane: <ChatPane msgs={talk.chat} me={me} players={players} onSend={t => { void talk.sendChat(t) }} /> } : undefined} /> : null}
      {watch ? <MotionMonitor /> : null}
    </StripTalkContext.Provider>
    </TalkSettingsContext.Provider>
    <HelperLayer helper={helper} skin={DC_HELPER_SKIN} learnLink={gs?.wlPool === 'saltroad' ? "#/tutorials/dc/6" : gs?.wol ? undefined : "#/tutorials/dc"} />
    </DcHelperContext.Provider>
    </PassiveDraft.Provider>
    </DcNight.Provider>
  )
}

/** Cards shown to everyone (final_A/dc-pass, Round A 5): each run of 'show' entries from one card is a screen, queued,
 *  until OK. It doesn't wait for a takeover: a hand shown comes before the choice it leads to, which is a takeover. It
 *  starts from now on loading, so a reload replays nothing. */
function TableShown({ gs, me, takeover, motionLeft, onUp, behind }: { gs: DcState; me: string; takeover: React.MutableRefObject<boolean>; motionLeft: () => number; onUp: (up: boolean) => void; behind: boolean }) {
  const seen = useRef(gs.logCount)
  const [queue, setQueue] = useState<{ source: string; sourceBy?: string; fa: boolean; cards: ShownCard[] }[]>([])
  useEffect(() => {
    const fresh = gs.log.filter(e => e.n > seen.current)
    seen.current = gs.logCount
    const groups: { source: string; sourceBy?: string; fa: boolean; cards: ShownCard[] }[] = []
    let last: (typeof groups)[number] | undefined
    for (const e of fresh) {
      if (e.kind !== 'show' || !e.card) continue
      const source = e.source ?? ''
      last = groups.find(g => g.source === source)
      if (!last) {
        // whose card it was: the latest play of it, or a Super-Villain appearing (its First Appearance)
        const played = [...gs.log].reverse().find(x => x.n < e.n && (x.kind === 'play' || x.kind === 'attack') && x.card && baseId(x.card) === baseId(source))
        const fa = !played && !!dcCard(baseId(source)).superVillain
        last = { source, ...(played?.by ? { sourceBy: played.by } : {}), fa, cards: [] }
        groups.push(last)
      }
      last.cards.push({ n: e.n, card: e.card, by: e.by, ...(e.note ? { note: e.note } : {}), ...(e.from ? { from: e.from } : {}) })
    }
    if (groups.length) setQueue(q => [...q, ...groups])
  }, [gs])
  // a Super-Villain's reveal is read first (its First Appearance shows the hands after it)
  const [revealUp, setRevealUp] = useState(false)
  // top cards also wait for an attack's takeover and its motion, so the attack is seen first (Zilius Zox, the user
  // 2026-11-08); a hand shown comes before the choice it leads to, which is a takeover, so it doesn't wait for one
  const handsFirst = !!queue[0]?.cards.some(c => c.from === 'hand')
  const blockedNow = () => !!document.querySelector('[data-dc-reveal]') || (!handsFirst && (takeover.current || motionLeft() > 0))
  useLayoutEffect(() => {
    if (!queue.length) return
    const check = () => setRevealUp(blockedNow())
    check()
    const iv = window.setInterval(check, 150)
    return () => clearInterval(iv)
  }, [queue.length, handsFirst, takeover, motionLeft]) // eslint-disable-line react-hooks/exhaustive-deps
  const cur = queue[0]
  // the news waits while cards are shown: one screen at a time, each until OK
  const showing = !!cur
  useEffect(() => { onUp(showing); return () => onUp(false) }, [showing, onUp])
  // once a screen is up it stays until it's done: a motion or takeover starting under it used to hide it, show the news
  // sheet in the gap and bring it back with a new clock, flipping between the two (the user's playtest, 2026-11-10)
  const curKey = cur?.cards[0]?.n ?? -1
  const [upKey, setUpKey] = useState(-1)
  const up = !!cur && (upKey === curKey || (!revealUp && !behind && !blockedNow()))
  // (checked again here: the first render, before the poll has run, must not count as clear and stick)
  useEffect(() => { if (up && upKey !== curKey && !blockedNow()) setUpKey(curKey) }, [up, upKey, curKey]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!cur) return null
  // waiting to show: the news waits too (whenClear), so the top card comes before what it did to you
  if (!up) return <div data-dc-show-wait="" hidden />
  // your choice that follows (a hand shown, then you pick): the bar says so
  const pr = promptOf(gs, me)?.prompt
  const choice = cur.cards.some(c => c.from === 'hand') && pr && pr.kind !== 'defend'
    ? /discard/i.test(pr.text ?? '') ? 'CHOOSE YOUR DISCARD' : /destroy/i.test(pr.text ?? '') ? 'CHOOSE WHAT TO DESTROY' : 'YOUR CHOICE'
    : undefined
  return <ScreenFx key={'shown' + cur.cards[0].n}><ShownScreen source={cur.source} {...(cur.sourceBy ? { sourceBy: cur.sourceBy } : {})} firstAppearance={cur.fa} cards={cur.cards} me={me}
    nameOf={pid => gs.players[pid]?.name ?? ''} heroOf={pid => gs.players[pid]?.hero || undefined} {...(choice ? { choice } : {})} onDone={() => setQueue(q => q.slice(1))} /></ScreenFx>
}

/** What the table should hear about, over whatever screen is up: what was just done to your cards (a panel you dismiss) and
 *  what the last player took (a recap that goes by itself). Neither shows over a takeover or a choice, or cards being
 *  shown; the panel also waits, briefly, for the motion that did it (whenClear). Both start from now on loading, so a
 *  reload replays nothing. */
function TableNews({ gs, me, takeover, picks, blocks, motionLeft, hold }: { hold: boolean; blocks: React.MutableRefObject<{ attack: string; defense: string; by: string }[]>; gs: DcState; me: string; takeover: React.MutableRefObject<boolean>; picks: React.MutableRefObject<Map<string, number>>; motionLeft: () => number }) {
  const seen = useRef(gs.logCount)
  const lastTurn = useRef(lastN(gs, e => e.kind === 'turn'))
  const [items, setItems] = useState<HappenedItem[]>([])
  const [recap, setRecap] = useState<TurnRecapData | null>(null)
  // your own turn's news: small banners along the top, one at a time (the user, 2026-11-14)
  const [banners, setBanners] = useState<OwnBanner[]>([])
  const [clear, setClear] = useState(false)
  // attacks that hit you, kept until they've finished: one that did nothing to you says so
  // with how your cards stood before it: an attack that moved any of them (the top of your deck discarded, say) did
  // something to you, whatever the log says (the user: NOT A SCRATCH! showed on an attack that discarded a deck card)
  // (each from its own hit: the entry carries how your cards stood then, so two Attacks landing in one update are
  // judged apart; `base`, this phone's last look, is only for a hit written without it)
  const hits = useRef<{ n: number; base: number }[]>([])
  const localBlocks = useRef<string[]>([])
  const prevSig = useRef(zonesHash(gs, me))
  // what has been put up (or dismissed) already: nothing comes up twice. News by its log entry (`n:`), an Attack's
  // NOT A SCRATCH! by the Attack's own entry (`atk:`), however many ways it's found (a hit, a Defense, hitting twice).
  const shown = useRef(new Set<string>())
  const bannerAt = useRef(new Map<string, number>())
  useEffect(() => {
    const fresh = happenedTo(gs, me, seen.current, new Set(picks.current.keys()))
    // an answer's results land in one write: once the log has moved past it, its picks are spent
    for (const [c, at] of picks.current) if (gs.logCount > at) picks.current.delete(c)
    const own = ownBanners(ownTurnNews(gs, me, seen.current)).filter(b => !shown.current.has(b.key))
    for (const b of own) { shown.current.add(b.key); bannerAt.current.set(b.key, Date.now()) }
    if (own.length) setBanners(x => [...x, ...own])
    const arrived = new Set<number>()
    for (const e of gs.log) if (e.n > seen.current && e.kind === 'hit' && e.by === me) { hits.current.push({ n: e.n, base: prevSig.current }); arrived.add(e.n) }
    // a Defense of yours stopped an Attack: NOT A SCRATCH! (Round A 2), the Attack and the Defense
    // a Defense you've just played shows its NOT A SCRATCH! now; the log's own entry, later, is then skipped
    for (const b of blocks.current.splice(0)) {
      localBlocks.current.push(baseId(b.attack))
      fresh.push(scratchItem(gs, me, { attack: b.attack, defense: b.defense, ...(b.by ? { by: b.by } : {}), n: gs.logCount + 0.5 }))
    }
    for (const e of gs.log) {
      if (e.n <= seen.current || e.kind !== 'defend' || e.by !== me || !e.card || !e.to) continue
      const li = localBlocks.current.indexOf(baseId(e.to))
      if (li >= 0) { localBlocks.current.splice(li, 1); continue }
      const atk = [...gs.log].reverse().find(x => x.n < e.n && x.kind === 'attack' && x.card && baseId(x.card) === baseId(e.to!))
      fresh.push(scratchItem(gs, me, { attack: e.to, defense: e.card, ...(atk?.by ? { by: atk.by } : {}), ...(atk ? { atkN: atk.n } : {}), n: e.n }))
    }
    seen.current = gs.logCount
    prevSig.current = zonesHash(gs, me)
    hits.current = hits.current.filter(({ n, base }) => {
      if (!gs.log.some(e => e.n === n)) return false
      const what = untouchedBy(gs, me, n)
      // it only turned cards of yours over: that's its news (CARD SHOWN!, YOU REVEALED!), after the shown-cards screen
      // everyone gets (TableShown holds this one back while it's up), and never NOT A SCRATCH! as well (the same key)
      if (typeof what === 'object' && what.shown) fresh.push(shownItem(gs, me, what, n, unmovedBy(gs, me, n, base, arrived.has(n))))
      else if (typeof what === 'object' && unmovedBy(gs, me, n, base, arrived.has(n))) fresh.push(scratchItem(gs, me, { attack: what.card, ...(what.by ? { by: what.by } : {}), atkN: what.atkN, n }))
      // kept while it's still going; let go once it's done, whatever it did
      return what === 'going'
    })
    // the same Attack's screen, or the same news, never twice: not while it's up, and not after it's been dismissed
    const add = fresh.filter(x => {
      const key = x.scratch ? 'atk:' + (x.scratch.atkN ?? x.n) : x.atkN !== undefined ? 'atk:' + x.atkN : 'n:' + x.n
      if (shown.current.has(key)) return false
      shown.current.add(key)
      return true
    })
    if (add.length) setItems(x => [...x, ...add].sort((a, b) => a.n - b.n))
    const turnN = lastN(gs, e => e.kind === 'turn')
    if (turnN > lastTurn.current) {
      lastTurn.current = turnN
      const r = turnRecap(gs, me)
      setRecap(r)
    }
  }, [gs, me, picks, blocks])
  // Shown as soon as they can be (they waited for all the motion and a second more, so came late): never over a takeover
  // or cards being shown (a show panel); the recap, along the top, doesn't wait for the motion; the panel of what was
  // done to you waits for the motion that did it, at most NEWS_WAIT.
  const [panelClear, setPanelClear] = useState(false)
  const hasRecap = !!recap, hasItems = items.length > 0
  useEffect(() => whenClear(hasRecap, setClear, takeover, motionLeft, false), [hasRecap, takeover, motionLeft])
  // each new item waits again for the motion that brought it
  useEffect(() => { setPanelClear(false); return whenClear(hasItems, setPanelClear, takeover, motionLeft, true) }, [hasItems, items.length, takeover, motionLeft])
  // a banner waits as the panel does: for the motion that brought it, and never over a choice or a takeover
  const banner = banners[0]
  const bannerKey = banner?.key ?? ''
  const [bannerClear, setBannerClear] = useState(false)
  // ... and it keeps checking while it's up: a takeover or choice opening under it hides it at once (dropped: it was seen start, and what opened is the news now) and one older than BANNER_STALE_MS by the time it can show is dropped
  useEffect(() => {
    setBannerClear(false)
    if (!bannerKey) return
    let t0 = Date.now(), on = false
    const tick = () => {
      if (takeover.current || document.querySelector('[data-dc-show], [data-dc-show-wait], [data-dc-news], [data-dc-reveal]')) { t0 = Date.now(); if (on) { on = false; setBannerClear(false); setBanners(x => x.filter(y => y.key !== bannerKey)) } return }
      if (on) return
      const t = Date.now() - t0
      if (t >= BANNER_GAP && (motionLeft() <= 0 || t >= NEWS_WAIT)) {
        if (Date.now() - (bannerAt.current.get(bannerKey) ?? Date.now()) > BANNER_STALE_MS) { setBanners(x => x.filter(y => y.key !== bannerKey)); return }
        on = true; setBannerClear(true)
      }
    }
    tick()
    const iv = window.setInterval(tick, 80)
    return () => clearInterval(iv)
  }, [bannerKey, takeover, motionLeft])
  // what happened to you (final_A/dc-pass, Round A 1): the news sheet under the seats
  const mine = gs.players[me]
  // an Attack that didn't affect you comes first, on its own screen (Round A 2)
  const sc = items.find(x => x.scratch)
  // cards being shown come first, then this: never two screens at once
  if (hold) return null
  if (hasItems && sc) return panelClear ? <ScreenFx key="scratch"><NotAScratch item={sc} me={me} heroOf={pid => gs.players[pid]?.hero || undefined} onDone={() => setItems(x => x.filter(y => y !== sc))} /></ScreenFx> : null
  if (hasItems) return panelClear ? <ScreenFx key="news"><NewsSheet items={items} heroOf={pid => gs.players[pid]?.hero || undefined} onDone={() => setItems([])}
    counts={{ hand: mine?.hand.length ?? 0, deck: mine?.deck.length ?? 0, discard: mine?.discard.length ?? 0 }} /></ScreenFx> : null
  // your own turn's banner: after any full screen, one at a time, over the table (it blocks nothing)
  if (banner) return bannerClear ? <ScreenFx key={banner.key} enter={false} fade><OwnNewsBanner banner={banner} onDone={() => setBanners(x => x.filter(y => y.key !== banner.key))} /></ScreenFx> : null
  return recap && clear ? <ScreenFx key={'recap' + recap.pid + lastTurn.current} fade><TurnRecap recap={recap} hero={gs.players[recap.pid]?.hero || undefined} onDone={() => setRecap(null)} /></ScreenFx> : null
}

/** Sets `set` once the news can show: nothing taking over the screen, no cards being shown (a show panel), and with
 *  `waitMotion` the motion done or NEWS_WAIT gone by. Checked now, then every 100 ms; returns the effect's cleanup. */
function whenClear(on: boolean, set: (v: boolean) => void, takeover: React.MutableRefObject<boolean>, motionLeft: () => number, waitMotion: boolean) {
  if (!on) { set(false); return }
  let t0 = Date.now()
  // a takeover closing lets what it held back start (cards shown after Parallax appears): a moment for it to begin
  const ready = () => {
    if (takeover.current) { t0 = Date.now(); return false }
    const t = Date.now() - t0
    return t >= AFTER_TAKEOVER && !document.querySelector('[data-dc-show], [data-dc-show-wait]') && (!waitMotion || motionLeft() <= 0 || t >= NEWS_WAIT)
  }
  if (ready()) { set(true); return }
  const iv = window.setInterval(() => { if (ready()) { set(true); clearInterval(iv) } }, 100)
  return () => clearInterval(iv)
}

/** The screen itself; DcGameScreen wraps it in the motion layer (components/dc/motion). */
/** Memoised: it re-renders when the room (`game`) or its own state changes, not when a beat starts or ends. */
const DcGameBody = memo(function DcGameBody({ game, motion: motionApi, initialView = 'hand', hintFixed, whyFixed, zoomFixed, pickFixed, cmdsFixed, playAllOnly, spectator, takeover, picks, blocks, onLog, onCovered }: { game: GameHook; blocks: React.MutableRefObject<{ attack: string; defense: string; by: string }[]>; motion: DcMotionApi; initialView?: 'hand' | 'rack'
  hintFixed?: HintState
  whyFixed?: { row: number; lines: WhyLines }
  /** the lab: a card read in full from the start (and its rulings up) */
  zoomFixed?: DcLabZoom
  /** the lab: the commanders' sheet open from the start */
  cmdsFixed?: boolean
  /** the lab: Play several picking, or playing, from the start */
  pickFixed?: DcLabPickPlay
  /** the tutorial: the button plays every card that needs no answer, as PLAY ALL did (its steps say "Tap PLAY ALL") */
  playAllOnly?: boolean
  /** a watcher (see DcGameScreen): nothing is written, no personal sounds */
  spectator?: boolean
  /** a sheet covers the game (the menu, your hero, piles, a player): table talk's layer hides under it */
  onCovered?: (covered: boolean) => void
  takeover: React.MutableRefObject<boolean>; picks: React.MutableRefObject<Map<string, number>>; onLog: (open: boolean) => void }) {
  const { dcGameState: gs, myPlayerId: me, dcAmHost: hostSeat, updateRoomPaths, leaveGame } = game
  // a watcher is never the host: no bots, no settling, no passing for the away
  const dcAmHost = hostSeat && !spectator
  // a watcher's taps start no flight that waits for a move that will never be made
  const motion = useMemo(() => (spectator ? { ...motionApi, keepFrom: () => {} } : motionApi), [motionApi, spectator])
  const isAway = useIsAway()
  const pvDraft = usePassiveDraft()
  const gsRef = useRef(gs)
  gsRef.current = gs

  const [view, setView] = useState<'hand' | 'rack'>(initialView)
  const viewRef = useRef(view)
  viewRef.current = view
  const [zoom, setZoom] = useState<DcZoom | null>(zoomFixed ?? null)
  // the card lookup: the rulings sheet is up over this very zoom (a new zoom, even of the same card, opens without it)
  const [rulingsZoom, setRulingsZoom] = useState<DcZoom | null>(zoomFixed?.rulings ? zoomFixed : null)
  const longZoom = (z: DcZoom) => { setZoom(z); setRulingsZoom(z) }
  // a pill in the TAP or ON bar (or War of Light's commander) tapped: its note is open (Round B 16p, W4a)
  const [pillSel, setPillSel] = useState<{ kind: 'tap' | 'on' | 'cmd'; key: string } | null>(null)
  const [sheet, setSheet] = useState<{ kind: 'piles'; tab: string } | { kind: 'player'; pid: string } | { kind: 'zone'; tab: string } | { kind: 'cmds' } | null>(cmdsFixed ? { kind: 'cmds' } : null)
  // Blackest Night: the discard pile opened over the hand (3b), and Rise's pay step (3c)
  const [pileOpen, setPileOpen] = useState(false)
  // Round B 15b: the list of your Haunts, from the Crypt's badge
  const [hauntsOpen, setHauntsOpen] = useState(false)
  const [risePay, setRisePay] = useState<{ inst: string; sel: string | null } | null>(null)
  // Surveil (4a): this question's cards back on top, in order, and those moved into the pile
  const [surv, setSurv] = useState<{ id: number; top: string[]; binned: string[] } | null>(null)
  const [selected, setSelected] = useState<string[]>([])
  const [choiceTab, setChoiceTab] = useState('')
  const [leaving, setLeaving] = useState(false)
  const [heroOpen, setHeroOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  /** a card opened in full from a choice (READ), over the choice */
  const [reading, setReading] = useState<string | null>(null)
  // a choice waiting for you, stepped out of to look at your hand, the rack or your cards (a pill brings you back)
  const [peek, setPeek] = useState(false)
  // your deck over a Dredge choice
  const [deckPeek, setDeckPeek] = useState(false)
  // the same for an attack's takeover with nothing to answer (on its way to you, or the hit to acknowledge): which one
  // ('i:' pending id, 'h:' hit entry), so the pill brings you back to it and a new attack still takes over
  const [lookAway, setLookAway] = useState('')
  // round 3 §1: cards that joined the rack (your Surges) while you were on your table; TO THE RACK's badge
  const [rackNew, setRackNew] = useState(0)
  // round 3 §3: watching, the sheet of everything the turn's player has played (opened from the ribbon)
  const [spellOpen, setSpellOpen] = useState(false)
  const [spellTab, setSpellTab] = useState<'cards' | 'log'>('cards')
  // what was on screen last commit, so a sheet or the spread coming back from reading a card doesn't open again
  const shownLast = useRef('')
  // table talk: its layer hides under a sheet; MUTE in a player's view and TABLE TALK in the menu
  const talkSettings = useTalkSettings()
  const [crowdShown, setCrowdShown] = useCrowdOn()
  useEffect(() => { onCovered?.(menuOpen || heroOpen || !!sheet) }, [menuOpen, heroOpen, sheet, onCovered])
  const muteRow = (pid: string) => talkSettings ? { on: talkSettings.prefs.muted.includes(pid), onToggle: () => talkSettings.toggleMute(pid) } : undefined
  useEffect(() => { setSpellOpen(false) }, [gs?.turn?.pid])
  // Hand ↔ rack: the page being left stays drawn underneath while the new one slides over it.
  const [under, setUnder] = useState<'hand' | 'rack' | null>(null)
  const underTimer = useRef<number>()
  useEffect(() => () => clearTimeout(underTimer.current), [])
  const turnPage = (to: 'hand' | 'rack') => {
    // what's playing on this page ends here: nothing of it comes over to the other
    motion.finish()
    if (to === 'rack') setRackNew(0)
    motion.page(to === 'rack' ? 1 : -1)
    setUnder(to === 'rack' ? 'hand' : 'rack')
    setView(to)
    clearTimeout(underTimer.current)
    underTimer.current = window.setTimeout(() => setUnder(null), ms(T.page) + 80)
  }
  // Justice League Dark: a choice, Seal mode or a Transform turns in over the screen you were on, and turns away after;
  // nothing simply replaces the screen. `screenNow` is what this render draws, among those; while rendering, the old
  // screen is still there to copy, for the turn (see "Which screen" below).
  const screenNow = useRef('other')
  screenNow.current = 'other'
  const lastScreen = useRef('other')
  const screenTurn = useRef<{ el: HTMLElement; how: 'enter' | 'wipe' | 'leave' | 'fade' } | null>(null)
  screenTurn.current = null
  useLayoutEffect(() => {
    lastScreen.current = screenNow.current
    if (screenTurn.current) motion.turnScreen(screenTurn.current.el, screenTurn.current.how)
  })
  // After every render of this screen (not only when the room changes): measure, compare, play the motion.
  useLayoutEffect(() => { motion.sync() })
  useEffect(() => { shownLast.current = (zoom ? 'zoom' : spellOpen ? 'spell' : sheet ? 'sheet:' + sheet.kind + ('pid' in sheet ? sheet.pid : '') : '') })
  type AttackProps = React.ComponentProps<typeof AttackView>
  const attackExit = useExit<AttackProps, 'blocked' | 'taken'>()
  const [busy, setBusy] = useState(false)
  // What this phone has already shown (log numbers), so a reload replays nothing old.
  const [seenReveal, setSeenReveal] = useState(() => (gs ? lastN(gs, e => e.kind === 'reveal' && !e.by) : 0))
  const [ackHit, setAckHit] = useState(() => (gs ? lastN(gs, e => e.kind === 'hit' && e.by === me) : 0))
  const [dealtSeen, setDealtSeen] = useState(() => !gs || gs.logCount > 1)
  const [turnBanner, setTurnBanner] = useState(0)
  const lastTurnSeen = useRef(gs ? lastN(gs, e => e.kind === 'turn' && e.by === me) : 0)
  // the attacks you've closed (their attack entries in the log): BLOCK or TAKE IT before it resolved. Its hit, when it
  // comes, has nothing more to show you. (A count of hits to skip came apart when the others' answers arrived out of
  // step, and the attack came up again.)
  const closedAttacks = useRef(new Set<number>())
  const attackN = (cardId: string, by: string) => gs ? lastN(gs, e => e.kind === 'attack' && e.card === cardId && e.by === by) : 0
  // how far your hand row is swiped (it's off screen while a card is read)
  const handScroll = useRef(0)
  const settling = useRef(0)
  const acting = useRef(false)
  const [, tick] = useState(0)

  const compact = viewH() < 740

  // Undo: the states before each of your undoable moves this turn, kept here (they're already in memory, so keeping
  // them costs nothing). The engine says whether a move can be taken back (undoable) and restores one (undoTo).
  const undoStack = useRef<DcState[]>([])
  useEffect(() => { if (gs?.turn?.pid !== me) undoStack.current = [] }, [gs?.turn?.pid, me])

  async function save(make: (st: DcState) => DcState | null, undoing = false) {
    // the one place a watcher is kept from writing: every move, answer, bot step and settle goes through here
    if (spectator) return
    const cur = gsRef.current
    if (!cur) return
    if (acting.current) { monitor.dropped(); return }
    const next = make(cur)
    if (!next) return
    monitor.tap()
    const stack = undoStack.current
    // War of Light's move grades: a move of yours is graded; an Undo takes back the marks of what it undid
    if (undoing) { if (stack.length) { forgetGradesAfter(cur, stack[stack.length - 1].logCount); forgetOddsAfter(cur, stack[stack.length - 1].turnCount ?? 0) } } else noteGradeMove(cur, next, me)
    if (undoing) stack.pop()
    else if (cur.turn?.pid === me && next.turn?.pid === me && !next.turn.ending && (!cur.pending || cur.pending.prompts[me])) {
      if (cur.pending) {
        // your answer to your own card's question: the history stands only if it's still all takeable back
        if (stack.length && !undoable(stack[stack.length - 1], next, me)) undoStack.current = []
      } else if (undoable(cur, next, me)) {
        stack.push(cur)
        if (stack.length > UNDO_MAX) stack.shift()
      } else undoStack.current = []
    } else if (next.turn?.pid !== me || next.turn.ending) undoStack.current = []
    const patch = dcPatch(cur, next)
    if (cur.undo) patch.undo = null   // a room from before undo moved to the phone: drop the copies it carried
    acting.current = true
    setBusy(true)
    const t0 = performance.now()
    // A write on a dead connection (the app was closed for a moment) can stay pending for good, which froze the bots:
    // let go of the screen after a while; the SDK still sends it once it reconnects.
    try { await Promise.race([updateRoomPaths(patch), new Promise<void>(r => setTimeout(r, 8000))]) } finally { acting.current = false; setBusy(false); monitor.write(performance.now() - t0) }
  }

  // Bots (the user, 2026-11-13): the host's phone plays their seats, one move or answer at a time, at a pace the table can
  // follow, so a reload carries on from wherever the room is. The bots' code loads only when a room has one. If a bot
  // ever has nothing legal it is passed like an away player, so a room never stands still.
  const botTick = useRef(0)
  // the bots' code failed to load (offline, or a deploy under an old build): try again shortly, never a thrown promise
  const [botRetry, setBotRetry] = useState(0)
  useEffect(() => {
    if (!gs || !dcAmHost || busy || gs.phase !== 'playing' || !gs.seatOrder.some(id => gs.players[id]?.bot)) return
    const asked = waitingOn(gs).some(id => gs.players[id]?.bot)
    const turnBot = !!gs.turn && !!gs.players[gs.turn.pid]?.bot && canAct(gs, gs.turn.pid)
    if (!asked && !turnBot) return
    let off = false
    // the Champion level (#483): its weights are fetched, and its move thought out, before its seat acts. Started now,
    // so the thinking runs during the pause. If they can't be had, Master moves for it and the next move asks again
    const champion = CHAMPION_SETS.includes(lobbySetOf(gs)) && gs.seatOrder.some(id => gs.players[id]?.bot === 'champion')
      ? import('../utils/dc/ml/champion').then(c => c.readyChampion(gs)).catch((e: unknown) => console.warn('champion not ready', e))
      : null
    const t = setTimeout(async () => {
      let drive: typeof import('../utils/dc/bots/drive')
      try {
        drive = await import('../utils/dc/bots/drive')
        await champion
      } catch {
        if (!off) setTimeout(() => setBotRetry(n => n + 1), 3000)
        return
      }
      const { botStep, botToAct } = drive
      if (off) return
      void save(s => {
        const who = botToAct(s)
        if (!who) return null
        const step = botStep(s, who.pid, botTick.current++)
        if (step) return step.wait ? null : step.next
        if (who.kind === 'turn') return passAway(s, who.pid, me)
        const n = answerForAway(s, who.pid)
        return n ? settleDc(n) ?? n : null
      })
    }, (asked ? 250 : 450) + (takeover.current ? 700 : 0))
    return () => { off = true; clearTimeout(t) }
    // save reads the latest state through gsRef
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gs, dcAmHost, busy, botRetry])

  // Back from a closed or locked phone: the timers may have been frozen or a write left hanging, so look again at once
  useEffect(() => {
    const back = () => { if (document.visibilityState === 'visible') { acting.current = false; setBusy(false); setBotRetry(n => n + 1) } }
    document.addEventListener('visibilitychange', back)
    window.addEventListener('focus', back)
    return () => { document.removeEventListener('visibilitychange', back); window.removeEventListener('focus', back) }
  }, [])

  // Vote kick: the host's phone answers a kicked player's prompts and passes their turns, as an away player's
  useEffect(() => {
    const out = gs?.kicked ?? []
    if (!gs || !dcAmHost || !out.length || busy) return
    const pid = waitingOn(gs).find(id => out.includes(id))
    if (pid) { void save(s => { const n = answerForAway(s, pid); return n ? settleDc(n) ?? n : null }); return }
    if (gs.turn && out.includes(gs.turn.pid) && !gs.turn.ending) void save(s => passAway(s, s.turn!.pid, me))
    // save reads the latest state through gsRef
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gs, dcAmHost, busy])
  // Every phone carries on once the last answer is in (whoever answered last may have been on another phone).
  useEffect(() => {
    const pend = gs?.pending
    if (spectator || !gs || !pend || settling.current === pend.id) return
    const next = settleDc(gs)
    if (!next) return
    settling.current = pend.id
    void updateRoomPaths(dcPatch(gs, next))
  }, [gs, updateRoomPaths, spectator])
  // An attack of the turn's, once it's answered: only the turn's phone carries it on (core.ts, "The attack track"), so it
  // never crosses a move of that player's. `busy`: a write of theirs was under way when the last answer came in.
  useEffect(() => {
    if (!gs?.bg?.pending || gs.pending || busy || trackSettler(gs, isAway) !== me) return
    if (settleDc(gs)) void save(s => settleDc(s))
    // save reads the latest state through gsRef
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gs, busy, me, isAway])

  // Events in the log: your turn beginning, your hit skipped after a prompt.
  useEffect(() => {
    if (!gs) return
    const myTurn = lastN(gs, e => e.kind === 'turn' && e.by === me)
    if (myTurn > lastTurnSeen.current) {
      lastTurnSeen.current = myTurn
      if (!spectator) dcCue('yourTurn')
      setView('hand'); setZoom(null); setSheet(null)
      handScroll.current = 0
      setTurnBanner(myTurn)
      const t = setTimeout(() => setTurnBanner(0), 1400)
      return () => clearTimeout(t)
    }
  }, [gs, me, spectator])
  // a hit of an attack you've closed: seen
  useEffect(() => {
    if (!gs) return
    const hit = [...gs.log].reverse().find(e => e.kind === 'hit' && e.by === me)
    if (!hit || hit.n <= ackHit || !hit.card) return
    const n = lastN(gs, e => e.kind === 'attack' && e.n < hit.n && e.card === hit.card)
    if (closedAttacks.current.has(n)) setAckHit(hit.n)
  }, [gs, me, ackHit])

  // Away players are never answered for: whatever they're asked waits for them to come back, unless they're voted out
  // (vote kick, the user 2026-11-08, in place of the host's Skip).

  // The prompt waiting for you, and a fresh selection whenever it changes. One you've answered isn't asked again: if
  // it's still open, your answer didn't reach the room (refused while another write of this phone was under way, or
  // lost), and it goes again by itself (below). The attack takeover came back after TAKE IT, as the others answered.
  const sent = useRef<{ id: number; a: DcAnswer; tries: number } | null>(null)
  const asked = gs ? promptOf(gs, me) : null
  const mine = asked && sent.current?.id !== asked.pending.id ? asked : null
  // Saltroad: the engine's trophy-or-weapon words say VP; the table says Legend
  const saltVp = (s: string, word = 'Legend') => s.replace(/\bVP\b/g, word)
  const prompt0: DcPrompt | undefined = mine?.prompt && gs?.wlPool === 'saltroad' && mine.pending.cont.card === '_wl' && mine.pending.cont.step === 'spoils'
    ? { ...mine.prompt, text: saltVp(mine.prompt.text), ...(mine.prompt.options ? { options: mine.prompt.options.map(o => ({ ...o, label: saltVp(o.label, 'LEGEND') })) } : {}) }
    : mine?.prompt
  // War of Light Balanced: how to play a Delve or Will card, each way with what it gives (PLAIN · +2 POWER)
  const prompt: DcPrompt | undefined = prompt0 && mine && gs && wlbOn(gs) && mine.pending.cont.card === '_wl' && mine.pending.cont.step === 'wlbMode' && prompt0.options
    ? { ...prompt0, options: wlbModeOptions(String(mine.pending.cont.data?.src ?? ''), prompt0.options) } : prompt0
  const promptKey = mine ? `${mine.pending.id}` : ''
  // War of Light: the trophy-or-weapon question for a Super-Villain you just beat
  const spoilsQ = !!gs?.wol && mine?.pending.cont.card === '_wl' && mine.pending.cont.step === 'spoils'
  // your answer: a card you picked yourself isn't news to you
  const answerMe = (a: DcAnswer) => {
    if (spectator) return Promise.resolve()
    a.cards.forEach(c => picks.current.set(c, gs?.logCount ?? 0))
    if (mine) sent.current = { id: mine.pending.id, a, tries: 0 }
    return save(s => answerDc(s, me, a))
  }
  useEffect(() => {
    const s = sent.current
    if (!s || !gs || busy) return
    const open = promptOf(gs, me)
    if (!open || open.pending.id !== s.id) return
    // three goes, then it's asked again
    if (s.tries >= 3) { sent.current = null; tick(x => x + 1); return }
    s.tries += 1
    void save(st => answerDc(st, me, s.a))
    // save reads the latest state through gsRef
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gs, busy, me])
  // a question for you: a chime, unless it came of your own move on your turn (a card you just played asking)
  const promptChimed = useRef(promptKey)
  useEffect(() => {
    setSelected([]); setChoiceTab(''); setPeek(false); setDeckPeek(false)
    if (!promptKey || promptChimed.current === promptKey) return
    promptChimed.current = promptKey
    const t = gsRef.current?.turn
    // an attack on you has its own sound (incoming, below), so a call is for what you're asked that isn't one
    const atk = gsRef.current ? attackOn(gsRef.current, me) : null
    const attacked = !!atk?.by && atk.pending.id === Number(promptKey)
    if (!(t?.pid === me && !t.ending) && !attacked && prompt?.kind !== 'defend' && !spectator) dcCue('call')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [promptKey, me])
  // the last Seal mode's prompt: a Seal from the Line-Up keeps you on the rack (design: the card flies into the pill on the
  // LINE-UP line)
  const sealModeKey = useRef('')
  // Justice League Dark: a choice that comes with your own play waits for the card to land and its Power to reach the
  // count, not for the last spark to fade (they finish under the choice as it turns in). Decided while rendering, not in an effect: the commit that brings the play must draw
  // the table, or its beats are planned on the choice's screen (the card arrives with no flight, a Surge for the rack
  // plays over your hand).
  const [holdPrompt, setHoldPrompt] = useState('')
  // Round A 9c: your Attack's answers, once everyone has answered: the band stays, all ✓, for a moment (the engine
  // carries on at the last answer, so the wait itself is gone)
  const lastAtk = useRef<{ card: string; name: string; rows: AnswerRow[] } | null>(null)
  const [answered, setAnswered] = useState<{ card: string; name: string; rows: AnswerRow[] } | null>(null)
  useEffect(() => {
    const was = lastAtk.current
    if (!was || !gs) return
    const still = [gs.bg?.pending, gs.pending].some(x => x && x.cont.by === me && Object.keys(x.prompts).length && !x.prompts[me])
    if (still) return
    lastAtk.current = null
    setAnswered({ ...was, rows: was.rows.map(r => (r.choosing ? { ...r, choosing: false, text: 'Answered.' } : r)) })
    const t = window.setTimeout(() => setAnswered(null), 2500)
    return () => clearTimeout(t)
  }, [gs, me])
  const [promptWas, setPromptWas] = useState(promptKey)
  if (promptKey !== promptWas) {
    setPromptWas(promptKey)
    // Seal mode just ended: the rack, decided here so that what follows (its draw) is measured on it, not on your hand
    if (promptWas && sealModeKey.current === promptWas && gs?.turn?.pid === me) setView('rack')
    // ... and Blackest Night's, after a Rise: the card comes back to the hand and is played before it asks (#269)
    const risen = !!(gs?.bn || gs?.wol) && gs.log.slice(-4).some(e => e.kind === 'replay' && e.by === me)
    // (trophy or weapon always waits: it asks about the defeat that is still playing)
    if (promptKey && (spoilsQ || ((gs?.set === 'jld' || risen) && promptWaitsForPlay(gs!.log, me)))) setHoldPrompt(promptKey)
  }
  useEffect(() => {
    if (!holdPrompt) return
    const key = holdPrompt
    let t = 0
    const after = (wait: number) => {
      t = window.setTimeout(() => {
        const left = motion.timeLeft() - ms(PROMPT_TAIL)
        if (left > 0) { after(left + 20); return }
        setHoldPrompt(h => (h === key ? '' : h))
      }, wait)
    }
    after(ms(T.play + 160))
    return () => clearTimeout(t)
    // the hold starting is what starts it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holdPrompt])
  // an attack on you sounds the same whether or not you hold a Defense, once per attack (the id is the pending question's)
  const alerted = useRef(new Set<number>())
  const alertAttack = (id: number) => {
    if (!id || alerted.current.has(id)) return
    alerted.current.add(id)
    if (spectator) return
    if (dcAuto('incoming', 'atk:' + id)) buzz('alert')
  }
  useEffect(() => { if (prompt?.kind === 'defend' && mine) alertAttack(mine.pending.id) },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [promptKey, prompt?.kind])
  // no Defense in hand: you still hear the attack as it's played, not when the others have finished deciding
  const incoming = gs ? attackOn(gs, me) : null
  const incomingId = incoming && incoming.by && !incoming.pending.prompts[me] ? incoming.pending.id : 0
  const [ackAttack, setAckAttack] = useState(0)
  // the "Confirmed · waiting for…" screen, stepped out of to look at the table (the pending question's id)
  const [confirmAway, setConfirmAway] = useState(0)
  useEffect(() => { alertAttack(incomingId) }, [incomingId])
  // the sound needs a tap first (sound.ts); this phone is watching the play (the final count sounds only for one that was)
  useEffect(() => { armSound(); markPlaying(gs?.roomCode ?? '') },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [])
  // the hero draft: each pick plays its hero's leitmotif (the heroes already picked at mount stay quiet); the draft opening
  // and the game's opening play only for a phone that stood in the lobby (a reload or a late open stays quiet)
  const heroesNow = gs ? gs.seatOrder.map(id => gs.players[id]?.hero ?? '').filter(Boolean) : []
  const heroesSeen = useRef(new Set(heroesNow))
  const drafting = !!gs && !gs.set && !gs.turn
  useEffect(() => {
    for (const h of heroesNow) if (!heroesSeen.current.has(h)) { heroesSeen.current.add(h); if (drafting && !spectator) dcAuto(heroCue(h), 'pick:' + h) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heroesNow.join(',')])
  const dealtShown = !!gs?.turn && (!!gs.players[me]?.hero || wlbOn(gs))
  const [dealtSeenFirst] = useState(() => !gs || gs.logCount > 1)
  useEffect(() => {
    const room = gs?.roomCode ?? ''
    if (spectator || !lobbySeen.has(room)) return
    if (drafting) dcAuto('draftOpen', 'draftOpen:' + room)
    else if (dealtShown && !dealtSeenFirst) dcAuto(gs?.draft ? 'heroesDealt' : 'gameStart:' + (gs?.wol ? 'wol' : gs?.set === 'jld' ? 'jld' : gs?.bn ? 'bn' : 'base'), 'start:' + room)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drafting, dealtShown])
  // your hero opened to read: its leitmotif
  useEffect(() => { if (heroOpen && !spectator && gs?.players[me]?.hero) dcCue(heroCue(gs.players[me].hero)) },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [heroOpen])
  const [soundOpen, setSoundOpen] = useState(false)

  // Play several (the user, 2026-12-03; it was Play All, #293, #302): PLAY SEVERAL puts the hand in pick mode, each card
  // tapped taking the next number (a numbered card tapped again comes out, the numbers after it closing up), and
  // CONFIRM plays them in that order. One card per move, so your hand stays and each card leaves it as it's played, the
  // next one starting PLAY_ALL_GAP after the last, beside its motion (overlapNext: neither cutting it short nor waiting
  // for it), so each +N POWER reaches the count as it lands. A card that asks something waits for the cards before it
  // to land, is played on its own, and the rest wait for your answer (canAct is false while a question is open). A
  // picked card that has left your hand (discarded, destroyed) is passed over; one that can't be played now stops it.
  const [picking, setPicking] = useState<string[] | null>(pickFixed && !pickFixed.run ? pickFixed.order : null)
  const [playingAll, setPlayingAll] = useState(!!pickFixed?.run)
  const playQueue = useRef<string[]>(pickFixed?.run ? [...pickFixed.order] : [])
  const playAllLast = useRef(0)
  useEffect(() => {
    if (!playingAll) { playQueue.current = []; return }
    const pid = me
    let t = 0
    // a timer of its own, reading the room through gsRef: waiting doesn't redraw the screen
    const step = () => {
      const st = gsRef.current
      const again = () => { t = window.setTimeout(step, PLAY_ALL_POLL) }
      if (!st || st.turn?.pid !== pid || st.turn.ending) { setPlayingAll(false); return }
      if (!canAct(st, pid) || acting.current) { again(); return }
      const hand = st.players[pid].hand
      while (playQueue.current.length && !hand.includes(playQueue.current[0])) playQueue.current.shift()
      const card = playQueue.current[0]
      if (!card || nextToPlay(st, pid, [card]) !== card) { setPlayingAll(false); return }
      if (Date.now() - playAllLast.current < PLAY_ALL_GAP) { again(); return }
      const after = playCard(st, pid, card)
      if (!after) { setPlayingAll(false); return }
      const asks = !canAct(after, pid)
      // its question waits for the cards before it to land, so it doesn't cover them
      if (asks && motion.timeLeft() > 0) { again(); return }
      playQueue.current.shift()
      playAllLast.current = Date.now()
      if (!asks) motion.overlapNext()
      void save(s => playCard(s, pid, card))
      again()
    }
    step()
    return () => clearTimeout(t)
    // save and motion read the latest state through refs; it starts and stops with the button
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playingAll, me])
  const turnPid = gs?.turn?.pid
  const turnSeen = useRef(turnPid)
  useEffect(() => {
    // a new turn: nothing picked, nothing playing (the lab's own pick, set before the first turn change, stays)
    if (turnSeen.current === turnPid) return
    turnSeen.current = turnPid
    setPlayingAll(false); setPicking(null)
  }, [turnPid])

  // War of Light's Champion hint (decision 484), when the room has them on. `picked` is what's picked so far in an open
  // question: Surveil keeps its own
  const hint = useChampionHints(gs, me, mine && surv && surv.id === mine.pending.id ? surv.binned : selected, playingAll, hintFixed)
  // the strip an attack was answered under, kept for the takeover's exit
  const defendHint = useRef<HintState | null>(null)

  // the win-chance bar (worked out with the hints or the grades on, for the review; shown with the hints only)
  const { bar: oddsBar } = useWinOdds(gs)
  const showOdds = !!gs && hintsOn(gs) && !!oddsBar
  const seats = useMemo(() => (gs ? seatsOf(gs, me, isAway).map(s => (showOdds && oddsBar![s.id] !== undefined ? { ...s, odds: oddsBar![s.id] } : s)) : []), [gs, me, isAway, showOdds, oddsBar])
  // "Why?" on a hint's choice: asked about the room as it is now, only while it is still the moment the hint was for
  const whyAsk = useCallback<WhyAsk>((advice, key, reply) => {
    const cur = gsRef.current
    if (!cur || momentKey(cur, me, []) !== key) { reply(null); return }
    const at = advice.rows.flatMap((r, i) => (r.move.kind === 'move' ? [{ i, m: r.move.move }] : []))
    if (!at.length) { reply(null); return }
    const st = redactFor(cur, me)
    import('../utils/dc/ml/hintsClient').then(({ askWhy }) => askWhy({ id: key, st, pid: me, moves: at.map(x => x.m) }, got => {
      if (!got) { reply(null); return }
      const lines: WhyLines = advice.rows.map(() => null)
      at.forEach((x, k) => { lines[x.i] = got[k] ?? null })
      reply(lines)
    })).catch(() => reply(null))
  }, [me])
  // War of Light, the passive draft (lab only): the banner under the strip, in place of the tile's chips; a tap reads him in full
  const pvInfo = pvDraft && gs?.wol ? passiveBanner(gs, me) : null
  const pvBar = pvInfo ? <PassiveBannerBar b={pvInfo} onOpen={() => { motion.finish(); setZoom({ inst: pvInfo.sv, from: 'superVillain' }) }} /> : undefined

  // ── Justice League Dark ──
  const [charPick, setCharPick] = useState<string | null>(null)
  // a Transform or Revert of yours this phone hasn't shown yet (the takeover waits for its button)
  const [seenTf, setSeenTf] = useState(() => (gs ? lastN(gs, e => (e.kind === 'transform' || e.kind === 'revert') && e.by === me) : 0))
  // a Revert that comes with your play (from your table) waits for the card to land too, as a choice does
  const tfN = gs?.set === 'jld' ? lastN(gs, e => (e.kind === 'transform' || e.kind === 'revert') && e.by === me) : 0
  const tfKey = tfN > seenTf ? 'tf:' + tfN : ''
  const [tfWas, setTfWas] = useState(tfKey)
  if (tfKey !== tfWas) {
    setTfWas(tfKey)
    // (played from a card read in full, the screen before was that card; answering a choice, there's nothing left to land)
    if (tfKey && gs && !/^(prompt|seal)/.test(lastScreen.current) && promptWaitsForPlay(gs.log, me)) setHoldPrompt(tfKey)
  }
  const tfHeld = !!tfKey && holdPrompt === tfKey
  const held = tfHeld || (!!promptKey && holdPrompt === promptKey)
  // the Sealed toast (yours), and others' Transforms, for 1.6 s
  const [toast, setToast] = useState<{ n: number; title: string; line: string } | null>(null)
  // a dashed gap where a card was just Sealed from your hand (README 06)
  const [sealGap, setSealGap] = useState(false)
  const sealGapTimer = useRef<number>()
  useEffect(() => () => clearTimeout(sealGapTimer.current), [])
  const closeToast = (n: number) => setToast(x => (x && x.n === n ? null : x))
  // a card just Transformed into your hand: it pops in with a glow (README §5, "on INTO YOUR HAND")
  const [glowKey, setGlowKey] = useState<string | undefined>()
  const glowTimer = useRef<number>()
  useEffect(() => () => clearTimeout(glowTimer.current), [])
  const seenToast = useRef(gs?.logCount ?? 0)
  useEffect(() => {
    if (!gs || gs.set !== 'jld') return
    const fresh = gs.log.filter(e => e.n > seenToast.current)
    seenToast.current = gs.logCount
    const seals = fresh.filter(e => e.kind === 'seal' && e.by === me)
    const others = fresh.filter(e => (e.kind === 'transform' || e.kind === 'revert') && e.by !== me)
    const surges = fresh.filter(e => e.kind === 'surge' && e.by === me)
    if (surges.length && view === 'hand') setRackNew(x => x + surges.length)
    if (fresh.some(e => e.kind === 'turn')) setRackNew(0)
    if (seals.some(e => e.from === 'hand')) {
      setSealGap(true)
      clearTimeout(sealGapTimer.current)
      sealGapTimer.current = window.setTimeout(() => setSealGap(false), ms(760) + 1600)
    }
    // on your own turn the flights say it; a banner as well only got in the way
    const mine = gs.turn?.pid === me
    let next: { title: string; line: string } | null = null
    if (seals.length && !mine) {
      const last = seals[seals.length - 1]
      const pile = gs.players[me]?.scorePile ?? []
      next = {
        title: seals.length > 1 ? `${seals.length} SEALED` : `SEALED · ${last.card ? cardOf(last.card).name.toUpperCase() : ''}`,
        line: `${fromWord(last.from)} · ${pile.length} in your score pile · ${vpOf(pile)} VP at the end`,
      }
    } else if (others.length) {
      const e = others[others.length - 1]
      next = { title: `${(gs.players[e.by]?.name ?? '').toUpperCase()} ${e.kind === 'transform' ? 'TRANSFORMED' : 'REVERTED'}`, line: logLine(gs, e) }
    }
    if (!next) return
    setToast({ n: gs.logCount, ...next })
    // view: read for the badge only; the effect runs on the room's change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gs, me])

  // Blackest Night (SPEC §5, Threshold on): when yours comes on, each Threshold tag in your hand turns gold, 60 apart,
  // once the gauge has flooded; `thFlash` holds while that plays
  const thOn = !!(gs?.bn || gs?.wol) && !!gs.turn && threshold(gs, me)
  const thWas = useRef(thOn)
  const [thFlash, setThFlash] = useState(false)
  useEffect(() => {
    const was = thWas.current
    thWas.current = thOn
    if (!thOn || was) return
    setThFlash(true)
    const id = window.setTimeout(() => setThFlash(false), 1600)
    return () => window.clearTimeout(id)
  }, [thOn])

  // ── Justice League Dark · 02 · Characters dealt: everyone keeps one before the first turn ──
  if (gs && gs.set === 'jld' && !gs.turn) {
    const pend = gs.pending
    const p = gs.players[me]
    if (!pend || pend.cont.card !== '_setup' || !p) return null
    const mine = pend.prompts[me]
    const kept = pend.answers[me]?.option
    const ids = p.dealt ?? mine?.options?.map(o => o.id) ?? []
    const choices: CharacterChoice[] = ids.map(id => {
      const lines = heroText(id).split('\n')
      const paid = lines.find(l => /^Discard [^:]+: /.test(l))
      return { id, name: heroName(id), text: lines.filter(l => l !== paid).join(' '), ...(paid ? { paid } : {}) }
    })
    const choosing = Object.keys(pend.prompts).filter(id => !pend.answers[id])
    const status = gs.seatOrder.filter(id => id !== me).map(id => {
      const name = gs.players[id]?.name ?? ''
      return pend.answers[id] ? `${name} has chosen` : isAway(id) ? `${name} is away · waiting for them` : `${name} is choosing`
    }).join(' · ')
    return (
      <CharactersView seats={seats} choices={choices} selected={kept ?? charPick} onSelect={setCharPick} status={status}
        waitingFor={kept || !mine ? choosing.map(id => gs.players[id]?.name ?? '') : undefined}
        onKeep={() => { if (charPick) void save(s => answerDc(s, me, { cards: [], option: charPick })) }} />
    )
  }
  // ── The hero draft (Blackest Night, or the base set with the draft on): one pick at a time; the first to pick plays last ──
  if (gs && !gs.set && !gs.turn) {
    const d = draftOf(gs)
    if (!d) return null
    const n = d.order.length
    const nth = (k: number) => ['1ST', '2ND', '3RD', '4TH', '5TH'][k - 1] ?? k + 'TH'
    const mine = gs.pending?.prompts[me]
    const myPick = !!mine && !gs.pending?.answers[me]
    const at = d.order.indexOf(me)
    const p0 = gs.players[me]
    const order = d.order.map((id, i) => ({ id, name: gs.players[id]?.name ?? '', picking: id === d.picking, you: id === me, plays: nth(n - i), last: i === n - 1,
      ...(gs.players[id]?.hero ? { hero: heroName(gs.players[id].hero), heroId: gs.players[id].hero } : {}) }))
    const takenBy: Record<string, string> = Object.fromEntries(gs.seatOrder.filter(id => gs.players[id].hero).map(id => [gs.players[id].hero, id === me ? 'You' : gs.players[id].name]))
    const pool = draftPool(gs)
    const heroes = pool.map(id => ({ id, name: heroName(id), text: heroText(id), ...(id.startsWith('bn') ? { bn: true } : {}), ...(id.startsWith('wl') ? { wl: true } : {}), ...(takenBy[id] ? { takenBy: takenBy[id] } : {}) }))
    const note = `${pool.length} heroes for ${n} players · one goes back in the box`
    const picker = d.picking ? (gs.players[d.picking]?.name ?? '') : ''
    const mineHero = p0?.hero ? heroName(p0.hero) : ''
    // the cover always shows a hero: the one tapped, else your own, else the first still on the rack
    const shownHero = charPick || p0?.hero || heroes.find(h => !h.takenBy)?.id || null
    // the Champion hints, on your pick: how often the set's champion wins with each hero at this table size (War of Light's
    // commanders, the base set's heroes; Blackest Night's heroes and Emerald Dawn's commanders were never measured and show none)
    const odds = myPick && hintsOn(gs) && gs.wlPool !== 'balanced' ? draftAdvice(n, pool.filter(id => !takenBy[id]), gs.wol ? 'wol' : 'base') : null
    return (
      <DraftView seats={seats} order={order} heroes={heroes} selected={shownHero} onSelect={setCharPick} myPick={myPick} note={note} odds={odds ?? undefined}
        youPlay={at < 0 ? undefined : nth(n - at)}
        waiting={d.picking && isAway(d.picking) ? `${picker} is away · waiting` : `${picker} is picking${mineHero ? ' · you have ' + mineHero : ''}`}
        onPick={() => { const h = charPick || shownHero; if (h && !takenBy[h]) { setCharPick(null); void save(s => answerDc(s, me, { cards: [], option: h })) } }} />
    )
  }
  if (!gs || !gs.turn) return null
  const t = gs.turn
  const p = gs.players[me]
  if (!p) return null
  takeover.current = false
  const myTurn = t.pid === me
  // your cards show what you played while your turn is in play; once it's ending (a Super-Villain's First Appearance
  // asking you to choose, Black Manta's discard your hand), your new hand, which you need to see to choose
  const playing = myTurn && !t.ending
  const can = canAct(gs, me)
  const jld = gs.set === 'jld'
  /** your own hand's tiles: Blackest Night's Threshold tags go gold while yours is on, and show your line when it isn't 7 */
  const thTagged = thFlash ? p.hand.filter(c => /Threshold —/.test(cardOf(c).text)) : []
  /** War of Light, Atrocitus on top: a Weakness in your hand says what playing it does, and who gets it */
  const plagueFoot = (inst: string) => {
    const to = wolPlagueTo(gs, me, inst)
    return to ? { foot: { text: `+${WL_RULES.plaguePower} → ${(gs.players[to]?.name ?? '').toUpperCase()}`, tone: 'passive' as const } } : {}
  }
  const myHandFace = (inst: string) => ((gs.bn || gs.wol) ? { ...faceOf(inst), threshold: { on: threshold(gs, me), line: gs.wol ? 7 : thresholdLine(gs, me),
    ...(thTagged.includes(inst) ? { flash: 600 + 60 * thTagged.indexOf(inst) } : {}) },
    // War of Light: Mill and Delirium met on your own hand during your turn (README_ROUND_W.md W2)
    ...(gs.wol && myTurn ? { wlMet: { mill: wolMillCount(gs), delirium: wolPileTypeList(gs, me).length + wolDeliriumLess(gs, me), tithe: wolTithe(gs, me) } } : {}),
    ...plagueFoot(inst) } : faceOf(inst))

  /** the card asking, as a prompt shows it: the Anti-Monitor at what he costs now, as on the rack */
  const askFace = (inst: string) => {
    const price = wolPassive(gs) === 'antiMonitor' && baseId(inst) === baseId(gs.superVillains[0] ?? '') ? superVillainCost(gs) : null
    return price === null ? faceOf(inst, false) : { ...faceOf(inst, false), cost: price }
  }

  // War of Light: Mill's chip on the table, only you, on your turn; gold when a Mill in your hand is met (W7). Saltroad
  // runs on the same engine but has no Mill: no chip
  const millOn = gs.wol && myTurn && gs.wlPool !== 'saltroad' && !wlbOn(gs)
  const millN = millOn ? wolMillCount(gs) : 0
  const millChip = millOn ? { n: millN, on: p.hand.some(c => { const m = /Mill (\d) —/.exec(cardOf(c).text); return !!m && millN >= Number(m[1]) }) } : null

  // War of Light, Atrocitus: the Weaknesses passed on this turn, each to whom (their place on the table says so)
  const passedNow = new Map(gs.wol ? gs.log.filter(e => e.n > lastN(gs, x => x.kind === 'turn') && e.kind === 'pass' && e.by === t.pid && e.card && e.to).map(e => [e.card!, gs.players[e.to!]?.name ?? '']) : [])

  // ── Pieces every view uses ──
  const played: TableCard[] = t.playedInsts.filter(inst => cardOf(inst).type !== 'location' && !cardOf(inst).ongoing
    // Justice League Dark: only what's still in play, borrowed, or left it by a Seal or a destroy (a dashed place);
    // a card that went back to the hand or a stack (a Weakness played to return it) isn't on the table
    && (!jld || t.played.includes(inst) || t.borrowed.some(b => b.inst === inst) || !!gs.players[t.pid]?.scorePile.includes(inst) || gs.destroyed.includes(inst))).map((inst, i) => ({
    key: inst + '@' + i, card: faceOf(inst),
    ...(jld && !t.played.includes(inst) && !t.borrowed.some(b => b.inst === inst) && (gs.players[t.pid]?.scorePile.includes(inst) || gs.destroyed.includes(inst)) ? { gone: true } : {}),
    // Blackest Night: a card that went to a Crypt from the table (risen, then destroyed; played from a Crypt and back)
    ...((gs.bn || gs.wol) && !t.played.includes(inst) && Object.values(gs.players).some(pl => pl.crypt?.includes(inst)) ? { gone: true, goneWord: 'Into the Crypt' } : {}),
    ...(!t.played.includes(inst) && passedNow.has(inst) ? { gone: true, passedTo: passedNow.get(inst) } : {}),
  }))
  // Justice League Dark's rack: the stacks row (also under Seal mode), and how far Surges have grown the Line-Up
  const rackStacks = () => ({
    sv: gs.superVillains[0] ? {
      card: gs.svFaceUp ? { ...faceOf(gs.superVillains[0]), cost: svShown(gs, gs.superVillains[0]), ...svWorth(gs, gs.superVillains[0]) } : undefined, faceDown: !gs.svFaceUp, cost: svShown(gs, gs.superVillains[0]),
      count: gs.superVillains.length, affordable: can && (superVillainCost(gs) ?? 99) <= t.power,
    } : null,
    ritual: gs.kicks.length ? { face: faceOf(gs.kicks[gs.kicks.length - 1]), count: gs.kicks.length, affordable: can && t.power >= 3 } : null,
    zone: gs.transformZone?.length ?? 0, power: t.power,
    onOpen: (what: 'superVillain' | 'kick' | 'zone') => {
      motion.finish()
      if (what === 'zone') return setSheet({ kind: 'zone', tab: 'zone' })
      if (what === 'kick') { const k = gs.kicks[gs.kicks.length - 1]; if (k) { motion.zoomFrom(A.kick); setZoom({ inst: k, from: 'kick' }) } }
      else { const sv = gs.superVillains[0]; if (sv && gs.svFaceUp) { motion.zoomFrom(A.superVillain); setZoom({ inst: sv, from: 'superVillain' }) } }
    },
  })
  const surgedCount = Math.max(0, gs.lineUp.filter(Boolean).length - 5)
  // this turn's Surges and Seals from the Line-Up, for the SURGED tag and the gap a Seal leaves (README 03, 06)
  const turnN = lastN(gs, e => e.kind === 'turn')
  const surgedNow = new Set(jld ? gs.log.filter(e => e.n > turnN && e.kind === 'surge' && e.card).map(e => e.card!) : [])
  const sealedSlots = new Set(jld ? gs.log.filter(e => e.n > turnN && e.kind === 'seal' && e.from === 'lineUp' && e.slot !== undefined).map(e => e.slot!) : [])
  const lineUp = (mine: boolean): LineUpProps => {
    const svCost = superVillainCost(gs)
    const top = gs.superVillains[0]
    const live = gs.lineUp.filter(Boolean)
    // War of Light: the two cards there longest go at the end of the turn (2026-11-10)
    const wlNextOut = gs.wol && !gs.wlAges ? (gs.wlOrder ?? []).filter(c => live.includes(c)).slice(0, WL_SWEEP) : []
    // Lantern Ages: the structure in the rows' place; a covered card opens to read
    const ages = agesViewOf(gs, mine, t.power, c => faceOf(c), slot => {
      const c = gs.wlPyr?.[slot]?.card
      if (c) { motion.finish(); setZoom({ inst: c, from: 'lineUp', index: slot }) }
    })
    const outNames = wlNextOut.map(c => cardOf(c).name)
    return {
      ...(ages ? { ages } : {}),
      ...(outNames.length ? { note: `At the end of this turn ${outNames.join(' and ')} ${outNames.length > 1 ? 'go' : 'goes'} to the bottom of the main deck` } : {}),
      slots: gs.lineUp.map((c, i) => {
        if ((gs.bn || gs.wol) && c) {
          // the price after discounts, on the card's cost box (Blackest Night: Lasso of Truth's)
          const price = priceOf(gs, { from: 'lineUp', inst: c }) ?? cardOf(c).cost
          // War of Light (W8): the oldest card is NEXT OUT; the cards the last refill brought in are NEW
          const tab = gs.wol && wlNextOut.includes(c) ? 'NEXT OUT' as const : undefined
          return { kind: 'card' as const, card: { ...faceOf(c), cost: price }, affordable: mine && price <= t.power, need: price - t.power, ...(tab ? { tab } : {}) }
        }
        if (c) return { kind: 'card' as const, card: surgedNow.has(c) ? { ...faceOf(c), surged: true } : faceOf(c), affordable: mine && cardOf(c).cost <= t.power, need: cardOf(c).cost - t.power }
        // the refill only tops the Line-Up up to five, so a Surged Line-Up may not fill this place
        const refills = gs.lineUp.slice(0, i).filter(x => !x).length < 5 - gs.lineUp.filter(Boolean).length
        const then = refills ? ' · refills at the end of the turn' : ''
        return { kind: 'gap' as const, ...(!gs.mainDeck.length ? { note: 'Main deck is empty · this slot stays empty' } : sealedSlots.has(i) ? { note: 'Sealed' + then } : jld ? { note: 'Bought' + then } : {}) }
      }),
      // War of Light: the Victory Point's price now (Emerald Dawn: 1 more for each bought this turn; Lex Luthor)
      kick: (vp => ({ count: gs.kicks.length, cost: vp, affordable: mine && t.power >= vp, need: vp - t.power }))(gs.wol ? priceOf(gs, { from: 'kick' }) ?? 3 : 3),
      superVillain: top ? {
        count: gs.superVillains.length, cost: svShown(gs, top), faceDown: !gs.svFaceUp,
        ...(gs.svFaceUp ? { card: { ...faceOf(top), cost: svShown(gs, top), ...svWorth(gs, top) } } : {}),
        ...(gs.wol ? { ...(wlbOn(gs) ? {} : { weaponVp: WL_RULES.weaponVp }), surcharge: wolSvExtra(gs, t.pid).n, chips: svChips(gs, !pvDraft) } : {}),
        affordable: mine && svCost !== null && svCost <= t.power, need: (svCost ?? 0) - t.power,
        // War of Light, the Anti-Monitor's Raid Boss: short of his price he can still be struck, so he isn't greyed
        ...(mine && gs.wol && gs.svFaceUp && dcAbilities(gs, me).some(a => a.key === 'pv:strike' && a.ready) ? { strike: true } : {}),
      } : null,
      weaknessCount: gs.weaknesses.length, mainDeckCount: gs.mainDeck.length,
      // Saltroad: Waterskins in the Kicks' place
      ...(gs.wol ? { kickCard: gs.wlPool === 'saltroad' ? { id: 'srWaterskin', name: 'Waterskin', text: '+2 Water', empty: 'No Waterskins left' } : { id: 'wlVp', name: '1 VP', text: 'Not in deck', empty: 'No VP left to buy' } } : {}),
      ...(jld ? {
        kickCard: { id: 'mysticRitual', name: 'Mystic Ritual', text: '+2 Power · Surge', empty: 'No Mystic Rituals left' },
        zone: { count: gs.transformZone?.length ?? 0, onOpen: () => setSheet({ kind: 'zone', tab: 'zone' }) },
      } : {}),
      onOpen: target => {
        motion.finish()
        if (target === 'kick') { const k = gs.kicks[gs.kicks.length - 1]; if (k) { motion.zoomFrom(A.kick); setZoom({ inst: k, from: 'kick' }) } }
        else if (target === 'superVillain') { const sv = gs.superVillains[0]; if (sv && gs.svFaceUp) { motion.zoomFrom(A.superVillain); setZoom({ inst: sv, from: 'superVillain' }) } }
        else { const c = gs.lineUp[target]; if (c) { motion.zoomFrom(A.lineUp(target)); setZoom({ inst: c, from: 'lineUp', index: target }) } }
      },
      // a press held: the same card in full, its rulings up (the card lookup)
      onLongOpen: target => {
        motion.finish()
        if (target === 'kick') { const k = gs.kicks[gs.kicks.length - 1]; if (k) { motion.zoomFrom(A.kick); longZoom({ inst: k, from: 'kick' }) } }
        else if (target === 'superVillain') { const sv = gs.superVillains[0]; if (sv && gs.svFaceUp) { motion.zoomFrom(A.superVillain); longZoom({ inst: sv, from: 'superVillain' }) } }
        else { const c = gs.lineUp[target]; if (c) { motion.zoomFrom(A.lineUp(target)); longZoom({ inst: c, from: 'lineUp', index: target }) } }
      },
      onBuy: target => {
        if (!can || busy) return
        motion.finish()
        // the bought card flies as a copy of itself, taken now (the slot is refilled by the time its beat plans)
        if (target === 'kick') { motion.keepFrom(A.kick, A.kick, true); void save(s => buyCard(s, me, { from: 'kick' })) }
        else if (target === 'superVillain') void save(s => buyCard(s, me, { from: 'superVillain' }))
        else { const c = gs.lineUp[target]; if (c) { motion.keepFrom(A.lineUp(target), A.lineUp(target), true); void save(s => buyCard(s, me, { from: 'lineUp', inst: c })) } }
      },
    }
  }
  // YOU opens the menu (room code, your cards, your hero, leave); another seat opens that player
  const onSeat = (id: string) => (id === me ? setMenuOpen(true) : setSheet({ kind: 'player', pid: id }))
  const locations = p.locations.map(l => faceOf(l))
  const openLocation = (id: string) => { const inst = p.locations.find(l => baseId(l) === id); if (inst) setZoom({ inst, from: 'look' }) }
  // Atrocitus: the cards under your hero, readable
  const underCards = p.underHero.map(c => ({ key: c, card: faceOf(c) }))
  const readUnder = (key: string) => setZoom({ inst: key, from: 'look' })
  // the attack takeovers waiting for you (S4, below): on its way to you, and a hit to acknowledge
  const incomingOpen = !!incomingId && incomingId !== ackAttack && !!incoming && !closedAttacks.current.has(attackN(incoming.cardId, incoming.by))
  const hitOpen = (() => {
    const hit = [...gs.log].reverse().find(e => e.kind === 'hit' && e.by === me)
    if (!hit || hit.n <= ackHit || !hit.card) return null
    const attack = [...gs.log].reverse().find(e => e.kind === 'attack' && e.n < hit.n && e.card === hit.card)
    return attack && !closedAttacks.current.has(attack.n) ? { hit, attack, card: hit.card } : null
  })()
  const lookingFrom = prompt?.kind === 'defend' ? null
    : incomingOpen && lookAway === 'i:' + incomingId ? incoming!.cardId
    : hitOpen && lookAway === 'h:' + hitOpen.hit.n ? hitOpen.card : null
  // Everyone is answering at once (a first appearance, an Attack) and you've answered: you wait here, on a screen that
  // says so and who for, rather than on the table; the news of it comes when the last one has answered
  const lockedIn = [gs.pending, gs.bg?.pending].find(q => q && q.cont.card !== '_setup' && q.prompts[me] && (q.answers[me] || sent.current?.id === q.id)
    && Object.keys(q.prompts).some(id => id !== me && !q.answers[id]))
  const confirmedEl = lockedIn && !prompt ? (() => {
    const a = lockedIn.answers[me] ?? (sent.current?.id === lockedIn.id ? sent.current.a : undefined)
    const pr = lockedIn.prompts[me]
    const what = pr?.kind === 'defend' ? (a?.cards.length ? 'Your Defense is played.' : 'You’ll take it.') : 'Your answer is in.'
    const names = Object.keys(lockedIn.prompts).filter(id => id !== me && !lockedIn.answers[id]).map(id => gs.players[id]?.name ?? '').filter(Boolean)
    return confirmAway === lockedIn.id
      ? <BackToCall name="Confirmed" line={'Waiting for ' + names.join(' and ')} onPress={() => setConfirmAway(0)} />
      : <ConfirmedView what={what} waiting={names} onLook={() => { setZoom(null); setSheet(null); setConfirmAway(lockedIn.id) }} />
  })() : null
  const banner = (
    <>
      {confirmedEl}
      {lookingFrom ? <BackToCall name={dcCard(lookingFrom).name} onPress={() => { setZoom(null); setSheet(null); setLookAway('') }} /> : null}
      {turnBanner && !jld ? <YourTurnBanner key={turnBanner} /> : null}
      {/* After BLOCK or TAKE IT the takeover plays its exit over the screen beneath (it was drawn alone, and the screen
          went blank under it as it drained) */}
      {attackExit.exiting ? (
        <HintSlot.Provider value={defendHint.current ? <ChampionHint state={defendHint.current} why={whyAsk} whyFixed={whyFixed} /> : null}>
          <AttackView {...attackExit.exiting.props} exit={attackExit.exiting.kind} blockedKey={attackExit.exiting.detail} />
        </HintSlot.Provider>
      ) : null}
      {peek && prompt ? <BackToCall name={faceOf(askingCardOf(prompt)).name} card={askingCardOf(prompt)}
        line={[faceOf(askingCardOf(prompt)).name, prompt.kind === 'choose' && prompt.verb ? prompt.verb.toLowerCase() + ' ' + prompt.max : '', prompt.kind === 'choose' ? selected.length + ' picked' : ''].filter(Boolean).join(' · ')}
        onPress={() => { setZoom(null); setSheet(null); setPeek(false) }} /> : null}
    </>
  )
  // Justice League Dark: your score pile, your abilities, what's in front of you (and Locations taken for the turn)
  const borrowedChips = (pid: string) => (t.pid === pid ? t.borrowed.filter(b => b.control) : []).map(b => ({
    card: faceOf(b.inst), note: b.owner ? `${gs.players[b.owner]?.name ?? ''}'s · till end of turn` : 'Line-Up · till end of turn',
  }))
  const lentChips = (pid: string) => t.borrowed.filter(b => b.control && b.owner === pid && t.pid !== pid).map(b => ({
    card: faceOf(b.inst), note: `Lent to ${gs.players[t.pid]?.name ?? ''} · till end of turn`,
  }))
  const openInPlay = (id: string) => {
    const inst = [...p.locations, ...t.borrowed.map(b => b.inst), ...gs.seatOrder.flatMap(x => gs.players[x].locations)].find(l => baseId(l) === id)
    if (inst) setZoom({ inst, from: 'look' })
  }
  const chipsOf = (withMedal: boolean) => (
    <LocationChips locations={locations} onOpen={openInPlay} label={['IN FRONT', 'OF YOU']} borrowed={myTurn ? borrowedChips(me) : lentChips(me)}
      before={<>
        {withMedal ? <ScoreMedal count={p.scorePile.length} onOpen={() => setSheet({ kind: 'piles', tab: 'score' })} /> : null}
        {myTurn ? dcAbilities(gs, me).map(a => <AbilityChip key={a.key} a={a} onUse={key => { motion.finish(); void save(s => activateDcAbility(s, me, key)) }} />) : null}
      </>} />
  )
  // (the base set, Blackest Night and War of Light show their buttons on the TAP and ON pill bars: barsOf)
  const myChips = jld ? chipsOf(false) : undefined
  const medalFill = (pid: string) => {
    const top = Math.max(0, ...gs.seatOrder.map(id => vpOf(gs.players[id].scorePile)))
    return top > 0 ? Math.max(0, vpOf(gs.players[pid].scorePile)) / top : 0
  }
  const myMedal = jld ? { count: p.scorePile.length, onOpen: () => setSheet({ kind: 'piles', tab: 'score' }), label: 'yours', fill: medalFill(me) } : undefined
  // Back from a card read in full: Justice League Dark's card shrinks back onto the tile it was opened from
  const closeZoom = () => {
    const from = !jld || !zoom ? null : zoom.from === 'hand' ? A.hand(zoom.inst) : zoom.from === 'lineUp' ? A.lineUp(zoom.index ?? gs.lineUp.indexOf(zoom.inst))
      : zoom.from === 'kick' ? A.kick : zoom.from === 'superVillain' ? A.superVillain : null
    if (from) motion.closeZoom(from)
    setZoom(null)
  }
  // The card lookup: the RULINGS pill at the top of the card read in full, off the card (the user, 2026-12-06); its sheet
  // is up while rulingsZoom is this zoom
  const rulesSet: DcRulesSet = gs.wlPool === 'saltroad' ? 'sr' : gs.wol ? 'wol' : jld ? 'jld' : gs.bn ? 'bn' : 'base'
  const zoomRulings = { set: rulesSet, open: !!zoom && rulingsZoom === zoom, onOpen: () => setRulingsZoom(zoom), onClose: () => setRulingsZoom(null) }
  // a card read over a choice (not a zoom) keeps its own sheet
  const readRulings = { set: rulesSet }
  const toastEl = toast ? <SealToast key={toast.n} title={toast.title} line={toast.line} onDone={() => closeToast(toast.n)} /> : null

  // The Champion hint rides on the bottom bar of the screens with something to decide, and rings its first choice there.
  // A screen that can have it is always wrapped, hint or not, so it is never remounted when one comes or goes
  const withHint = (kind: HintState['kind'], page: HintPage, el: React.ReactNode, show = true) => {
    const h = show && hint?.kind === kind ? hint : null
    return (
      <HintSlot.Provider value={h ? <ChampionHint state={h} why={whyAsk} whyFixed={whyFixed} /> : null}>
        {el}
        {h ? <HintRing state={h} page={page} /> : null}
      </HintSlot.Provider>
    )
  }
  const answering = (el: React.ReactNode, show = true, tab?: (inst: string) => string | undefined) => withHint('answer', { on: 'answer', ...(tab ? { tab } : {}) }, el, show)

  // ── 1c · Heroes dealt, once, at the start ──
  if (!dealtSeen && p.hero) {
    return (
      <HeroesDealtView hero={p.hero as HeroId} heroName={heroName(p.hero)} ability={heroText(p.hero)}
        {...(gs.draft ? { title: 'HEROES DRAFTED!', plays: playsNth(gs, me) } : {})}
        others={gs.seatOrder.filter(id => id !== me).map(id => `${gs.players[id].name.toUpperCase()} · ${heroName(gs.players[id].hero).toUpperCase()}`)}
        onGo={() => { fadeScene(0.5); setDealtSeen(true) }} />
    )
  }

  // ── S7 · A Super-Villain revealed (every phone) ──
  const reveal = [...gs.log].reverse().find(e => e.kind === 'reveal' && !e.by)
  if (reveal && reveal.n > seenReveal && reveal.card) {
    const sv = reveal.card
    const pend = gs.pending
    const chips = gs.seatOrder.map(id => {
      const pr = pend?.prompts[id]
      const a = pend?.answers[id]
      const status = pr && !a ? (id === me ? '▶ Your call' : isAway(id) ? 'Away · waiting' : '… Choosing')
        : a && pr?.kind === 'defend' && a.cards.length ? '✓ Blocked' : '✓ Done'
      return { name: gs.players[id].name, status, you: id === me }
    })
    takeover.current = true
    // data-dc-reveal: the shown screen (Round A 5) waits for it, so a First Appearance's hands come after its card
    return (
      <div data-dc-reveal="" style={{ display: 'contents' }}><ScreenFx enter={false}><RevealView card={faceOf(sv, false)} left={gs.superVillains.length} firstAppearance={attackText(baseId(sv), true)} chips={wlbOn(gs) ? [] : chips} compact={compact}
        reward={cardOf(sv).reward} unavoidable={!!cardOf(sv).unavoidable}
        track={jld ? (() => {
          const defeated = gs.seatOrder.reduce((n, id) => n + gs.players[id].scorePile.filter(c => cardOf(c).superVillain).length, 0)
          return { defeated, total: defeated + gs.superVillains.length }
        })() : undefined}
        action={prompt ? 'YOUR CALL' : 'OK'} onAction={() => { fadeScene(0.5); setSeenReveal(reveal.n) }} /></ScreenFx></div>
    )
  }

  // ── S4 · An attack: your Defense prompt, or (no Defense in hand) a hit to acknowledge ──
  // After BLOCK or TAKE IT the takeover stays drawn, with the props it had, for its exit (motion/useExit).
  if (prompt?.kind === 'defend' && !peek) {
    takeover.current = true
    const fa = prompt.by === ''
    const attackName = dcCard(prompt.cardId).name
    const attackProps: AttackProps = {
      compact, attackCard: faceOf(prompt.cardId, false), attackText: attackText(prompt.cardId, fa),
      caption: fa ? `${attackName} attacks every player.` : `${playerLabel(gs, prompt.by)} played ${attackName} on you.`,
      defenses: prompt.cards.map(c => ({ key: c, card: faceOf(c), line: defenseLine(c, attackName) })),
      others: othersLine(gs, me, isAway), takeIt: takeItLine(prompt.cardId, fa, gs), onTake: () => {},
    }
    defendHint.current = hint?.kind === 'answer' ? hint : null
    return answering(
      <AttackView {...attackProps} onLook={() => { setZoom(null); setPeek(true) }}
        onBlock={key => { blocks.current.push({ attack: prompt.cardId, defense: key, by: prompt.by }); closedAttacks.current.add(attackN(prompt.cardId, prompt.by)); attackExit.start(attackProps, 'blocked', EXIT.blocked, key); void answerMe({ cards: [key] }) }}
        onTake={() => { closedAttacks.current.add(attackN(prompt.cardId, prompt.by)); attackExit.start(attackProps, 'taken', EXIT.taken); void answerMe({ cards: [] }) }} />,
    )
  }
  // No Defense, and the others are still deciding: it's on its way to you too, so you see it with them, now
  if (incomingOpen && incoming && lookAway !== 'i:' + incomingId) {
    takeover.current = true
    const name = dcCard(incoming.cardId).name
    const props: AttackProps = {
      compact, attackCard: faceOf(incoming.cardId, false), attackText: attackText(incoming.cardId, false),
      caption: `${playerLabel(gs, incoming.by)} played ${name} on you.`, defenses: [], others: othersLine(gs, me, isAway),
      takeIt: takeItLine(incoming.cardId, false, gs), onTake: () => {},
    }
    defendHint.current = null
    return answering(<AttackView {...props} onLook={() => { setZoom(null); setLookAway('i:' + incomingId) }}
      onTake={() => { closedAttacks.current.add(attackN(incoming.cardId, incoming.by)); attackExit.start(props, 'taken', EXIT.taken); setAckAttack(incomingId) }} />, false)
  }
  if (hitOpen && lookAway !== 'h:' + hitOpen.hit.n) {
    const { hit, attack, card } = hitOpen
    const hitProps: AttackProps = {
      compact, attackCard: faceOf(card, false), attackText: attackText(card, false),
      caption: `${playerLabel(gs, attack.by)} played ${dcCard(card).name} on you.`, defenses: [], others: othersLine(gs, me, isAway),
      takeIt: takeItLine(card, false, gs), onTake: () => {},
    }
    takeover.current = true
    defendHint.current = null
    return answering(<AttackView {...hitProps} onLook={() => { setZoom(null); setLookAway('h:' + hit.n) }} onTake={() => { attackExit.start(hitProps, 'taken', EXIT.taken); setAckHit(hit.n) }} />, false)
  }

  // ── Which screen, and how you get to it (Justice League Dark): read while rendering, as the old screen is still drawn.
  // The earlier takeovers (a reveal, an attack) have entrances of their own, and return before this.
  const sealMode = !!prompt && prompt.kind === 'choose' && prompt.verb === 'SEAL' && !!prompt.cards.length && prompt.cards.every(c => gs.lineUp.includes(c))
  {
    const k = tfKey && !tfHeld ? tfKey : prompt && !peek && !held ? (sealMode ? 'seal' : 'prompt:' + promptKey) : menuOpen || heroOpen || zoom || sheet ? 'other' : myTurn && !t.ending ? 'table' : 'watch'
    screenNow.current = k
    const was = lastScreen.current
    const plain = k === 'table' || k === 'watch'
    if (k !== was && k !== 'other' && (was !== 'other' || !plain)) {
      const how = k.startsWith('tf:') ? 'wipe' as const
        // END TURN: the watching screen slides in over the rack
        : k.startsWith('prompt:') || (k === 'seal' && (was !== 'table' || view === 'hand')) || (k === 'watch' && was === 'table') ? 'enter' as const
        : plain && was.startsWith('prompt:') ? 'leave' as const
        : plain && was.startsWith('tf:') ? 'fade' as const : null
      const el = how && motion.takeScreen()
      if (how && el) screenTurn.current = { el, how }
    }
  }

  // ── Justice League Dark · 05 · Transforming / Reverting: your card, on your phone, until you press on ──
  const tfEntry = jld ? [...gs.log].reverse().find(e => (e.kind === 'transform' || e.kind === 'revert') && e.by === me) : undefined
  if (tfEntry && tfEntry.n > seenTf && tfEntry.card && !tfHeld) {
    const from = faceOf(tfEntry.card, false)
    const to = tfEntry.to ? faceOf(tfEntry.to, false) : null
    takeover.current = true
    const toHand = !!tfEntry.to && p.hand.some(c => baseId(c) === tfEntry.to)
    const tf = tfEntry.kind === 'transform'
    const where = !to ? '' : to.character ? 'in front of you for the rest of the game' : toHand ? 'into your hand' : 'into your discard pile'
    const captions = tf
      ? [`${from.name} → Sealed in your score pile`, to ? `${to.name} → ${fromWord(tfEntry.from).toLowerCase()}, ${where}` : 'None left to gain: you gain nothing.']
      : [`${from.name} → ${baseId(tfEntry.card) === 'darkRaven' ? 'back to the Transformation Zone' : 'Sealed in your score pile'}`, to ? `${to.name} → out of your score pile, into your discard pile` : 'It wasn’t in your score pile: nothing comes back.']
    return <TransformView sealed={p.scorePile.length} kind={tf ? 'transform' : 'revert'} from={from} to={to} captions={captions} action={toHand ? 'INTO YOUR HAND ✓' : 'OK ✓'} onDone={() => {
      fadeScene(0.5)
      setSeenTf(tfEntry.n)
      const got = toHand ? p.hand.find(c => baseId(c) === tfEntry.to) : undefined
      if (got) { setGlowKey(got); clearTimeout(glowTimer.current); glowTimer.current = window.setTimeout(() => setGlowKey(undefined), 1400) }
    }} />
  }

  // ── Justice League Dark · Seal mode (README 06): Sealing from the Line-Up is picked on the rack's rows ──
  if (jld && prompt && !peek && !held && sealMode && prompt.kind === 'choose') {
    takeover.current = true
    sealModeKey.current = promptKey
    const eligible = prompt.cards.map(c => gs.lineUp.indexOf(c))
    const picks = selected.filter(c => prompt.cards.includes(c))
    const n = picks.length
    const valid = n >= prompt.min && n <= prompt.max
    const source = faceOf(askingCardOf(prompt)).name.toUpperCase()
    const toggle = (slot: number) => {
      motion.finish()
      const c = gs.lineUp[slot]
      setSelected(sel => sel.includes(c) ? sel.filter(x => x !== c) : prompt.max === 1 ? [c] : sel.length >= prompt.max ? sel : [...sel, c])
    }
    // the rack is drawn first, on its own (not with the answer: the beat would be measured from the card read in full,
    // and the big card would fly), then the small tiles are kept as they're drawn and the answer is written
    const sealNow = (cards: string[]) => {
      motion.finish()
      flushSync(() => { setZoom(null); if (myTurn) setView('rack') })
      cards.forEach((c, i) => { const a = A.lineUp(gs.lineUp.indexOf(c)); motion.keepFrom(a, a, true, i > 0) })
      void answerMe({ cards })
    }
    const sealBar = (
      <>
        <div style={{ flex: '1 1 0', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10.5, letterSpacing: '.06em', color: color.mutedOnInk, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{source} · SEAL {prompt.min === prompt.max ? prompt.max : 'UP TO ' + prompt.max}</div>
          <div style={{ fontFamily: font.display, fontSize: 19, letterSpacing: '.04em', color: color.card, whiteSpace: 'nowrap' }}>{n} / {prompt.max}{viewW() < 375 ? '' : ' PICKED'}</div>
        </div>
        <SecondaryButton tight onPress={() => { setZoom(null); setPeek(true) }}>Look</SecondaryButton>
        {prompt.min === 0 ? <SecondaryButton tight onPress={() => { setZoom(null); void answerMe({ cards: [] }) }}>Skip</SecondaryButton> : null}
        {valid && n > 0 ? <PrimaryButton onPress={() => sealNow(picks)}>SEAL{viewW() < 375 ? '' : ' ' + (n === 1 ? cardOf(picks[0]).name.toUpperCase() : n)}</PrimaryButton>
          : <WaitingButton>{viewW() < 375 ? 'PICK' : 'PICK A ROW'}</WaitingButton>}
      </>
    )
    // a row tapped is read in full first, as when buying: SEAL IT from there (or pick it, when you may Seal several)
    if (zoom && zoom.from === 'lineUp' && gs.lineUp.includes(zoom.inst)) {
      const c = zoom.inst
      const slot = gs.lineUp.indexOf(c)
      const can = prompt.cards.includes(c)
      const on = picks.includes(c)
      const action = !can ? null
        : prompt.max === 1 ? { label: 'SEAL IT', onPress: () => sealNow([c]) }
        : { label: on ? 'UNPICK' : picks.length >= prompt.max ? `${prompt.max} PICKED ALREADY` : 'PICK TO SEAL', onPress: () => { if (on || picks.length < prompt.max) toggle(slot); setZoom(null) } }
      return (
        <CardView card={faceOf(c, false)} where={`LINE-UP · ${slot + 1} OF ${gs.lineUp.length} · ${source} SEALS`} power={t.power} onBack={closeZoom} action={action}
          rulings={zoomRulings} footer={(can ? undefined : <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 13, lineHeight: 1.25, color: color.muted }}>{source[0] + source.slice(1).toLowerCase()} can’t Seal this one.</div>)} />
      )
    }
    return (
      <div data-dc="page" style={{ position: 'relative' }}>
        <RackView seats={seats} onSeat={onSeat} handCount={p.hand.length} power={t.power} onHand={() => {}} toast={toastEl} passive={pvBar}
          lineUp={{ ...lineUp(false), seal: { eligible, picked: picks.map(c => gs.lineUp.indexOf(c)), onToggle: toggle } }} bought={[]} frozen={false} banner={banner}
          onHero={() => setHeroOpen(true)} onEndTurn={() => {}} sealBar={sealBar}
          stacks={rackStacks()} surged={surgedCount} medal={myMedal} />
      </div>
    )
  }

  // Backing out of your own card's question (the user's ask): undo to before the card was played, while that's still
  // all takeable back (nothing drawn or looked at: core.ts, undoable). Surveil looks at the deck, so never there.
  const undoAsk = (() => {
    const before = undoStack.current[undoStack.current.length - 1]
    return before && !busy && gs.turn?.pid === me && prompt ? () => { setPlayingAll(false); setSelected([]); setReading(null); void save(s => undoTo(before, s, me), true) } : undefined
  })()

  // ── S5 · Surveil (Blackest Night, frames 4a, 4b): one screen for both of the engine's questions ──
  const survQ = mine && mine.pending.cont.card === '_bn' && mine.pending.cont.step === 'surveil' ? mine.pending : null
  if (prompt && survQ && !peek && !held) {
    takeover.current = true
    const st0 = surv && surv.id === survQ.id ? surv : { id: survQ.id, top: [...prompt.cards], binned: [] as string[] }
    const src = (survQ.cont.data?.src as string) ?? askingCardOf(prompt)
    const payers = [...(['bnGanthet', 'bnScar'].includes(baseId(src)) ? [cardOf(src).name] : []), ...(gs.players[me]?.hero === 'bnAtom' && gs.turn?.pid === me ? ['The Atom'] : [])]
    const move = (k: string) => setSurv(st0.top.includes(k) ? { ...st0, top: st0.top.filter(x => x !== k), binned: [...st0.binned, k] } : { ...st0, binned: st0.binned.filter(x => x !== k), top: [...st0.top, k] })
    const swap = (i: number, j: number) => { const top = [...st0.top]; [top[i], top[j]] = [top[j], top[i]]; setSurv({ ...st0, top }) }
    const readInst = reading === 'source' ? src : reading && prompt.cards.includes(reading) ? reading : null
    return (
      <>
      {readInst ? (
        <div style={{ position: 'fixed', inset: 0, zIndex: 48 }}>
          <CardView card={faceOf(readInst, false)} power={t?.power ?? 0} onBack={() => setReading(null)} where={reading === 'source' ? 'THE CARD ASKING' : 'THE TOP OF YOUR DECK'} rulings={readRulings} />
        </div>
      ) : null}
      {answering(<SurveilView key={survQ.id} {...(gs.wol ? { noGauge: true } : {})} source={faceOf(src, false)} n={prompt.cards.length} cards={prompt.cards.map(c => ({ key: c, card: faceOf(c) }))} top={st0.top} binned={st0.binned}
        pile={p.discard.length} line={thresholdLine(gs, me)} per={payers.length} payLabel={payers.join(' + ').toUpperCase() || undefined}
        onMove={move} onSwap={swap} onRead={setReading} onLook={() => { setReading(null); setPeek(true) }}
        onDone={() => {
          const order = st0.top, out = st0.binned
          setSurv(null)
          // the pile's question, then (when two or more go back) the order's, in one write
          void save(s => {
            const a = answerDc(s, me, { cards: out })
            if (!a) return null
            const q = a.pending?.prompts[me]
            return q && !a.pending?.answers[me] && a.pending?.cont.card === '_bn' && a.pending.cont.step === 'surveilled' ? answerDc(a, me, { cards: order }) ?? a : a
          })
        }} />)}
      </>
    )
  }

  // ── S5 · Choosing from Crypts (Blackest Night, frames 5a, 5b): Kid Eternity, Book of the Black, Nekron; Resurrection
  // (#276) plays a Rise card from your own Crypt, so it shows yours alone ──
  // War of Light's Resurrect (#310) asks in the same yard: every Crypt, the cards it may take, or none
  const wlRes = !!gs.wol && !!mine && mine.pending.cont.card === '_wl' && mine.pending.cont.step === 'resurrected'
  const cryptQ = mine && (wlRes || (['bnKidEternity', 'bnBookOfTheBlack', 'bnNekron', 'bnResurrection'].includes(mine.pending.cont.card) && mine.pending.cont.step === 'play2')) ? mine.pending : null
  if (prompt && cryptQ && !peek && !held) {
    takeover.current = true
    const kid = cryptQ.cont.card === 'bnKidEternity'
    const res = cryptQ.cont.card === 'bnResurrection'
    const src = askingCardOf(prompt)
    // yours first, then round the table
    const order = res ? [me] : [me, ...gs.seatOrder.filter(id => id !== me)]
    const stones = order.map(id => ({ id, name: gs.players[id]?.name ?? '', you: id === me, cards: (gs.players[id]?.crypt ?? []).map(c => ({ key: c, card: faceOf(c) })) }))
    const toggle = (key: string) => setSelected(s => (s.includes(key) ? s.filter(k => k !== key) : prompt.max === 1 ? [key] : s.length >= prompt.max ? s : [...s, key]))
    // READ: the card asking, or a card in any Crypt, in full; Back returns to the yard with your pick kept
    const readStone = reading && reading !== 'source' ? stones.find(st => st.cards.some(c => c.key === reading)) : undefined
    // the card read lies over the yard, which stays mounted: replacing it dealt every Crypt again on Back
    const where = reading === 'source' ? 'THE CARD ASKING' : readStone ? (readStone.you ? 'YOUR CRYPT' : readStone.name.toUpperCase() + '’S CRYPT') : ''
    const reader = reading === 'source' || readStone
      ? <div style={{ position: 'fixed', inset: 0, zIndex: 48 }}><CardView card={faceOf(reading === 'source' ? src : reading!, false)} power={t?.power ?? 0} onBack={() => setReading(null)} where={where} rulings={readRulings} /></div>
      : null
    return <>{answering(
      // keyed by the question: its `leaving` (set by RESURRECT / PLAY) must not carry into a second Crypt question that
      // arrives in the same write (Resurrect twice): the button did nothing and a tapped card sank away (#348)
      <CryptPickerView key={cryptQ.id} onReadCard={setReading} onLook={() => { setReading(null); setPeek(true) }} onUndo={undoAsk} source={faceOf(src, false)} max={prompt.max} stones={stones} can={key => prompt.cards.includes(key)}
        rule={wlRes ? (/Resurrect \d+/.exec(prompt.text ?? '')?.[0] ?? 'Resurrect') + ' · a foe’s card goes back at the end of the turn' : kid ? 'Heroes only' : res ? 'Rise cards only' : 'Not a Location'}
        why={wlRes ? 'CAN’T' : kid ? 'NOT A HERO' : res ? 'NO RISE' : 'LOCATION'}
        waiting={wlRes ? 'TAKE NOTHING' : kid ? 'Pick a Hero to play' : res ? 'Pick a Rise card to play' : 'Pick a card to play'}
        {...(wlRes ? { verb: 'RESURRECT', onSkip: () => void answerMe({ cards: [] }) } : {})}
        selected={selected} onToggle={toggle} onRead={() => setReading('source')} onPlay={() => void answerMe({ cards: selected })} />,
    )}{reader}</>
  }

  // ── S5 · A choice a card asks for ──
  if (prompt && !peek && !held) {
    takeover.current = true
    const act = actOf(prompt)
    // an option about cards (a Transform, a look at a deck) shows them; a choice offers its cards
    // trophy or weapon: the card without its "Beaten:" line, which the question under it says in full
    const cards: ChoiceCard[] = (prompt.kind === 'option' ? prompt.show ?? [] : prompt.cards).map(c => {
      const face = faceOf(c, prompt.kind !== 'option')
      return spoilsQ ? { key: c, card: { ...face, text: face.text.replace(/\n?Beaten: .*$/m, '') }, pile: 'Beaten' } : { key: c, card: face, pile: pileOf(gs, me, c) }
    })
    const piles = [...new Set(cards.map(c => c.pile))]
    const tab = piles.includes(choiceTab) ? choiceTab : piles[0] ?? ''
    const answer = (cardsChosen: string[], option?: string) => void answerMe({ cards: cardsChosen, ...(option ? { option } : {}) })
    const source = askingCardOf(prompt)
    const readInst = reading === 'source' ? source : reading && (prompt.cards.includes(reading) || prompt.show?.includes(reading)) ? reading : null
    // War of Light W5a: an Attack that destroys (or tops) a foe's Ongoing card or Location: the knock-out sheet
    const owners = prompt.kind === 'choose' && gs.wol && (prompt.verb === 'DESTROY' || prompt.verb === 'ON TOP')
      ? prompt.cards.map(c => gs.seatOrder.find(pid => pid !== me && gs.players[pid].locations.includes(c))) : []
    if (owners.length && owners.every(Boolean)) {
      const foes: KnockFoe[] = gs.seatOrder.filter(pid => owners.includes(pid)).map(pid => {
        const mine = prompt.cards.filter((_, i) => owners[i] === pid)
        const cmd = mine.find(c => c === wolCommanderInst(gs, pid))
        const cost = wolCallCost(gs, pid)
        return { pid, name: gs.players[pid].name, ...(cmd ? { commander: { key: cmd, card: faceOf(cmd), cost: cost ?? cardOf(cmd).cost } } : {}), cards: mine.filter(c => c !== cmd).map(c => ({ key: c, card: faceOf(c) })) }
      })
      return (
        <>
          {readInst ? <CardView card={faceOf(readInst, false)} where="IN PLAY" power={0} onBack={() => setReading(null)} rulings={readRulings} /> : null}
          {answering(<KnockSheet title={dcCard(baseId(source)).name} rule={prompt.text.replace(/^[^:]+:\s*/, '').replace(/^./, ch => ch.toUpperCase())} foes={foes} onTop={prompt.verb === 'ON TOP'} onPick={key => answer([key])} onRead={setReading} />, true, inst => gs.seatOrder.find(pid => pid !== me && gs.players[pid].locations.includes(inst)))}
        </>
      )
    }
    return (
      <>
      {readInst ? (
        // READ: the card in full over the choice; Back returns to it with your picks kept
        <div style={{ position: 'fixed', inset: 0, zIndex: 48 }}>
          <CardView card={askFace(readInst)} power={t?.power ?? 0} onBack={() => setReading(null)}
            where={reading === 'source' ? 'THE CARD ASKING' : (cards.find(c => c.key === readInst)?.pile ?? '').toUpperCase()}
            // a Super-Villain asking on its First Appearance (Krona): read that, not just its card text (the user, 2026-11-08)
            rulings={readRulings} footer={(reading === 'source' && prompt.by === '' && cardOf(readInst).firstAppearance ? (
              <div style={{ padding: '8px 10px', borderTop: '2px solid ' + color.ink, background: color.alarm, color: color.white, fontFamily: font.body, fontWeight: 700, fontSize: 13.5, lineHeight: 1.3 }}>
                <b style={{ fontFamily: font.display, fontWeight: 400, fontSize: 16, letterSpacing: '.04em' }}>FIRST APPEARANCE · </b>{cardOf(readInst).firstAppearance}
              </div>
            ) : undefined)} />
        </div>
      ) : null}
      {deckPeek && gs.wol ? (() => {
        const m = new Map<string, { key: string; card: ReturnType<typeof faceOf>; count: number }>()
        for (const c of gs.players[me].deck) { const id = baseId(c); const g = m.get(id); if (g) g.count += 1; else m.set(id, { key: c, card: faceOf(c), count: 1 }) }
        const need = prompt.verb === 'DREDGE' ? 'A Dredge takes the top cards of this deck into your Crypt; which ones is not known. ' : ''
        return <DeckPeek cards={[...m.values()].sort((a, b) => a.card.cost - b.card.cost)} total={gs.players[me].deck.length} note={need + 'In no order.'} onBack={() => setDeckPeek(false)} />
      })() : null}
      {answering(<ChoiceView compact={compact} {...(spoilsQ ? { showAsk: true } : {})} onRead={setReading} onLook={() => { setReading(null); setPeek(true) }} {...(gs.wol && (prompt.verb === 'DREDGE' || prompt.verb === 'RECALL') ? { onDeck: () => setDeckPeek(true) } : {})} onUndo={undoAsk} source={askFace(askingCardOf(prompt))} ask={prompt.text} verb={act.verb} stamp={act.stamp}
        min={prompt.min} max={prompt.max} counts={prompt.counts} cards={cards} selected={selected} tab={tab} onTab={setChoiceTab}
        onToggle={key => motion.finish() ?? setSelected(s => s.includes(key) ? s.filter(k => k !== key) : s.length >= (prompt.counts ? Math.max(...prompt.counts) : prompt.max) ? (prompt.max === 1 ? [key] : s) : [...s, key])}
        onConfirm={() => answer(selected)}
        onSkip={prompt.kind === 'choose' && (prompt.min === 0 || prompt.counts?.includes(0)) ? () => answer([]) : undefined}
        options={prompt.kind === 'option' ? prompt.options : undefined} onOption={id => answer([], id)}
        ordered={prompt.kind === 'choose' && !!prompt.ordered} deckCosts={gs.players[me].deck.map(c => cardOf(c).cost)} />, true,
        piles.length > 1 ? inst => cards.find(c => c.key === inst)?.pile : undefined)}
      </>
    )
  }

  // ── The menu ──
  if (menuOpen && soundOpen) return <DcSoundView onBack={() => setSoundOpen(false)} />
  if (menuOpen) {
    return (
      <>
        <MenuView roomCode={gs.roomCode} onBack={() => setMenuOpen(false)} onSound={() => setSoundOpen(true)}
          talk={talkSettings ? { emotes: talkSettings.prefs.emotes, bubbles: talkSettings.prefs.bubbles,
            ...(spectator ? {} : { crowd: crowdShown, onCrowd: () => setCrowdShown(!crowdShown) }),
            onEmotes: () => talkSettings.setPrefs(x => ({ ...x, emotes: !x.emotes })), onBubbles: () => talkSettings.setPrefs(x => ({ ...x, bubbles: !x.bubbles })) } : undefined}
          onCards={() => { setMenuOpen(false); setSheet({ kind: 'piles', tab: playing ? 'played' : 'hand' }) }}
          onHero={() => { setMenuOpen(false); setHeroOpen(true) }} onLeave={() => (spectator ? void leaveGame() : setLeaving(true))}
          {...(wlbOn(gs) ? { you: { name: p.name, lean: (() => { const sp = wlbSpectrum(gs, me); return p.wlbCmd ? faceOf(p.wlbCmd).name : sp.length ? 'Leaning ' + sp[0].colour : 'No colour yet' })(),
            will: p.wlbWill ?? 0, crypt: (p.crypt ?? []).length, vp: p.wlVp?.length ?? 0, deck: p.deck.length, discard: p.discard.length, commander: p.wlbCmd ? faceOf(p.wlbCmd).name : 'None yet',
            onDeck: () => { setMenuOpen(false); setSheet({ kind: 'piles', tab: 'deck' }) }, onDiscard: () => { setMenuOpen(false); setPileOpen(true) },
            onCrypt: () => { setMenuOpen(false); setSheet({ kind: 'piles', tab: 'crypt' }) }, onCommander: () => { setMenuOpen(false); setSheet({ kind: 'cmds' }) } } } : {})} />
        {leaving && (
          <ConfirmRoomExit kind="leave" onCancel={() => setLeaving(false)} onConfirm={async () => { setLeaving(false); setMenuOpen(false); await leaveGame() }} />
        )}
      </>
    )
  }

  // ── Your hero, read in full ──
  if (heroOpen && p.hero) {
    return <HeroView hero={p.hero as HeroId} heroName={heroName(p.hero)} ability={heroText(p.hero)} frozen={!!p.heroDown} onBack={() => setHeroOpen(false)} />
  }

  // ── S6a · A card read in full ──
  // War of Light: your commander, tapped from its place by the hand, opens in full with its CALL (or USE) under it
  // (the user, 2026-11-28: the note over half the screen was hard to read; "pull up my commander into fullscreen")
  if (zoom?.from === 'cmd' && !jld) {
    const m = barsOf(gs, me, myTurn && can && !busy, t.power).cmd
    if (m && m.inst === zoom.inst) {
      const [obj, subj] = cmdWords(m.cardId) ?? ['it', 'it']
      const active = m.state === 'once' || m.state === 'used' || !!cardOf(m.inst).wl?.use
      const short = cmdShort(m.cardId) ?? [cardOf(m.inst).name.toUpperCase(), '']
      const press = (key: string) => { motion.finish(); setZoom(null); void save(s => activateDcAbility(s, me, key)) }
      const action = m.sr && m.state === 'wait' ? { label: `VOW ${m.sr.at} OF ${m.sr.n} · LOCKED`, disabled: true, onPress: () => {} }
        : m.state === 'wait'
        ? (m.can ? { label: `CALL ${obj.toUpperCase()} · ${m.cost} POWER`, onPress: () => press('call:' + m.inst) }
          : { label: myTurn ? `${m.need} more Power to call ${obj}` : `Call ${obj} on your turn · ${m.cost} Power`, disabled: true, onPress: () => {} })
        : m.state === 'once' && myTurn ? { label: pressLabelOf(short[0], short[1]), onPress: () => press('use:' + m.inst) }
          : null
      const where = m.sr ? `${CORPS[m.corps].name.toUpperCase()} · CARAVAN MASTER · ${m.sr.kept ? 'BOON IN PLAY' : 'BOON LOCKED'}` : `${CORPS[m.corps].name.toUpperCase()} · COMMANDER${m.stolen !== undefined ? ' · STOLEN FROM ' + m.stolen.toUpperCase() : ''}${m.state === 'wait' ? '' : ' · IN PLAY'}`
      // Saltroad: the Boon's header says the Master's House and the Vow ("WARDENS · VOW 2 / 4", or VOW KEPT), not its cost and type
      const vt = m.sr ? vowText(gs, me) : ''
      const srHead = m.sr ? `${CORPS[m.corps].name.toUpperCase()} · ${vt === 'VOW KEPT' || !vt ? vt || 'VOW' : 'VOW ' + vt}` : ''
      const note = m.sr ? [m.sr.kept ? 'Vow kept: the Boon is in play for the rest of the game.' : `Vow: ${m.sr.vow} Keep it and the Boon unlocks at once, with +1 Omen.`,
        `You have ${m.sr.omens} Omen${m.sr.omens === 1 ? '' : 's'}. Your Caravan: ${m.sr.caravan} of ${m.sr.camels} camels.`].join(' ')
        : m.state === 'wait'
        ? `Call ${obj} for ${m.cost} Power and ${subj} stays in front of you, ${active ? 'used once a turn' : 'always on'}. Knocked out, ${subj} comes back here and costs 2 more each time.`
        : m.state === 'used' ? 'Used this turn.' : ''
      return withHint('turn', { on: 'zoom', zoom, slot: -1 },
        <CardView card={m.sr ? { ...faceOf(m.inst, false), head: srHead } : faceOf(m.inst, false)} where={where} power={myTurn ? t.power : 0} onBack={closeZoom} action={action}
          rulings={zoomRulings} footer={(note ? <div style={{ whiteSpace: 'pre-line', fontFamily: font.body, fontWeight: 600, fontSize: 13, lineHeight: 1.25, color: color.muted }}>{note}</div> : undefined)} />,
      )
    }
  }
  // A Location (or Ongoing card, Haunt, pile card) tapped from the TAP / ON bars: read in full, with its USE under it
  if (zoom?.from === 'loc' && !jld) {
    const b = barsOf(gs, me, myTurn && can && !busy, t.power)
    const x = b.tap.find(q => q.inst === zoom.inst)
    const o = b.on.find(q => q.inst === zoom.inst)
    const [name, fx] = x ? [x.name, x.fx] : o ? [o.name, o.fx] : ['', '']
    const c = cardOf(zoom.inst)
    const action = x
      ? x.kind === 'used' ? { label: 'USED THIS TURN', disabled: true, onPress: () => {} }
        : x.ready && myTurn ? { label: pressLabelOf(name, fx), onPress: () => { motion.finish(); setZoom(null); void save(s => activateDcAbility(s, me, x.ability)) } }
        : { label: myTurn ? 'Nothing to use it on yet' : 'Use it on your turn', disabled: true, onPress: () => {} }
      : null
    const where = `${(c.superVillain ? 'SUPER-VILLAIN' : c.type === 'location' ? 'LOCATION' : 'ONGOING')} · ${c.superVillain ? 'OWNED, OUTSIDE THE SLOTS' : x ? (x.kind === 'pile' ? 'IN YOUR PILE' : 'IN PLAY') : o?.icon === 'haunt' ? 'HAUNT, IN YOUR CRYPT' : o?.icon === 'pile' ? 'IN YOUR PILE' : 'IN PLAY'}`
    const note = !x ? (o?.kind === 'lit' ? 'It went off this turn.' : 'It works by itself: nothing to press.') : ''
    return withHint('turn', { on: 'zoom', zoom, slot: -1 },
      <CardView card={faceOf(zoom.inst, false)} where={where} power={myTurn ? t.power : 0} onBack={closeZoom} action={action}
        rulings={zoomRulings} footer={(note ? <div style={{ fontFamily: font.body, fontWeight: 600, fontSize: 13, lineHeight: 1.25, color: color.muted }}>{note}</div> : undefined)} />,
    )
  }
  if (zoom) {
    const c = zoom.inst
    const inHand =zoom.from === 'hand' && p.hand.includes(c)
    const inLine = zoom.from === 'lineUp' && gs.lineUp.includes(c)
    // Lantern Ages: a card still covered in the structure (read only), the turn's takes used up, and Salvage
    const pyrSlot = gs.wlAges && zoom.from === 'lineUp' && !inLine ? (gs.wlPyr ?? []).findIndex(x => x.card === c && !x.taken) : -1
    const takesOut = !!gs.wlAges && inLine && agesTakesLeft(gs) <= 0
    const salvage = gs.wlAges && inLine && myTurn && agesCanSalvage(gs, me, c)
    const cost = (gs.bn || gs.wol) && inLine ? priceOf(gs, { from: 'lineUp', inst: c }) ?? cardOf(c).cost : cardOf(c).cost
    // War of Light, Nekron's Open Graves: a Crypt card opens with BUY when it can be bought
    const cryptOwner = zoom.from === 'crypt' ? zoom.owner : undefined
    const cryptPrice = cryptOwner && (gs.players[cryptOwner]?.crypt ?? []).includes(c) ? passiveCryptPrice(gs, cryptOwner, c) : null
    const isKick = zoom.from === 'kick'
    const isSv = zoom.from === 'superVillain' && gs.superVillains[0] === c && gs.svFaceUp
    // a Victory Point's price now (Emerald Dawn: 1 more for each bought this turn; Lex Luthor's surcharge), not as printed
    const price = isSv ? svShown(gs, c) : isKick && gs.wol ? priceOf(gs, { from: 'kick' }) ?? cost : cost
    const buy = (b: Parameters<typeof buyCard>[2]) => ({ label: `${isSv ? 'DEFEAT' : 'BUY'} FOR ${price}`, onPress: () => { motion.finish(); setZoom(null); void save(s => buyCard(s, me, b)) } })
    const affordable = can && price <= t.power && !(isSv && wlbSvLocked(gs))
    // War of Light, Atrocitus on top: who a Weakness played from the hand goes to
    const plagueTo = inHand ? wolPlagueTo(gs, me, c) : undefined
    const pw = plagueTo ? WL_RULES.plaguePower : faceOf(c).power
    const isWeak = jld && baseId(c) === 'weaknessJld'
    // War of Light, Krona's clock struck: no more cards this turn
    const clockLocked = inHand && myTurn && wolLocked(gs)
    // Saltroad: a Caravan-only card can only be hitched
    const playable = inHand && can && !clockLocked && (!isWeak || p.hand.length >= 3) && !(gs.wlPool === 'saltroad' && caravanOnly(c))
    // War of Light: the Butcher fed, or the Anti-Monitor struck, from his own card too
    // Saltroad: a Calamity also takes an Omen toll
    const srToll0 = isSv && gs.wlPool === 'saltroad' ? srToll(gs, c) : 0
    const srTollShort = Math.max(0, srToll0 - (p.srOmen ?? 0))
    const pvUse = isSv && gs.wol && can ? dcAbilities(gs, me).find(a => a.key.startsWith('pv:') && a.ready) : undefined
    const action = clockLocked ? { label: KRONA_LOCK, disabled: true, onPress: () => {} }
      : takesOut && myTurn ? { label: `${AGES_RULES.takes} TAKES USED THIS TURN`, disabled: true, onPress: () => {} }
      : playable ? { label: isWeak ? 'RETURN IT · DISCARD 2' : `PLAY IT${pw ? ' · +' + pw : ''}`, onPress: () => { motion.finish(); motion.keepFrom(A.cover, A.hand(c)); setZoom(null); void save(s => playCard(s, me, c)) } }
      : inLine && affordable ? buy({ from: 'lineUp', inst: c })
      : cryptOwner && cryptPrice !== null && can && cryptPrice <= t.power ? { label: `BUY FOR ${cryptPrice}`, onPress: () => { motion.finish(); setZoom(null); void save(s => buyCard(s, me, { from: 'crypt', owner: cryptOwner, inst: c })) } }
      : isKick && affordable && gs.kicks.length ? buy({ from: 'kick' })
      : isSv && srTollShort > 0 ? { label: `${srTollShort} MORE OMEN${srTollShort === 1 ? '' : 'S'} FOR THE TOLL`, disabled: true, onPress: () => {} }
      : isSv && wlbSvLocked(gs) ? { label: `HE REIGNS · ${wlbSvReigns(gs)} MORE ${wlbSvReigns(gs) === 1 ? 'TURN' : 'TURNS'}`, disabled: true, onPress: () => {} }
      : isSv && affordable ? buy({ from: 'superVillain' })
      : pvUse ? { label: pvUse.key === 'pv:strike' ? 'STRIKE HIM WITH POWER' : `FEED HIM · +${WL_RULES.feedPower} POWER`, onPress: () => { motion.finish(); setZoom(null); void save(s => activateDcAbility(s, me, pvUse.key)) } }
      // Nekron's Open Graves, short of Power: the button is there, greyed
      : cryptOwner && cryptPrice !== null && can ? { label: `BUY FOR ${cryptPrice}`, disabled: true, onPress: () => {} }
      : null
    const where = inHand ? `YOUR HAND · ${p.hand.indexOf(c) + 1} OF ${p.hand.length}`
      : pyrSlot >= 0 ? `AGE ${['I', 'II', 'III'][(gs.wlAge ?? 1) - 1]} · UNDER ${agesCoveredBy(gs.wlPyr ?? [], pyrSlot)} CARD${agesCoveredBy(gs.wlPyr ?? [], pyrSlot) === 1 ? '' : 'S'}`
      : inLine && gs.wlAges ? `AGE ${['I', 'II', 'III'][(gs.wlAge ?? 1) - 1]} · UNCOVERED`
      : inLine ? `${dcWord('LINE-UP')} · ${(zoom.index ?? gs.lineUp.indexOf(c)) + 1} OF ${gs.lineUp.length}`
      : cryptOwner ? `${cryptOwner === me ? 'YOUR' : (gs.players[cryptOwner]?.name ?? '').toUpperCase() + '’S'} CRYPT${cryptPrice !== null ? ` · COSTS ${cryptPrice}` : ''}`
      : isKick ? `${jld ? 'MYSTIC RITUAL' : gs.wol ? dcWord('VICTORY POINT') : 'KICK'} · ${gs.kicks.length} LEFT`
      : isSv ? `${dcWord('SUPER-VILLAIN')} · ${gs.superVillains.length} LEFT` : typeWord(c)
    const fa = isSv ? cardOf(c).firstAppearance : undefined
    // War of Light: why this price is more than the printed one
    const extra = isSv && gs.wol && t ? wolSvExtra(gs, t.pid) : null
    const behind = extra ? andList(extra.fewest.map(id => (id === me ? 'you' : gs.players[id]?.name ?? ''))) : ''
    const surchargeNote = extra?.n ? `+${extra.n} Power on this price: ${t.pid === me ? 'you have' : gs.players[t.pid]?.name + ' has'} beaten ${extra.beat} Super-Villain${extra.beat === 1 ? '' : 's'}, ${behind} only ${extra.least}.` : ''
    const graveNote = cryptOwner && cryptPrice !== null ? `Nekron: buy it for ${cryptPrice} into your discard pile.${cryptOwner !== me ? ` ${gs.players[cryptOwner]?.name} gets ${WL_RULES.graveVp} VP.` : ''}${cryptPrice > t.power ? ` You need ${cryptPrice - t.power} more Power.` : ''}` : ''
    // on top: the OnTopPanel (his passive's name, what it does, and the Anti-Monitor's damage board) says so in full
    const onTop = isSv && gs.wol && !!wolPassive(gs)
    const strikeNote = ''
    const plagueNote = plagueTo ? `Atrocitus: play it for +${WL_RULES.plaguePower} Power. It goes to ${gs.players[plagueTo]?.name ?? 'the next player'}’s discard pile.` : ''
    const salvageButton = salvage ? (
      <button type="button" data-sfx="press" data-dc="salvage" onClick={() => { motion.finish(); setZoom(null); void save(s => agesSalvage(s, me, c)) }}
        style={{ width: '100%', minHeight: 44, marginTop: 4, background: 'transparent', border: '2px dashed ' + color.ink, borderRadius: 6, fontFamily: font.display, fontSize: 17, letterSpacing: '.04em', color: color.ink, cursor: 'pointer' }}>
        SALVAGE · +{AGES_RULES.salvage} POWER</button>
    ) : null
    // Saltroad: hitch a card from your hand into your Caravan, or set a Bazaar card aside in your Reserve
    const srKey = gs.wlPool === 'saltroad' && myTurn && can ? srMoves(gs, me).find(m => m.key === (inHand ? 'sr:hitch:' : 'sr:reserve:') + c && (inHand || inLine))?.key : undefined
    const srFull = srKey && inHand && caravanOf(gs, me).length >= camelsOf(gs, me)
    const srButton = srKey && inHand ? (
      <button type="button" data-sfx="press" data-dc={inHand ? 'hitch' : 'reserve'} onClick={() => { motion.finish(); setZoom(null); void save(s => activateDcAbility(s, me, srKey)) }}
        style={{ width: '100%', minHeight: 44, marginTop: 4, background: 'transparent', border: '2px dashed ' + color.ink, borderRadius: 6, fontFamily: font.display, fontSize: 17, letterSpacing: '.04em', color: color.ink, cursor: 'pointer' }}>
        {srFull ? 'HITCH · SEND ONE AWAY' : 'HITCH INTO YOUR CARAVAN'}</button>
    ) : null
    // Lantern Forge: charge a hand card into your Battery instead of playing it (forge.ts)
    const fgKey = gs.wlPool === 'forge' && myTurn && can && inHand ? forgeMoves(gs, me).find(m => m.key === 'fg:charge:' + c)?.key : undefined
    const fgFull = !!fgKey && batteryOf(gs, me).length >= batterySlots(gs, me)
    const fgButton = fgKey ? (
      <button type="button" data-sfx="press" data-dc="charge" onClick={() => { motion.finish(); setZoom(null); void save(s => activateDcAbility(s, me, fgKey)) }}
        style={{ width: '100%', minHeight: 44, marginTop: 4, background: 'transparent', border: '2px dashed ' + WL_TAG.battery, borderRadius: 6, fontFamily: font.display, fontSize: 17, letterSpacing: '.04em', color: color.ink, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
        <BatteryMark size={16} />{fgFull ? 'CHARGE · DISCHARGE ONE' : 'CHARGE INTO YOUR BATTERY'}</button>
    ) : null
    const fgNote = fgKey ? `Charged, it goes into your Battery (${batteryOf(gs, me).length} of ${batterySlots(gs, me)}) without its effect, and its Battery line works every turn.` : ''
    // Reserve sits in the bottom bar, beside BUY (the user, 2026-12-06)
    const srReserve = srKey && !inHand ? { label: 'RESERVE', anchor: 'reserve', onPress: () => { motion.finish(); setZoom(null); void save(s => activateDcAbility(s, me, srKey)) } } : null
    const srLook = [srToll0 ? `Omen toll: ${srToll0} (you have ${p.srOmen ?? 0}), paid as you beat it.` : ''].filter(Boolean).join(' ')
    const srNote = srKey && inHand ? `Hitched, it goes into your Caravan (${caravanOf(gs, me).length} of ${camelsOf(gs, me)} camels) without its effect, and its Caravan line works every turn.`
      : ''
    const agesNote = pyrSlot >= 0 ? 'Still covered: it can be bought once every card over it has gone.' : salvage ? `Salvage uses one of your ${AGES_RULES.takes} takes; the card is destroyed.` : ''
    const note = jld ? zoomNote(gs, me, c, isSv) : [srLook, srNote, fgNote, agesNote, plagueNote, strikeNote, graveNote, surchargeNote, fa ? `${dcWord('First Appearance')} (already happened): ${attackText(baseId(c), true)}` : ''].filter(Boolean).join('\n')
    return withHint('turn', { on: 'zoom', zoom, slot: gs.lineUp.indexOf(c) },
      <CardView card={isSv ? { ...faceOf(c, false), cost: price, ...svWorth(gs, c), ...(onTop && gs.wlPool === 'saltroad' ? { text: faceOf(c, false).text.replace(/\n?While risen: .*$/m, '') } : {}) } : faceOf(c, false)} where={where} power={myTurn ? t.power : 0} onBack={closeZoom} action={action ?? (srReserve && inLine && can && price > t.power ? { label: `${price - t.power} MORE ${dcWord('POWER')} TO BUY`, disabled: true, onPress: () => {} } : null)} second={srReserve}
        rulings={zoomRulings} footer={(note || onTop || salvageButton || srButton || fgButton ? <>
          {onTop ? <OnTopPanel gs={gs} me={me} sv={c} /> : null}
          {note ? <div style={{ whiteSpace: 'pre-line', fontFamily: font.body, fontWeight: 600, fontSize: 13, lineHeight: 1.25, color: cardOf(c).transformed ? color.mutedOnInk : dcSkin() === 'salt' && cardOf(c).superVillain ? BONE : color.muted }}>{note}</div> : null}
          {salvageButton}
          {srButton}
          {fgButton}
        </> : undefined)} />,
    )
  }

  // ── S6b / S6c · Piles and players ──
  // Justice League Dark (round 3 §4): the spread, every pile a stack across the top, the one picked as one big card
  const cardsOf = (list: string[]) => list.map(c => ({ key: c, card: faceOf(c) }))
  const byName = (list: string[]) => [...list].sort((a, b) => cardOf(a).name.localeCompare(cardOf(b).name))
  if (jld && sheet?.kind === 'piles') {
    const piles: SpreadPile[] = [
      playing ? { id: 'played', label: 'PLAYED', cards: cardsOf(t.played) } : { id: 'hand', label: 'HAND', cards: cardsOf(p.hand) },
      // the deck in no order (its real order is what you'll draw next)
      { id: 'deck', label: 'DECK', cards: cardsOf(byName(p.deck)), note: 'In no order' },
      { id: 'discard', label: 'DISCARD', cards: cardsOf([...p.discard].reverse()), note: 'Others see only this one' },
      { id: 'score', label: 'SCORE', cards: [...p.scorePile].reverse().map(c => ({ key: c, card: faceOf(c), note: sealedHow(p.sealedFrom?.[c.replace(/#/g, '_')]) })), note: `Newest first · ${vpOf(p.scorePile)} VP at the end` },
      { id: 'inPlay', label: 'IN PLAY', cards: cardsOf(p.locations) },
      ...(p.underHero.length ? [{ id: 'under', label: 'UNDER HERO', cards: cardsOf(p.underHero) }] : []),
    ]
    return <SpreadView title="YOUR CARDS" from={A.seat(me)} still={shownLast.current === 'zoom' || shownLast.current === 'sheet:piles'} piles={piles} start={sheet.tab} onCard={key => setZoom({ inst: key, from: 'look' })} onClose={() => setSheet(null)} onMenu={() => setMenuOpen(true)} />
  }
  if (jld && sheet?.kind === 'player' && gs.players[sheet.pid]) {
    const q = gs.players[sheet.pid]
    const top = q.discard[q.discard.length - 1]
    // their hand and deck stay hidden; their discard shows its top card; their score pile is public
    const piles: SpreadPile[] = [
      { id: 'hand', label: 'HAND', cards: [], hidden: q.hand.length },
      { id: 'deck', label: 'DECK', cards: [], hidden: q.deck.length },
      { id: 'discard', label: 'DISCARD', cards: top ? cardsOf([top]) : [], note: q.discard.length > 1 ? `The top card of ${q.discard.length}` : undefined },
      { id: 'score', label: 'SCORE', cards: cardsOf([...q.scorePile].reverse()), note: `Newest first · ${vpOf(q.scorePile)} VP at the end` },
      { id: 'inPlay', label: 'IN PLAY', cards: cardsOf(q.locations) },
    ].map(x => (x.hidden === 0 ? { ...x, hidden: undefined } : x))
    return <SpreadView key={sheet.pid} from={A.seat(sheet.pid)} still={shownLast.current === 'zoom' || shownLast.current === 'sheet:player' + sheet.pid} title={`${q.name.toUpperCase()}’S CARDS`} sub={q.hero ? `${heroName(q.hero)} · ${heroText(q.hero).split('\n').join(' ')}` : undefined}
      piles={piles} start="score" onCard={key => setZoom({ inst: key, from: 'look' })} onClose={() => setSheet(null)}
      extra={(() => { const m = muteRow(sheet.pid); return m ? <TalkSetRow title={'MUTE ' + q.name.toUpperCase()} note={'Hides ' + q.name + '’s emotes and chat bubbles. ' + q.name + '’s messages still land in CHAT, without the badge.'} on={m.on} onToggle={m.onToggle} top bottom /> : undefined })()} />
  }
  if (sheet?.kind === 'piles') {
    const group = (list: string[]) => {
      const m = new Map<string, { key: string; card: ReturnType<typeof faceOf>; count: number }>()
      for (const c of list) { const id = baseId(c); const g = m.get(id); if (g) g.count += 1; else m.set(id, { key: c, card: faceOf(c), count: 1 }) }
      return [...m.values()]
    }
    const tabs: PileTab[] = [
      ...(playing ? [{ id: 'played', label: 'Played', cards: group(t.played) }] : [{ id: 'hand', label: 'Hand', cards: group(p.hand) }]),
      { id: 'discard', label: 'Discard', cards: group(p.discard), note: p.discard.length ? `Top card: ${cardOf(p.discard[p.discard.length - 1]).name}. Others see only that one.` : undefined },
      { id: 'deck', label: 'Deck', cards: group(p.deck), note: wlbOn(gs) ? undefined : 'Your deck, in no order: what’s left to draw before the next shuffle.',
        ...(wlbOn(gs) ? { caption: <EdDeckCaption deck={p.deck.map(c => ({ name: cardOf(c).name, corps: (wlCardOrNull(baseId(c))?.wl?.colour ?? null) as DeckCardLite['corps'] }))} known={knownTopOf(gs, me).map(c => cardOf(c).name)} discard={p.discard.length} returning={wlbReturnCards(gs, me).length} /> } : {}) },
      // War of Light: the Victory Points you have bought (the user, 2026-11-14: a count of them in the game)
      // ... and every VP you hold outside your cards (the user, 2026-12-08): trophies, Nekron's Crypt buys, the Raid Boss's bonus
      ...(gs.wol ? [(() => {
        const bought = (p.wlVp ?? []).length, trophy = vpIn(gs, p.wlTrophies ?? []), bonus = p.wlPassVp ?? 0
        const parts = [bought ? `${bought} bought` : '', trophy ? `${trophy} from ${wlbOn(gs) ? 'owned villains' : 'trophies'}` : '', bonus ? `${bonus} Super-Villain bonus` : ''].filter(Boolean)
        return { id: 'vp', label: 'VP', cards: group(p.wlVp ?? []), note: 'Bought with 3 Power each and kept in front of you, never in your deck. Each is worth 1 VP at the end. ' + (wlbOn(gs) ? 'Owned villains' : 'Trophies') + ' and Super-Villain bonuses are counted here too.',
        caption: (
          <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', background: color.white, border: '2px solid ' + color.ink, boxShadow: '3px 3px 0 ' + color.ink }}>
            <VpMark size={24} />
            <span style={{ flex: 1, fontFamily: font.body, fontWeight: 700, fontSize: 13, lineHeight: 1.25 }}>{parts.length ? `In front of you: ${parts.join(' · ')}. These count at the end.` : 'None yet. 3 Power buys one.'}</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontFamily: font.display, fontSize: 24 }}><VpMark size={20} />{bought + trophy + bonus}</span>
          </div>
        ) } })()] : []),
      // the Super-Villains kept as trophies (the user, 2026-11-27: trophy or weapon), once one has been beaten
      ...(gs.wol && p.wlBeat ? [{ id: 'trophies', label: wlbOn(gs) ? 'Owned villains' : 'Trophies', cards: group(p.wlTrophies ?? []),
        note: wlbOn(gs) ? 'Owned villains: work every turn, outside the Battery’s slots; nothing can touch them.' : 'Kept in front of you, never in your deck: nothing can touch them.',
        caption: (
          <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', background: color.white, border: '2px solid ' + color.ink, boxShadow: '3px 3px 0 ' + color.ink }}>
            <VpMark size={24} />
            <span style={{ flex: 1, fontFamily: font.body, fontWeight: 700, fontSize: 13, lineHeight: 1.25 }}>{`${wlbOn(gs) ? 'Owned villains' : 'Super-Villains beaten'}: ${p.wlBeat}${!wlbOn(gs) && p.wlBeat > (p.wlTrophies ?? []).length ? ` · ${p.wlBeat - (p.wlTrophies ?? []).length === 1 ? '1 taken as a weapon' : `${p.wlBeat - (p.wlTrophies ?? []).length} taken as weapons`}` : ''}.`}</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontFamily: font.display, fontSize: 24 }}><VpMark size={20} />{vpIn(gs, p.wlTrophies ?? [])}</span>
          </div>
        ) }] : []),
      // your Ongoing cards, Locations and commander in play, on any turn (the user, 2026-11-08: off-turn there was no way to see them)
      ...(p.locations.length ? [{ id: 'inplay', label: 'In play', cards: group(p.locations), note: 'In front of you: they work on every turn their text says. Tap one to read it.' }] : []),
      ...(p.underHero.length ? [{ id: 'under', label: 'Under hero', cards: group(p.underHero), note: 'Atrocitus put these under your hero. They go back on top of your deck when he’s defeated.' }] : []),
      // Blackest Night (frame 8a): your Crypt, as it died, and its VP
      ...((gs.bn || gs.wol) ? [{ id: 'crypt', label: 'Crypt', cards: group(p.crypt ?? []),
        note: gs.wlPool === 'saltroad' ? `A Thirst you destroy goes back to its stack, not here. Your Tomb's cards still count at the end.${wolPassive(gs) === 'nekron' ? ` ${cardOf(gs.superVillains[0]).name} is risen: tap a card to buy it back, for its cost. Your own Tomb pays you no Legend.` : ''}`
          : gs.wol && wlbOn(gs) ? `A Weakness you destroy goes back to its stack, not here. Resurrect takes a card from any player’s Crypt. Ember cards and Black Lantern sides here may shuffle back into your deck at a reshuffle${wlbReturnCards(gs, me).length ? ': ' + [...new Set(wlbReturnCards(gs, me).map(c => cardOf(c).name))].join(', ') + ' return at the next one' : ''}.`
          : gs.wol ? `A Weakness you destroy goes back to its stack, not here. Resurrect takes a card from any player’s Crypt. Tithe: your Crypt’s cards cost ${wolTithe(gs, me)} in all.${wolPassive(gs) === 'nekron' ? ' Nekron is on top: tap a card to buy it back, for its cost.' : ''}`
          : 'A Weakness you destroy goes back to its stack, not here. Kid Eternity, Book of the Black and Nekron can play from any player’s Crypt.',
        caption: (
          <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', background: color.white, border: '2px solid ' + color.ink, boxShadow: '3px 3px 0 ' + color.ink }}>
            <CryptMark size={24} />
            <span style={{ flex: 1, fontFamily: font.body, fontWeight: 700, fontSize: 13, lineHeight: 1.25 }}>{(p.crypt ?? []).length ? 'Face up in front of you. These still count at the end.' : 'Nothing in your Crypt yet.'}</span>
            {gs.wol && !wlbOn(gs) ? <span aria-label={`Tithe ${wolTithe(gs, me)}`} style={{ flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '2px 8px', background: color.gold, border: '2px solid ' + color.ink, lineHeight: 1 }}>
              <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 9.5, letterSpacing: '.08em' }}>TITHE</span>
              <span style={{ fontFamily: font.display, fontSize: 24 }}>{wolTithe(gs, me)}</span></span> : null}
            <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontFamily: font.display, fontSize: 24 }}><VpMark size={20} />{vpIn(gs, p.crypt ?? [])}</span>
          </div>
        ),
        // Round B 15d: the Haunts first, under their own heading, each with a HAUNT band and a lantern-light ring
        ...(() => {
          const crypt = p.crypt ?? []
          const haunts = crypt.filter(c => /Haunt —/.test(cardOf(c).text))
          if (!haunts.length) return {}
          const rest = crypt.filter(c => !haunts.includes(c))
          const head = (t: string, mark: React.ReactNode) => <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 6, fontFamily: font.display, fontSize: 18, letterSpacing: '.04em', color: color.ink }}>{mark}{t}</div>
          const mini = (c: string, haunt: boolean) => (
            <div key={c} role="button" onClick={() => setZoom({ inst: c, from: 'look' })} style={{ position: 'relative', cursor: 'pointer', borderRadius: 5, boxShadow: haunt ? '0 0 0 3px ' + color.lanternLight : undefined }}>
              <CardFace card={faceOf(c)} variant="mini" riseBand={false} style={{ width: '100%', aspectRatio: '0.72', height: 'auto' }} />
              {haunt ? <span style={{ position: 'absolute', left: 2, right: 2, bottom: 26, height: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 3, background: color.lanternLight, border: '1.5px solid ' + color.ink, fontFamily: font.body, fontWeight: 700, fontSize: 10, letterSpacing: '.06em' }}><HauntMark size={10} />HAUNT</span> : null}
            </div>
          )
          const grid = (list: string[], haunt: boolean) => <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>{list.map(c => mini(c, haunt))}</div>
          return { body: (
            <div style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8, paddingBottom: 8 }}>
              {head('HAUNTS · ON WHILE HERE · ' + haunts.length, <HauntMark size={16} fill={color.lanternLight} />)}
              {grid(haunts, true)}
              {rest.length ? <>{head('THE REST · ' + rest.length, <CryptMark size={16} />)}{grid(rest, false)}</> : null}
            </div>
          ) }
        })() }] : []),
    ]
    return (
      <>
        <PilesView title="YOUR CARDS" tabs={tabs} tab={sheet.tab} onTab={tab => setSheet({ kind: 'piles', tab })} onBack={() => setSheet(null)}
          onCard={key => setZoom((p.crypt ?? []).includes(key) && passiveCryptPrice(gs, me, key) !== null ? { inst: key, from: 'crypt', owner: me } : { inst: key, from: 'look' })} />
      </>
    )
  }
  if (sheet?.kind === 'cmds' && wlbOn(gs)) {
    const rows = wlbCommanderRows(gs, me, myTurn && can && !busy, t.power)
    return <CommandersSheet seats={seats} rows={rows} myTurn={myTurn && can && !busy} onClose={() => setSheet(null)} onRead={r => setZoom({ inst: r.inst, from: 'look' })}
      onCall={r => { setSheet(null); motion.finish(); void save(s => activateDcAbility(s, me, 'call:' + r.inst)) }} />
  }
  if (sheet?.kind === 'zone') {
    // where every copy of each Transformed card is: in the zone, with a player (hand, deck, play), in a score pile, destroyed
    const where = (id: string): string => {
      const parts: string[] = []
      const inZone = (gs.transformZone ?? []).filter(c => baseId(c) === id).length
      if (inZone) parts.push(`${inZone} left`)
      for (const pid of gs.seatOrder) {
        const q = gs.players[pid]
        const name = pid === me ? 'You' : q.name
        if ([...q.hand, ...q.deck, ...q.discard, ...q.locations, ...(t.pid === pid ? t.played : [])].some(c => baseId(c) === id)) parts.push(pid === me ? 'You have it' : `${name} has it`)
        if (q.scorePile.some(c => baseId(c) === id)) parts.push(pid === me ? 'In your score pile' : `In ${name}'s score pile`)
      }
      if (gs.destroyed.some(c => baseId(c) === id)) parts.push('Destroyed')
      return parts.join(' · ') || 'None left'
    }
    const rows = [...JLD_TRANSFORMED].sort((a, b) => a.name.localeCompare(b.name)).map(c => {
      const face = faceOf(c.id, false)
      const inst = [...(gs.transformZone ?? []), ...gs.seatOrder.flatMap(id => ownedOf(gs.players[id])), ...gs.destroyed].find(x => baseId(x) === c.id) ?? c.id + '#0'
      return { key: inst, card: face, from: face.from ?? '', where: where(c.id) }
    })
    return <ZoneSheet seats={seats} rows={rows} onCard={key => setZoom({ inst: key, from: 'look' })} onClose={() => setSheet(null)} />
  }
  if (sheet?.kind === 'player' && gs.players[sheet.pid]) {
    const q = gs.players[sheet.pid]
    const top = q.discard[q.discard.length - 1]
    return (
      <PlayerView seats={seats} name={q.name} hero={(q.hero || undefined) as HeroId | undefined} heroName={heroName(q.hero)} ability={wlbOn(gs) ? (q.wlbCmd ? faceOf(q.wlbCmd).text : '') : heroText(q.hero)} frozen={!!q.heroDown}
        deck={q.deck.length} hand={q.hand.length} discard={q.discard.length} locations={q.locations.map(l => faceOf(l))} discardTop={top ? faceOf(top) : null}
        scorePile={jld ? { cards: q.scorePile.map(c => faceOf(c)), vp: vpOf(q.scorePile) } : undefined}
        {...((gs.bn || gs.wol) ? { bn: { crypt: (q.crypt ?? []).map(c => faceOf(c)), line: thresholdLine(gs, sheet.pid), ...(gs.wol && !wlbOn(gs) ? { types: wolPileTypeList(gs, sheet.pid) } : {}) } } : {})}
        {...(wlbOn(gs) ? { balanced: { will: q.wlbWill ?? 0, commander: q.wlbCmd ? faceOf(q.wlbCmd).name : '' } } : {})}
        {...(gs.wol ? { trophies: { cards: (q.wlTrophies ?? []).map(c => faceOf(c)), beaten: q.wlBeat ?? 0, ...(wlbOn(gs) ? { owned: true } : {}) } } : {})}
        onCard={id => { const inst = [...q.locations, ...q.discard, ...q.scorePile, ...(q.crypt ?? []), ...(q.wlTrophies ?? [])].find(c => baseId(c) === id); if (inst) setZoom((q.crypt ?? []).includes(inst) && passiveCryptPrice(gs, sheet.pid, inst) !== null ? { inst, from: 'crypt', owner: sheet.pid } : { inst, from: 'look' }) }}
        onBack={() => setSheet(null)} mute={muteRow(sheet.pid)}
        {...(sheet.pid !== me && gs.phase === 'playing' ? { kick: { mine: (gs.kickVotes?.[sheet.pid] ?? []).includes(me), votes: (gs.kickVotes?.[sheet.pid] ?? []).length, need: kickNeed(gs, sheet.pid), out: (gs.kicked ?? []).includes(sheet.pid),
          onToggle: () => void save(s => voteKick(s, me, sheet.pid)) } } : {})} />
    )
  }

  // ── S2 · Your turn ── (once you've pressed END TURN, what's left of it (a Reward, the next Super-Villain's reveal and
  // attack) plays out over the watching screen, on the player who's next, not over your hand)
  if (myTurn && !t.ending) {
    const waitNames = waitingOn(gs).map(id => gs.players[id]?.name).filter(Boolean)
    // Round B 11: a card that rose this turn says where it goes next, on the table note
    const risen = gs.bn ? [...gs.log].reverse().find(e => e.n > lastN(gs, x => x.kind === 'turn') && e.by === me && e.kind === 'replay' && e.card && t.played.includes(e.card)) : undefined
    const note = waitNames.length ? `Waiting for ${waitNames.join(' and ')}…`
      : risen?.card ? `${cardOf(risen.card).name} rose · after it resolves, it goes into your Crypt`
      : p.heroDown ? `No ${heroName(p.hero)} bonus: frozen`
      : t.playedIds.length && p.hero ? `${heroName(p.hero)} · ${heroText(p.hero)}` : undefined
    // Undo: your last move, while it revealed nothing and touched no one else (dcLogic.ts, "Undo")
    const before = undoStack.current[undoStack.current.length - 1]
    // an undo ends Play several's run: the cards after the one taken back stay in hand
    const onUndo = before && can && !busy ? () => { setPlayingAll(false); void save(s => undoTo(before, s, me), true) } : undefined
    // Round A 9: your Attack on the track, being answered: each foe's answer so far, or still choosing
    const atkWait = (() => {
      // your Attack's defences (_attack), or what it then asks of the foes (Bane's discard): asked of others, by you
      const q = [gs.bg?.pending, gs.pending].find(x => x && x.cont.by === me && Object.keys(x.prompts).length && !x.prompts[me])
      if (!q) return null
      const card = baseId(String(q.cont.card === '_attack' ? q.cont.data?.cardId ?? '' : q.cont.card))
      if (!card || card.startsWith('_') || !dcCard(card)) return null
      const targets = Array.isArray(q.cont.data?.targets) ? q.cont.data.targets as string[] : Object.keys(q.prompts)
      const rows: AnswerRow[] = targets.filter(pid => q.prompts[pid]).map(pid => {
        const pr = q.prompts[pid], a = q.answers[pid]
        const base = { pid, name: gs.players[pid]?.name ?? '', ...(gs.players[pid]?.hero ? { hero: gs.players[pid].hero as string } : {}) }
        if (!a) return { ...base, choosing: true, text: pr?.kind === 'defend' ? 'Is deciding: block it or take it.' : 'Is choosing.' }
        const c = a.cards?.[0]
        const disc = pr?.verb === 'DISCARD' || /discard/i.test(pr?.text ?? '')
        if (pr?.kind === 'defend') return c ? { ...base, card: faceOf(c), text: 'Blocked it with ' + cardOf(c).name + '.', tag: ['✓ BLOCKED', 'ok'] as ResultTag } : { ...base, text: 'Takes it.', tag: ['▶ TAKES IT', 'n'] as ResultTag }
        const did = disc ? 'Discarded' : pr?.verb ? pr.verb.charAt(0) + pr.verb.slice(1).toLowerCase() : 'Chose'
        const said = !c ? 'Answered.' : !disc && pr?.verb === 'ON TOP' ? `Put ${cardOf(c).name} on top.` : `${did} ${cardOf(c).name}.`
        return { ...base, ...(c ? { card: faceOf(c) } : {}), text: said, ...(disc && c ? { tag: ['▼ DISCARDED', 'loss'] as ResultTag } : {}) }
      })
      return rows.length ? { card, name: dcCard(card).name, rows } : null
    })()
    if (atkWait) lastAtk.current = atkWait
    const atkBand = atkWait ?? answered
    const rackEl = (
      <RackView seats={seats} onSeat={onSeat} handCount={p.hand.length} power={t.power} onHand={() => turnPage('hand')} toast={toastEl} onLog={() => onLog(true)} passive={pvBar}
        endWait={gs.bg ? (atkWait ? `End turn waits for ${atkWait.rows.filter(r => r.choosing).map(r => r.name).join(' and ')}` : waitNames.length === 1 ? `WAITING ON ${waitNames[0].toUpperCase()}` : `WAITING ON ${waitNames.length || ''}`.trim()) : undefined}
        {...(atkBand ? { answerBand: <AnswerBand attack={faceOf(atkBand.card + '#0')} rows={atkBand.rows} /> } : {})}
        stacks={jld ? rackStacks() : undefined}
        surged={jld ? surgedCount : undefined} medal={myMedal}
        lineUp={lineUp(true)} bought={t.gained.map(c => faceOf(c))} frozen={!!p.heroDown} banner={banner} onHero={() => setHeroOpen(true)} onUndo={onUndo}
        riddler={t.riddler ? { canPay: can && t.power >= 3 && gs.mainDeck.length > 0, onPay: () => void save(s => riddlerGain(s, me)) } : undefined}
        cycle={gs.wol && !gs.wlAges ? { canPay: wolCanCycle(gs, me), used: !!t.mem?.cycled, cost: WL_CYCLE_COST, onPay: () => void save(s => wolCycle(s, me)) } : undefined}
        onEndTurn={() => {
          if (!can || busy) return
          // Justice League Dark: the watching screen slides in over this one ("Which screen" above)
          if (jld) motion.finish()
          else setView('hand')
          void save(s => endTurn(s, me))
        }} />
    )
    // Blackest Night: Rise's pay step (3c), from the discard pile's RISE
    if (risePay && (gs.bn || gs.wol)) {
      const src = faceOf(risePay.inst, false)
      return (
        <RisePayView source={src} does={riseDoes(risePay.inst)} pile={p.discard.length} selected={risePay.sel}
          hand={p.hand.map(c => ({ key: c, card: myHandFace(c) }))} onToggle={key => setRisePay(r => (r ? { ...r, sel: r.sel === key ? null : key } : r))}
          onRead={key => setZoom({ inst: key, from: 'look' })} onBack={() => setRisePay(null)}
          onPay={() => { const r = risePay; if (!r?.sel) return; setRisePay(null); setPileOpen(false); motion.finish(); void save(s => activateDcAbility(s, me, 'rise:' + r.inst + '|' + r.sel)) }} />
      )
    }
    // ── The TAP and ON bars (final_A/dc-pass, Round B 16) and War of Light's commander (W3–W4): base game, Blackest
    // Night and War of Light (Justice League Dark keeps its own rows) ──
    const barData = !jld ? barsOf(gs, me, myTurn && can && !busy, t.power) : null
    const pressIt = (key: string) => { setPillSel(null); motion.finish(); void save(s => activateDcAbility(s, me, key)) }
    const readIt = (inst: string) => { setPillSel(null); setZoom({ inst, from: 'look' }) }
    const noteText = (text: string) => text.split('\n').filter(l => !/^Commander:/.test(l) && !/leave it in front of you for the rest of the game/.test(l)).map(l => l.replace(/^Ongoing:\s*/, '')).join(' ')
    // the tray's USE: the name, and its payoff (after the colon) when the two fit on the button (16p: USE ECLIPSO · +2)
    const pressLabel = pressLabelOf
    let pillNote: React.ReactNode = null
    let pillTray: React.ReactNode = undefined
    const notNow = <SecondaryButton onPress={() => setPillSel(null)}>Not now</SecondaryButton>
    if (barData && pillSel?.kind === 'tap') {
      const x = barData.tap.find(q => q.key === pillSel.key)
      if (x) {
        const c = cardOf(x.inst)
        pillNote = <PillNote anchor={'tap:' + x.key} head={x.sr?.mark === 'reserve' ? c.name.toUpperCase() : x.name} sub={x.passive ? x.passive.sub : <><TypeMark type={c.type} size={11} />{typeLabel[c.type]} · {x.kind === 'pile' ? 'in your discard pile' : 'Ongoing'}</>}
          tag={<HowTag kind={x.kind} />} text={x.passive?.text ?? noteText(faceOf(x.inst, false).text)} hint={x.passive?.hint ?? (x.kind === 'used' ? 'Used this turn · or read the card' : 'Use it from the tray · or read the card')} onClose={() => setPillSel(null)} />
        pillTray = <>{notNow}{x.kind !== 'used' && x.ready
          ? <PrimaryButton anchor="trayAct" onPress={() => pressIt(x.ability)}>{x.passive?.press ?? pressLabel(x.name, x.fx)}</PrimaryButton>
          // a Super-Villain read from here opens as he does on the rack, with what you can do to him
          : <PrimaryButton onPress={() => { if (!x.passive) { readIt(x.inst); return } setPillSel(null); setZoom({ inst: x.inst, from: 'superVillain' }) }}>READ THE CARD</PrimaryButton>}</>
      }
    } else if (barData && pillSel?.kind === 'on') {
      const x = barData.on.find(q => q.key === pillSel.key)
      if (x) {
        const c = cardOf(x.inst)
        pillNote = <PillNote anchor={'on:' + x.key} head={x.name} sub={<><TypeMark type={c.type} size={11} />{typeLabel[c.type]} · {x.icon === 'haunt' ? 'Haunt, in your Crypt' : x.icon === 'pile' ? 'in your discard pile' : c.type === 'location' ? 'Location' : 'Ongoing'}</>}
          text={noteText(faceOf(x.inst, false).text)} onClose={() => setPillSel(null)} />
        pillTray = <>{notNow}<PrimaryButton onPress={() => readIt(x.inst)}>READ THE CARD</PrimaryButton></>
      }
    }
    const pillBarsEl = barData ? (
      <PillBars tap={wlbOn(gs) ? barData.tap.filter(q => q.passive) : barData.tap} on={wlbOn(gs) ? [] : barData.on} cmd={wlbOn(gs) ? null : barData.cmd} sel={pillSel ? (pillSel.kind === 'cmd' ? 'cmd' : pillSel.kind + ':' + pillSel.key) : null}
        // a Location (or any card on the bars) opens in full like the commander, its USE under it; the Super-Villain's passive keeps its note
        onTap={x => { if (x.passive) { setPicking(null); setPillSel({ kind: 'tap', key: x.key }); return } setPillSel(null); motion.finish(); setZoom({ inst: x.inst, from: 'loc' }) }}
        onOn={x => { setPillSel(null); motion.finish(); setZoom({ inst: x.inst, from: 'loc' }) }}
        // the commander opens in full, short of Power too: it can be read, its CALL greyed (the user, 2026-11-28)
        onCmd={() => { const m = barData.cmd; if (!m) return; setPillSel(null); motion.finish(); setZoom({ inst: m.inst, from: 'cmd' }) }} />
    ) : undefined
    // War of Light Balanced: your Battery (three Construct slots, Locations as chips, your Will) in the place of the Ongoing chips
    const barsEl = barData && wlbOn(gs) ? (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
        <Battery b={batteryOf2(gs, me, myTurn && can && !busy, t.power)} onOpen={inst => { setPillSel(null); motion.finish(); setZoom({ inst, from: 'loc' }) }}
          onCommanders={() => { setPillSel(null); const ci = p.wlbCmd ? p.wlbCmd + '#' + me : ''; if (ci && p.locations.includes(ci)) { motion.finish(); setZoom({ inst: ci, from: 'cmd' }); return } setSheet({ kind: 'cmds' }) }} />
        {pillBarsEl}
      </div>
    ) : pillBarsEl
    // Play several: the cards that can be played now (not a Justice League Dark Weakness, nothing Krona's clock locks),
    // and the pick, of cards still in your hand
    const playable = myTurn ? p.hand.filter(c => nextToPlay(gs, me, [c]) === c) : []
    const pickOrder = picking && myTurn && can && !playingAll ? picking.filter(c => playable.includes(c)) : null
    // the tutorial's PLAY ALL: the cards nextPlayAll would play in turn, up to the first that asks
    const startPlayAll = () => {
      const order: string[] = []; let st2: DcState | null = gs
      for (let i = 0; i < 12 && st2; i++) { const r = nextPlayAll(st2, me); if (!r || r.asks) break; order.push(r.card); st2 = playCard(st2, me, r.card) }
      if (!order.length) return
      playQueue.current = order; playAllLast.current = 0; setPlayingAll(true)
    }
    const onHandCard = (key: string) => {
      if (pickOrder && playable.includes(key)) { setPicking(o => (o ?? []).includes(key) ? (o ?? []).filter(c => c !== key) : [...(o ?? []), key]); return }
      motion.finish(); motion.zoomFrom(A.hand(key)); setZoom({ inst: key, from: 'hand' })
    }
    const handEl = (
      <HandView seats={seats} onSeat={onSeat} played={played} power={t.power} note={note} compact={compact} onLog={() => onLog(true)} passive={pvBar}
        {...(millChip ? { mill: millChip } : {})}
        {...(barData ? { bars: barsEl ?? null } : {})}
        {...(myTurn && wolLocked(gs) ? { locked: KRONA_LOCK } : {})}
        {...(pillTray ? { tray: pillTray } : {})}
        playingAll={playingAll} onPlayAll={playingAll ? () => setPlayingAll(false) : can && !busy && !spectator && playable.length >= 2 ? () => { setPillSel(null); if (playAllOnly) startPlayAll(); else setPicking([]) } : undefined}
        {...(playAllOnly ? { playAllOnly } : {})}
        {...(pickOrder ? { pick: { order: pickOrder, off: p.hand.filter(c => !playable.includes(c)), onCancel: () => setPicking(null),
          onConfirm: () => { if (!pickOrder.length) return; playQueue.current = [...pickOrder]; playAllLast.current = 0; setPicking(null); setPlayingAll(true) } } } : {})}
        hand={p.hand.map(c => ({ key: c, card: jld ? { ...faceOf(c), ...footOf(gs, me, c) } : myHandFace(c) }))} onCard={onHandCard}
        chipRow={myChips} toast={toastEl} medal={myMedal} handGap={sealGap} handGlow={glowKey}
        deck={p.deck.length} discard={p.discard.length} onRack={() => turnPage('rack')}
        discardTop={p.discard.length ? faceOf(p.discard[p.discard.length - 1]) : null} rackNew={jld ? rackNew : 0}
        locations={locations} onLocation={openLocation} frozen={!!p.heroDown} banner={banner} onHero={() => setHeroOpen(true)} onUndo={onUndo}
        {...(onUndo && t.played.length ? { undoName: cardOf(t.played[t.played.length - 1]).name } : {})}
        {...(atkWait && p.hand.length <= 4 ? { answers: <AttackAnswers attack={atkWait.name} rows={atkWait.rows} /> } : {})}
        underHero={underCards} onUnder={readUnder} handScroll={handScroll}
        // (Saltroad has no Undying, Delirium or Tithe: no pile rail)
        pileRail={(gs.bn || (gs.wol && gs.wlPool !== 'saltroad')) ? <PileRail discard={p.discard.length} line={thresholdLine(gs, me)} rise={gs.wol ? (myTurn && wolLocked(gs) ? 0 : wolUndyingCards(gs, me).length) : p.discard.filter(c => hasRise(gs, c, me)).length} crypt={(p.crypt ?? []).length}
          {...(gs.wol ? { riseWord: 'UNDYING', ...(wlbOn(gs) ? { plain: true, will: p.wlbWill ?? 0 } : { delirium: wolPileTypeList(gs, me), tithe: wolTithe(gs, me) }) } : {})}
          unburied={gs.bn ? p.discard.some(c => baseId(c) === 'bnUnburied') : false}
          haunts={gs.bn ? (p.crypt ?? []).filter(c => /Haunt —/.test(cardOf(c).text)).length : 0} onHaunts={() => setHauntsOpen(true)}
          onPile={() => setPileOpen(true)} onCrypt={() => setSheet({ kind: 'piles', tab: 'crypt' })} /> : undefined} />
    )
    const handWithNote = pillNote ? <>{handEl}{pillNote}</> : handEl
    // The page you're turning to slides over the one you're leaving, which stays drawn underneath (taps off) until it's
    // covered. The wrapper is always there, so ending the slide doesn't remount the page.
    // the hint's ring goes where the page on screen makes that move
    const openPill = pillSel?.kind === 'cmd' ? 'cmd' : pillSel?.kind === 'tap' ? barData?.tap.find(q => q.key === pillSel.key)?.ability : undefined
    const hintPage: HintPage = pileOpen ? { on: 'pile' } : view === 'rack' ? { on: 'rack' }
      : { on: 'hand', pill: ability => barData?.tap.find(q => q.ability === ability)?.key, ...(openPill ? { open: openPill } : {}) }
    return withHint('turn', hintPage,
      <>
        {under && under !== view ? (
          <div key="under" aria-hidden style={{ position: 'fixed', inset: 0, zIndex: 0, pointerEvents: 'none' }}>{under === 'rack' ? rackEl : handEl}</div>
        ) : null}
        <div key="page" data-dc="page" style={{ position: 'relative', zIndex: 1, boxShadow: under ? '0 0 22px rgba(0,0,0,.45)' : undefined }}>
          {view === 'rack' ? rackEl : handWithNote}
        </div>
        {pileOpen && (gs.bn || gs.wol) ? (
          <DiscardSheet recall={wlbOn(gs) ? (key: string) => !!wlInfo(baseId(key))?.recall : undefined} takes={Object.fromEntries((myTurn && can ? dcAbilities(gs, me) : []).filter(a => a.key.startsWith('dredge:')).map(a => [a.source, { ready: a.ready, onPress: () => { setPileOpen(false); motion.finish(); void save(s => activateDcAbility(s, me, a.key)) } }]))}
            cards={[...p.discard].map(c => ({ key: c, card: faceOf(c) }))} line={thresholdLine(gs, me)} {...(gs.wol ? { ...(wlbOn(gs) ? { plain: true } : { types: wolPileTypeList(gs, me) }), works: wolWorksFromPile, undying: { left: wolUndyingLeft(gs, me), ...(myTurn && wolLocked(gs) ? { locked: KRONA_LOCK } : {}) } } : {})} mine canRise={myTurn && can} handCount={p.hand.length} free={key => risesFree(key, gs)} rises={key => (gs.wol ? wolUndyingPlayable(gs, key, me) : hasRise(gs, key, me))}
            onRise={key => {
              // War of Light's Undying (#306): free, played at once
              if (gs.wol) { setPileOpen(false); motion.finish(); void save(s => activateDcAbility(s, me, 'undying:' + key)); return }
              // Gentleman Ghost needs no discard (#276): no pay step, it rises at once
              if (risesFree(key, gs)) { setPileOpen(false); motion.finish(); void save(s => activateDcAbility(s, me, 'rise:' + key)); return }
              setRisePay({ inst: key, sel: null })
            }} onRead={key => setZoom({ inst: key, from: 'look' })} onClose={() => setPileOpen(false)} onUndo={onUndo} />
        ) : null}
        {hauntsOpen && gs.bn ? (
          <HauntsSheet myTurn={myTurn} onRead={key => setZoom({ inst: key, from: 'look' })} onClose={() => setHauntsOpen(false)}
            haunts={(p.crypt ?? []).filter(c => /Haunt —/.test(cardOf(c).text)).map(c => ({ key: c, card: faceOf(c), went: hauntWent(gs, c) }))}
            rest={(p.crypt ?? []).filter(c => !/Haunt —/.test(cardOf(c).text)).map(c => ({ key: c, card: faceOf(c) }))} />
        ) : null}
      </>,
    )
  }

  // ── S3 · Someone else's turn ── (or yours ending: the player who's next, with nothing played yet)
  const ending = myTurn
  const wid = ending ? foesOf(gs, me)[0] ?? me : t.pid
  const wp = gs.players[wid]
  const next = foesOf(gs, wid)[0]
  const live = [...gs.log].reverse().filter(e => e.n > lastN(gs, x => x.kind === 'turn') && e.kind !== 'turn').slice(0, 2).reverse().map(e => logLine(gs, e)).join(' ')
  const turnAway = isAway(wid)
  const liveLine = live || (ending ? 'Your turn is ending.' : `${wp?.name ?? ''} is choosing what to play.`)
  const skip: (() => void) | undefined = undefined
  // ── Justice League Dark (round 3 §3): the ribbon, the stacks as icons, the Line-Up as a grid; no bottom bar ──
  if (jld) {
    const shown = ending ? [] : played
    const latest = [...shown].reverse().find(c => !c.gone)?.card
    const readPlayed = (key: string) => setZoom({ inst: key.split('@')[0], from: 'look' })
    const sv = gs.superVillains[0]
    const icons = {
      sv: sv ? { card: gs.svFaceUp ? { ...faceOf(sv), cost: svShown(gs, sv), ...svWorth(gs, sv) } : undefined, faceDown: !gs.svFaceUp, cost: gs.svFaceUp ? svShown(gs, sv) : '?',
        ...(gs.svFaceUp ? { onOpen: () => { motion.finish(); setZoom({ inst: sv, from: 'superVillain' }) } } : {}) } : null,
      ritual: gs.kicks.length ? { face: faceOf(gs.kicks[gs.kicks.length - 1]), count: gs.kicks.length, onOpen: () => { motion.finish(); setZoom({ inst: gs.kicks[gs.kicks.length - 1], from: 'kick' }) } } : null,
      zone: { count: gs.transformZone?.length ?? 0, onOpen: () => setSheet({ kind: 'zone', tab: 'zone' }) },
      mainDeck: gs.mainDeck.length,
    }
    return (
      <div data-dc="page" style={{ position: 'relative' }}>
        <WatchNight seats={seats} note={next === me ? 'You’re next' : undefined} name={wp?.name ?? ''} onLog={() => onLog(true)} bought={!ending && t.gained.length ? faceOf(t.gained[t.gained.length - 1]) : null}
          // your hand is a tap on your seat pill (no bottom bar); another seat opens that player
          onSeat={id => (id === me ? setSheet({ kind: 'piles', tab: 'hand' }) : setSheet({ kind: 'player', pid: id }))}
          power={ending ? 0 : t.power} played={shown} live={liveLine} latest={latest}
          away={turnAway ? 'Away · phone closed' : undefined} onSkip={skip}
          onRibbon={() => { motion.finish(); setSpellOpen(true) }}
          lineUp={lineUp(false)} surged={surgedCount} icons={icons}
          medal={wp ? { count: wp.scorePile.length, onOpen: () => setSheet({ kind: 'player', pid: wid }), label: 'theirs', fill: medalFill(wid) } : undefined}
          toast={toastEl} banner={banner} />
        {spellOpen ? <SpellSheet still={shownLast.current === 'zoom'} name={wp?.name ?? ''} played={shown} power={ending ? 0 : t.power} onCard={readPlayed} onClose={() => setSpellOpen(false)}
          tab={spellTab} onTab={setSpellTab} log={<LogRows turns={logTurns(gs)} onCard={inst => setZoom({ inst, from: 'look' })} onLongCard={inst => longZoom({ inst, from: 'look' })} />} /> : null}
      </div>
    )
  }
  return (
    <div data-dc="page" style={{ position: 'relative' }}>
    <WatchView seats={seats} onSeat={onSeat} note={next === me ? 'You’re next' : undefined} name={wp?.name ?? ''} onLog={() => onLog(true)} passive={pvBar}
      onRibbon={() => { motion.finish(); setSpellOpen(true) }} latest={ending ? undefined : [...played].reverse().find(c => !c.gone)?.card}
      away={turnAway}
      power={ending ? 0 : t.power} played={ending ? [] : played} bought={!ending && t.gained.length ? faceOf(t.gained[t.gained.length - 1]) : null}
      live={liveLine} lineUp={lineUp(false)}
      youHero={heroName(p.hero)} handCount={p.hand.length} onHand={() => setSheet({ kind: 'piles', tab: 'hand' })} underHero={underCards} onUnder={readUnder}
      chipRow={jld ? (
        <LocationChips locations={wp ? wp.locations.map(l => faceOf(l)) : []} onOpen={openInPlay} label={['IN FRONT', 'OF ' + (wp?.name ?? '').toUpperCase()]}
          borrowed={ending ? [] : borrowedChips(t.pid).map(b => (b.note.startsWith(p.name + "'s") ? { ...b, note: 'Yours · lent till end of turn' } : b))} />
      ) : undefined} toast={toastEl}
      medal={jld && wp ? { count: wp.scorePile.length, onOpen: () => setSheet({ kind: 'player', pid: wid }), label: 'theirs', fill: medalFill(wid) } : undefined}
      onSkip={skip}
      banner={banner} onHero={() => setHeroOpen(true)} />
    {spellOpen ? <SpellSheet still={shownLast.current === 'zoom'} name={wp?.name ?? ''} played={ending ? [] : played} power={ending ? 0 : t.power} onCard={key => setZoom({ inst: key.split('@')[0], from: 'look' })} onClose={() => setSpellOpen(false)}
      tab={spellTab} onTab={setSpellTab} log={<LogRows turns={logTurns(gs)} onCard={inst => setZoom({ inst, from: 'look' })} onLongCard={inst => longZoom({ inst, from: 'look' })} />} /> : null}
    </div>
  )
})

/** Stepped out of a choice: a gold pill above the bar, back to it. */
/** the tray's USE: the name, and its payoff (after the colon) when the two fit on the button (16p: USE ECLIPSO · +2) */
function pressLabelOf(name: string, fx: string): string { const pay = fx.split(':').pop()!.trim().toUpperCase(); const full = 'USE ' + name + (pay ? ' · ' + pay : ''); return full.length <= 20 ? full : 'USE ' + name }

function BackToCall({ name, onPress, card, line }: { name: string; onPress: () => void
  /** Round A 8c: the asking card's thumb and where you are (The Penguin · discard 2 · 1 picked): design's gold bar over the tray */
  card?: string; line?: string }) {
  if (card) return (
    <div style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 46, padding: '8px 12px calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 8px)', background: color.ink, borderTop: '3px solid ' + color.gold }}>
      <button onClick={onPress} className="dc-anim dc-rise dc-ease-out" style={{ width: '100%', minHeight: 56, display: 'flex', alignItems: 'center', gap: 10, padding: '4px 12px 4px 6px', textAlign: 'left',
        background: color.gold, color: color.ink, border: '2.5px solid ' + color.ink, borderRadius: 8, boxShadow: '3px 3px 0 #000', cursor: 'pointer' }}>
        <Thumb card={faceOf(card)} w={32} h={44} />
        <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ fontFamily: font.display, fontSize: 21, letterSpacing: '.04em', lineHeight: 1 }}>BACK TO THE QUESTION</span>
          {line ? <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{line}</span> : null}
        </span>
      </button>
    </div>
  )
  return (
    // placed by the wrapper; the button rises (an animated element never carries its own transform)
    <div style={{ position: 'fixed', left: 12, right: 12, bottom: 'calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 82px)', zIndex: 46, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
    <button onClick={onPress} className="dc-anim dc-rise dc-ease-out"
      style={{ pointerEvents: 'auto', maxWidth: '100%', minHeight: 44, padding: '0 16px', background: color.gold, color: color.ink, border: '2.5px solid ' + color.ink, borderRadius: 24,
        boxShadow: '3px 3px 0 #000', fontFamily: font.display, fontSize: 18, letterSpacing: '.04em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', cursor: 'pointer' }}>
      ▶ BACK TO YOUR CALL · {name.toUpperCase()}
    </button>
    </div>
  )
}

/** Which pile a card a prompt offers is in, from the asked player's side: a tab label. */
function pileOf(st: DcState, me: string, inst: string): string {
  const p = st.players[me]
  if (p.hand.includes(inst)) return 'Hand'
  if (p.discard.includes(inst)) return 'Discard'
  if (st.lineUp.includes(inst)) return 'Line-Up'
  if (p.scorePile.includes(inst)) return 'Score pile'
  if (p.locations.includes(inst)) return 'In play'
  if (p.deck.includes(inst)) return 'Deck'
  if (st.turn?.playedInsts.includes(inst)) return 'Played'
  if (st.destroyed.includes(inst)) return 'Destroyed'
  return 'Revealed'
}

/** How a card got into the score pile, for its row (README 07). */
function sealedHow(from: string | undefined): string {
  if (from === 'defeated') return 'Defeated'
  if (from === 'played') return 'Sealed from your play area'
  return from ? fromWord(from).replace(/^From /, 'Sealed from ') : 'Sealed'
}

/** Every card a player holds, anywhere but the score pile's companions in play. */
const ownedOf = (q: DcState['players'][string]) => [...q.hand, ...q.deck, ...q.discard, ...q.locations, ...q.scorePile]

/** Where a Sealed or Transformed card came from, in words. */
function fromWord(from: string | undefined): string {
  switch (from) {
    case 'hand': return 'From your hand'
    case 'discard': return 'From your discard pile'
    case 'deck': return 'From your deck'
    case 'played': case 'locations': return 'From your play area'
    case 'lineUp': return 'From the Line-Up'
    case 'mainDeck': return 'From the main deck'
    case 'destroyed': return 'From the destroyed pile'
    case 'scorePile': return 'From your score pile'
    case 'transformZone': return 'From the Transformation Zone'
    case 'kick': return 'From the Mystic Ritual stack'
    default: return 'Sealed'
  }
}

/** Justice League Dark: the strip at the foot of a card in your hand (TRANSFORM READY, or a Weakness to return). */
function footOf(st: DcState, me: string, inst: string): Partial<ReturnType<typeof faceOf>> {
  if (baseId(inst) === 'weaknessJld') {
    const enough = st.players[me].hand.length >= 3
    return { foot: { text: enough ? '↩ DISCARD 2 TO RETURN' : 'NEED 2 OTHER CARDS', tone: 'muted' } }
  }
  return transformReady(st, me, inst) ? { foot: { text: 'TRANSFORM READY', tone: 'mystic' } } : {}
}

/** Justice League Dark: the line under a card read in full: what it Transforms into and where that is, what it Reverts
 *  to, a Nemesis's Reward. */
function zoomNote(st: DcState, me: string, inst: string, isSv: boolean): string {
  const c = cardOf(inst)
  const parts: string[] = []
  // a Nemesis's attack and Reward are left out of its text drawn in full (view.ts textOf): they're here, a line each
  if (c.superVillain && c.firstAppearance) parts.push(`First Appearance${isSv ? ' (already happened)' : ''} — Attack: ${c.firstAppearance}`)
  if (c.superVillain && c.reward) parts.push(`Reward: ${c.reward}`)
  for (const into of c.transformsInto ?? []) {
    const src = transformSource(st, me, into)
    const name = into === 'mysticRitual' ? 'a Mystic Ritual' : faceOf(into).name
    parts.push(`Transforms into ${name}: ${src === 'character' ? 'put in front of you' : src ? (src.from === 'scorePile' ? 'from your score pile' : src.from === 'transformZone' ? 'from the Transformation Zone' : src.from === 'kick' ? 'from its stack' : 'from the destroyed pile') : 'none left'}.`)
  }
  if (c.revertsTo) parts.push(`Reverts to ${faceOf(c.revertsTo).name}, from your score pile.`)
  return parts.join('\n')
}

const typeWord = (inst: string) => {
  const c = cardOf(inst)
  return c.superVillain ? dcWord('SUPER-VILLAIN') : (dcSkin() === 'salt' ? typeLabel[c.type] || c.type : c.type).toUpperCase()
}

/** "Priya blocked with Lasso of Truth · Jo is deciding", for the attack screen. */
function othersLine(st: DcState, me: string, isAway: (id: string) => boolean): string {
  const pend = promptOf(st, me)?.pending ?? attackOn(st, me)?.pending
  if (!pend) return ''
  const parts: string[] = []
  for (const id of Object.keys(pend.prompts)) {
    if (id === me) continue
    const name = st.players[id]?.name ?? ''
    const a = pend.answers[id]
    if (a) parts.push(a.cards.length && pend.prompts[id].kind === 'defend' ? `${name} blocked with ${cardOf(a.cards[0]).name}` : `${name} took it`)
    else if (isAway(id)) parts.push(`${name} is away · waiting for them`)
    else parts.push(`${name} is deciding`)
  }
  return parts.join(' · ')
}

/** What a Rise card will do, for Rise's pay step (3c): its effect from the pile, then where it goes. */
function riseDoes(inst: string): string {
  const c = cardOf(inst)
  const fx = c.text.split('\n').filter(l => !/^Rise\./.test(l)).map(l => l.replace(/\.$/, '')).join(', ')
  const dies = c.blBack ? 'destroy it (it flips to its Black Lantern side, into your hand)' : 'destroy it (to your Crypt)'
  return `Plays from your discard pile: ${fx.charAt(0).toLowerCase() + fx.slice(1)}. Then ${dies}.`
}

/** Blackest Night's flips (frames 6a, 6b): each new `rebirth` in the log, one at a time: its owner gets the takeover,
 *  everyone else the band. A flip from before this phone joined isn't replayed. */
function BnFlips({ gs, me, wait, onUp }: { gs: DcState; me: string; wait: boolean; onUp: (up: boolean) => void }) {
  const seen = useRef(gs.log.reduce((m, e) => Math.max(m, e.n), 0))
  const [flip, setFlip] = useState<DcState['log'][number] | null>(null)
  // cards being shown come first; once the flip is up it stays until it's done
  const [live, setLive] = useState(false)
  useEffect(() => { if (!flip) setLive(false); else if (!wait) setLive(true) }, [flip, wait])
  useEffect(() => { onUp(live && !!flip); return () => onUp(false) }, [live, flip, onUp])
  useEffect(() => {
    if (flip) return
    // a Black Lantern side coming back as its hero is the motion's quick turn (RESTORED!, MOTION_ROUND_W W3), not this takeover
    const next = gs.log.find(e => e.kind === 'rebirth' && e.n > seen.current && !(e.card && cardOf(e.card).blFront))
    if (next) { seen.current = next.n; setFlip(next) }
  }, [gs.log, flip])
  if (!flip?.card || !flip.to || !live) return null
  const front = faceOf(flip.card, false)
  const back = faceOf(flip.to + '#' + flip.card.split('#')[1], false)
  const owner = gs.players[flip.by]?.name ?? ''
  if (flip.by === me) {
    return <ScreenFx key={flip.n} enter={false}><BlackLanternView front={front} back={back} onDone={() => { fadeScene(0.5); setFlip(null) }} toPile={!!gs.wol}
      caption={gs.wol ? `Your ${front.name} was destroyed. Its Black Lantern side goes into your discard pile.` : `Your ${front.name} was destroyed. It comes back to your hand as its other side.`} /></ScreenFx>
  }
  // what destroyed it: the last card its owner played before it fell (itself, after a Rise)
  const cause = [...gs.log].reverse().find(e => e.n < flip.n && (e.kind === 'play' || e.kind === 'replay') && e.card)
  const how = !cause?.card ? 'Destroyed' : cause.card === flip.card ? 'Destroyed as it rose' : `Destroyed by ${gs.players[cause.by]?.name ?? ''}’s ${cardOf(cause.card).name}`
  return <RoseBand key={flip.n} back={back} onDone={() => setFlip(null)}
    title={`${owner.toUpperCase()}’S ${front.name.toUpperCase()} ROSE`} line={`${how}. Back in ${owner}’s ${gs.wol ? 'discard pile' : 'hand'} as ${back.name}.`} />
}
