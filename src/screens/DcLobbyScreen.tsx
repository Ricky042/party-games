import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { dcCue, lobbySeen } from '../components/dc/sound'
import { WL_HEROES, WL_MAIN_DECK } from '../data/dcWolCards'
import type { useGame } from '../hooks/useGame'
import { ConfirmRoomExit } from '../components/shared'
import { DcFrame, Label } from '../components/dc/Frame'
import { BottomBar, PrimaryButton, SecondaryButton, WaitingButton } from '../components/dc/BottomBar'
import { color, font, night, onGround, setDcSkin, shadow } from '../components/dc/tokens'
import { wolViewArgs } from '../components/dc/view'
import { DcNight } from '../components/dc/night'
import type { DcLength, DcSet } from '../types/dc'
import { DC_MAX_PLAYERS, DC_MIN_PLAYERS, buildDcBot, dcPatch, nemesisCounts, setDcBaseOptions, setDcOptions, startDcRandomOrder } from '../utils/dcLogic'
import { CHIP_TEXT, useListing } from '../components/openRooms/Listing'
import { LanternRingMark } from '../components/dc/bnMarks'
import { viewH } from '../design/simulate'
import { PlayersFirstLobby, SetupSheet, type BotControls } from '../components/dc/DcLobbyPass'
import { levelIn, levelsFor, lobbySetOf } from '../utils/dc/bots/levels'
const BOT_NAMES = ['Alfred', 'Oracle', 'Robin', 'Cyborg', 'Zatanna', 'Vixen', 'Starfire', 'Raven']
import { BN_REVISED } from '../data/dcBnRevised'
import { ChallengeEntry, ChallengeSheet, playedToday, type ChallengePick } from '../components/dc/ChallengeViews'
import { clearChallengesOpen, readDaily, readLadder, wantsChallengesOpen } from '../components/dc/ladderStore'
import { reportPendingDaily, runChallenge, runError } from '../components/dc/challengeRun'
import { rungById, type ChallengeSet } from '../utils/dc/challenge'
import { dayKey } from '../utils/board/daily'

type GameHook = ReturnType<typeof useGame>

/**
 * The DC Deck-Building Game's lobby (HANDOFF_DC.md S1): the masthead, the room code to read out, the seats, and Start
 * for the host once two to five are here. Heroes are dealt at Start (the reveal is the game screen's, 1c). The host
 * picks the set, Base set or Justice League Dark, and for Justice League Dark the length (final_A/dc-jld/README.md
 * 01); choosing Justice League Dark turns the lobby to the night edition at once. Guests see the choice, read-only.
 */
