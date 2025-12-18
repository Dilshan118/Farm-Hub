export interface Vehicle {
    _id?: string;
    type: string;
    number: string;
    maxCapacityKg?: number;
    isPrimary?: boolean;
}

export interface Driver {
    _id: string;
    driverCode: string;
    name: string;
    phone: string;
    licenseNumber: string;
    vehicleType?: string;
    vehicleNumber?: string;
    vehicles?: Vehicle[];
    status: 'ACTIVE' | 'INACTIVE';
}

export interface Order {
    _id: string;
    name: string;
    weight: number;
    price: number;
    pickup: string;
    delivery: string;
    time?: string;
    status: 'NEW' | 'ASSIGNED' | 'ACCEPTED' | 'PICKUP_EN_ROUTE' | 'PICKED_UP' | 'DELIVERY_EN_ROUTE' | 'DELIVERED' | 'COMPLETED' | 'REJECTED';
    pickupLat?: number;
    pickupLng?: number;
    pickupPlaceId?: string;
    deliveryLat?: number;
    deliveryLng?: number;
    deliveryPlaceId?: string;
    assignedDriverId?: string;
    assignedDriverName?: string;
    assignmentAt?: string;
    driverResponseAt?: string;
    createdAt?: string;
    updatedAt?: string;
    deliveredAt?: string;
}

export const ACTIVE_STATUSES = ['ACCEPTED', 'PICKUP_EN_ROUTE', 'PICKED_UP', 'DELIVERY_EN_ROUTE'];
export const COMPLETED_STATUSES = ['DELIVERED', 'COMPLETED'];
