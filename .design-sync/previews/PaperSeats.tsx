import { PaperSeats, GameThemeProvider, getGame, sketchPad, dossier } from 'party-games-ds'

const seats = ['Priya', 'Sam', 'Dela', 'Marcus', 'Jo', 'Kit'].map((name, i) => ({ id: `p${i}`, name, you: i === 1, away: i === 5 }))

export const OnPaint = () => (
  <GameThemeProvider flavor={getGame('fakeArtist')}>
    <div style={{ background: sketchPad.paper, width: 375, padding: '8px 0 16px' }}>
      <PaperSeats seats={seats} open={4} ink={sketchPad.graphite} soft={sketchPad.graphiteSoft}
        backdrop={(i, filled) => {
          const p = sketchPad.blobs[i % sketchPad.blobs.length]
          return { behind: p, node: filled ? <span style={{ position: 'absolute', inset: 0, background: p, borderRadius: i % 2 ? '48% 52% 45% 55%' : '53% 47% 55% 45%' }} /> : null }
        }} />
    </div>
  </GameThemeProvider>
)
export const AsPhotos = () => (
  <GameThemeProvider flavor={getGame('spyfall')}>
    <div style={{ background: dossier.manila, width: 375, padding: '8px 0 16px' }}>
      <PaperSeats seats={seats.slice(0, 4)} open={1} ink={dossier.ink} soft={dossier.inkSoft}
        backdrop={(_, filled) => ({ behind: dossier.photo, node: filled ? <span style={{ position: 'absolute', inset: 2, background: dossier.photo }} /> : null })} />
    </div>
  </GameThemeProvider>
)