export function DcLobbyScreen({ game }: { game: GameHook }) {
  const { dcGameState: gs, dcAmHost, myPlayerId, updateRoomPaths, leaveGame, closeRoom } = game
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  const [error, setError] = useState<string | undefined>()
  // the setup sheet (Round B 10a2), the host's
  const [setupOpen, setSetupOpen] = useState(false)
  // Solo challenges (docs/games/dc.md): the sheet, what it has picked, which ladder it shows, and a start under way
  const [chOpen, setChOpen] = useState(wantsChallengesOpen)
  useEffect(() => clearChallengesOpen(), [])
  const [pick, setPick] = useState<ChallengePick | null>(null)
  const [chSet, setChSet] = useState<ChallengeSet>(() => (gs?.wol ? 'wol' : 'base'))
  const [chBusy, setChBusy] = useState<string | null>(null)
  const [chNote, setChNote] = useState<string | undefined>()
  const [chOffline, setChOffline] = useState(false)
  const [chTaken, setChTaken] = useState<string | undefined>()
  const [ladder, setLadder] = useState(readLadder)
  const [daily, setDaily] = useState(readDaily)
  // a ranked daily the server hasn't counted yet (offline at the end screen) is reported again here
  useEffect(() => { void reportPendingDaily().then(ok => { if (ok) setDaily(readDaily()) }) }, [])
  const today = dayKey(Date.now())
  const listing = useListing()
  // this phone watched the lobby: the opening and the draft may play for it. A seat arriving or leaving sounds only against the
  // count it saw when it got here (never at mount).
  const room = gs?.roomCode
  const seatCount = gs ? gs.seatOrder.filter(id => gs.players[id]).length : -1
  const prevSeats = useRef(-1)
  useEffect(() => { if (room) lobbySeen.add(room) }, [room])
  useEffect(() => {
    if (seatCount < 0) return
    if (prevSeats.current >= 0 && seatCount !== prevSeats.current) dcCue(seatCount > prevSeats.current ? 'join' : 'leave')
    prevSeats.current = seatCount
  }, [seatCount])
  // Saltroad's skin while its switch is on (tokens only: the lobby's layout is the same), put back on the way out unless a
  // Saltroad game has taken over the screen (it sets its own as it draws)
  useEffect(() => () => { if (!wolViewArgs()[3]) setDcSkin('dc') }, [])
  if (!gs) return null
  setDcSkin(gs.wlPool === 'saltroad' && gs.set !== 'jld' ? 'salt' : 'dc')
  const seats = gs.seatOrder.filter(id => gs.players[id])
  const jld = gs.set === 'jld'
  const max = DC_MAX_PLAYERS
  const open = Math.max(0, max - seats.length)

  async function choose(set: DcSet, length?: DcLength) {
    if (!gs || !dcAmHost) return
    const next = setDcOptions(gs, set, length)
    if (next) await updateRoomPaths(dcPatch(gs, next))
  }
  // the base set's: Blackest Night shuffled in (always drafted), and the hero draft
  async function chooseBase(o: { bn?: boolean; wol?: boolean; draft?: boolean; printed?: boolean; hints?: boolean; grades?: boolean; ages?: boolean; saltroad?: boolean; balanced?: boolean; forge?: boolean }) {
    if (!gs || !dcAmHost) return
    const next = setDcBaseOptions(gs, o)
    if (next) await updateRoomPaths(dcPatch(gs, next))
  }
  const lengths: [DcLength, string, string][] = (() => {
    const total = (l: DcLength) => nemesisCounts(l, Math.max(2, seats.length)).reduce((a, b) => a + b, 0)
    const five = seats.length >= 5 ? ' · one fewer L3' : ''
    return [
      ['standard', 'STANDARD', total('standard') + ' villains · L1–4' + five],
      ['short', 'SHORT', total('short') + ' · no Level 4'],
      ['extended', 'EXTENDED', total('extended') + ' · +1 L2, +1 L3'],
    ]
  })()

  async function start() {
    if (!gs) return
    const next = startDcRandomOrder(gs)
    if (!next) { setError(`Two to ${max} players are needed to start${seats.length > max ? ' this set' : ''}.`); return }
    setError(undefined)
    // a new game starts with an empty CHAT (the last game's messages were kept for it)
    void game.dcTalk?.clearChat().catch(() => {})
    try { await updateRoomPaths(dcPatch(gs, next)) } catch { setError('Couldn’t start the game. Check your connection and try again.') }
  }

  // Bots (the user, 2026-11-13): the host adds one to an open seat, changes how well it plays, or removes it. A bot is a
  // seat the host's phone plays; it is written once here and never touched by presence.
  const botControls: BotControls = {
    onAdd: () => {
      if (seats.length >= max) return
      const used = new Set(Object.values(gs.players).map(p => p.name))
      const name = BOT_NAMES.find(n => !used.has(n)) ?? `Bot ${seats.length}`
      const id = `bot${Date.now().toString(36)}`
      void updateRoomPaths({ [`players/${id}`]: buildDcBot(id, name, 'medium', seats.length), seatOrder: [...seats, id] })
    },
    onLevel: id => {
      const levels = levelsFor(lobbySetOf(gs), !!gs.wlAges || gs.wlPool === 'forge', gs.wlPool === 'balanced')
      const at = levels.indexOf(levelIn(gs.players[id]?.bot ?? 'medium', lobbySetOf(gs), !!gs.wlAges || gs.wlPool === 'forge', gs.wlPool === 'balanced'))
      void updateRoomPaths({ [`players/${id}/bot`]: levels[(at + 1) % levels.length] })
    },
    onRemove: id => { void updateRoomPaths({ [`players/${id}`]: null, seatOrder: seats.filter(x => x !== id) }) },
  }

  // Solo challenges: the host alone at the table (bots are fine) picks a ladder's rung or today's deal; the deal is
  // dealt from its seed against one bot (challengeRun.ts)
  // (no challenges in Lantern Ages: the ladders are dealt for the plain sets)
  const alone = !gs.wlAges && seats.every(id => id === myPlayerId || !!gs.players[id].bot)
  const openChallenges = () => { setLadder(readLadder()); setDaily(readDaily()); setChNote(undefined); setChOffline(false); setPick(null); setChOpen(true) }
  const closeChallenges = () => { if (!chBusy) { setChOpen(false); setPick(null); setChNote(undefined); setChOffline(false) } }
  async function playChallenge(unranked = false) {
    if (!gs || !pick || chBusy) return
    const rung = pick.kind === 'rung' ? rungById(pick.id) : undefined
    if (pick.kind === 'rung' && !rung) return
    const champion = pick.kind === 'daily' || rung?.level === 'champion'
    setChBusy(champion ? 'LOADING THE CHAMPION…' : 'DEALING…')
    setChNote(undefined)
    const r = await runChallenge({
      gs, me: myPlayerId, start: rung ? { kind: 'rung', rung } : { kind: 'daily', key: today, unranked },
      write: updateRoomPaths, clearChat: () => { void game.dcTalk?.clearChat().catch(() => {}) },
    })
    setChBusy(null)
    if (r.ok) { setChOpen(false); setPick(null); setChOffline(false); return }
    setChOffline(r.reason === 'offline')
    if (r.reason === 'taken') { setChTaken(r.room ?? '—'); setPick(null) }
    setChNote(runError(r))
  }
  const showChallenges = chOpen && dcAmHost && alone

  // The base game (Blackest Night, War of Light): players first, THE GAME card and the setup sheet (final_A/dc-pass,
  // Round B 10a–10b2, Round W W9a–b). Justice League Dark keeps the lobby below.
  if (!jld) {
    const listed = listing?.state === 'on'
    const g = { bn: !!gs.bn, wol: !!gs.wol, printed: !!gs.bnPrinted, draft: !!gs.draft, listed: !!listing && listing.state !== 'off', hints: !!gs.champHints, grades: !!gs.champGrades, ages: !!gs.wlAges, salt: gs.wlPool === 'saltroad', balanced: gs.wlPool === 'balanced', forge: gs.wlPool === 'forge' }
    const openLine = !listing ? '' : listing.state === 'on' ? 'Listed · anyone can join' : listing.state === 'off' ? 'Not listed' : CHIP_TEXT[listing.state]
    return (
      <DcFrame>
        <PlayersFirstLobby code={gs.roomCode} max={max} g={g} host={dcAmHost} listed={listed} onChange={() => setSetupOpen(true)} bots={botControls}
          challenge={dcAmHost && alone ? <ChallengeEntry ladder={ladder} daily={daily} today={today} onOpen={openChallenges} /> : undefined}
          seats={seats.map(id => ({ id, name: gs.players[id].name, you: id === myPlayerId, host: !!gs.players[id].isHost, via: !!gs.players[id].viaList, away: gs.players[id].connected === false && !gs.players[id].bot, ...(gs.players[id].bot ? { bot: levelIn(gs.players[id].bot!, lobbySetOf(gs), !!gs.wlAges || gs.wlPool === 'forge', gs.wlPool === 'balanced') } : {}) }))} />
        {error ? <div role="alert" style={{ flex: 'none', fontFamily: font.body, fontWeight: 700, fontSize: 13, color: color.stamp }}>{error}</div> : null}
        {setupOpen && dcAmHost ? (
          <SetupSheet g={g} jld={false} revisedCount={Object.keys(BN_REVISED).length} wlStats={WL_SET_STATS} openLine={openLine} onClose={() => setSetupOpen(false)}
            onGame={toJld => { if (toJld) { setSetupOpen(false); void choose('jld') } }}
            onBn={() => void chooseBase({ bn: !gs.bn })} onWol={() => void chooseBase({ wol: gs.wlPool === 'saltroad' || gs.wlPool === 'balanced' || gs.wlPool === 'forge' || !gs.wol })}
            onPrinted={printed => void chooseBase({ printed })} onDraft={() => void chooseBase({ draft: !gs.draft })}
            onHints={() => void chooseBase({ hints: !gs.champHints })}
            onGrades={() => void chooseBase({ grades: !gs.champGrades })}
            onAges={() => void chooseBase({ ages: !gs.wlAges })}
            onSalt={() => void chooseBase({ saltroad: gs.wlPool !== 'saltroad' })}
            onBalanced={() => void chooseBase({ balanced: gs.wlPool !== 'balanced' })}
            onForge={() => void chooseBase({ forge: gs.wlPool !== 'forge' })}
            {...(listing?.isHost ? { onListed: listing.toggle } : {})} />
        ) : null}
        {showChallenges ? (
          <ChallengeSheet ladder={ladder} daily={daily} today={today} set={chSet} onSet={set => { setChSet(set); if (pick?.kind === 'rung') setPick(null) }}
            pick={pick} onPick={p => { setPick(p); setChNote(undefined); setChOffline(false) }} {...(chTaken && !playedToday(daily, today) ? { taken: chTaken } : {})}
            {...(chNote ? { note: chNote } : {})} onClose={closeChallenges} />
        ) : null}
        <BottomBar>
          {showChallenges ? (chBusy ? <WaitingButton>{chBusy}</WaitingButton> : chOffline ? <>
            <SecondaryButton sfx="press" onPress={() => void playChallenge(true)}>Play unranked</SecondaryButton>
            <PrimaryButton sfx="startGame" onPress={() => void playChallenge()}>TRY AGAIN</PrimaryButton>
          </> : <>
            <SecondaryButton sfx="sheetClose" onPress={closeChallenges}>Close</SecondaryButton>
            {pick ? <PrimaryButton sfx="startGame" onPress={() => void playChallenge()}>{pick.kind === 'daily' ? 'PLAY TODAY’S DEAL' : `PLAY RUNG ${rungById(pick.id)?.n ?? ''} ›`}</PrimaryButton>
              : <WaitingButton>PICK A CHALLENGE</WaitingButton>}
          </>) : setupOpen && dcAmHost ? <PrimaryButton sfx="sheetClose" onPress={() => setSetupOpen(false)}>DONE</PrimaryButton> : <>
            <SecondaryButton sfx="leave" onPress={() => setConfirming(dcAmHost ? 'close' : 'leave')}>Leave</SecondaryButton>
            {dcAmHost
              ? (seats.length >= DC_MIN_PLAYERS ? <PrimaryButton sfx="startGame" onPress={start}>START · {seats.length} PLAYERS</PrimaryButton> : <WaitingButton>WAITING FOR PLAYERS</WaitingButton>)
              : <button disabled style={{ flex: 1, minWidth: 0, height: 52, border: '2.5px dashed ' + color.mutedOnInk, background: 'transparent', borderRadius: 6, fontFamily: font.body, fontWeight: 700, fontSize: 15, color: color.mutedOnInk, whiteSpace: 'nowrap' }}>Waiting for the host to start</button>}
          </>}
        </BottomBar>
        {confirming && (
          <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
            onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? closeRoom() : leaveGame()) }} />
        )}
      </DcFrame>
    )
  }

  // design_handoff_blackest_night S1 (frames 1a–1d): the game switch, the add-on shelf (base game), JLD's length, the
  // HERO DRAFT and OPEN ROOM switches, then the seats in two columns
  const tight = viewH() < 700
  const draftOn = !!gs.draft && !jld
  const added = (gs.bn ? 1 : 0) + (gs.wol ? 1 : 0)
  return (
    <DcNight.Provider value={jld}>
    <DcFrame topBand={!jld}>
      {/* Masthead: the price box and the title; JLD's night band carries its name under the title */}
      <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 10, minHeight: 43,
        ...(jld ? { margin: 'calc(-10px - var(--dc-safe-top, var(--pg-safe-top, env(safe-area-inset-top, 0px)))) -12px 0', padding: 'calc(10px + var(--dc-safe-top, var(--pg-safe-top, env(safe-area-inset-top, 0px)))) 12px 8px',
          background: night.band, borderBottom: '2px solid ' + night.mystic, color: color.card } : {}) }}>
        <div style={{ color: color.ink, flex: 'none', background: color.white, border: '2px solid ' + color.ink, padding: '3px 6px', textAlign: 'center', lineHeight: 1 }}>
          <div style={{ fontFamily: font.display, fontSize: 18 }}>2–{max}</div>
          <div style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10.5, letterSpacing: '.06em' }}>HEROES</div>
        </div>
        <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <div style={{ fontFamily: font.display, fontSize: 30, letterSpacing: '.04em', lineHeight: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>DC DECK-BUILDING</div>
          {jld ? <div style={{ fontFamily: font.display, fontSize: 15, letterSpacing: '.05em', lineHeight: 1, color: night.mystic }}>JUSTICE LEAGUE DARK</div> : null}
        </div>
      </div>

      {/* The room code, LISTED beside it while the room is in Open rooms (our codes are six letters, design drew four:
          the chip sits after the code, not over it). At 667 the label goes on the same line. */}
      <div style={{ color: color.ink, flex: 'none', margin: '0 -1px', background: color.white, border: '2.5px solid ' + color.ink, boxShadow: '4px 4px 0 ' + color.ink,
        transform: 'rotate(-1deg)', padding: tight ? '6px 10px' : '8px 10px', display: 'flex', flexDirection: tight ? 'row' : 'column', alignItems: tight ? 'center' : 'stretch', gap: tight ? 10 : 2 }}>
        <div style={{ flex: 'none', textAlign: 'center', fontFamily: font.body, fontWeight: 700, fontSize: 12, letterSpacing: '.12em' }}>ROOM CODE</div>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'flex-end', gap: 8 }}>
          <div style={{ flex: 1, minWidth: 0 }}><FitCode code={gs.roomCode} max={tight ? 48 : 64} /></div>
          <DcListedChip />
        </div>
      </div>

      {/* The game: two games, the base game or Justice League Dark */}
      <GameSwitch jld={jld} readOnly={!dcAmHost} onPick={set => void choose(set)} />

      {jld ? (
        <>
          <Label note="Kickstarter cards always in">LENGTH</Label>
          <Segments label="Game length" readOnly={!dcAmHost} height={52} night
            items={lengths.map(([id, label, sub]) => ({ id, label, sub, on: (gs.length ?? 'standard') === id }))}
            onPick={id => void choose('jld', id as DcLength)} />
          <div style={{ flex: 'none', border: '2px dashed ' + color.mutedOnInk, borderRadius: 6, padding: '8px 10px', fontFamily: font.body, fontWeight: 600, fontSize: 12.5, lineHeight: 1.3, color: color.mutedOnInk }}>
            Expansions add to the base game. Switch to BASE GAME to add Blackest Night.
          </div>
        </>
      ) : (
        <>
          <Label note={dcAmHost ? `Tap any number · ${added} added` : 'The host adds sets'}>ADD TO THE BASE GAME</Label>
          <div style={{ flex: 'none', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <AddOn name="BLACKEST NIGHT" line="The dead rise. Your discard pile is a second hand." added={!!gs.bn} tight={tight} readOnly={!dcAmHost}
              onToggle={() => void chooseBase({ bn: !gs.bn })}
              extra={gs.bn ? <BaseCards tight={tight} printed={!!gs.bnPrinted} readOnly={!dcAmHost} onPick={printed => void chooseBase({ printed })} /> : undefined} />
            {/* War of Light, in the slot Task Force X was kept for: played alone, so it and Blackest Night take each other out */}
            <AddOn name="WAR OF LIGHT" line="Every Corps at war. Played on its own." stats={WL_STATS} added={!!gs.wol} tight={tight} readOnly={!dcAmHost}
              onToggle={() => void chooseBase({ wol: !gs.wol })} />
            <AddOn name="SALTROAD" line="Prototype · desert caravans on the War of Light engine." added={gs.wlPool === 'saltroad'} tight={tight} readOnly={!dcAmHost}
              onToggle={() => void chooseBase({ saltroad: gs.wlPool !== 'saltroad' })} />
            <AddOn name="APOKOLIPS" line="Darkseid’s law binds everyone." soon tight={tight} />
          </div>
        </>
      )}

      {/* HERO DRAFT (not with Justice League Dark, the user's call) and OPEN ROOM */}
      <div style={{ flex: 'none', display: 'flex', gap: 8 }}>
        {jld ? null : <LobbySwitch name="HERO DRAFT" line="Players + 1 heroes, pick in turn" on={draftOn} readOnly={!dcAmHost} night={false} onToggle={() => void chooseBase({ draft: !gs.draft })} />}
        <OpenRoomSwitch night={jld} />
      </div>

      <Label onInk={jld} note={jld ? 'Each is dealt 2 characters at Start' : draftOn ? 'Heroes are drafted at Start' : 'Heroes are dealt at Start'}>AT THE TABLE · {seats.length} OF {max}</Label>

      {/* Seats (flex), two columns, then the open seat */}
      <div style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', display: 'grid', gridTemplateColumns: '1fr 1fr', gridAutoRows: tight ? 40 : 44, gap: 8, alignContent: 'start' }}>
        {seats.map(id => {
          const p = gs.players[id]
          const you = id === myPlayerId
          const away = p.connected === false && !p.bot
          return (
            <div key={id} style={{ minWidth: 0, display: 'flex', alignItems: 'center', gap: tight ? 5 : 8, padding: tight ? '0 5px' : '0 8px',
              background: color.card, color: color.ink, border: '2px ' + (away ? 'dashed' : 'solid') + ' ' + color.ink, borderRadius: 5, boxShadow: away ? 'none' : shadow.tile }}>
              <div style={{ width: tight ? 24 : 28, height: tight ? 24 : 28, flex: 'none', borderRadius: '50%', background: you ? color.gold : color.ink, color: you ? color.ink : color.card,
                border: '2px solid ' + color.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.display, fontSize: 16 }}>
                {(p.name.trim()[0] ?? '?').toUpperCase()}
              </div>
              <div style={{ flex: 1, minWidth: '2.6em', fontFamily: font.display, fontSize: tight ? 17 : 19, letterSpacing: '.03em', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {you ? 'YOU' : p.name.toUpperCase()}
              </div>
              {p.bot && dcAmHost ? (
                <>
                  <button type="button" data-sfx="press" aria-label={`${p.name}: change level, now ${levelIn(p.bot, lobbySetOf(gs), !!gs.wlAges || gs.wlPool === 'forge', gs.wlPool === 'balanced')}`} onClick={() => botControls.onLevel(id)} style={{ flex: 'none', minHeight: 30, padding: '0 5px', cursor: 'pointer', border: '1.5px solid ' + color.ink, background: color.gold, color: color.ink, fontFamily: font.body, fontWeight: 800, fontSize: 9 }}>{levelIn(p.bot, lobbySetOf(gs), !!gs.wlAges || gs.wlPool === 'forge', gs.wlPool === 'balanced').toUpperCase()} ›</button>
                  <button type="button" data-sfx="leave" aria-label={`Remove ${p.name}`} onClick={() => botControls.onRemove(id)} style={{ flex: 'none', minHeight: 30, minWidth: 28, cursor: 'pointer', border: '1.5px solid ' + color.ink, background: color.white, color: color.ink, fontFamily: font.body, fontWeight: 800, fontSize: 11 }}>✕</button>
                </>
              ) : p.bot ? <div style={{ flex: 'none', border: '1.5px solid ' + color.ink, fontFamily: font.body, fontWeight: 700, fontSize: 9, padding: '2px 3px' }}>BOT</div> : p.isHost || p.viaList || away ? (
                <div style={{ flex: 'none', border: '1.5px solid ' + color.ink, fontFamily: font.body, fontWeight: 700, fontSize: 9, letterSpacing: '.03em', padding: '2px 3px', whiteSpace: 'nowrap' }}>
                  {away ? 'AWAY' : p.isHost ? 'HOST' : 'VIA OPEN ROOMS'}
                </div>
              ) : null}
            </div>
          )
        })}
        {open > 0 && dcAmHost ? (
          <button type="button" data-sfx="join" aria-label="Add a bot to this seat" onClick={botControls.onAdd} style={{ minWidth: 0, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 10px', border: '2px dashed ' + (jld ? color.mutedOnInk : onGround.dash), borderRadius: 5, background: 'transparent',
            color: jld ? color.mutedOnInk : onGround.muted, fontFamily: font.body, fontWeight: 800, fontSize: 12, whiteSpace: 'nowrap' }}>+ ADD BOT · seat {seats.length + 1}</button>
        ) : open > 0 ? (
          <div style={{ minWidth: 0, display: 'flex', alignItems: 'center', padding: '0 10px', border: '2px dashed ' + (jld ? color.mutedOnInk : onGround.dash), borderRadius: 5,
            color: jld ? color.mutedOnInk : onGround.muted, fontFamily: font.body, fontWeight: 600, fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            Seat {seats.length + 1} is open{listing?.state === 'on' ? ' · listed' : ''}
          </div>
        ) : null}
      </div>

      {error ? <div role="alert" style={{ flex: 'none', fontFamily: font.body, fontWeight: 700, fontSize: 13, color: color.stamp }}>{error}</div> : null}

      <BottomBar>
        <SecondaryButton sfx="leave" onPress={() => setConfirming(dcAmHost ? 'close' : 'leave')}>Leave</SecondaryButton>
        {dcAmHost
          ? (seats.length >= DC_MIN_PLAYERS
              ? <PrimaryButton sfx="startGame" onPress={start}>START · {seats.length} PLAYERS</PrimaryButton>
              : <WaitingButton>WAITING FOR PLAYERS</WaitingButton>)
          : <WaitingButton>THE HOST STARTS</WaitingButton>}
      </BottomBar>

      {confirming && (
        <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
          onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? closeRoom() : leaveGame()) }} />
      )}
    </DcFrame>
    </DcNight.Provider>
  )
}

/** BASE GAME / JUSTICE LEAGUE DARK (44, two halves): the chosen half ink (JLD: mystic) with a tick. */
function GameSwitch({ jld, readOnly, onPick }: { jld: boolean; readOnly: boolean; onPick: (set: DcSet) => void }) {
  const half = (on: boolean, mystic: boolean): React.CSSProperties => ({
    flex: 1, minWidth: 0, border: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '0 6px', whiteSpace: 'nowrap', overflow: 'hidden',
    fontFamily: font.display, fontSize: 19, letterSpacing: '.04em', cursor: readOnly ? 'default' : 'pointer',
    background: on ? (mystic ? night.mysticDeep : color.ink) : color.card, color: on ? color.card : color.ink,
  })
  return (
    <div role="radiogroup" aria-label="The game" style={{ flex: 'none', height: 44, display: 'flex', border: '2.5px solid ' + color.ink, borderRadius: 6, boxShadow: '3px 3px 0 ' + (jld ? '#000' : color.ink), overflow: 'hidden' }}>
      <button data-sfx="set:base" role="radio" aria-checked={!jld} disabled={readOnly} onClick={readOnly || !jld ? undefined : () => onPick('base')} style={half(!jld, false)}>{!jld ? '✓ ' : ''}BASE GAME</button>
      <button data-sfx="set:jld" role="radio" aria-checked={jld} disabled={readOnly} onClick={readOnly || jld ? undefined : () => onPick('jld')} style={{ ...half(jld, true), borderLeft: '2px solid ' + color.ink }}>{jld ? '✓ ' : ''}JUSTICE LEAGUE DARK</button>
    </div>
  )
}

/** One tile of the add-on shelf: added (ink border and header, gold ✓), not added (+), or coming soon (dashed). */
/** Blackest Night's base cards, under its entry while it's added (#270, the user's ask, drawn without a design round):
 *  REVISED (lantern, the revised base set) | PRINTED (ink, as printed), the read view's REVISED | PRINTED in small. */
function BaseCards({ tight, printed, readOnly, onPick }: { tight: boolean; printed: boolean; readOnly: boolean; onPick: (printed: boolean) => void }) {
  const half = (p: boolean): React.CSSProperties => {
    const on = printed === p
    return {
      flex: 1, minWidth: 0, height: 30, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 3, border: 0, padding: '0 4px',
      fontFamily: font.display, fontSize: 14, letterSpacing: '.04em', lineHeight: 1, whiteSpace: 'nowrap', overflow: 'hidden',
      background: on ? (p ? color.ink : color.lantern) : color.white, color: on ? color.white : color.ink, cursor: readOnly ? 'default' : 'pointer',
    }
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 3, padding: '0 8px 8px' }}>
      {tight ? null : <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: 10, letterSpacing: '.07em', color: color.muted }}>BASE SET CARDS</span>}
      <div role="radiogroup" aria-label="Base set cards" style={{ display: 'flex', border: '2px solid ' + color.ink, borderRadius: 4, overflow: 'hidden', opacity: readOnly ? 0.7 : 1 }}>
        <button type="button" data-sfx="toggle" role="radio" aria-checked={!printed} disabled={readOnly} onClick={() => onPick(false)} style={{ ...half(false), borderRight: '2px solid ' + color.ink }}>REVISED</button>
        <button type="button" data-sfx="toggle" role="radio" aria-checked={printed} disabled={readOnly} onClick={() => onPick(true)} style={half(true)}>PRINTED</button>
      </div>
    </div>
  )
}

