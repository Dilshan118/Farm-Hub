const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    weight: { type: Number, required: true },
    price: { type: Number, required: true },
    pickup: { type: String, required: true },
    pickupLat: { type: Number, default: null },
    pickupLng: { type: Number, default: null },
    pickupPlaceId: { type: String, default: null },
    delivery: { type: String, required: true },
    deliveryLat: { type: Number, default: null },
    deliveryLng: { type: Number, default: null },
    deliveryPlaceId: { type: String, default: null },
    time: { type: String, required: true },
    assignedDriverId: { type: String, default: null },
    assignedDriverName: { type: String, default: null },
    status: {
      type: String,
      enum: [
        "NEW",
        "ASSIGNED",
        "ACCEPTED",
        "REJECTED",
        "PICKUP_EN_ROUTE",
        "PICKED_UP",
        "DELIVERY_EN_ROUTE",
        "DELIVERED",
        "COMPLETED",
      ],
      default: "NEW",
    },
    assignmentAt: { type: Date, default: null },
    driverResponseAt: { type: Date, default: null },
    rejectionReason: { type: String, default: null },
    deliveredAt: { type: Date, default: null },
  },
  {
    timestamps: true,
  },
);

orderSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret) => {
    try {
      const pickup = (ret.pickup || "").trim();
      const delivery = (ret.delivery || "").trim();
      const pLat = typeof ret.pickupLat === "number" ? ret.pickupLat : null;
      const pLng = typeof ret.pickupLng === "number" ? ret.pickupLng : null;
      const dLat = typeof ret.deliveryLat === "number" ? ret.deliveryLat : null;
      const dLng = typeof ret.deliveryLng === "number" ? ret.deliveryLng : null;
      const pId = ret.pickupPlaceId || null;
      const dId = ret.deliveryPlaceId || null;

      function locString(name, lat, lng) {
        if (typeof lat === "number" && typeof lng === "number") return `${lat},${lng}`;
        return name ? encodeURIComponent(name) : "";
      }

      function placeSearchUrl(name, lat, lng, placeId) {
        const query = typeof lat === "number" && typeof lng === "number" ? `${lat},${lng}` : encodeURIComponent(name || "");
        const idPart = placeId ? `&query_place_id=${encodeURIComponent(placeId)}` : "";
        return `https://www.google.com/maps/search/?api=1&query=${query}${idPart}`;
      }

      function dirUrl(originName, oLat, oLng, oId, destName, dLat, dLng, dId) {
        const base = "https://www.google.com/maps/dir/?api=1";
        const origin = locString(originName, oLat, oLng);
        const dest = locString(destName, dLat, dLng);
        const originPart = origin ? `&origin=${origin}` : "";
        const oIdPart = oId ? `&origin_place_id=${encodeURIComponent(oId)}` : "";
        const destPart = dest ? `&destination=${dest}` : "";
        const dIdPart = dId ? `&destination_place_id=${encodeURIComponent(dId)}` : "";
        return `${base}${originPart}${oIdPart}${destPart}${dIdPart}`;
      }

      const nav = {};
      if (pickup) {
        nav.pickupMapUrl = dirUrl(null, null, null, null, pickup, pLat, pLng, pId);
        nav.pickupSearchUrl = placeSearchUrl(pickup, pLat, pLng, pId);
      }
      if (delivery) {
        nav.deliveryMapUrl = dirUrl(null, null, null, null, delivery, dLat, dLng, dId);
        nav.deliverySearchUrl = placeSearchUrl(delivery, dLat, dLng, dId);
      }
      if (pickup && delivery) {
        nav.routeMapUrl = dirUrl(pickup, pLat, pLng, pId, delivery, dLat, dLng, dId);
      }
      ret.navigation = Object.keys(nav).length ? nav : null;
    } catch {
    }
    return ret;
  },
});

const Order = mongoose.model("Order", orderSchema);

module.exports = Order;
