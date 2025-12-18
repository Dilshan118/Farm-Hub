import { useEffect, useState } from 'react'
import './farm.css'
import {
    fetchDriverByCode,
    loginDriver,
    getDriverAuth,
    clearDriverAuth,
    fetchDriverAssignedOrders,
    fetchDriverActiveOrders
} from '../../api/Farm/farmApi'
import FarmDriverDashboard from '../../components/Farm/FarmDriverDashboard'
import { Driver } from '../../types/farm'

export default function FarmDriver() {
    const [driverCode, setDriverCode] = useState('')
    const [driverPassword, setDriverPassword] = useState('')
    const [driverMeta, setDriverMeta] = useState<Driver | null>(null)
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
            // Check existence first (legacy behavior)
            await fetchDriverByCode(code)
            // Login
            const { driver } = await loginDriver({ driverCode: code, password: driverPassword })
            setDriverMeta(driver)
            setDriverPassword('')
            setDriverSessionVer(v => v + 1)
        } catch (e: any) {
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
        <div className="farm-module" style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', background: 'var(--farm-bg)' }}>
            <header style={{
                position: 'sticky', top: 0, zIndex: 10,
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '16px 24px', backdropFilter: 'blur(12px)',
                background: 'rgba(255,255,255,0.8)', borderBottom: '1px solid var(--farm-border)'
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg, var(--farm-primary), var(--farm-accent))' }} />
                    <div>
                        <div style={{ fontWeight: 800, fontSize: 18 }}>FarmHub</div>
                        <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.1em', opacity: 0.6 }}>Driver Access</div>
                    </div>
                </div>
                <div>
                    {driverMeta ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            <span className="farm-muted">Hello, <strong>{driverMeta.name}</strong></span>
                            <button className="farm-btn secondary tiny" onClick={handleLogout}>Logout</button>
                        </div>
                    ) : (
                        <span className="farm-badge">Secure Portal</span>
                    )}
                </div>
            </header>

            <main className="farm-main" style={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'start', paddingTop: 40 }}>
                {!driverMeta ? (
                    <div className="farm-card" style={{ width: '100%', maxWidth: 420 }}>
                        <h2 style={{ textAlign: 'center', marginBottom: 20 }}>Driver Login</h2>

                        <div className="farm-field" style={{ marginBottom: 16 }}>
                            <label>Driver Code</label>
                            <input
                                className="farm-input"
                                placeholder="Ex: DR110"
                                value={driverCode}
                                onChange={(e) => { setDriverCode(e.target.value); setLoginError(''); }}
                            />
                        </div>

                        <div className="farm-field" style={{ marginBottom: 24 }}>
                            <label>Password</label>
                            <input
                                className="farm-input"
                                type="password"
                                placeholder="Enter password"
                                value={driverPassword}
                                onChange={(e) => { setDriverPassword(e.target.value); setLoginError(''); }}
                            />
                        </div>

                        {loginError && <div className="farm-badge farm-status-rejected" style={{ display: 'block', marginBottom: 16, textAlign: 'center' }}>{loginError}</div>}

                        <button className="farm-btn" style={{ width: '100%' }} onClick={handleLogin} disabled={loginBusy}>
                            {loginBusy ? 'Signing In...' : 'Sign In'}
                        </button>
                    </div>
                ) : (
                    <div style={{ width: '100%', maxWidth: 1000 }}>
                        <FarmDriverDashboard
                            driverCode={driverMeta.driverCode}
                            fetchAssigned={fetchDriverAssignedOrders}
                            fetchActive={fetchDriverActiveOrders}
                            session={driverSessionVer}
                        />
                    </div>
                )}
            </main>
        </div>
    )
}
