const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

// Simple auth token storage for driver portal
const DRIVER_AUTH_KEY = "driverAuth";
export function setDriverAuth(data) {
  localStorage.setItem(DRIVER_AUTH_KEY, JSON.stringify(data || {}));
}
export function getDriverAuth() {
  try {
    const raw = localStorage.getItem(DRIVER_AUTH_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
export function clearDriverAuth() {
  localStorage.removeItem(DRIVER_AUTH_KEY);
}
function authHeaders() {
  const auth = getDriverAuth();
  return auth?.token ? { Authorization: `Bearer ${auth.token}` } : {};
}

export async function fetchOrders() {
  const response = await fetch(`${API_BASE_URL}/api/orders`);
  if (!response.ok) throw new Error("Failed to fetch orders");
  const json = await response.json();
  return json.data || [];
}

export async function createOrder(payload) {
  const response = await fetch(`${API_BASE_URL}/api/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.message || "Failed to create order");
  }
  const json = await response.json();
  return json.data;
}

export async function updateOrder(id, updates) {
  const response = await fetch(`${API_BASE_URL}/api/orders/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates)
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.message || "Failed to update order");
  }
  const json = await response.json();
  return json.data;
}

export async function deleteOrder(id) {
  const response = await fetch(`${API_BASE_URL}/api/orders/${id}`, {
    method: "DELETE"
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.message || "Failed to delete order");
  }
  return true;
}


export async function assignOrder(id, { driverCode }) {
  const response = await fetch(`${API_BASE_URL}/api/orders/${id}/assign`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ driverCode })
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.message || "Failed to assign order");
  }
  const json = await response.json();
  return json.data;
}

export async function unassignOrder(id) {
  const response = await fetch(`${API_BASE_URL}/api/orders/${id}/unassign`, {
    method: "POST"
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.message || "Failed to unassign order");
  }
  const json = await response.json();
  return json.data;
}

export async function acceptOrder(id, { driverId } = {}) {
  const response = await fetch(`${API_BASE_URL}/api/orders/${id}/accept`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ driverId })
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.message || "Failed to accept order");
  }
  const json = await response.json();
  return json.data;
}

export async function rejectOrder(id, { driverId, reason } = {}) {
  const response = await fetch(`${API_BASE_URL}/api/orders/${id}/reject`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ driverId, reason })
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.message || "Failed to reject order");
  }
  const json = await response.json();
  return json.data;
}

export async function updateOrderStatus(id, status) {
  const response = await fetch(`${API_BASE_URL}/api/orders/${id}/status`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ status })
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(json.message || "Failed to update status");
  return json.data;
}


// Drivers
export async function fetchDrivers() {
  const response = await fetch(`${API_BASE_URL}/api/drivers`);
  if (!response.ok) throw new Error("Failed to fetch drivers");
  const json = await response.json();
  return json.data || [];
}

export async function createDriver(payload) {
  const response = await fetch(`${API_BASE_URL}/api/drivers`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.message || "Failed to create driver");
  }
  const json = await response.json();
  return json.data;
}

export async function updateDriver(id, updates) {
  const response = await fetch(`${API_BASE_URL}/api/drivers/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updates)
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.message || "Failed to update driver");
  }
  const json = await response.json();
  return json.data;
}

export async function deleteDriver(id) {
  const response = await fetch(`${API_BASE_URL}/api/drivers/${id}`, {
    method: "DELETE"
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.message || "Failed to delete driver");
  }
  return true;
}

// Driver dashboard endpoints
export async function fetchDriverAssignedOrders(driverCode) {
  const response = await fetch(`${API_BASE_URL}/api/orders/driver/${encodeURIComponent(driverCode)}/assigned`, { headers: { ...authHeaders() } });
  if (!response.ok) throw new Error("Failed to fetch assigned orders");
  const json = await response.json();
  return json.data || [];
}

export async function fetchDriverActiveOrders(driverCode) {
  const response = await fetch(`${API_BASE_URL}/api/orders/driver/${encodeURIComponent(driverCode)}/active`, { headers: { ...authHeaders() } });
  if (!response.ok) throw new Error("Failed to fetch active orders");
  const json = await response.json();
  return json.data || [];
}

export async function fetchDriverByCode(driverCode) {
  const response = await fetch(`${API_BASE_URL}/api/drivers/${encodeURIComponent(driverCode)}`);
  if (!response.ok) throw new Error("Driver not found");
  const json = await response.json();
  return json.data;
}

// Driver login
export async function loginDriver({ driverCode, password }) {
  const response = await fetch(`${API_BASE_URL}/api/drivers/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ driverCode, password })
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(json.message || "Invalid driver code or password");
  }
  // json: { success, token, driver }
  setDriverAuth({ token: json.token, driver: json.driver });
  return json;
}

