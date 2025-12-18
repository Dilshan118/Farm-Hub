import { useState } from "react";

const empty = { name: "", phone: "", licenseNumber: "", vehicleType: "", vehicleNumber: "", vehicleMaxCapacityKg: "", password: "" };

interface DriverFormProps {
    onSubmit: (payload: any) => Promise<void>;
}

export default function FarmDriverForm({ onSubmit }: DriverFormProps) {
    const [form, setForm] = useState(empty);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
        const { name, value } = e.target;
        if (name === 'phone') {
            const digits = value.replace(/\D/g, '').slice(0, 10);
            setForm((prev) => ({ ...prev, phone: digits }));
        } else if (name === 'vehicleMaxCapacityKg') {
            setForm((prev) => ({ ...prev, vehicleMaxCapacityKg: value }));
        } else {
            setForm((prev) => ({ ...prev, [name]: value }));
        }
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setError("");
        setLoading(true);
        try {
            const name = String(form.name).trim();
            const phoneDigits = String(form.phone).replace(/\D/g, '');
            const licenseNumber = String(form.licenseNumber).trim();
            const vehicleNumber = String(form.vehicleNumber).trim();
            const password = String(form.password);

            if (!name) throw new Error('Name is required');
            if (phoneDigits.length !== 10) throw new Error('Phone number must be exactly 10 digits');
            if (!licenseNumber) throw new Error('License number is required');
            if (!password || password.length < 6) throw new Error('Password must be at least 6 characters');

            let vehicleMaxCapacityKg: number | undefined = undefined;
            if (vehicleNumber) {
                const cap = Number(form.vehicleMaxCapacityKg);
                if (!Number.isFinite(cap) || cap <= 0) throw new Error('Provide a positive max capacity when adding a vehicle');
                vehicleMaxCapacityKg = cap;
            }

            const payload = {
                name,
                phone: phoneDigits,
                licenseNumber,
                vehicleType: form.vehicleType,
                vehicleNumber,
                ...(vehicleNumber ? { vehicleMaxCapacityKg } : {}),
                password
            };
            await onSubmit(payload);
            setForm(empty);
        } catch (err: any) {
            setError(err.message || "Failed to save driver");
        } finally {
            setLoading(false);
        }
    }

    return (
        <form onSubmit={handleSubmit} className="farm-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
            <div className="farm-field">
                <label htmlFor="name">Name</label>
                <input id="name" name="name" className="farm-input" value={form.name} onChange={handleChange} placeholder="e.g., John Doe" required />
            </div>
            <div className="farm-field">
                <label htmlFor="phone">Phone</label>
                <input
                    id="phone"
                    name="phone"
                    className="farm-input"
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]{10}"
                    maxLength={10}
                    value={form.phone}
                    onChange={handleChange}
                    placeholder="0712345678"
                    title="Enter a 10-digit phone number"
                    required
                />
            </div>
            <div className="farm-field">
                <label htmlFor="licenseNumber">License No.</label>
                <input id="licenseNumber" name="licenseNumber" className="farm-input" value={form.licenseNumber} onChange={handleChange} placeholder="e.g., B1234567" required />
            </div>
            <div className="farm-field">
                <label htmlFor="vehicleType">Vehicle Type</label>
                <input id="vehicleType" name="vehicleType" className="farm-input" value={form.vehicleType} onChange={handleChange} placeholder="e.g., Lorry" />
            </div>
            <div className="farm-field">
                <label htmlFor="vehicleNumber">Vehicle Number</label>
                <input id="vehicleNumber" name="vehicleNumber" className="farm-input" value={form.vehicleNumber} onChange={handleChange} placeholder="e.g., ABC-1234" />
            </div>
            <div className="farm-field">
                <label htmlFor="vehicleMaxCapacityKg">Max Capacity (kg)</label>
                <input id="vehicleMaxCapacityKg" name="vehicleMaxCapacityKg" className="farm-input" type="number" min="1" step="1" value={form.vehicleMaxCapacityKg} onChange={handleChange} placeholder="e.g., 3500" />
            </div>

            <div className="farm-field">
                <label htmlFor="password">Temp Password</label>
                <input id="password" name="password" className="farm-input" type="password" value={form.password} onChange={handleChange} placeholder="Set login password" minLength={6} required />
            </div>

            {error && (
                <div className="farm-badge farm-status-rejected" style={{ gridColumn: '1/-1' }}>{error}</div>
            )}

            <div style={{ gridColumn: '1/-1', display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}>
                <button type="submit" className="farm-btn" disabled={loading}>{loading ? 'Saving...' : 'Add Driver'}</button>
            </div>
        </form>
    );
}
