import { Component, type ReactNode } from 'react'

/**
 * Catches anything a route throws on its way to the screen.
 *
 * Two things reach this. A render that throws — React unmounts the whole
 * tree when nothing catches it, so one bad value left a blank page with no
 * way back. And a route chunk that fails to arrive: the pages are loaded on
 * demand now, so a dropped connection mid-navigation is a failed import
 * rather than a missing feature, and on a phone on a weak signal that is a
 * normal thing to happen.
 *
 * Deliberately plain and untranslated: the strings live in a chunk that may
 * be the very thing that failed to load, and a blank screen is worse than an
 * English one.
 */
export class RouteBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: unknown) {
    console.error('[route]', error)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-sm text-[#707070]">
          This page could not be loaded.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-full bg-[#a9683f] px-5 py-2.5 text-sm font-medium text-white"
        >
          Reload
        </button>
      </div>
    )
  }
}
