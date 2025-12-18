import { useCallback, useEffect, useState } from "react";
import { acceptOrder, rejectOrder, fetchMyDriver, addMyVehicle, makeMyVehiclePrimary, removeMyVehicle, updateMyStatus, getDriverAuth, updateOrderStatus, fetchDriverMonthlyEarnings, fetchDriverDeliveredOrders, updateMyProfile } from "../api";

export default function DriverDashboard({ driverCode, fetchAssigned, fetchActive, onOrderChange, onDriverChanged, session }) {
  const [tab, setTab] = useState('Available Orders');
  const [assigned, setAssigned] = useState([]);
  const [active, setActive] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [profile, setProfile] = useState(null);
  const [toggling, setToggling] = useState(false);
  const [nav, setNav] = useState(null); // { order, mode: 'pickup'|'delivery'|'route' }
  const [report, setReport] = useState({ year: new Date().getFullYear(), months: [] });
  const [reportMonth, setReportMonth] = useState(new Date().getMonth()+1); // 1-12
  const [delivered, setDelivered] = useState([]);

  const load = useCallback(async () => {
    if (!driverCode) return;
    setLoading(true);
    setError("");
    const results = await Promise.allSettled([
      fetchAssigned(driverCode),
      fetchActive(driverCode),
      fetchMyDriver()
    ]);
    const [ra, rb, rme] = results;
    if (ra.status === 'fulfilled') setAssigned(ra.value); else setAssigned([]);
    if (rb.status === 'fulfilled') setActive(rb.value); else setActive([]);
    if (rme.status === 'fulfilled') setProfile(rme.value);
    if (ra.status === 'rejected' || rb.status === 'rejected') {
      const err = (ra.reason || rb.reason);
      setError(err?.message || 'Failed to load driver orders');
    }
    setLoading(false);
  }, [driverCode, fetchActive, fetchAssigned]);

  useEffect(() => {
    // seed profile immediately from cached session (for instant UI)
    const auth = getDriverAuth();
    if (auth?.driver) setProfile(auth.driver);
    load();
  }, [load, session]);

  // When switching to Profile tab, re-fetch latest profile
  useEffect(() => {
    if (tab !== 'Profile') return;
    fetchMyDriver()
      .then(setProfile)
      .catch((err) => {
        console.error('Failed to refresh driver profile', err);
      });
  }, [tab]);

  // Reports: load monthly earnings and delivered list for selected month
  useEffect(() => {
    if (tab !== 'Reports' || !driverCode) return;
    (async () => {
      try {
        const data = await fetchDriverMonthlyEarnings(driverCode, { year: report.year });
        setReport(data);
      } catch (err) {
        console.error('Failed to load driver monthly earnings', err);
      }
      try {
        // compute first/last day for selected month
        const y = report.year;
        const m = reportMonth;
        const from = new Date(Date.UTC(y, m-1, 1)).toISOString();
        const to = new Date(Date.UTC(y, m, 0, 23, 59, 59, 999)).toISOString();
        const list = await fetchDriverDeliveredOrders(driverCode, { from, to });
        setDelivered(list);
      } catch (err) {
        console.error('Failed to load driver delivered orders', err);
      }
    })();
  }, [tab, driverCode, report.year, reportMonth]);

  async function handleAccept(orderId) {
    try {
      const updated = await acceptOrder(orderId, { driverId: undefined });
      setAssigned(prev => prev.filter(o => o._id !== orderId));
      setActive(prev => [updated, ...prev]);
      onOrderChange?.(updated);
      // After accepting, switch to Navigation tab for pickup
      setNav({ order: updated, mode: 'pickup' });
      setTab('Navigation');
    } catch (e) {
      setError(e.message || 'Failed to accept order');
    }
  }

  async function handleReject(orderId) {
    const updated = await rejectOrder(orderId, { reason: 'Driver rejected' });
    setAssigned(prev => prev.filter(o => o._id !== orderId));
    onOrderChange?.(updated);
  }

  async function handleAdvance(order, nextStatus) {
    const updated = await updateOrderStatus(order._id, nextStatus);
    // Remove if delivered; otherwise replace in active list
    setActive(prev => (updated.status === 'DELIVERED' ? prev.filter(o => o._id !== updated._id) : prev.map(o => o._id === updated._id ? updated : o)));
    onOrderChange?.(updated);
    // If advancing to route phases, direct the Navigation tab to the right mode
    if (updated.status === 'PICKUP_EN_ROUTE') { setNav({ order: updated, mode: 'pickup' }); setTab('Navigation'); }
    else if (updated.status === 'PICKED_UP') { setNav({ order: updated, mode: 'route' }); setTab('Navigation'); }
    else if (updated.status === 'DELIVERY_EN_ROUTE') { setNav({ order: updated, mode: 'delivery' }); setTab('Navigation'); }
  }

  const changeStatus = useCallback(async (nextStatus) => {
    setError("");
    setToggling(true);
    try {
      const updated = await updateMyStatus(nextStatus);
      setProfile(updated);
      onDriverChanged?.(updated);
      return updated;
    } catch (err) {
      console.error('Failed to update driver status', err);
      setError(err.message || 'Failed to update status');
      throw err;
    } finally {
      setToggling(false);
    }
  }, [onDriverChanged]);

  const isReports = tab === 'Reports';
  const tabOptions = ['Available Orders','Active Orders','Navigation','Reports','Profile','Edit Profile'];

  async function handleProfileUpdate(fields) {
    const updated = await updateMyProfile(fields);
    setProfile(updated);
    onDriverChanged?.(updated);
    return updated;
  }

  return (
    <div className="driver-dashboard-shell">
      {/* Driver hero header */}
      <div className="driver-hero card">
        <div className="greeting">
          <div className="title">Welcome back, {profile?.name || 'Driver'}!</div>
          <div className="sub">Ready to start your day? You have {assigned.length} new orders waiting.</div>
        </div>
        <div className="status">
          <span className="muted" style={{ marginRight: 8 }}>Status</span>
          <label className="switch" title="Toggle availability">
            <input type="checkbox" checked={profile?.status === 'ACTIVE'} disabled={toggling}
              onChange={async () => {
                const next = profile?.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
                await changeStatus(next);
              }} />
            <span className="track"><span className="thumb" /></span>
          </label>
          <span className={`badge ${profile?.status === 'ACTIVE' ? 'status-accepted' : 'status-rejected'}`} style={{ marginLeft: 8 }}>{profile?.status || '—'}</span>
        </div>
      </div>

      {/* Stats tiles */}
      <div className="stat-tiles">
        <div className="stat-tile card">
          <div className="icon-pill">🚛</div>
          <div className="kpi">{profile?.vehicleNumber ? profile.vehicleNumber : '—'}</div>
          <div className="kpi-label">Primary Vehicle</div>
        </div>
        <div className="stat-tile card">
          <div className="icon-pill">💰</div>
          <div className="kpi">LKR {active.reduce((s,o)=>s+Number(o.price||0),0).toLocaleString()}</div>
          <div className="kpi-label">Active Order Value</div>
        </div>
        <div className="stat-tile card">
          <div className="icon-pill">✅</div>
          <div className="kpi">{active.length}</div>
          <div className="kpi-label">Active Orders</div>
        </div>
        <div className="stat-tile card">
          <div className="icon-pill">📦</div>
          <div className="kpi">{assigned.length}</div>
          <div className="kpi-label">Available Orders</div>
        </div>
      </div>

      {/* Quick actions + recent activity */}
      <div className="quick-panels">
        <div className="panel">
          <div className="panel-head">
            <div className="panel-title">Quick Actions</div>
          </div>
          <div className="qa-list">
            <button className="qa-item cta" onClick={() => setTab('Available Orders')}>
              <span>View Available Orders</span>
              <span className="count">{assigned.length}</span>
            </button>
            <button className="qa-item" onClick={() => setTab('Active Orders')}>
              <span>Check Active Orders</span>
              <span className="count">{active.length}</span>
            </button>
            <button className="qa-item" onClick={async () => {
              const next = profile?.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
              try { await changeStatus(next); } catch (_) { /* error handled via setError */ }
            }}>
              <span>Update Availability</span>
              <span className={`pill ${profile?.status === 'ACTIVE' ? 'ok' : 'warn'}`}>{profile?.status || '—'}</span>
            </button>
          </div>
        </div>
        <div className="panel">
          <div className="panel-head">
            <div className="panel-title">Recent Activity</div>
          </div>
          <div className="activity">
            {[...active.slice(0,2).map(o=>({t:`Accepted ${o.name}`, s:'completed', v:o.price})), ...assigned.slice(0,2).map(o=>({t:`Assigned ${o.name}`, s:'pending', v:o.price}))].slice(0,4).map((a,i)=> (
              <div key={i} className="activity-item">
                <span className={`status ${a.s}`}>{a.s}</span>
                <span className="text">{a.t}</span>
                <span className="amount">LKR {Number(a.v||0).toLocaleString()}</span>
              </div>
            ))}
            {active.length+assigned.length === 0 && <div className="muted">No recent activity</div>}
          </div>
        </div>
      </div>
      <div className={`driver-panels ${isReports ? 'reports-mode' : ''}`}>
        <div className="driver-tabbar">
          {tabOptions.map(option => (
            <button
              key={option}
              className={`driver-tab ${tab === option ? 'active' : ''}`}
              onClick={() => setTab(option)}
            >
              {option}
            </button>
          ))}
        </div>
        {isReports ? (
          <section className="reports-shell">
            <ReportsPanel
              report={report}
              month={reportMonth}
              onMonth={(m) => setReportMonth(m)}
              onYear={(y) => setReport(r => ({ ...r, year: y }))}
              delivered={delivered}
            />
          </section>
        ) : (
          <div className="panel driver-content-panel">
            <div className="driver-content-head">
              <h2>{tab}</h2>
              {error && <div className="badge status-rejected" style={{ display: 'inline-block' }}>{error}</div>}
            </div>
            {loading ? (
              <div className="card muted">Loading...</div>
            ) : tab === 'Available Orders' ? (
              <OrderCards orders={assigned} onAccept={handleAccept} onReject={handleReject} />
            ) : tab === 'Active Orders' ? (
              <>
                <LoadCapacityBar
                  load={active.reduce((s,o)=> s + Number(o.weight||0), 0)}
                  capacity={(profile?.vehicles||[]).find(v => v.isPrimary)?.maxCapacityKg}
                  onOpenProfile={() => setTab('Profile')}
                />
                <OrderCards orders={active} onNavigate={(order, mode) => { setNav({ order, mode }); setTab('Navigation'); }} onAdvance={handleAdvance} />
              </>
            ) : tab === 'Navigation' ? (
              <NavigationPanel nav={nav} onChangeMode={(mode) => setNav(n => (n ? { ...n, mode } : n))} />
            ) : tab === 'Edit Profile' ? (
              <DriverProfileSettings
                driverCode={driverCode}
                profile={profile}
                onUpdateProfile={handleProfileUpdate}
                onAddVehicle={async (v) => { const updated = await addMyVehicle(v); setProfile(updated); onDriverChanged?.(updated); }}
                onMakePrimary={async (vid) => { const updated = await makeMyVehiclePrimary(vid); setProfile(updated); onDriverChanged?.(updated); }}
                onRemoveVehicle={async (vid) => { const updated = await removeMyVehicle(vid); setProfile(updated); onDriverChanged?.(updated); }}
              />
            ) : (
              <DriverProfile
                driverCode={driverCode}
                profile={profile}
                onMakePrimary={async (vid) => { const updated = await makeMyVehiclePrimary(vid); setProfile(updated); onDriverChanged?.(updated); }}
                onRemoveVehicle={async (vid) => { const updated = await removeMyVehicle(vid); setProfile(updated); onDriverChanged?.(updated); }}
                onStatusChange={async (status) => changeStatus(status)}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function OrderCards({ orders, onAccept, onReject, onNavigate, onAdvance }) {
  if (!orders || orders.length === 0) {
    return <div className="card muted">No orders</div>;
  }
  function nextActionFor(o) {
    const s = o.status || 'NEW';
    if (s === 'ACCEPTED') return { label: 'Start Pickup', next: 'PICKUP_EN_ROUTE' };
    if (s === 'PICKUP_EN_ROUTE') return { label: 'Mark Picked Up', next: 'PICKED_UP' };
    if (s === 'PICKED_UP') return { label: 'Start Delivery', next: 'DELIVERY_EN_ROUTE' };
    if (s === 'DELIVERY_EN_ROUTE') return { label: 'Mark Delivered', next: 'DELIVERED' };
    return null;
  }
  return (
    <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 16 }}>
      {orders.map(o => (
        <div key={o._id} className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ fontWeight: 800 }}>{o.name}</div>
            <div className="badge status-assigned">LKR {Number(o.price).toLocaleString()}</div>
          </div>
          <div className="muted" style={{ marginTop: 8 }}>From: {o.pickup}</div>
          <div className="muted">To: {o.delivery}</div>
          <div className="muted">Time: {o.time}</div>
          <div className="muted">Status: <span className={`badge status-${(o.status || 'NEW').toLowerCase()}`}>{o.status || 'NEW'}</span></div>
          <div className="row-actions" style={{ marginTop: 12 }}>
            {onReject && <button className="btn secondary" onClick={() => onReject(o._id)}>Reject</button>}
            {onAccept && <button className="btn accent" onClick={() => onAccept(o._id)}>Accept</button>}
            {!onAccept && ['ACCEPTED','PICKUP_EN_ROUTE','PICKED_UP','DELIVERY_EN_ROUTE'].includes(o.status || '') && (
              <>
                <button className="btn" onClick={() => onNavigate?.(o, 'pickup')}>Pickup</button>
                <button className="btn secondary" onClick={() => onNavigate?.(o, 'delivery')}>Delivery</button>
                <button className="btn secondary" onClick={() => onNavigate?.(o, 'route')}>Pickup→Delivery</button>
              </>
            )}
            {!onAccept && (() => { const nxt = nextActionFor(o); return nxt ? (
              <button className="btn accent" onClick={() => onAdvance?.(o, nxt.next)}>{nxt.label}</button>
            ) : null; })()}
          </div>
        </div>
      ))}
    </div>
  );
}

function NavigationPanel({ nav, onChangeMode }) {
  const [userLocation, setUserLocation] = useState(null);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState('');
  const [locTimestamp, setLocTimestamp] = useState(null);

  if (!nav || !nav.order) {
    return <div className="card muted">Select an active order to navigate.</div>;
  }
  const o = nav.order;
  const mode = nav.mode || 'pickup';
  const pickup = (o.pickup || '').trim();
  const delivery = (o.delivery || '').trim();
  const pCoord = (typeof o.pickupLat === 'number' && typeof o.pickupLng === 'number') ? `${o.pickupLat},${o.pickupLng}` : null;
  const dCoord = (typeof o.deliveryLat === 'number' && typeof o.deliveryLng === 'number') ? `${o.deliveryLat},${o.deliveryLng}` : null;
  const originFromLocation = userLocation ? `${userLocation.lat},${userLocation.lng}` : null;
  const destPickup = pCoord || pickup;
  const destDelivery = dCoord || delivery;
  const embedUrl = (() => {
    if (mode === 'pickup' && destPickup) {
      if (originFromLocation) return `https://www.google.com/maps?output=embed&saddr=${encodeURIComponent(originFromLocation)}&daddr=${encodeURIComponent(destPickup)}`;
      return `https://www.google.com/maps?output=embed&q=${encodeURIComponent(destPickup)}`;
    }
    if (mode === 'delivery' && destDelivery) {
      if (originFromLocation) return `https://www.google.com/maps?output=embed&saddr=${encodeURIComponent(originFromLocation)}&daddr=${encodeURIComponent(destDelivery)}`;
      return `https://www.google.com/maps?output=embed&q=${encodeURIComponent(destDelivery)}`;
    }
    if (mode === 'route' && destPickup && destDelivery) {
      if (originFromLocation) {
        return `https://www.google.com/maps?output=embed&saddr=${encodeURIComponent(originFromLocation)}&daddr=${encodeURIComponent(destDelivery)}&waypoints=${encodeURIComponent(destPickup)}`;
      }
      return `https://www.google.com/maps?output=embed&saddr=${encodeURIComponent(destPickup)}&daddr=${encodeURIComponent(destDelivery)}`;
    }
    return null;
  })();
  const openUrl = (() => {
    if (mode === 'pickup' && destPickup) {
      return o.navigation?.pickupMapUrl || `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destPickup)}${originFromLocation ? `&origin=${encodeURIComponent(originFromLocation)}` : ''}`;
    }
    if (mode === 'delivery' && destDelivery) {
      return o.navigation?.deliveryMapUrl || `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destDelivery)}${originFromLocation ? `&origin=${encodeURIComponent(originFromLocation)}` : ''}`;
    }
    if (mode === 'route' && destPickup && destDelivery) {
      if (originFromLocation) {
        return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(originFromLocation)}&destination=${encodeURIComponent(destDelivery)}&waypoints=${encodeURIComponent(destPickup)}`;
      }
      return o.navigation?.routeMapUrl || `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(destPickup)}&destination=${encodeURIComponent(destDelivery)}`;
    }
    return null;
  })();

  function ensureLocation(callback) {
    if (locating) return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocError('Geolocation is not supported in this browser.');
      return;
    }
    setLocError('');
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = { lat: position.coords.latitude, lng: position.coords.longitude };
        setUserLocation(coords);
        setLocTimestamp(Date.now());
        setLocating(false);
        callback?.(coords);
      },
      (err) => {
        setLocating(false);
        setLocError(err.message || 'Unable to fetch location.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }

  function shouldRefreshLocation() {
    if (!userLocation) return true;
    if (!locTimestamp) return true;
    const maxAge = 2 * 60 * 1000; // 2 minutes
    return (Date.now() - locTimestamp) > maxAge;
  }

  function handleMode(next) {
    onChangeMode?.(next);
    if (shouldRefreshLocation()) {
      ensureLocation();
    }
  }

  return (
    <div className="card" style={{ padding: 0 }}>
      <div style={{ padding: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <div style={{ fontWeight: 800 }}>{o.name}</div>
          <div className="muted">Pickup: {pickup || '—'}</div>
          <div className="muted">Delivery: {delivery || '—'}</div>
        </div>
        <div className="quick-actions">
          <button className={`btn ${mode==='pickup'?'accent':'secondary'}`} onClick={() => handleMode('pickup')}>Pickup</button>
          <button className={`btn ${mode==='delivery'?'accent':'secondary'}`} onClick={() => handleMode('delivery')}>Delivery</button>
          <button className={`btn ${mode==='route'?'accent':'secondary'}`} onClick={() => handleMode('route')}>Pickup→Delivery</button>
          {openUrl && (
            <a className="btn" href={openUrl} target="_blank" rel="noopener noreferrer">Open in Maps</a>
          )}
        </div>
      </div>
      {(locError || userLocation) && (
        <div style={{ padding: '0 16px 12px', color: locError ? '#dc2626' : 'var(--color-muted)', fontSize: 13 }}>
          {locError ? locError : `Using current location${locTimestamp ? ` (updated ${new Date(locTimestamp).toLocaleTimeString()})` : ''}`}
        </div>
      )}
      <div style={{ borderTop: '1px solid #eee', height: 480 }}>
        {embedUrl ? (
          <iframe title="Map" src={embedUrl} style={{ width: '100%', height: '100%', border: 0 }} allowFullScreen loading="lazy"></iframe>
        ) : (
          <div className="muted" style={{ padding: 16 }}>No map available for this selection.</div>
        )}
      </div>
    </div>
  );
}

function ReportsPanel({ report, month, onMonth, onYear, delivered }) {
  const year = report?.year || new Date().getFullYear();
  const months = report?.months || [];
  const summary = report?.summary || {};
  const totalYear = Number(summary.totalAmount ?? months.reduce((s, m) => s + Number(m.totalAmount || 0), 0));
  const formatter = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'LKR', maximumFractionDigits: 0 });
  const monthRow = months.find(m => m.month === month) || { totalAmount: 0, orderCount: 0, totalWeightKg: 0 };
  const monthDeliveries = Number(monthRow.orderCount ?? monthRow.count ?? 0);
  const maxMonth = Math.max(1, ...months.map(m => Number(m.totalAmount || 0)));
  const totalDelivered = Number(summary.totalOrders ?? months.reduce((s, m) => s + Number(m.orderCount ?? m.count ?? 0), 0));
  const activeMonths = months.filter(m => Number(m.totalAmount || 0) > 0).length;
  const monthName = new Date(2000, month - 1, 1).toLocaleString(undefined, { month: 'long' });
  const monthEarnings = Number(monthRow.totalAmount || 0);
  const monthContribution = totalYear > 0 ? Math.round((monthEarnings / totalYear) * 100) : 0;
  const avgPerDeliveryValue = Number(summary.averagePerOrder ?? (totalDelivered ? totalYear / totalDelivered : 0));
  const avgPerDelivery = formatter.format(Math.round(avgPerDeliveryValue || 0));
  const best = summary.bestMonth || months.reduce((top, entry) => {
    const topAmount = Number(top?.totalAmount || 0);
    const entryAmount = Number(entry.totalAmount || 0);
    return entryAmount > topAmount ? entry : top;
  }, null);
  const bestMonthName = best?.monthName || (best?.month ? new Date(2000, best.month - 1, 1).toLocaleString(undefined, { month: 'long' }) : '—');
  const bestMonthValue = formatter.format(Number(best?.totalAmount || 0));
  const bestMonthCount = Number(best?.orderCount ?? best?.count ?? 0);
  const monthWeightKg = Number(monthRow.totalWeightKg || 0);
  const monthWeightLabel = monthWeightKg ? `${monthWeightKg.toLocaleString()} kg` : '—';
  const firstDelivery = monthRow.firstDelivery ? new Date(monthRow.firstDelivery) : null;
  const lastDelivery = monthRow.lastDelivery ? new Date(monthRow.lastDelivery) : null;
  const firstDeliveryLabel = firstDelivery ? firstDelivery.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '—';
  const lastDeliveryLabel = lastDelivery ? lastDelivery.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '—';
  const totalWeightYearKg = Number(summary.totalWeightKg || 0);
  const totalWeightYearLabel = totalWeightYearKg ? `${totalWeightYearKg.toLocaleString()} kg` : '—';
  const avgActiveMonthValue = Number(summary.averagePerActiveMonth || 0);
  const avgActiveMonthLabel = avgActiveMonthValue && activeMonths ? formatter.format(Math.round(avgActiveMonthValue)) : '—';
  const summaryCards = [
    { title: 'Total earnings', value: formatter.format(totalYear), hint: `${totalDelivered} deliveries completed` },
    { title: `${monthName} earnings`, value: formatter.format(monthEarnings), hint: `${monthDeliveries} deliveries this month` },
    { title: 'Average payout', value: avgPerDelivery, hint: 'Per completed delivery' },
    { title: `${monthName} share`, value: `${monthContribution}%`, hint: `Contribution to ${year}` },
  ];

  return (
    <div className="report-modern">
      <header className="report-toolbar">
        <div className="report-toolbar-text">
          <h2>Driver performance</h2>
          <p className="muted">Discover how your deliveries and payouts are tracking throughout {year}.</p>
        </div>
        <div className="report-toolbar-actions">
          <div className="report-year-picker">
            <span className="muted">Year</span>
            <div className="year-controls">
              <button className="btn secondary tiny circle" aria-label="Previous year" onClick={() => onYear(year - 1)}>‹</button>
              <div className="chip year-chip">{year}</div>
              <button className="btn secondary tiny circle" aria-label="Next year" onClick={() => onYear(year + 1)}>›</button>
            </div>
          </div>
        </div>
      </header>

      <section className="report-summary">
        {summaryCards.map((card, idx) => (
          <div key={idx} className="report-summary-card">
            <span className="label">{card.title}</span>
            <strong>{card.value}</strong>
            <span className="hint">{card.hint}</span>
          </div>
        ))}
      </section>

      <section className="report-main">
        <article className="report-card report-chart">
          <div className="report-card-head">
            <div>
              <span className="report-eyebrow">Monthly trend</span>
              <h3>Earnings by month</h3>
            </div>
            <span className="muted">Select a month to inspect details</span>
          </div>

          <div className="report-months-block">
            <div className="report-card-head">
              <div>
                <span className="report-eyebrow">Focus month</span>
                <h3>{monthName}</h3>
              </div>
              <div className="report-month-meta">
                <span>{formatter.format(monthEarnings)}</span>
                <span>{monthDeliveries} deliveries</span>
              </div>
            </div>
            <div className="report-month-stats" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12, marginBottom: 16 }}>
              <div>
                <span className="label">Total weight moved</span>
                <strong>{monthWeightLabel}</strong>
              </div>
              <div>
                <span className="label">First delivery</span>
                <strong>{firstDeliveryLabel}</strong>
              </div>
              <div>
                <span className="label">Last delivery</span>
                <strong>{lastDeliveryLabel}</strong>
              </div>
            </div>
            <div className="report-month-list">
              {Array.from({ length: 12 }, (_, i) => i + 1).map(m => {
                const row = months.find(x => x.month === m) || { totalAmount: 0, orderCount: 0 };
                const active = m === month;
                const amount = Number(row.totalAmount || 0);
                const percent = Math.max(6, Math.round((amount / maxMonth) * 100));
                const label = new Date(2000, m - 1, 1).toLocaleString(undefined, { month: 'short' });
                const deliveries = Number(row.orderCount ?? row.count ?? 0);
                return (
                  <button
                    key={m}
                    className={`report-month-card ${active ? 'active' : ''}`}
                    onClick={() => onMonth(m)}
                    type="button"
                  >
                    <div className="month-label">{label}</div>
                    <div className="month-value">{formatter.format(amount)}</div>
                    <div className="month-meta">{deliveries} deliveries</div>
                    <div className="month-progress">
                      <div className="fill" style={{ width: `${percent}%` }} />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </article>
      </section>

      <section className="report-highlights">
        <div className="highlight-card">
          <span className="label">Peak month</span>
          <div className="value">{bestMonthName}</div>
          <p className="hint">{best ? `${bestMonthCount} deliveries • ${bestMonthValue}` : 'No deliveries recorded yet'}</p>
        </div>
        <div className="highlight-card">
          <span className="label">Active months</span>
          <div className="value">{activeMonths}</div>
          <p className="hint">Months with at least one completed delivery</p>
        </div>
        <div className="highlight-card">
          <span className="label">Average active month</span>
          <div className="value">{avgActiveMonthLabel}</div>
          <p className="hint">Average payout across months with deliveries</p>
        </div>
        <div className="highlight-card">
          <span className="label">Total weight moved</span>
          <div className="value">{totalWeightYearLabel}</div>
          <p className="hint">Payload delivered in {year}</p>
        </div>
      </section>

      <section className="report-card report-delivered">
        <div className="report-card-head">
          <div>
            <span className="report-eyebrow">Delivered orders</span>
            <h3>{monthName} {year}</h3>
          </div>
          <button className="btn secondary" onClick={() => exportDeliveredCSV(delivered, { year, month })}>Export CSV</button>
        </div>
        {(!delivered || delivered.length === 0) ? (
          <div className="report-empty">No delivered orders for this month.</div>
        ) : (
          <div className="report-table">
            <div className="report-table-row header">
              <div>Item</div>
              <div>Route</div>
              <div>Delivered at</div>
              <div>Status</div>
              <div>Amount</div>
            </div>
            {delivered.map((o) => (
              <div key={o._id} className="report-table-row">
                <div className="item">
                  <strong>{o.name}</strong>
                  <span className="muted">#{o.orderCode || o._id?.slice(-5)}</span>
                </div>
                <div className="route">{o.pickup} → {o.delivery}</div>
                <div>{o.deliveredAt ? new Date(o.deliveredAt).toLocaleString() : '—'}</div>
                <div><span className={`badge status-${(o.status||'').toLowerCase()}`}>{o.status}</span></div>
                <div className="amount">LKR {Number(o.price||0).toLocaleString()}</div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function exportDeliveredCSV(items, { year, month }) {
  const headers = ['Name','Pickup','Delivery','Delivered At','Amount (LKR)'];
  const rows = (items || []).map(o => [
    o.name || '',
    o.pickup || '',
    o.delivery || '',
    o.deliveredAt ? new Date(o.deliveredAt).toISOString() : '',
    Number(o.price||0)
  ]);
  const csv = [headers, ...rows].map(r => r.map(val => {
    const s = String(val ?? '');
    return /[,"]/.test(s) ? '"' + s.replace(/"/g,'""') + '"' : s;
  }).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `driver-earnings-${year}-${String(month).padStart(2,'0')}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function LoadCapacityBar({ load = 0, capacity, onOpenProfile }) {
  const cap = Number(capacity || 0);
  const pct = cap > 0 ? Math.min(100, Math.round((Number(load||0) / cap) * 100)) : 0;
  let color = '#10b981';
  if (pct >= 90) color = '#ef4444'; else if (pct >= 60) color = '#f59e0b';
  const fmt = (n) => `${Number(n||0).toLocaleString()} kg`;
  return (
    <div className="card load-card" style={{ marginBottom: 12 }}>
      <div className="load-legend">
        <div>
          <div className="muted" style={{ marginBottom: 4 }}>Current Load</div>
          <div className="kpi">{fmt(load)}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="muted" style={{ marginBottom: 4 }}>Capacity</div>
          <div className="kpi">{cap ? fmt(cap) : 'Not set'}</div>
        </div>
      </div>
      <div className="load-bar"><div className="fill" style={{ width: `${pct}%`, background: color }}></div></div>
      {!cap && (
        <div className="muted" style={{ marginTop: 8 }}>
          Set your primary vehicle capacity in Profile.
          <button className="btn tiny secondary" style={{ marginLeft: 8 }} onClick={onOpenProfile}>Go to Profile</button>
        </div>
      )}
    </div>
  );
}

function DriverProfile({ driverCode, profile, onMakePrimary, onRemoveVehicle, onStatusChange }) {
  const [statusSaving, setStatusSaving] = useState(false);

  const vehicles = profile?.vehicles || [];
  const initials = (profile?.name || driverCode || "").split(/\s|-/).filter(Boolean).map(s => s[0]).slice(0,2).join("").toUpperCase();
  const primary = vehicles.find(v => v.isPrimary) || null;
  const summaryStats = [
    {
      label: 'Primary vehicle',
      value: primary ? [primary.type, primary.number].filter(Boolean).join(' ') : (profile?.vehicleNumber || 'Not set'),
      hint: primary?.isPrimary ? 'Currently assigned' : 'Assign a vehicle to start'
    },
    {
      label: 'Capacity',
      value: primary?.maxCapacityKg ? `${Number(primary.maxCapacityKg).toLocaleString()} kg` : 'Not set',
      hint: 'Maximum load for active jobs'
    },
    {
      label: 'Vehicles on file',
      value: vehicles.length,
      hint: vehicles.length === 1 ? 'Single registered vehicle' : `${vehicles.length || 0} registered vehicles`
    }
  ];

  return (
    <div className="card profile-card profile-card-modern">
      <div className="profile-banner">
        <div className="profile-avatar" aria-hidden>{initials || 'DR'}</div>
        <div className="profile-banner-text">
          <span className="profile-eyebrow">Driver profile</span>
          <h3>{profile?.name || 'Driver'}</h3>
          <div className="profile-meta">Code {driverCode} • {profile?.phone || 'No phone'}</div>
        </div>
        <div className="profile-status-block">
          <span className={`status-chip ${profile?.status === 'ACTIVE' ? 'ok' : 'warn'}`}>{profile?.status || '—'}</span>
          <label className="switch" title="Toggle availability">
            <input
              type="checkbox"
              checked={profile?.status === 'ACTIVE'}
              disabled={statusSaving}
              onChange={async () => {
                if (!profile) return;
                const next = profile.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
                setStatusSaving(true);
                try {
                  await onStatusChange?.(next);
                } catch (err) {
                  console.error('Failed to update driver status', err);
                } finally {
                  setStatusSaving(false);
                }
              }}
            />
            <span className="track"><span className="thumb" /></span>
          </label>
        </div>
      </div>

      <div className="profile-contact">
        <span className="contact-pill">📞 {profile?.phone || 'N/A'}</span>
        <span className="contact-pill">🪪 {profile?.licenseNumber || 'No license'}</span>
        <span className="contact-pill">✉️ {profile?.email || 'No email on record'}</span>
      </div>

  <div className="profile-summary-grid">
    {summaryStats.map((item, idx) => (
      <div key={idx} className="profile-summary-card">
        <span className="label">{item.label}</span>
        <strong>{item.value}</strong>
        <span className="hint">{item.hint}</span>
      </div>
    ))}
  </div>

  <div className="profile-section">
    <div className="profile-section-head">
      <h4>Vehicles</h4>
          <span className="muted">Manage registered vehicles and assign a primary</span>
        </div>
        {vehicles.length === 0 ? (
          <div className="card muted profile-empty">No vehicles yet</div>
        ) : (
          <div className="vehicle-grid modern">
            {vehicles.map(v => (
              <div key={v._id} className={`vehicle-card modern ${v.isPrimary ? 'primary' : ''}`}>
                <div className="vehicle-card-top">
                  <div>
                    <div className="title">{[v.type, v.number].filter(Boolean).join(' ') || 'Vehicle'}</div>
                    <div className="meta">{v.maxCapacityKg ? `${Number(v.maxCapacityKg).toLocaleString()} kg capacity` : 'Capacity not set'}</div>
                  </div>
                  {v.isPrimary && <span className="status-chip ok">Primary</span>}
                </div>
                <div className="vehicle-actions">
                  {!v.isPrimary && (
                    <button className="btn tiny secondary" onClick={() => onMakePrimary?.(v._id)}>Make Primary</button>
                  )}
                  <button className="btn tiny danger" onClick={() => onRemoveVehicle?.(v._id)}>Remove</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  );
}

function DriverProfileSettings({ driverCode, profile, onUpdateProfile, onAddVehicle, onMakePrimary, onRemoveVehicle }) {
  const [contact, setContact] = useState({ name: profile?.name || "", phone: (profile?.phone || "").replace(/[^0-9]/g, "") });
  const [contactSaving, setContactSaving] = useState(false);
  const [contactError, setContactError] = useState("");
  const [contactSuccess, setContactSuccess] = useState("");

  const [password, setPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");

  const [vehicleForm, setVehicleForm] = useState({ type: "", number: "", maxCapacityKg: "" });
  const [vehicleSaving, setVehicleSaving] = useState(false);
  const [vehicleError, setVehicleError] = useState("");
  const [vehicleSuccess, setVehicleSuccess] = useState("");

  useEffect(() => {
    setContact({ name: profile?.name || "", phone: (profile?.phone || "").replace(/[^0-9]/g, "") });
    setContactError("");
    setContactSuccess("");
    setPassword("");
    setPasswordError("");
    setPasswordSuccess("");
  }, [profile?.name, profile?.phone]);

  function resetContactForm() {
    setContact({ name: profile?.name || "", phone: (profile?.phone || "").replace(/[^0-9]/g, "") });
    setContactError("");
    setContactSuccess("");
  }

  function resetPasswordForm() {
    setPassword("");
    setPasswordError("");
    setPasswordSuccess("");
  }

  async function handleContactSubmit(e) {
    e?.preventDefault?.();
    setContactError("");
    setContactSuccess("");

    const name = (contact.name || "").trim();
    if (!name) {
      setContactError("Name is required");
      return;
    }

    const phoneDigits = (contact.phone || "").replace(/[^0-9]/g, "");
    if (phoneDigits.length !== 10) {
      setContactError("Phone number must be exactly 10 digits");
      return;
    }

    const updates = {};
    if (!profile || name !== (profile.name || "")) updates.name = name;
    const currentDigits = (profile?.phone || "").replace(/[^0-9]/g, "");
    if (!profile || phoneDigits !== currentDigits) updates.phone = phoneDigits;

    if (Object.keys(updates).length === 0) {
      setContactError("No changes to save");
      return;
    }

    try {
      setContactSaving(true);
      const updated = await onUpdateProfile?.(updates);
      setContactSuccess("Profile updated successfully");
      setContact({ name: updated?.name || name, phone: (updated?.phone || phoneDigits).replace(/[^0-9]/g, "") });
    } catch (err) {
      setContactError(err?.message || "Failed to update profile");
    } finally {
      setContactSaving(false);
    }
  }

  async function handlePasswordSubmit(e) {
    e?.preventDefault?.();
    setPasswordError("");
    setPasswordSuccess("");

    if (!password) {
      setPasswordError("Enter a new password");
      return;
    }
    if (password.length < 6) {
      setPasswordError("Password must be at least 6 characters");
      return;
    }

    try {
      setPasswordSaving(true);
      await onUpdateProfile?.({ password });
      setPasswordSuccess("Password updated successfully");
      setPassword("");
    } catch (err) {
      setPasswordError(err?.message || "Failed to update password");
    } finally {
      setPasswordSaving(false);
    }
  }

  async function handleAddVehicle(e) {
    e?.preventDefault?.();
    setVehicleError("");
    setVehicleSuccess("");

    const number = vehicleForm.number.trim();
    if (!number) {
      setVehicleError("Vehicle number is required");
      return;
    }
    const capacity = Number(vehicleForm.maxCapacityKg);
    if (!Number.isFinite(capacity) || capacity <= 0) {
      setVehicleError("Enter a positive maximum capacity");
      return;
    }

    try {
      setVehicleSaving(true);
      const updated = await onAddVehicle?.({
        type: vehicleForm.type,
        number,
        maxCapacityKg: capacity
      });
      setVehicleSuccess("Vehicle added successfully");
      setVehicleForm({ type: "", number: "", maxCapacityKg: "" });
      if (updated) {
        setContact(prev => ({ name: updated.name || prev.name, phone: (updated.phone || prev.phone || "").replace(/[^0-9]/g, "") }));
      }
    } catch (err) {
      setVehicleError(err?.message || "Failed to add vehicle");
    } finally {
      setVehicleSaving(false);
    }
  }

  const vehicles = profile?.vehicles || [];

  async function handleMakePrimary(id) {
    setVehicleError("");
    setVehicleSuccess("");
    try {
      setVehicleSaving(true);
      await onMakePrimary?.(id);
      setVehicleSuccess("Primary vehicle updated");
    } catch (err) {
      setVehicleError(err?.message || 'Failed to update vehicle');
    } finally {
      setVehicleSaving(false);
    }
  }

  async function handleRemoveVehicle(id) {
    setVehicleError("");
    setVehicleSuccess("");
    try {
      setVehicleSaving(true);
      await onRemoveVehicle?.(id);
      setVehicleSuccess("Vehicle removed");
    } catch (err) {
      setVehicleError(err?.message || 'Failed to remove vehicle');
    } finally {
      setVehicleSaving(false);
    }
  }

  return (
    <section className="profile-settings-shell">
      <header className="profile-settings-hero">
        <div>
          <span className="profile-edit-chip">Driver Portal</span>
          <h2>Edit profile</h2>
          <p>Refresh your contact details and password so dispatch can reach you instantly.</p>
        </div>
        <aside className="profile-settings-meta">
          <div className="meta-card">
            <span className="label">Driver code</span>
            <strong>{driverCode}</strong>
            <span className="hint">Share this with dispatch</span>
          </div>
          <div className="meta-card">
            <span className="label">Status</span>
            <strong>{profile?.status || '—'}</strong>
            <span className="hint">Managed from the Profile tab</span>
          </div>
        </aside>
      </header>

      <div className="profile-settings-grid">
        <div className="profile-settings-card">
          <h3>Personal information</h3>
          <p className="muted">Update your name and phone number so the team can contact you quickly.</p>
          <form className="profile-edit-form" onSubmit={handleContactSubmit}>
            <div className="profile-edit-grid">
              <label className="profile-edit-field">
                <span>Name</span>
                <input
                  className="input"
                  value={contact.name}
                  onChange={(e) => { setContact(prev => ({ ...prev, name: e.target.value })); setContactError(""); setContactSuccess(""); }}
                  placeholder="Full name"
                  required
                />
              </label>
              <label className="profile-edit-field">
                <span>Phone</span>
                <input
                  className="input"
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]{10}"
                  maxLength={10}
                  value={contact.phone}
                  onChange={(e) => {
                  const digitsOnly = e.target.value.replace(/[^0-9]/g, "").slice(0, 10);
                    setContact(prev => ({ ...prev, phone: digitsOnly }));
                    setContactError("");
                    setContactSuccess("");
                  }}
                  placeholder="0712345678"
                  required
                />
                <small className="muted">Use a 10-digit mobile number</small>
              </label>
            </div>
            <div className="profile-edit-actions">
              <button className="btn accent" type="submit" disabled={contactSaving}>{contactSaving ? 'Saving…' : 'Save changes'}</button>
              <button className="btn secondary" type="button" disabled={contactSaving} onClick={resetContactForm}>Reset</button>
            </div>
            {contactError && <div className="profile-feedback error">{contactError}</div>}
            {contactSuccess && !contactError && <div className="profile-feedback success">{contactSuccess}</div>}
          </form>
        </div>

        <div className="profile-settings-card password-card">
          <h3>Password</h3>
          <p className="muted">Set a new password to keep your account secure. Leave blank to keep your current one.</p>
          <form onSubmit={handlePasswordSubmit} className="profile-password-form">
            <label className="profile-edit-field">
              <span>New password</span>
              <input
                className="input"
                type="password"
                value={password}
                onChange={(e) => { setPassword(e.target.value); setPasswordError(""); setPasswordSuccess(""); }}
                placeholder="Minimum 6 characters"
                minLength={6}
              />
            </label>
            <div className="profile-edit-actions">
              <button className="btn accent" type="submit" disabled={passwordSaving || !password}>{passwordSaving ? 'Saving…' : 'Update password'}</button>
              <button className="btn secondary" type="button" disabled={passwordSaving} onClick={resetPasswordForm}>Clear</button>
            </div>
            {passwordError && <div className="profile-feedback error">{passwordError}</div>}
            {passwordSuccess && !passwordError && <div className="profile-feedback success">{passwordSuccess}</div>}
          </form>
        </div>

        <div className="profile-settings-card vehicle-card">
          <h3>Vehicles</h3>
          <p className="muted">Register a vehicle and set your primary ride for new deliveries.</p>
          <form onSubmit={handleAddVehicle} className="profile-edit-form">
            <div className="profile-edit-grid">
              <label className="profile-edit-field">
                <span>Type</span>
                <input className="input" placeholder="e.g., Lorry" value={vehicleForm.type} onChange={(e) => { setVehicleForm(prev => ({ ...prev, type: e.target.value })); setVehicleError(""); setVehicleSuccess(""); }} />
              </label>
              <label className="profile-edit-field">
                <span>Number</span>
                <input className="input" placeholder="e.g., ABC-1234" value={vehicleForm.number} onChange={(e) => { setVehicleForm(prev => ({ ...prev, number: e.target.value })); setVehicleError(""); setVehicleSuccess(""); }} required />
              </label>
              <label className="profile-edit-field">
                <span>Max capacity (kg)</span>
                <input className="input" type="number" min={1} step={1} placeholder="e.g., 3500" value={vehicleForm.maxCapacityKg} onChange={(e) => { setVehicleForm(prev => ({ ...prev, maxCapacityKg: e.target.value })); setVehicleError(""); setVehicleSuccess(""); }} required />
              </label>
            </div>
            <div className="profile-edit-actions">
              <button className="btn accent" type="submit" disabled={vehicleSaving}>{vehicleSaving ? 'Adding…' : 'Add vehicle'}</button>
              <button className="btn secondary" type="button" disabled={vehicleSaving} onClick={() => { setVehicleForm({ type: "", number: "", maxCapacityKg: "" }); setVehicleError(""); setVehicleSuccess(""); }}>Reset</button>
            </div>
            {vehicleError && <div className="profile-feedback error">{vehicleError}</div>}
            {vehicleSuccess && !vehicleError && <div className="profile-feedback success">{vehicleSuccess}</div>}
          </form>

          <div className="vehicle-grid modern" style={{ marginTop: 12 }}>
            {vehicles.length === 0 ? (
              <div className="card muted profile-empty">No vehicles yet</div>
            ) : vehicles.map(v => (
              <div key={v._id} className={`vehicle-card modern ${v.isPrimary ? 'primary' : ''}`}>
                <div className="vehicle-card-top">
                  <div>
                    <div className="title">{[v.type, v.number].filter(Boolean).join(' ') || 'Vehicle'}</div>
                    <div className="meta">{v.maxCapacityKg ? `${Number(v.maxCapacityKg).toLocaleString()} kg capacity` : 'Capacity not set'}</div>
                  </div>
                  {v.isPrimary && <span className="status-chip ok">Primary</span>}
                </div>
                <div className="vehicle-actions">
                  {!v.isPrimary && (
                    <button className="btn tiny secondary" type="button" onClick={() => handleMakePrimary(v._id)}>Make Primary</button>
                  )}
                  <button className="btn tiny danger" type="button" onClick={() => handleRemoveVehicle(v._id)}>Remove</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
