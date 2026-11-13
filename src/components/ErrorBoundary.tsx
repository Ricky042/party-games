import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import { Screen, ErrorState } from '../design/components'
import { reportError } from '../utils/errorReport'

/**
 * A render error used to leave a blank screen mid-game. This catches it, shows the app's own error state with a
 * reload (the room, seat and name are all stored, so reloading drops the player back where they were) and logs it.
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
          onAction={() => window.location.reload()}
        />
      </Screen>
    )
  }
}