/** War of Light's size on its tile: the main deck's cards and the heroes */
const WL_STATS = `${WL_MAIN_DECK.reduce((n, c) => n + c.copies, 0)} CARDS · ${WL_HEROES.length} HEROES`
/** The same in the setup sheet's line (W9b): 200 cards · 12 commanders */
const WL_SET_STATS = `${WL_MAIN_DECK.reduce((n, c) => n + c.copies, 0)} cards · ${WL_HEROES.length} commanders`

function AddOn({ name, line, stats = '50 CARDS · 4 HEROES', added, soon, tight, readOnly, onToggle, extra }: {
  /** the set's size, under its line */
  name: string; line: string; stats?: string; added?: boolean; soon?: boolean; tight: boolean; readOnly?: boolean; onToggle?: () => void
  /** under the entry, inside its box (Blackest Night's REVISED | PRINTED) */
  extra?: React.ReactNode
}) {
  const tap = !soon && !readOnly && onToggle
  return (
    <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', background: color.card, borderRadius: 5, overflow: 'hidden',
      border: (added ? 3 : 2) + 'px ' + (soon ? 'dashed' : 'solid') + ' ' + color.ink, boxShadow: soon ? 'none' : shadow.tile }}>
    <button type="button" data-sfx={added ? 'toggle' : name === 'WAR OF LIGHT' ? 'set:wol' : 'set:bn'} aria-pressed={soon ? undefined : !!added} disabled={!tap} onClick={tap ? onToggle : undefined}
      style={{ minWidth: 0, padding: 0, textAlign: 'left', display: 'flex', flexDirection: 'column', background: 'transparent', color: color.ink, border: 0, cursor: tap ? 'pointer' : 'default' }}>
      <div style={{ flex: 'none', alignSelf: 'stretch', height: 34, display: 'flex', alignItems: 'center', gap: 4, padding: '0 5px 0 7px', background: added ? color.ink : 'transparent', color: added ? color.card : color.ink,
        borderBottom: (soon ? '2px dashed ' : '2px solid ') + color.ink }}>
        {added ? <LanternRingMark size={14} /> : null}
        <span style={{ flex: 1, minWidth: 0, fontFamily: font.display, fontSize: 17, letterSpacing: '.03em', lineHeight: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</span>
        {soon ? null : (
          <span aria-hidden style={{ width: 24, height: 24, flex: 'none', borderRadius: '50%', border: '2px solid ' + color.ink, background: added ? color.gold : color.white, color: color.ink,
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: font.body, fontWeight: 700, fontSize: 15 }}>{added ? '✓' : '+'}</span>
        )}
      </div>
      <div style={{ alignSelf: 'stretch', padding: '6px 8px 7px', display: 'flex', flexDirection: 'column', gap: 6 }}>
        {tight ? null : <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 12, lineHeight: 1.25, color: soon ? color.muted : color.ink }}>{line}</span>}
        <span style={{ fontFamily: font.body, fontWeight: 700, fontSize: tight ? 9.5 : 10.5, letterSpacing: tight ? '.03em' : '.07em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {soon ? 'COMING SOON' : added ? 'ADDED · ' + stats : stats}
        </span>
      </div>
    </button>
    {extra}
    </div>
  )
}

