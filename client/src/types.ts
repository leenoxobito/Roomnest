
export type Role = "student" | "landlord" | "admin";

export interface User {
    _id: string;
    id: string;
    name: string;
    email: string;
    role: Role;
    phone?: string;
    isVerified: boolean;
    landlordApproved: boolean;
    status: "active" | "suspended";
    createdAt: string;
}

export type RoomType =
    | "single"
    | "shared"
    | "studio"
    | "appartment";

export const ROOM_TYPES: RoomType[] = [
    "single",
    "shared",
    "studio",
    "appartment",
];

export interface Listing {
    _id: string;
    id: string;
    landlordId: string | Pick<User, "id" | "name" | "email">;
    title: string;
    description: string;
    rent: number;
    deposit: number;
    area: string;
    city: string;
    address: string;
    lat?: number;
    lng?: number;
    roomType: RoomType;
    beds: number;
    amenities: string[];
    photos: string[];
    availableFrom: string;
    status: "draft" | "published" | "hidden";
    hiddenReason?: string;
    ratingAvg: number;
    ratingCount: number;
    createdAt: string;
}

export type BookingStatus =
    | "requested"
    | "accepted"
    | "payment_pending"
    | "payment_failed"
    | "confirmed"
    | "completed"
    | "declined"
    | "cancelled";

export interface Payment {
    _id: string;
    id?: string;
    amount: number;
    status: "initiated" | "completed" | "failed";
    providerRef: string;
    transactionId?: string;
    paidAt?: string;
    createdAt: string;
    studentId?: { _id: string; name: string };
    bookingId?: {
        _id: string;
        moveIn: string;
        months: number;
        status: BookingStatus;
        listingId?: { title: string };
    };
}

export interface Booking {
    _id: string;
    studentId: {
        _id: string;
        name: string;
        email: string;
        phone?: string;
    };
    listingId: Pick<
        Listing,
        "_id" | "id" | "title" | "area" | "city" | "rent" | "photos"
    >;
    moveIn: string;
    months: number;
    endDate: string;
    deposit: number;
    note: string;
    status: BookingStatus;
    reviewed: boolean;
    createdAt: string;
    payment: Payment | null;
}

export interface Review {
    _id: string;
    rating: number;
    comment: string;
    createdAt: string;
    studentId: { name: string };
}

export interface Notification {
    _id: string;
    type: string;
    message: string;
    link?: string;
    isRead: boolean;
    createdAt: string;
}

export interface Report {
    _id: string;
    reason: string;
    status: "open" | "resolved" | "dismissed";
    createdAt: string;
    listingId: {
        _id: string;
        title: string;
        status: Listing["status"];
    } | null;
    reporterId: { name: string; email: string } | null;
}
