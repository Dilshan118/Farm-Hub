import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import './App.css'
import './index.css'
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
} from './api.js'
import OrderForm from './components/OrderForm.jsx'
import OrderList from './components/OrderList.jsx'
import Sidebar from './components/Sidebar.jsx'
import DriverForm from './components/DriverForm.jsx'
import DriverList from './components/DriverList.jsx'

const ACTIVE_STATUSES = ['ACCEPTED', 'PICKUP_EN_ROUTE', 'PICKED_UP', 'DELIVERY_EN_ROUTE']
const COMPLETED_STATUSES = ['DELIVERED', 'COMPLETED']

export default function AdminApp({ initialTab } = {}) {
  const [orders, setOrders] = useState([])
  const [drivers, setDrivers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null)
  const [active, setActive] = useState('Dashboard')
  const [adminSummary, setAdminSummary] = useState(null)
  const [ordersFilter, setOrdersFilter] = useState('ALL')

  const navItems = [
    { label: 'Overview', value: 'Dashboard' },
    { label: 'Orders', value: 'Orders' },
    { label: 'Drivers', value: 'Drivers' }
  ]

  const location = useLocation()
  const navigate = useNavigate()

  // Sync active tab from route or initialTab
  useEffect(() => {
    // location.pathname may be like /orders, /drivers, / or /something
    if (initialTab) {
      setActive(initialTab)
      return
    }
    const p = location.pathname || '/'
    if (p.startsWith('/orders')) setActive('Orders')
    else if (p.startsWith('/drivers')) setActive('Drivers')
    else setActive('Dashboard')
  }, [location, initialTab])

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
  const ordersFilterLabel = ({
    ALL: 'All orders',
    ASSIGNED: 'Assigned orders',
    ACTIVE: 'Active orders',
    COMPLETED: 'Completed orders'
  })[ordersFilter] || 'All orders'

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
    } catch (err) {
      setError(err.message || 'Failed to load data')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  useEffect(() => {
    if (active !== 'Dashboard') return
    ;(async () => {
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

  async function handleCreate(payload) {
    if (editing) {
      const updated = await updateOrder(editing._id, payload)
      setOrders(prev => prev.map(o => o._id === updated._id ? updated : o))
      setEditing(null)
      return
    }
    const created = await createOrder(payload)
    setOrders(prev => [created, ...prev])
  }

  async function handleDelete(id) {
    if (!confirm('Delete this order?')) return
    await deleteOrder(id)
    setOrders(prev => prev.filter(o => o._id !== id))
  }

  async function handleAssign(order, driver) {
    try {
      const updated = await apiAssignOrder(order._id, driver)
      setOrders(prev => prev.map(o => o._id === updated._id ? updated : o))
    } catch (e) {
      alert(e.message || 'Failed to assign order')
    }
  }

  async function handleUnassign(order) {
    const updated = await apiUnassignOrder(order._id)
    setOrders(prev => prev.map(o => o._id === updated._id ? updated : o))
  }

  async function handleCreateDriver(payload) {
    const created = await createDriver(payload)
    setDrivers(prev => [created, ...prev])
  }

  async function handleDeleteDriver(id) {
    if (!confirm('Delete this driver?')) return
    await apiDeleteDriver(id)
    setDrivers(prev => prev.filter(d => d._id !== id))
  }

  async function handleResetDriverPassword(driver) {
    try {
      const pwd = prompt(`Enter a new password for ${driver.driverCode} - ${driver.name}`)
      if (!pwd) return
      if (pwd.length < 6) return alert('Password must be at least 6 characters')
      await apiUpdateDriver(driver._id, { password: pwd })
      alert('Password updated')
    } catch (e) {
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
      'Name','Weight (kg)','Price (LKR)','Pickup','Delivery','Time','Status','Driver','Created At','Updated At'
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
      return /[,"]/.test(s) ? '"' + s.replace(/"/g,'""') + '"' : s
    }).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `orders-${new Date().toISOString().slice(0,10)}.csv`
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

  const driverView = (
          <>
            <div className="panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2>Driver Management</h2>
                <div className="quick-actions">
                  <button className="btn secondary" onClick={reloadDrivers}>Refresh Drivers</button>
                </div>
              </div>
              <DriverForm onSubmit={handleCreateDriver} />
              <div className="section">
                <DriverList drivers={drivers} onDelete={handleDeleteDriver} onResetPassword={handleResetDriverPassword} />
              </div>
            </div>
          </>
  )

  const ordersView = (
          <>
            <div className="panel orders-overview-panel">
              <div className="panel-head" style={{ alignItems: 'center' }}>
                <div>
                  <div className="panel-title">Orders</div>
                  <div className="muted">Manage assignments and track progress.</div>
                </div>
                <div className="orders-filter-bar">
                  {[
                    { value: 'ALL', label: 'All', count: orders.length },
                    { value: 'ASSIGNED', label: 'Assigned', count: assignedOrders.length },
                    { value: 'ACTIVE', label: 'Active', count: activeOrders.length },
                    { value: 'COMPLETED', label: 'Completed', count: completedOrders.length }
                  ].map(option => (
                    <button
                      key={option.value}
                      className={`orders-filter-pill ${ordersFilter === option.value ? 'active' : ''}`}
                      onClick={() => setOrdersFilter(option.value)}
                    >
                      <span>{option.label}</span>
                      <span className="count">{option.count}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="orders-overview-meta">
                <span className="pill">Total value: LKR {totalCost.toLocaleString()}</span>
                <button className="btn secondary tiny" onClick={load}>Refresh</button>
                <button className="btn secondary tiny" onClick={exportOrdersCSV}>Export CSV</button>
              </div>
            </div>

            <div className="panel">
              <h2>Create / Edit Order</h2>
              <OrderForm onSubmit={handleCreate} editingOrder={editing} onCancelEdit={() => setEditing(null)} />
            </div>

            <div className="panel">
              <div className="panel-head" style={{ alignItems: 'center' }}>
                <div className="panel-title">{ordersFilterLabel}</div>
                <div className="muted">Showing {filteredOrders.length} of {orders.length} orders</div>
              </div>
              {error && <div className="card badge status-rejected" style={{ display: 'inline-block' }}>{error}</div>}
              {loading ? (
                <div className="card muted">Loading...</div>
              ) : filteredOrders.length === 0 ? (
                <div className="card muted">No orders found for this filter.</div>
              ) : (
                <OrderList orders={filteredOrders} onEdit={setEditing} onDelete={handleDelete} onAssign={handleAssign} onUnassign={handleUnassign} />
              )}
            </div>
          </>
  )

  const dashboardView = (
          <>
            <div className="overview-hero card">
              <div className="left">
                <div className="eyebrow">Admin Overview</div>
                <h2>Welcome back 👋</h2>
                <p className="muted">Manage orders and drivers with a streamlined workspace.</p>
              </div>
              <div className="right">
                <div className="pill-stat">Assigned: {assignedOrders.length}</div>
                <div className="pill-stat">Active: {activeOrders.length}</div>
                <div className="pill-stat">Value: LKR {totalCost.toLocaleString()}</div>
              </div>
            </div>

            <div className="stat-tiles">
              <div className="metric-card card">
                <div className="icon-pill">📦</div>
                <div className="value">{orders.length}</div>
                <div className="label">Total Orders</div>
              </div>
              <div className="metric-card card">
                <div className="icon-pill">🧑‍🔧</div>
                <div className="value">{drivers.length}</div>
                <div className="label">Total Drivers</div>
              </div>
              <div className="metric-card card">
                <div className="icon-pill">🚚</div>
                <div className="value">{activeOrders.length}</div>
                <div className="label">Active Orders</div>
              </div>
              <div className="metric-card card">
                <div className="icon-pill">💰</div>
                <div className="value">LKR {totalCost.toLocaleString()}</div>
                <div className="label">Total Value</div>
              </div>
            </div>

            <div className="quick-panels">
              <div className="panel">
                <div className="panel-head">
                  <div className="panel-title">Quick Actions</div>
                </div>
                <div className="action-row">
                  <button className="action-item cta" onClick={() => { setOrdersFilter('ASSIGNED'); setActive('Orders'); }}>
                    <span className="icon">📦</span>
                    <span className="text">Available Orders</span>
                    <span className="count">{assignedOrders.length}</span>
                  </button>
                  <button className="action-item" onClick={() => { setOrdersFilter('ACTIVE'); setActive('Orders'); }}>
                    <span className="icon">🚚</span>
                    <span className="text">Active Orders</span>
                    <span className="count">{activeOrders.length}</span>
                  </button>
                  <button className="action-item" onClick={load}>
                    <span className="icon">↻</span>
                    <span className="text">Refresh</span>
                  </button>
                  <button className="action-item" onClick={() => { setActive('Orders'); }}>
                    <span className="icon">➕</span>
                    <span className="text">Create Order</span>
                  </button>
                </div>
              </div>
              <div className="panel">
                <div className="panel-head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div className="panel-title">Recent Activity</div>
                  {adminSummary && (
                    <div className="inline" style={{ gap: 10 }}>
                      <span className="chip">MTD: LKR {Number(adminSummary.totalAmount||0).toLocaleString()} • {adminSummary.totalCount} delivered</span>
                      {adminSummary.topDriver && <span className="chip">Top Driver: {adminSummary.topDriver} • LKR {Number(adminSummary.topDriverAmount||0).toLocaleString()}</span>}
                    </div>
                  )}
                </div>
                <div className="activity timeline scrollable">
                  {orders
                    .slice()
                    .sort((a,b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0))
                    .map((o, i) => {
                      const s = (o.status || 'NEW');
                      const statusLabel = ({
                        NEW: 'New', ASSIGNED: 'Assigned', ACCEPTED: 'Accepted', REJECTED: 'Rejected',
                        PICKUP_EN_ROUTE: 'Pickup en route', PICKED_UP: 'Picked up', DELIVERY_EN_ROUTE: 'Delivery en route', DELIVERED: 'Delivered', COMPLETED: 'Completed'
                      })[s] || s;
                      const driver = o.assignedDriverName || 'Unassigned';
                      const initials = (driver.split('-').pop()?.trim() || '').split(/\s+/).filter(Boolean).map(x=>x[0]).slice(0,2).join('').toUpperCase() || 'DR';
                      const since = (() => {
                        const t = new Date(o.updatedAt || o.createdAt || Date.now());
                        const diff = Math.max(1, Math.floor((Date.now() - t.getTime())/1000));
                        if (diff < 60) return `${diff}s ago`;
                        if (diff < 3600) return `${Math.floor(diff/60)}m ago`;
                        if (diff < 86400) return `${Math.floor(diff/3600)}h ago`;
                        return `${Math.floor(diff/86400)}d ago`;
                      })();
                      const statusClass = `status-${s.toLowerCase()}`;
                      return (
                        <div key={o._id || i} className="activity-item">
                          <div className="avatar" aria-hidden>{initials}</div>
                          <div className="content">
                            <div className="title-row">
                              <div className="title">{o.name}</div>
                              <span className={`badge ${statusClass}`}>{statusLabel}</span>
                            </div>
                            <div className="meta">
                              <span className="chip-alt">📍 {o.pickup} → {o.delivery}</span>
                              <span className="chip-alt">👤 {driver}</span>
                              <span className="chip-alt">⏱ {since}</span>
                            </div>
                          </div>
                          <div className="amount">LKR {Number(o.price||0).toLocaleString()}</div>
                        </div>
                      )
                    })}
                  {orders.length === 0 && <div className="muted">No recent activity</div>}
                </div>
              </div>
            </div>

            <div className="panel overview-note">
              <div className="panel-head" style={{ alignItems: 'center' }}>
                <div className="panel-title">Order Workspace</div>
                <button className="btn secondary tiny" onClick={() => setActive('Orders')}>Go to Orders</button>
              </div>
              <p className="muted">Jump into the Orders workspace to create jobs, assign drivers, and track status in detail.</p>
            </div>
          </>
  )

  const mainContent = active === 'Drivers' ? driverView : active === 'Orders' ? ordersView : dashboardView

  return (
    <div className="dashboard">
      <Sidebar
        active={active}
        items={navItems}
        onNavigate={(value) => {
          // navigate to the matching route when sidebar is used
          setActive(value)
          if (value === 'Orders') navigate('/orders')
          else if (value === 'Drivers') navigate('/drivers')
          else navigate('/')
          if (value !== 'Orders') setOrdersFilter('ALL')
        }}
      />
      <main className="main">
        <div className="hero">
          <div>
            <h1>{activeNavLabel}</h1>
            <div className="subtitle">{heroSubtitle}</div>
          </div>
          <div className="chip">Status: Online</div>
        </div>

        {mainContent}
      </main>
    </div>
  )
}
