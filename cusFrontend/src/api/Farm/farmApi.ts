import axios from 'axios';

// Use environment variable or default to backend port 8070 (proxied via Vite or direct)
// If cusFrontend vite.config.ts has proxy, it might be /api directly.
// Assuming direct URL for now similar to user's setup, or relative if proxied.
const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8070";

const DRIVER_AUTH_KEY = "driverAuth";

export interface DriverAuth {
    token?: string;
    driver?: any;
}

export function setDriverAuth(data: DriverAuth) {
    localStorage.setItem(DRIVER_AUTH_KEY, JSON.stringify(data || {}));
}

export function getDriverAuth(): DriverAuth | null {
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

// Helper to handle axios errors consistently
const handleAxiosError = (error: any, defaultMsg: string) => {
    const msg = error.response?.data?.message || error.message || defaultMsg;
    throw new Error(msg);
};

// --- Orders ---

export async function fetchOrders() {
    try {
        const response = await axios.get(`${API_BASE_URL}/api/farm/orders`);
        return response.data.data || [];
    } catch (error) {
        handleAxiosError(error, "Failed to fetch orders");
    }
}

export async function createOrder(payload: any) {
    try {
        const response = await axios.post(`${API_BASE_URL}/api/farm/orders`, payload);
        return response.data.data;
    } catch (error) {
        handleAxiosError(error, "Failed to create order");
    }
}

export async function updateOrder(id: string, updates: any) {
    try {
        const response = await axios.put(`${API_BASE_URL}/api/farm/orders/${id}`, updates);
        return response.data.data;
    } catch (error) {
        handleAxiosError(error, "Failed to update order");
    }
}

export async function deleteOrder(id: string) {
    try {
        await axios.delete(`${API_BASE_URL}/api/farm/orders/${id}`);
        return true;
    } catch (error) {
        handleAxiosError(error, "Failed to delete order");
    }
}

export async function assignOrder(id: string, { driverCode }: { driverCode: string }) {
    try {
        const response = await axios.post(`${API_BASE_URL}/api/farm/orders/${id}/assign`, { driverCode });
        return response.data.data;
    } catch (error) {
        handleAxiosError(error, "Failed to assign order");
    }
}

export async function unassignOrder(id: string) {
    try {
        const response = await axios.post(`${API_BASE_URL}/api/farm/orders/${id}/unassign`);
        return response.data.data;
    } catch (error) {
        handleAxiosError(error, "Failed to unassign order");
    }
}

export async function acceptOrder(id: string, { driverId }: { driverId?: string } = {}) {
    try {
        const response = await axios.post(
            `${API_BASE_URL}/api/farm/orders/${id}/accept`,
            { driverId },
            { headers: authHeaders() }
        );
        return response.data.data;
    } catch (error) {
        handleAxiosError(error, "Failed to accept order");
    }
}

export async function rejectOrder(id: string, { driverId, reason }: { driverId?: string; reason?: string } = {}) {
    try {
        const response = await axios.post(
            `${API_BASE_URL}/api/farm/orders/${id}/reject`,
            { driverId, reason },
            { headers: authHeaders() }
        );
        return response.data.data;
    } catch (error) {
        handleAxiosError(error, "Failed to reject order");
    }
}

export async function updateOrderStatus(id: string, status: string) {
    try {
        const response = await axios.post(
            `${API_BASE_URL}/api/farm/orders/${id}/status`,
            { status },
            { headers: authHeaders() }
        );
        return response.data.data;
    } catch (error) {
        handleAxiosError(error, "Failed to update status");
    }
}

// --- Drivers ---

export async function fetchDrivers() {
    try {
        const response = await axios.get(`${API_BASE_URL}/api/farm/drivers`);
        return response.data.data || [];
    } catch (error) {
        handleAxiosError(error, "Failed to fetch drivers");
    }
}

export async function createDriver(payload: any) {
    try {
        const response = await axios.post(`${API_BASE_URL}/api/farm/drivers`, payload);
        return response.data.data;
    } catch (error) {
        handleAxiosError(error, "Failed to create driver");
    }
}

export async function updateDriver(id: string, updates: any) {
    try {
        const response = await axios.put(`${API_BASE_URL}/api/farm/drivers/${id}`, updates);
        return response.data.data;
    } catch (error) {
        handleAxiosError(error, "Failed to update driver");
    }
}

export async function deleteDriver(id: string) {
    try {
        await axios.delete(`${API_BASE_URL}/api/farm/drivers/${id}`);
        return true;
    } catch (error) {
        handleAxiosError(error, "Failed to delete driver");
    }
}

// --- Driver Dashboard ---

export async function fetchDriverAssignedOrders(driverCode: string) {
    try {
        const response = await axios.get(
            `${API_BASE_URL}/api/farm/orders/driver/${encodeURIComponent(driverCode)}/assigned`,
            { headers: authHeaders() }
        );
        return response.data.data || [];
    } catch (error) {
        handleAxiosError(error, "Failed to fetch assigned orders");
    }
}

export async function fetchDriverActiveOrders(driverCode: string) {
    try {
        const response = await axios.get(
            `${API_BASE_URL}/api/farm/orders/driver/${encodeURIComponent(driverCode)}/active`,
            { headers: authHeaders() }
        );
        return response.data.data || [];
    } catch (error) {
        handleAxiosError(error, "Failed to fetch active orders");
    }
}

export async function fetchDriverByCode(driverCode: string) {
    try {
        const response = await axios.get(`${API_BASE_URL}/api/farm/drivers/code/${encodeURIComponent(driverCode)}`);
        return response.data.data;
    } catch (error) {
        handleAxiosError(error, "Driver not found");
    }
}

export async function loginDriver({ driverCode, password }: { driverCode: string; password: string }) {
    try {
        const response = await axios.post(
            `${API_BASE_URL}/api/farm/drivers/login`,
            { driverCode, password }
        );
        const { token, driver } = response.data;
        setDriverAuth({ token, driver });
        return response.data;
    } catch (error) {
        handleAxiosError(error, "Invalid driver code or password");
    }
}

export async function fetchMyDriver() {
    try {
        const response = await axios.get(`${API_BASE_URL}/api/farm/drivers/me`, { headers: authHeaders() });
        const driver = response.data.data;
        // update cache
        const auth = getDriverAuth();
        if (auth) setDriverAuth({ ...auth, driver });
        return driver;
    } catch (error) {
        handleAxiosError(error, "Failed to load profile");
    }
}

export async function updateMyProfile(payload: any) {
    try {
        const response = await axios.put(
            `${API_BASE_URL}/api/farm/drivers/me`,
            payload,
            { headers: authHeaders() }
        );
        const driver = response.data.data;
        const auth = getDriverAuth();
        if (auth) setDriverAuth({ ...auth, driver });
        return driver;
    } catch (error) {
        handleAxiosError(error, "Failed to update profile");
    }
}

// --- Reports ---

export async function fetchAdminSummary(params: any = {}) {
    try {
        const response = await axios.get(`${API_BASE_URL}/api/farm/orders/summary`, { params });
        return response.data.data;
    } catch (error) {
        handleAxiosError(error, "Failed to fetch admin summary");
    }
}
