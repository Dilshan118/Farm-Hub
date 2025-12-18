import { Driver } from "../../types/farm";

interface DriverListProps {
    drivers: Driver[];
    onDelete: (id: string) => void;
    onResetPassword?: (driver: Driver) => void;
}

export default function FarmDriverList({ drivers, onDelete, onResetPassword }: DriverListProps) {
    return (
        <div className="farm-list">
            <div className="farm-list-item header" style={{ gridTemplateColumns: '0.8fr 1.2fr 1fr 1.2fr 1.4fr 0.8fr 160px' }}>
                <div>Code</div>
                <div>Name</div>
                <div>Phone</div>
                <div>License</div>
                <div>Vehicles</div>
                <div>Status</div>
                <div>Actions</div>
            </div>
            {drivers.length === 0 && (
                <div className="farm-list-item farm-muted">No drivers yet</div>
            )}
            {drivers.map((d) => (
                <div key={d._id} className="farm-list-item" style={{ gridTemplateColumns: '0.8fr 1.2fr 1fr 1.2fr 1.4fr 0.8fr 160px' }}>
                    <div>{d.driverCode}</div>
                    <div>{d.name}</div>
                    <div>{d.phone}</div>
                    <div>{d.licenseNumber}</div>
                    <div>
                        {Array.isArray(d.vehicles) && d.vehicles.length > 0 ? (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                {d.vehicles.map(v => (
                                    <span key={v._id} className={`farm-badge ${v.isPrimary ? 'farm-status-accepted' : ''}`} style={{ border: '1px solid var(--farm-border)' }}>
                                        {[(v.type || '').trim(), (v.number || '').trim()].filter(Boolean).join(' ')}
                                        {v.isPrimary ? ' • primary' : ''}
                                    </span>
                                ))}
                            </div>
                        ) : (
                            <span className="farm-muted">{[d.vehicleType, d.vehicleNumber].filter(Boolean).join(' ') || '—'}</span>
                        )}
                    </div>
                    <div><span className={`farm-badge ${d.status === 'ACTIVE' ? 'farm-status-accepted' : 'farm-status-rejected'}`}>{d.status}</span></div>
                    <div style={{ display: 'flex', gap: 6 }}>
                        <button className="farm-btn secondary tiny" onClick={() => onResetPassword?.(d)}>Pwd</button>
                        <button className="farm-btn danger tiny" onClick={() => onDelete(d._id)}>Del</button>
                    </div>
                </div>
            ))}
        </div>
    );
}
