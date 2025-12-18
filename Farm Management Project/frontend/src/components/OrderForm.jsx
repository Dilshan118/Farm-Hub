import { useEffect, useState } from "react";
import LocationInput from "./LocationInput.jsx";

const empty = { name: "", weight: "", price: "", pickup: "", delivery: "", time: "", pickupLat: null, pickupLng: null, pickupPlaceId: null, deliveryLat: null, deliveryLng: null, deliveryPlaceId: null };

export default function OrderForm({ onSubmit, editingOrder, onCancelEdit }) {
  const [form, setForm] = useState(empty);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (editingOrder) {
      const { name, weight, price, pickup, delivery, time, pickupLat, pickupLng, pickupPlaceId, deliveryLat, deliveryLng, deliveryPlaceId } = editingOrder;
      setForm({
        name: name ?? "",
        weight: weight ?? "",
        price: price ?? "",
        pickup: pickup ?? "",
        delivery: delivery ?? "",
        time: time ?? "",
        pickupLat: pickupLat ?? null,
        pickupLng: pickupLng ?? null,
        pickupPlaceId: pickupPlaceId ?? null,
        deliveryLat: deliveryLat ?? null,
        deliveryLng: deliveryLng ?? null,
        deliveryPlaceId: deliveryPlaceId ?? null
      });
    } else {
      setForm(empty);
    }
  }, [editingOrder]);

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(e) {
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
        // include precise coords if available
        ...(typeof form.pickupLat === 'number' && typeof form.pickupLng === 'number' ? { pickupLat: form.pickupLat, pickupLng: form.pickupLng } : {}),
        ...(form.pickupPlaceId ? { pickupPlaceId: form.pickupPlaceId } : {}),
        ...(typeof form.deliveryLat === 'number' && typeof form.deliveryLng === 'number' ? { deliveryLat: form.deliveryLat, deliveryLng: form.deliveryLng } : {}),
        ...(form.deliveryPlaceId ? { deliveryPlaceId: form.deliveryPlaceId } : {}),
      };

      await onSubmit(payload);
      if (!editingOrder) setForm(empty);
    } catch (err) {
      setError(err.message || "Failed to save order");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card order-form">
      <div className="order-grid">
        <div className="field">
          <label htmlFor="name">Item Name</label>
          <input id="name" name="name" value={form.name} onChange={handleChange} placeholder="e.g., Fertilizer" required />
        </div>
        <div className="field">
          <label htmlFor="weight">Weight (kg)</label>
          <input id="weight" name="weight" type="number" step="0.01" value={form.weight} onChange={handleChange} required />
        </div>
        <div className="field">
          <label htmlFor="price">Price (LKR)</label>
          <input id="price" name="price" type="number" step="0.01" value={form.price} onChange={handleChange} required />
        </div>
        <div className="field">
          <label htmlFor="time">Time</label>
          <input id="time" name="time" value={form.time} onChange={handleChange} placeholder="e.g., 10:30 AM" required />
        </div>

        <div className="location-pair">
          <LocationInput
            label="Pickup Location"
            placeholder="Search pickup address"
            value={form.pickup}
            onChange={(val) => setForm(prev => ({ ...prev, pickup: val }))}
            onPick={({ address, lat, lng, placeId }) => setForm(prev => ({ ...prev, pickup: address, pickupLat: lat ?? null, pickupLng: lng ?? null, pickupPlaceId: placeId ?? null }))}
          />
          <div className="to-arrow" aria-hidden>→</div>
          <LocationInput
            label="Delivery Location"
            placeholder="Search delivery address"
            value={form.delivery}
            onChange={(val) => setForm(prev => ({ ...prev, delivery: val }))}
            onPick={({ address, lat, lng, placeId }) => setForm(prev => ({ ...prev, delivery: address, deliveryLat: lat ?? null, deliveryLng: lng ?? null, deliveryPlaceId: placeId ?? null }))}
          />
        </div>
        {error && (
          <div className="order-error badge status-rejected">{error}</div>
        )}

        <div className="order-actions">
          {editingOrder && (
            <button type="button" className="btn secondary" onClick={onCancelEdit} disabled={loading}>
              Cancel
            </button>
          )}
          <button type="submit" className="btn" disabled={loading}>
            {loading ? (editingOrder ? "Saving..." : "Creating...") : (editingOrder ? "Save Changes" : "Create Order")}
          </button>
        </div>
      </div>
    </form>
  );
}