/** A lobby switch (52): name, a line, and the switch 46 × 28 (off: white track, knob left; on: gold, ink knob right,
 *  ON). Guests see it at 55%, not tappable. */
function LobbySwitch({ name, line, on, readOnly, night: dark, onToggle }: { name: string; line: string; on: boolean; readOnly: boolean; night: boolean; onToggle: () => void }) {
  return (
    <button type="button" data-sfx="toggle" role="switch" aria-checked={on} disabled={readOnly} onClick={readOnly ? undefined : onToggle}
      style={{ flex: 1, minWidth: 0, height: 52, display: 'flex', alignItems: 'center', gap: 6, padding: '0 8px', textAlign: 'left', background: color.card, color: color.ink,
        border: '2px solid ' + color.ink, borderRadius: 5, boxShadow: dark ? '2px 2px 0 #000' : shadow.tile, opacity: readOnly ? 0.55 : 1, cursor: readOnly ? 'default' : 'pointer' }}>
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span style={{ fontFamily: font.display, fontSize: 17, letterSpacing: '.03em', lineHeight: 1, whiteSpace: 'nowrap' }}>{name}</span>
        <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 11, lineHeight: 1.15 }}>{line}</span>
      </span>
      <span aria-hidden style={{ position: 'relative', width: 46, height: 28, flex: 'none', borderRadius: 14, border: '2px solid ' + color.ink, background: on ? color.gold : color.white, boxSizing: 'border-box' }}>
        {on ? <span style={{ position: 'absolute', left: 5, top: 5, fontFamily: font.body, fontWeight: 700, fontSize: 9.5, lineHeight: 1 }}>ON</span> : null}
        <span style={{ position: 'absolute', top: 2, left: on ? 20 : 2, width: 20, height: 20, borderRadius: '50%', background: on ? color.ink : color.card, border: '2px solid ' + color.ink, boxSizing: 'border-box' }} />
      </span>
    </button>
  )
}

