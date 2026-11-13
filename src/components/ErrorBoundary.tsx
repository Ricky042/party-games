import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import { Screen, ErrorState, SecondaryButton } from '../design/components'
import { reportError } from '../utils/errorReport'
import { clearRoom } from '../utils/roomCode'
import { freshReload } from '../utils/freshReload'

/**
 * A render error used to leave a blank screen mid-game. This catches it, shows the app's own error state with a
 * reload (the room, seat and name are all stored, so reloading drops the player back where they were) and logs it.
 * An error that comes from the room's own state comes straight back after a reload, so there is always a way out to
 * Home too (#347): the seat stays remembered, so Home still offers to rejoin.
 */
export class ErrorBoundary extends Component<{ children: ReactNode; fallback?: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Render error:', error, info.componentStack)
    reportError({ message: error.message, stack: `${error.stack ?? ''}
${info.componentStack ?? ''}`, where: 'screen' })
  }

  render() {
    if (!this.state.error) return this.props.children
    if (this.props.fallback) return this.props.fallback
    return (
      <Screen contentStyle={{ justifyContent: 'center', padding: 16 }}>
        <ErrorState
          title="Something broke"
          next="Reload to pick up where you left off. Your room and seat are kept."
          actionLabel="Reload"
          onAction={() => { void freshReload() }}
        />
        <div style={{ width: 180, marginTop: 10 }}>
          <SecondaryButton compact label="Back to Home" onClick={() => { clearRoom(); void freshReload() }} />
        </div>
      </Screen>
    )
  }
}