// Driver self profile
export async function fetchMyDriver() {
  const response = await fetch(`${API_BASE_URL}/api/drivers/me`, {
    headers: { ...authHeaders() }
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(json.message || "Failed to load profile");
  // keep cached auth driver in sync
  const auth = getDriverAuth();
  if (auth) setDriverAuth({ ...auth, driver: json.data });
  return json.data;
}

export async function updateMyProfile({ name, phone, password } = {}) {
  const payload = {};
  if (name !== undefined) payload.name = name;
  if (phone !== undefined) payload.phone = phone;
  if (password !== undefined) payload.password = password;

  const response = await fetch(`${API_BASE_URL}/api/drivers/me`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(payload)
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(json.message || "Failed to update profile");
  const auth = getDriverAuth();
  if (auth) setDriverAuth({ ...auth, driver: json.data });
  return json.data;
}

// Driver reports
export async function fetchDriverDeliveredOrders(driverCode, { from, to } = {}) {
  const params = new URLSearchParams();
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  const qs = params.toString();
  const response = await fetch(`${API_BASE_URL}/api/orders/driver/${encodeURIComponent(driverCode)}/delivered${qs ? `?${qs}` : ''}`, {
    headers: { ...authHeaders() }
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(json.message || 'Failed to fetch delivered orders');
  return json.data || [];
}

export async function fetchDriverMonthlyEarnings(driverCode, { year } = {}) {
  const params = new URLSearchParams();
  if (year) params.set('year', year);
  const qs = params.toString();
  const response = await fetch(`${API_BASE_URL}/api/orders/driver/${encodeURIComponent(driverCode)}/earnings/monthly${qs ? `?${qs}` : ''}`, {
    headers: { ...authHeaders() }
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(json.message || 'Failed to fetch monthly earnings');
  return json.data;
}

// Admin earnings
export async function fetchAdminMonthlyEarnings({ year } = {}) {
  const params = new URLSearchParams();
  if (year) params.set('year', year);
  const qs = params.toString();
  const response = await fetch(`${API_BASE_URL}/api/orders/earnings/monthly${qs ? `?${qs}` : ''}`);
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(json.message || 'Failed to fetch admin monthly earnings');
  return json.data;
}

export async function fetchAdminSummary({ from, to } = {}) {
  const params = new URLSearchParams();
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  const qs = params.toString();
  const response = await fetch(`${API_BASE_URL}/api/orders/summary${qs ? `?${qs}` : ''}`);
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(json.message || 'Failed to fetch admin summary');
  return json.data;
}

export async function addMyVehicle({ type, number, maxCapacityKg, isPrimary = false }) {
  const response = await fetch(`${API_BASE_URL}/api/drivers/me/vehicles`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ type, number, maxCapacityKg, isPrimary })
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(json.message || "Failed to add vehicle");
  // Update cached auth driver if present
  const auth = getDriverAuth();
  if (auth) setDriverAuth({ ...auth, driver: { ...(auth.driver || {}), vehicles: json.data?.vehicles, vehicleType: json.data?.vehicleType, vehicleNumber: json.data?.vehicleNumber } });
  return json.data;
}

export async function makeMyVehiclePrimary(vehicleId) {
  const response = await fetch(`${API_BASE_URL}/api/drivers/me/vehicles/${encodeURIComponent(vehicleId)}/primary`, {
    method: "PUT",
    headers: { ...authHeaders() }
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(json.message || "Failed to set primary vehicle");
  const auth = getDriverAuth();
  if (auth) setDriverAuth({ ...auth, driver: { ...(auth.driver || {}), vehicles: json.data?.vehicles, vehicleType: json.data?.vehicleType, vehicleNumber: json.data?.vehicleNumber } });
  return json.data;
}

export async function removeMyVehicle(vehicleId) {
  const response = await fetch(`${API_BASE_URL}/api/drivers/me/vehicles/${encodeURIComponent(vehicleId)}`, {
    method: "DELETE",
    headers: { ...authHeaders() }
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(json.message || "Failed to remove vehicle");
  const auth = getDriverAuth();
  if (auth) setDriverAuth({ ...auth, driver: { ...(auth.driver || {}), vehicles: json.data?.vehicles, vehicleType: json.data?.vehicleType, vehicleNumber: json.data?.vehicleNumber } });
  return json.data;
}

export async function updateMyStatus(status) {
  const response = await fetch(`${API_BASE_URL}/api/drivers/me/status`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ status })
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(json.message || "Failed to update status");
  const auth = getDriverAuth();
  if (auth) setDriverAuth({ ...auth, driver: json.data });
  return json.data;
}