/** OPEN ROOM: the Open rooms listing as a lobby switch (the host's; read-only for everyone else). */
function OpenRoomSwitch({ night: dark }: { night: boolean }) {
  const listing = useListing()
  if (!listing) return null
  const on = listing.state !== 'off'
  const line = listing.state === 'on' ? 'Listed · anyone can join' : listing.state === 'off' ? 'Not listed' : CHIP_TEXT[listing.state]
  return <LobbySwitch name="OPEN ROOM" line={line} on={on} readOnly={!listing.isHost} night={dark} onToggle={listing.toggle} />
}

/** LISTED (24, ink, gold dot) in the room code box's corner, on every phone while the room is listed. */
function DcListedChip() {
  const listing = useListing()
  if (!listing || listing.state === 'off') return null
  return (
    <span role="status" style={{ marginBottom: 6, display: 'inline-flex', alignItems: 'center', gap: 5, height: 24, padding: '0 9px 0 6px',
      borderRadius: 12, background: color.ink, color: color.card, fontFamily: font.body, fontWeight: 700, fontSize: 11, letterSpacing: '.06em', whiteSpace: 'nowrap', flex: 'none' }}>
      <span aria-hidden style={{ width: 10, height: 10, borderRadius: '50%', background: listing.state === 'on' ? color.gold : color.muted, border: '1.5px solid ' + color.card }} />
      {CHIP_TEXT[listing.state].toUpperCase()}
    </span>
  )
}


