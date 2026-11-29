import type { ReactNode } from 'react'
import { clockAt } from '../timeline/clock'
import { STILL_TIME } from '../timeline/state'

/**
 * The student's phone: a drawn device whose screen holds the app views (`children`). The tap mark,
 * the glass sheen and the home bar sit above every view. Later chapters add their views (the test
 * runner, the other app) as further children after the check-in app.
 */
export function Phone({ children }: { children: ReactNode }) {
  return (
    <div className="phone-wrap" data-cs="phone" aria-hidden="true">
      <div className="phone-float">
        <div data-cs="phone-tilt">
          <div className="phone">
            <div className="glass" data-cs="glass">
              <div className="island" />
              <div className="status">
                <span data-cs="status-time">{clockAt(STILL_TIME).slice(0, 5)}</span>
                <span className="status-icons">
                  <svg width="17" height="11" viewBox="0 0 17 11" fill="currentColor">
                    <rect x="0" y="7" width="3" height="4" rx="1" />
                    <rect x="4.6" y="5" width="3" height="6" rx="1" />
                    <rect x="9.2" y="2.5" width="3" height="8.5" rx="1" />
                    <rect x="13.8" y="0" width="3" height="11" rx="1" opacity=".3" />
                  </svg>
                  <svg width="24" height="12" viewBox="0 0 24 12" fill="none">
                    <rect x=".5" y=".5" width="20" height="11" rx="3.2" stroke="currentColor" opacity=".4" />
                    <rect x="2" y="2" width="13" height="8" rx="1.8" fill="currentColor" />
                    <rect x="22" y="4" width="1.6" height="4" rx=".8" fill="currentColor" opacity=".4" />
                  </svg>
                </span>
              </div>
              {children}
              <span className="tap" data-cs="tap" />
              <div className="sheen" data-cs="sheen" />
              <div className="homebar" />
            </div>
          </div>
        </div>
      </div>
      <div className="floor" />
    </div>
  )
}
