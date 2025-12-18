export default function DriverList({ drivers, onDelete, onResetPassword }) {
  return (
    <div className="list drivers">
      <div className="list-item header">
        <div>Code</div>
        <div>Name</div>
        <div>Phone</div>
        <div>License</div>
        <div>Vehicles</div>
        <div>Status</div>
        <div>Actions</div>
      </div>
      {drivers.length === 0 && (
        <div className="list-item muted">No drivers yet</div>
      )}
      {drivers.map((d) => (
        <div key={d._id} className="list-item">
          <div>{d.driverCode}</div>
          <div>{d.name}</div>
          <div>{d.phone}</div>
          <div>{d.licenseNumber}</div>
          <div>
            {Array.isArray(d.vehicles) && d.vehicles.length > 0 ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {d.vehicles.map(v => (
                  <span key={v._id} className={`badge ${v.isPrimary ? 'status-accepted' : ''}`}>
                    {[(v.type || '').trim(), (v.number || '').trim()].filter(Boolean).join(' ')}
                    {v.isPrimary ? ' • primary' : ''}
                  </span>
                ))}
              </div>
            ) : (
              <span className="muted">{[d.vehicleType, d.vehicleNumber].filter(Boolean).join(' ') || '—'}</span>
            )}
          </div>
          <div><span className={`badge ${d.status === 'ACTIVE' ? 'status-accepted' : 'status-rejected'}`}>{d.status}</span></div>
          <div className="row-actions">
            <button className="btn secondary" onClick={() => onResetPassword?.(d)}>Reset Password</button>
            <button className="btn danger" onClick={() => onDelete(d._id)}>Delete</button>
          </div>
        </div>
      ))}
    </div>
  );
}