/** A segmented control: one bordered strip, the chosen segment filled (gold for the base set, mystic for the night
 *  edition). Read-only for guests. */
function Segments({ label, items, onPick, readOnly, height, night: dark }: {
  label: string; items: { id: string; label: string; sub?: string; on: boolean }[]; onPick: (id: string) => void; readOnly: boolean; height: number; night: boolean
}) {
  return (
    <div role="radiogroup" aria-label={label} style={{ flex: 'none', display: 'flex', height, border: '2.5px solid ' + color.ink, borderRadius: 6, boxShadow: '3px 3px 0 ' + (dark ? '#000' : color.ink), overflow: 'hidden',
      background: dark ? night.band : color.card }}>
      {items.map((it, i) => (
        <button key={it.id} data-sfx="select" role="radio" aria-checked={it.on} disabled={readOnly} onClick={readOnly || it.on ? undefined : () => onPick(it.id)}
          style={{ flex: 1, minWidth: 0, padding: '0 4px', borderLeft: i ? '2px solid ' + color.ink : 0, border: 0, ...(i ? { borderLeft: '2px solid ' + color.ink } : {}),
            background: it.on ? (dark ? night.mysticDeep : color.gold) : 'transparent', color: it.on ? (dark ? color.white : color.ink) : dark ? color.mutedOnInk : color.ink,
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, cursor: readOnly ? 'default' : 'pointer', opacity: readOnly && !it.on ? 0.7 : 1 }}>
          <span style={{ fontFamily: font.display, fontSize: 18, letterSpacing: '.04em', lineHeight: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>{it.label}</span>
          {it.sub ? <span style={{ fontFamily: font.body, fontWeight: 600, fontSize: 10.5, lineHeight: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>{it.sub}</span> : null}
        </button>
      ))}
    </div>
  )
}

/** The room code as big as design drew it (96), smaller when it doesn't fit the box: a wide code (W, M) ran off a
 *  375-wide phone. Measured again on a resize and once the fonts load. */
function FitCode({ code, max: big = 96 }: { code: string; max?: number }) {
  const box = useRef<HTMLDivElement>(null)
  const text = useRef<HTMLSpanElement>(null)
  const [size, setSize] = useState(big)
  useLayoutEffect(() => {
    const fit = () => {
      const b = box.current, t = text.current
      if (!b || !t) return
      // the text's width at 96, from its width at the size it has now
      const at96 = t.getBoundingClientRect().width * 96 / parseFloat(getComputedStyle(t).fontSize)
      setSize(Math.min(big, Math.floor(96 * b.clientWidth / at96)))
    }
    fit()
    void document.fonts?.ready.then(fit)
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [code, big])
  return (
    <div ref={box} style={{ fontFamily: font.display, fontSize: size, lineHeight: 0.95, letterSpacing: '.14em', whiteSpace: 'nowrap', minHeight: big * 0.95,
      display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <span ref={text} style={{ paddingLeft: '.14em' }}>{code}</span>
    </div>
  )
}
