export default function OrderList({ orders, onEdit, onDelete, onAssign, onUnassign }) {
  if (!orders || orders.length === 0) {
    return <div className="card muted">No orders yet</div>;
  }
  return (
    <div className="orders-list">
      {orders.map((order) => {
        const s = order.status || 'NEW';
        const locked = ['ACCEPTED','PICKUP_EN_ROUTE','PICKED_UP','DELIVERY_EN_ROUTE','DELIVERED','COMPLETED'].includes(s);
        const canEditPickupDelivery = (() => {
          if (s !== 'ASSIGNED') return true;
          const t = order.assignmentAt ? new Date(order.assignmentAt).getTime() : 0;
          if (!t) return true;
          return (Date.now() - t) <= (10 * 60 * 1000);
        })();
        const canEdit = !locked && canEditPickupDelivery;
        return (
          <div key={order._id} className="order-row card">
            <div className="order-main">
              <div className="order-title">
                <strong>{order.name}</strong>
                <span className={`badge status-${s.toLowerCase()}`}>{s}</span>
              </div>
              <div className="order-meta">
                <span className="pill">📍 {order.pickup} → {order.delivery}</span>
                <span className="pill">⚖️ {order.weight} kg</span>
                {order.time && <span className="pill">⏱ {order.time}</span>}
              </div>
            </div>
            <div className="order-driver">
              {order.assignedDriverName ? (
                <>
                  <span className="driver-chip">{order.assignedDriverName}</span>
                  {order.status === 'ASSIGNED' ? (
                    <button className="btn tiny secondary" onClick={() => onUnassign(order)} title="Unassign">Unassign</button>
                  ) : (
                    <button className="btn tiny secondary" disabled title="Cannot unassign after accept">Unassign</button>
                  )}
                </>
              ) : (
                <AssignInline onAssign={(driver) => onAssign(order, driver)} />
              )}
            </div>
            <div className="order-side">
              <div className="amount">LKR {Number(order.price).toLocaleString()}</div>
              <div className="row-actions">
                <button className="btn secondary" onClick={() => onEdit(order)} disabled={!canEdit} title={canEdit ? 'Edit order' : (locked ? 'Cannot edit after acceptance' : 'Edit window (10 min) expired')}>
                  Edit
                </button>
                <button className="btn danger" onClick={() => onDelete(order._id)}>Delete</button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}


function AssignInline({ onAssign }) {
  return (
    <div className="assign-inline">
      <input className="input" placeholder="Driver code (e.g., DR110)" onKeyDown={(e) => {
        if (e.key === 'Enter') {
          const code = e.currentTarget.value.trim();
          if (code) {
            onAssign({ driverCode: code });
            e.currentTarget.value = '';
          }
        }
      }} />
      <button className="btn tiny secondary" onClick={(e) => {
        const input = e.currentTarget.previousSibling;
        const code = input.value.trim();
        if (code) {
          onAssign({ driverCode: code });
          input.value = '';
        }
      }}>Assign</button>
    </div>
  );
}
