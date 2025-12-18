import { useEffect, useState } from "react";
import FarmLocationInput from "./FarmLocationInput";
import { Order } from "../../types/farm";

const empty = { name: "", weight: "", price: "", pickup: "", delivery: "", time: "", pickupLat: null, pickupLng: null, pickupPlaceId: null, deliveryLat: null, deliveryLng: null, deliveryPlaceId: null };

interface OrderFormProps {
    onSubmit: (payload: any) => Promise<void>;
    editingOrder?: Order | null;
    onCancelEdit?: () => void;
}

export default function FarmOrderForm({ onSubmit, editingOrder, onCancelEdit }: OrderFormProps) {
    const [form, setForm] = useState<any>(empty);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        if (editingOrder) {
            setForm({
                name: editingOrder.name ?? "",
                weight: editingOrder.weight ?? "",
                price: editingOrder.price ?? "",
                pickup: editingOrder.pickup ?? "",
                delivery: editingOrder.delivery ?? "",
                time: editingOrder.time ?? "",
                pickupLat: editingOrder.pickupLat ?? null,
                pickupLng: editingOrder.pickupLng ?? null,
                pickupPlaceId: editingOrder.pickupPlaceId ?? null,
                deliveryLat: editingOrder.deliveryLat ?? null,
                deliveryLng: editingOrder.deliveryLng ?? null,
                deliveryPlaceId: editingOrder.deliveryPlaceId ?? null
            });
        } else {
            setForm(empty);
        }
    }, [editingOrder]);

    function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
        const { name, value } = e.target;
        setForm((prev: any) => ({ ...prev, [name]: value }));
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setError("");
        setLoading(true);
        try {
            const payload = {
                name: String(form.name).trim(),
                weight: Number(form.weight),
                price: Number(form.price),
                pickup: String(form.pickup).trim(),
                delivery: String(form.delivery).trim(),
                time: String(form.time).trim(),
                ...(typeof form.pickupLat === 'number' && typeof form.pickupLng === 'number' ? { pickupLat: form.pickupLat, pickupLng: form.pickupLng } : {}),
                ...(form.pickupPlaceId ? { pickupPlaceId: form.pickupPlaceId } : {}),
                ...(typeof form.deliveryLat === 'number' && typeof form.deliveryLng === 'number' ? { deliveryLat: form.deliveryLat, deliveryLng: form.deliveryLng } : {}),
                ...(form.deliveryPlaceId ? { deliveryPlaceId: form.deliveryPlaceId } : {}),
            };

            await onSubmit(payload);
            if (!editingOrder) setForm(empty);
        } catch (err: any) {
            setError(err.message || "Failed to save order");
        } finally {
            setLoading(false);
        }
    }

    return (
        <form onSubmit={handleSubmit} className="farm-card">
            <div className="farm-grid" style={{ gridTemplateColumns: '1fr 0.5fr 0.5fr 0.5fr', alignItems: 'end' }}>
                <div className="farm-field">
                    <label htmlFor="name">Item Name</label>
                    <input id="name" name="name" className="farm-input" value={form.name} onChange={handleChange} placeholder="e.g., Fertilizer" required />
                </div>
                <div className="farm-field">
                    <label htmlFor="weight">Weight (kg)</label>
                    <input id="weight" name="weight" className="farm-input" type="number" step="0.01" value={form.weight} onChange={handleChange} required />
                </div>
                <div className="farm-field">
                    <label htmlFor="price">Price (LKR)</label>
                    <input id="price" name="price" className="farm-input" type="number" step="0.01" value={form.price} onChange={handleChange} required />
                </div>
                <div className="farm-field">
                    <label htmlFor="time">Time</label>
                    <input id="time" name="time" className="farm-input" value={form.time} onChange={handleChange} placeholder="e.g., 10:30 AM" required />
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: 10, marginTop: 12, alignItems: 'end' }}>
                <FarmLocationInput
                    label="Pickup Location"
                    placeholder="Search pickup address"
                    value={form.pickup}
                    onChange={(val) => setForm((prev: any) => ({ ...prev, pickup: val }))}
                    onPick={({ address, lat, lng, placeId }) => setForm((prev: any) => ({ ...prev, pickup: address, pickupLat: lat ?? null, pickupLng: lng ?? null, pickupPlaceId: placeId ?? null }))}
                />
                <div style={{ padding: 10, background: 'var(--farm-surface-2)', borderRadius: 8 }}>→</div>
                <FarmLocationInput
                    label="Delivery Location"
                    placeholder="Search delivery address"
                    value={form.delivery}
                    onChange={(val) => setForm((prev: any) => ({ ...prev, delivery: val }))}
                    onPick={({ address, lat, lng, placeId }) => setForm((prev: any) => ({ ...prev, delivery: address, deliveryLat: lat ?? null, deliveryLng: lng ?? null, deliveryPlaceId: placeId ?? null }))}
                />
            </div>

            {error && (
                <div className="farm-badge farm-status-rejected" style={{ marginTop: 10 }}>{error}</div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}>
                {editingOrder && (
                    <button type="button" className="farm-btn secondary" onClick={onCancelEdit} disabled={loading}>
                        Cancel
                    </button>
                )}
                <button type="submit" className="farm-btn" disabled={loading}>
                    {loading ? (editingOrder ? "Saving..." : "Creating...") : (editingOrder ? "Save Changes" : "Create Order")}
                </button>
            </div>
        </form>
    );
}
