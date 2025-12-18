import { Order } from "../../types/farm";
import React from 'react';

interface OrderListProps {
    orders: Order[];
    onEdit: (order: Order) => void;
    onDelete: (id: string) => void;
    onAssign: (order: Order, driver: { driverCode: string }) => void;
    onUnassign: (order: Order) => void;
}

export default function FarmOrderList({ orders, onEdit, onDelete, onAssign, onUnassign }: OrderListProps) {
    if (!orders || orders.length === 0) {
        return <div className="farm-card farm-muted">No orders yet</div>;
    }
    return (
        <div style={{ display: 'grid', gap: 12 }}>
            {orders.map((order) => {
                const s = order.status || 'NEW';
                const locked = ['ACCEPTED', 'PICKUP_EN_ROUTE', 'PICKED_UP', 'DELIVERY_EN_ROUTE', 'DELIVERED', 'COMPLETED'].includes(s);
                const canEditPickupDelivery = (() => {
                    if (s !== 'ASSIGNED') return true;
                    const t = order.assignmentAt ? new Date(order.assignmentAt).getTime() : 0;
                    if (!t) return true;
                    return (Date.now() - t) <= (10 * 60 * 1000);
                })();
                const canEdit = !locked && canEditPickupDelivery;
                return (
                    <div key={order._id} className="farm-card" style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr auto', gap: 14 }}>
                        <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <strong>{order.name}</strong>
                                <span className={`farm-badge farm-status-${s.toLowerCase()}`}>{s}</span>
                            </div>
                            <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                                <span className="farm-badge" style={{ background: 'var(--farm-surface-2)' }}>📍 {order.pickup} → {order.delivery}</span>
                                <span className="farm-badge" style={{ background: 'var(--farm-surface-2)' }}>⚖️ {order.weight} kg</span>
                                {order.time && <span className="farm-badge" style={{ background: 'var(--farm-surface-2)' }}>⏱ {order.time}</span>}
                            </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center' }}>
                            {order.assignedDriverName ? (
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                    <span className="farm-badge" style={{ border: '1px solid var(--farm-border)' }}>{order.assignedDriverName}</span>
                                    {order.status === 'ASSIGNED' ? (
                                        <button className="farm-btn secondary tiny" onClick={() => onUnassign(order)} title="Unassign">Unassign</button>
                                    ) : (
                                        <button className="farm-btn secondary tiny" disabled title="Cannot unassign after accept">Unassign</button>
                                    )}
                                </div>
                            ) : (
                                <AssignInline onAssign={(driver) => onAssign(order, driver)} />
                            )}
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'end', gap: 10 }}>
                            <div style={{ fontWeight: 800 }}>LKR {Number(order.price).toLocaleString()}</div>
                            <div style={{ display: 'flex', gap: 8 }}>
                                <button className="farm-btn secondary" onClick={() => onEdit(order)} disabled={!canEdit} title={canEdit ? 'Edit order' : (locked ? 'Cannot edit after acceptance' : 'Edit window (10 min) expired')}>
                                    Edit
                                </button>
                                <button className="farm-btn danger" onClick={() => onDelete(order._id)}>Delete</button>
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}


function AssignInline({ onAssign }: { onAssign: (d: { driverCode: string }) => void }) {
    return (
        <div style={{ display: 'inline-flex', gap: 8 }}>
            <input className="farm-input" placeholder="Driver code" style={{ width: 120 }} onKeyDown={(e) => {
                if (e.key === 'Enter') {
                    const code = e.currentTarget.value.trim();
                    if (code) {
                        onAssign({ driverCode: code });
                        e.currentTarget.value = '';
                    }
                }
            }} />
            <button className="farm-btn secondary tiny" onClick={(e) => {
                const input = e.currentTarget.previousSibling as HTMLInputElement;
                const code = input.value.trim();
                if (code) {
                    onAssign({ driverCode: code });
                    input.value = '';
                }
            }}>Assign</button>
        </div>
    );
}
