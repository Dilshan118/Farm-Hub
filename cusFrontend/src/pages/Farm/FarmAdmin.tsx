import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import './farm.css'
import {
    createOrder,
    deleteOrder,
    fetchOrders,
    updateOrder,
    assignOrder as apiAssignOrder,
    unassignOrder as apiUnassignOrder,
    fetchDrivers,
    createDriver,
    deleteDriver as apiDeleteDriver,
    updateDriver as apiUpdateDriver,
    fetchAdminSummary
} from '../../api/Farm/farmApi'
import FarmOrderForm from '../../components/Farm/FarmOrderForm'
import FarmOrderList from '../../components/Farm/FarmOrderList'
import FarmSidebar from '../../components/Farm/FarmSidebar'
import FarmDriverForm from '../../components/Farm/FarmDriverForm'
import FarmDriverList from '../../components/Farm/FarmDriverList'
import { Order, Driver, ACTIVE_STATUSES, COMPLETED_STATUSES } from '../../types/farm'

export default function FarmAdmin() {
    const [orders, setOrders] = useState<Order[]>([])
    const [drivers, setDrivers] = useState<Driver[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [editing, setEditing] = useState<Order | null>(null)
    const [active, setActive] = useState('Dashboard')
    const [adminSummary, setAdminSummary] = useState<any>(null)
    const [ordersFilter, setOrdersFilter] = useState('ALL')

    const navItems = [
        { label: 'Overview', value: 'Dashboard' },
        { label: 'Orders', value: 'Orders' },
        { label: 'Drivers', value: 'Drivers' }
    ]

    const location = useLocation()
    const navigate = useNavigate()

    useEffect(() => {
        const p = location.pathname || '/'
        if (p.includes('/orders')) setActive('Orders')
        else if (p.includes('/drivers')) setActive('Drivers')
        else setActive('Dashboard')
    }, [location])

    const totalCost = useMemo(() => orders.reduce((sum, o) => sum + Number(o.price || 0), 0), [orders])
    const assignedOrders = useMemo(() => orders.filter(o => (o.status || 'NEW') === 'ASSIGNED'), [orders])
    const activeOrders = useMemo(() => orders.filter(o => ACTIVE_STATUSES.includes(o.status || '')), [orders])
    const completedOrders = useMemo(() => orders.filter(o => COMPLETED_STATUSES.includes(o.status || '')), [orders])
    const filteredOrders = useMemo(() => {
        if (ordersFilter === 'ASSIGNED') return assignedOrders
        if (ordersFilter === 'ACTIVE') return activeOrders
        if (ordersFilter === 'COMPLETED') return completedOrders
        return orders
    }, [orders, ordersFilter, assignedOrders, activeOrders, completedOrders])

    const ordersFilterLabel = (({
        ALL: 'All orders',
        ASSIGNED: 'Assigned orders',
        ACTIVE: 'Active orders',
        COMPLETED: 'Completed orders'
    }) as any)[ordersFilter] || 'All orders'

    async function load() {
        setLoading(true)
        setError('')
        try {
            const [ordersData, driversData] = await Promise.all([
                fetchOrders(),
                fetchDrivers()
            ])
            setOrders(ordersData)
            setDrivers(driversData)
        } catch (err: any) {
            setError(err.message || 'Failed to load data')
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => { load() }, [])

    useEffect(() => {
        if (active !== 'Dashboard') return
            ; (async () => {
                try {
                    const now = new Date()
                    const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString()
                    const to = new Date().toISOString()
                    const s = await fetchAdminSummary({ from, to })
                    setAdminSummary(s)
                } catch (err) {
                    console.error('Failed to load admin summary', err)
                }
            })()
    }, [active])

    useEffect(() => {
        if (active !== 'Orders') setOrdersFilter('ALL')
    }, [active])

    async function handleCreate(payload: any) {
        if (editing) {
            const updated = await updateOrder(editing._id, payload)
            setOrders(prev => prev.map(o => o._id === updated._id ? updated : o))
            setEditing(null)
            return
        }
        const created = await createOrder(payload)
        setOrders(prev => [created, ...prev])
    }

    async function handleDelete(id: string) {
        if (!confirm('Delete this order?')) return
        await deleteOrder(id)
        setOrders(prev => prev.filter(o => o._id !== id))
    }

    async function handleAssign(order: Order, driver: { driverCode: string }) {
        try {
            const updated = await apiAssignOrder(order._id, driver)
            setOrders(prev => prev.map(o => o._id === updated._id ? updated : o))
        } catch (e: any) {
            alert(e.message || 'Failed to assign order')
        }
    }

    async function handleUnassign(order: Order) {
        const updated = await apiUnassignOrder(order._id)
        setOrders(prev => prev.map(o => o._id === updated._id ? updated : o))
    }

    async function handleCreateDriver(payload: any) {
        const created = await createDriver(payload)
        setDrivers(prev => [created, ...prev])
    }

    async function handleDeleteDriver(id: string) {
        if (!confirm('Delete this driver?')) return
        await apiDeleteDriver(id)
        setDrivers(prev => prev.filter(d => d._id !== id))
    }

    async function handleResetDriverPassword(driver: Driver) {
        try {
            const pwd = prompt(`Enter a new password for ${driver.driverCode} - ${driver.name}`)
            if (!pwd) return
            if (pwd.length < 6) return alert('Password must be at least 6 characters')
            await apiUpdateDriver(driver._id, { password: pwd })
            alert('Password updated')
        } catch (e: any) {
            alert(e.message || 'Failed to reset password')
        }
    }

    async function reloadDrivers() {
        try {
            const data = await fetchDrivers()
            setDrivers(data)
        } catch (err) {
            console.error('Failed to refresh drivers', err)
        }
    }

    function exportOrdersCSV() {
        const headers = [
            'Name', 'Weight (kg)', 'Price (LKR)', 'Pickup', 'Delivery', 'Time', 'Status', 'Driver', 'Created At', 'Updated At'
        ]
        const rows = orders.map(o => [
            o.name,
            o.weight,
            o.price,
            o.pickup,
            o.delivery,
            o.time || '',
            o.status || 'NEW',
            o.assignedDriverName || '',
            o.createdAt || '',
            o.updatedAt || ''
        ])
        const csv = [headers, ...rows].map(r => r.map(val => {
            const s = String(val ?? '')
            return /[,"]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
        }).join(',')).join('\n')
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `orders-${new Date().toISOString().slice(0, 10)}.csv`
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        URL.revokeObjectURL(url)
    }

    useEffect(() => {
        if (active !== 'Drivers') return
        const id = setInterval(() => { reloadDrivers() }, 30000)
        return () => clearInterval(id)
    }, [active])

    const activeNavLabel = navItems.find(item => item.value === active)?.label || active
    let heroSubtitle = `You have ${orders.length} orders and ${drivers.length} drivers.`
    if (active === 'Drivers') heroSubtitle = `${drivers.length} drivers on file.`
    else if (active === 'Orders') heroSubtitle = `${ordersFilterLabel} (${filteredOrders.length})`

    return (
        <div className="farm-module farm-dashboard">
            <FarmSidebar
                active={active}
                items={navItems}
                onNavigate={(value) => {
                    // let router handle url
                }}
            />
            <main className="farm-main">
                <div className="farm-hero">
                    <div>
                        <h1>{activeNavLabel}</h1>
                        <div className="subtitle" style={{ marginTop: 6, opacity: 0.9 }}>{heroSubtitle}</div>
                    </div>
                    <div className="farm-badge" style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }}>Status: Online</div>
                </div>

                <div style={{ marginTop: 20 }}>
                    {active === 'Drivers' && (
                        <div className="farm-card">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                                <h2 style={{ margin: 0 }}>Driver Management</h2>
                                <button className="farm-btn secondary" onClick={reloadDrivers}>Refresh Drivers</button>
                            </div>
                            <FarmDriverForm onSubmit={handleCreateDriver} />
                            <div style={{ marginTop: 20 }}>
                                <FarmDriverList drivers={drivers} onDelete={handleDeleteDriver} onResetPassword={handleResetDriverPassword} />
                            </div>
                        </div>
                    )}

                    {active === 'Orders' && (
                        <>
                            <div className="farm-card" style={{ marginBottom: 20 }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <div>
                                        <h2 style={{ margin: 0 }}>Orders</h2>
                                        <div className="farm-muted">Manage assignments and track progress.</div>
                                    </div>
                                    <div style={{ display: 'flex', gap: 8 }}>
                                        {[
                                            { value: 'ALL', label: 'All', count: orders.length },
                                            { value: 'ASSIGNED', label: 'Assigned', count: assignedOrders.length },
                                            { value: 'ACTIVE', label: 'Active', count: activeOrders.length },
                                            { value: 'COMPLETED', label: 'Completed', count: completedOrders.length }
                                        ].map(option => (
                                            <button
                                                key={option.value}
                                                onClick={() => setOrdersFilter(option.value)}
                                                style={{
                                                    padding: '6px 12px',
                                                    borderRadius: 999,
                                                    border: '1px solid var(--farm-border)',
                                                    background: ordersFilter === option.value ? 'var(--farm-surface-2)' : '#fff',
                                                    cursor: 'pointer',
                                                    fontWeight: 600,
                                                    color: ordersFilter === option.value ? 'var(--farm-primary)' : 'var(--farm-text)'
                                                }}
                                            >
                                                {option.label} <span style={{ opacity: 0.7 }}>{option.count}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <div style={{ marginTop: 14, display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                                    <span className="farm-badge">Total value: LKR {totalCost.toLocaleString()}</span>
                                    <button className="farm-btn secondary tiny" onClick={load}>Refresh</button>
                                    <button className="farm-btn secondary tiny" onClick={exportOrdersCSV}>Export CSV</button>
                                </div>
                            </div>

                            <div className="farm-card" style={{ marginBottom: 20 }}>
                                <h2 style={{ marginTop: 0 }}>Create / Edit Order</h2>
                                <FarmOrderForm onSubmit={handleCreate} editingOrder={editing} onCancelEdit={() => setEditing(null)} />
                            </div>

                            <div className="farm-card">
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                                    <div style={{ fontSize: 18, fontWeight: 700 }}>{ordersFilterLabel}</div>
                                    <div className="farm-muted">Showing {filteredOrders.length} of {orders.length} orders</div>
                                </div>
                                {error && <div className="farm-badge farm-status-rejected">{error}</div>}
                                {loading ? (
                                    <div className="farm-muted">Loading...</div>
                                ) : filteredOrders.length === 0 ? (
                                    <div className="farm-muted">No orders found for this filter.</div>
                                ) : (
                                    <FarmOrderList orders={filteredOrders} onEdit={setEditing} onDelete={handleDelete} onAssign={handleAssign} onUnassign={handleUnassign} />
                                )}
                            </div>
                        </>
                    )}

                    {active === 'Dashboard' && (
                        <>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }}>
                                <div className="farm-stat-card">
                                    <div className="farm-muted" style={{ fontWeight: 600 }}>Total Orders</div>
                                    <div className="value">{orders.length}</div>
                                </div>
                                <div className="farm-stat-card">
                                    <div className="farm-muted" style={{ fontWeight: 600 }}>Total Drivers</div>
                                    <div className="value">{drivers.length}</div>
                                </div>
                                <div className="farm-stat-card">
                                    <div className="farm-muted" style={{ fontWeight: 600 }}>Active Orders</div>
                                    <div className="value">{activeOrders.length}</div>
                                </div>
                                <div className="farm-stat-card">
                                    <div className="farm-muted" style={{ fontWeight: 600 }}>Total Value</div>
                                    <div className="value">LKR {totalCost.toLocaleString()}</div>
                                </div>
                            </div>
                            {/* Add more dashboard Widgets if needed */}
                            <div className="farm-card">
                                <h3>Quick Actions</h3>
                                <div style={{ display: 'flex', gap: 12 }}>
                                    <button className="farm-btn secondary" onClick={() => { setOrdersFilter('ASSIGNED'); setActive('Orders'); navigate('/farm/admin/orders'); }}>
                                        Available Orders ({assignedOrders.length})
                                    </button>
                                    <button className="farm-btn secondary" onClick={() => { setOrdersFilter('ACTIVE'); setActive('Orders'); navigate('/farm/admin/orders'); }}>
                                        Active Orders ({activeOrders.length})
                                    </button>
                                    <button className="farm-btn" onClick={() => { setActive('Orders'); navigate('/farm/admin/orders'); }}>
                                        + Create Order
                                    </button>
                                </div>
                            </div>
                        </>
                    )}
                </div>
            </main>
        </div>
    )
}
