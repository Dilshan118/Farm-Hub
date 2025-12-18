import { useEffect, useState } from 'react';
import { Order } from '../../types/farm';
import { acceptOrder, rejectOrder, updateOrderStatus } from '../../api/Farm/farmApi';

interface DriverDashboardProps {
    driverCode: string;
    fetchAssigned: (code: string) => Promise<Order[]>;
    fetchActive: (code: string) => Promise<Order[]>;
    session: number;
}

export default function FarmDriverDashboard({ driverCode, fetchAssigned, fetchActive, session }: DriverDashboardProps) {
    const [assigned, setAssigned] = useState<Order[]>([]);
    const [active, setActive] = useState<Order[]>([]);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    async function load() {
        setError('');
        setLoading(true);
        try {
            const [a, b] = await Promise.all([
                fetchAssigned(driverCode),
                fetchActive(driverCode)
            ]);
            setAssigned(a);
            setActive(b);
        } catch (e: any) {
            setError(e.message || 'Failed to load orders');
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => { load() }, [driverCode, session]);

    async function handleAccept(id: string) {
        try {
            await acceptOrder(id);
            load();
        } catch (e: any) { alert(e.message); }
    }

    async function handleReject(id: string) {
        const reason = prompt('Reason for rejection:');
        if (!reason) return;
        try {
            await rejectOrder(id, { reason });
            load();
        } catch (e: any) { alert(e.message); }
    }

    async function handleStatus(id: string, status: string) {
        try {
            await updateOrderStatus(id, status);
            load();
        } catch (e: any) { alert(e.message); }
    }

    return (
        <div style={{ display: 'grid', gap: 24 }}>
            {/* Assigned Orders Section */}
            <section>
                <h3 style={{ marginBottom: 12 }}>New Assignments ({assigned.length})</h3>
                {assigned.length === 0 && <div className="farm-card farm-muted">No new assignments.</div>}
                <div style={{ display: 'grid', gap: 12 }}>
                    {assigned.map(order => (
                        <div key={order._id} className="farm-card" style={{ borderLeft: '4px solid var(--farm-accent)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <div>
                                    <div style={{ fontWeight: 800, fontSize: 18 }}>{order.name}</div>
                                    <div className="farm-muted" style={{ fontSize: 14 }}>Pickup: {order.pickup}</div>
                                    <div className="farm-muted" style={{ fontSize: 14 }}>Delivery: {order.delivery}</div>
                                </div>
                                <div style={{ textAlign: 'right' }}>
                                    <div style={{ fontWeight: 700 }}>{order.weight} kg</div>
                                    <div style={{ fontSize: 12 }} className="farm-muted">{new Date(order.createdAt || '').toLocaleDateString()}</div>
                                </div>
                            </div>
                            <div style={{ marginTop: 16, display: 'flex', gap: 10 }}>
                                <button className="farm-btn" onClick={() => handleAccept(order._id)}>Accept Job</button>
                                <button className="farm-btn danger" onClick={() => handleReject(order._id)}>Reject</button>
                            </div>
                        </div>
                    ))}
                </div>
            </section>

            {/* Active Orders Section */}
            <section>
                <h3 style={{ marginBottom: 12 }}>Active Jobs ({active.length})</h3>
                {active.length === 0 && <div className="farm-card farm-muted">No active jobs.</div>}
                <div style={{ display: 'grid', gap: 12 }}>
                    {active.map(order => {
                        const s = order.status;
                        return (
                            <div key={order._id} className="farm-card">
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                                    <strong>{order.name}</strong>
                                    <span className={`farm-badge farm-status-${s.toLowerCase()}`}>{s}</span>
                                </div>
                                <div style={{ display: 'grid', gap: 4, fontSize: 14, marginBottom: 16 }}>
                                    <div>📍 <strong>From:</strong> {order.pickup}</div>
                                    <div>🎯 <strong>To:</strong> {order.delivery}</div>
                                    <div>📝 <strong>Note:</strong> {order.weight}kg • LKR {order.price}</div>
                                </div>

                                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                                    {s === 'ACCEPTED' && (
                                        <button className="farm-btn secondary" onClick={() => handleStatus(order._id, 'PICKUP_EN_ROUTE')}>Start Pickup</button>
                                    )}
                                    {s === 'PICKUP_EN_ROUTE' && (
                                        <button className="farm-btn" onClick={() => handleStatus(order._id, 'PICKED_UP')}>Confirm Pickup</button>
                                    )}
                                    {s === 'PICKED_UP' && (
                                        <button className="farm-btn secondary" onClick={() => handleStatus(order._id, 'DELIVERY_EN_ROUTE')}>Start Delivery</button>
                                    )}
                                    {s === 'DELIVERY_EN_ROUTE' && (
                                        <button className="farm-btn" onClick={() => handleStatus(order._id, 'DELIVERED')}>My Part Done</button>
                                    )}
                                    {/* Delivery confirmation usually by admin or final step, but keeping simple */}
                                </div>
                            </div>
                        )
                    })}
                </div>
            </section>

            {loading && <div className="farm-muted" style={{ textAlign: 'center' }}>Updating...</div>}
            {error && <div className="farm-badge farm-status-rejected">{error}</div>}
        </div>
    )
}
