import { useEffect, useState } from 'react'
import './App.css'
import './index.css'
import {
  fetchDriverByCode,
  loginDriver,
  getDriverAuth,
  clearDriverAuth,
  fetchDriverAssignedOrders,
  fetchDriverActiveOrders
} from './api.js'
import DriverDashboard from './components/DriverDashboard.jsx'

export default function DriverApp() {
  const [driverCode, setDriverCode] = useState('')
  const [driverPassword, setDriverPassword] = useState('')
  const [driverMeta, setDriverMeta] = useState(null)
  const [driverSessionVer, setDriverSessionVer] = useState(0)
  const [loginError, setLoginError] = useState('')
  const [loginBusy, setLoginBusy] = useState(false)

  useEffect(() => {
    const auth = getDriverAuth()
    if (auth?.driver) {
      setDriverMeta(auth.driver)
      if (auth.driver?.driverCode) setDriverCode(auth.driver.driverCode)
      setDriverSessionVer(v => v + 1)
    }
  }, [])

  async function handleLogin() {
    try {
      setLoginBusy(true)
      setLoginError('')
      const code = driverCode.trim()
      if (!code || !driverPassword) {
        setLoginError('Enter driver code and password')
        return
      }
      await fetchDriverByCode(code)
      const { driver } = await loginDriver({ driverCode: code, password: driverPassword })
      setDriverMeta(driver)
      setDriverPassword('')
      setDriverSessionVer(v => v + 1)
    } catch (e) {
      setLoginError(e.message || 'Login failed')
    } finally {
      setLoginBusy(false)
    }
  }

  function handleLogout() {
    clearDriverAuth()
    setDriverMeta(null)
    setDriverCode('')
    setDriverPassword('')
    setDriverSessionVer(v => v + 1)
  }

  return (
    <div className="dashboard driver-standalone">
      <div className="driver-standalone-glow" aria-hidden="true" />
      <header className="driver-standalone-header">
        <div className="driver-brand">
          <span className="driver-brand-mark" aria-hidden />
          <div className="driver-brand-copy">
            <strong>FarmHub</strong>
            <span>Driver Access</span>
          </div>
        </div>
        <div className="driver-header-actions">
          {driverMeta ? (
            <>
              <span className="driver-header-status">Signed in as <strong>{driverMeta.name || driverMeta.driverCode}</strong></span>
              <button className="btn secondary" onClick={handleLogout}>Logout</button>
            </>
          ) : (
            <span className="driver-header-note">Secure portal | Drivers only</span>
          )}
        </div>
      </header>

      <main className="main driver-main">
        <section className="driver-hero-card">
          <div className="driver-hero-text">
            <h1>Welcome to your Driver HQ</h1>
            <p>Track assignments, update status, and finish deliveries with real-time tools tailored for drivers.</p>
          </div>
          <ul className="driver-hero-highlights">
            <li>Instant order updates</li>
            <li>Navigation-ready routes</li>
            <li>Earnings insights</li>
          </ul>
        </section>

        <div className="driver-panels-stack">
          <div className="panel driver-login-panel">
            <div className="driver-login-bar">
              <div className="driver-login-copy">
                <h2>Driver Login</h2>
                <p className="muted">Enter your driver code and password to access the portal.</p>
              </div>
              <div className="driver-login-controls">
                <input className="input" placeholder="Driver code (e.g. DR110)" value={driverCode} onChange={(e) => { setDriverCode(e.target.value); if (loginError) setLoginError(''); }} />
                <input className="input" type="password" placeholder="Password" value={driverPassword} onChange={(e) => { setDriverPassword(e.target.value); if (loginError) setLoginError(''); }} />
                <button className="btn accent" onClick={handleLogin} disabled={loginBusy}>{loginBusy ? 'Signing in...' : 'Enter'}</button>
              </div>
            </div>
            {loginError && <div className="driver-login-error">{loginError}</div>}
            {driverMeta && (
              <div className="driver-login-status">
                <span>Signed in as <strong>{driverMeta.name || driverMeta.driverCode}</strong></span>
                <span className="badge status-assigned">{driverMeta.driverCode}</span>
              </div>
            )}
          </div>

          {driverMeta && (
            <div className="panel driver-portal-panel">
              <div className="driver-portal-bar">
                <div>
                  <span className="driver-portal-eyebrow">Driver Portal</span>
                  <h2>{driverMeta.name || 'Driver Dashboard'}</h2>
                </div>
                <div className="driver-portal-meta">
                  <span className="pill">Code {driverMeta.driverCode}</span>
                  <span className="pill">Vehicle {driverMeta.vehicleNumber || '—'}</span>
                </div>
              </div>
              <div className="driver-portal-content">
                <DriverDashboard
                  driverCode={driverMeta.driverCode}
                  fetchAssigned={fetchDriverAssignedOrders}
                  fetchActive={fetchDriverActiveOrders}
                  session={driverSessionVer}
                  onDriverChanged={() => { /* standalone view: no admin list to update */ }}
                  onOrderChange={() => { /* standalone view: no admin orders state */ }}
                />
              </div>
            </div>
          )}
        </div>

        <footer className="driver-footer">
          <span>Need help? Contact dispatch for password resets.</span>
        </footer>
      </main>
    </div>
  )
}
