// Types mirror the HamroSpace OpenAPI spec (newest version).

export type UserRole = 'ADMIN' | 'USER';
export type UserStatus = 'ACTIVE' | 'SUSPENDED' | 'BLOCKED';
export type ListingStatus = 'ACTIVE' | 'PENDING' | 'RENTED' | 'REJECTED';
export type PricingType = 'PER_NIGHT' | 'PER_WEEK' | 'PER_MONTH' | 'PER_HALF_YEAR' | 'PER_YEAR';
export type PropertyType = 'APARTMENT' | 'FLAT' | 'ROOM' | 'HOUSE' | 'SHUTTER';
export type RoomType = 'ENTIRE_PLACE' | 'PRIVATE_ROOM' | 'SHARED_ROOM';
export type BookingStatus =
  | 'REQUESTED'
  | 'ACCEPTED'
  | 'PAID'
  | 'PENDING'
  | 'CONFIRMED'
  | 'CHECKED_IN'
  | 'COMPLETED'
  | 'REJECTED'
  | 'EXPIRED'
  | 'CANCELLED'
  | 'NO_SHOW';
export type BookingFeeStatus = 'PENDING' | 'PAID' | 'REFUNDED' | 'FORFEITED';
export type PaymentMethod = 'ESEWA' | 'KHALTI' | 'BANK_TRANSFER' | 'STRIPE' | 'OTHER';

export interface FieldError {
  field: string;
  message: string;
}

export interface Page<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

export interface PageParams {
  page?: number; // 0-based
  size?: number; // 1..50
  sortBy?: string;
  sortDirection?: 'ASC' | 'DESC';
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  emailVerified: boolean;
  fullName: string;
  email: string;
  role: string;
}

export interface AdminUser {
  id: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  emailVerified: boolean;
  fullName?: string;
  blockedReason?: string;
  createdAt?: string;
}

export interface Amenity {
  id: string;
  name: string;
  description?: string;
  iconUrl?: string;
  featured: boolean;
  active: boolean;
}

export interface AmenityInput {
  name: string;
  description?: string;
  iconUrl?: string;
  featured: boolean;
  active: boolean;
}

export interface ListingSummary {
  id: string;
  title: string;
  slug?: string;
  tagline?: string;
  rent: number;
  pricingType: PricingType;
  address: string;
  area?: string;
  propertyType: PropertyType;
  roomType: RoomType;
  verified: boolean;
  available: boolean;
  averageRating?: number;
  reviewCount?: number;
  coverImageUrl?: string;
  rejectionReason?: string;
}

export interface ListingImage {
  id: string;
  objectKey?: string;
  publicUrl: string;
  altText?: string;
  displayOrder: number;
}

export interface Host {
  userId: string;
  email: string;
  fullName?: string;
  profileImageUrl?: string;
}

export interface ListingDetail extends Omit<ListingSummary, 'reviewCount'> {
  description: string;
  deposit?: number;
  latitude: number;
  longitude: number;
  status: ListingStatus;
  maxGuests?: number;
  bedrooms?: number;
  beds?: number;
  bathrooms?: number;
  areaSqFt?: number;
  availableFrom?: string;
  minStayMonths?: number;
  reviewCount?: number;
  houseRules?: string[];
  images?: ListingImage[];
  amenities?: Amenity[];
  host?: Host;
  createdAt?: string;
  updatedAt?: string;
}

export interface Review {
  id: string;
  listingId: string;
  authorId: string;
  authorName?: string;
  rating: number;
  comment?: string;
  hidden: boolean;
  imageUrls?: string[];
  createdAt?: string;
}

export interface Booking {
  id: string;
  listingId: string;
  listingTitle: string;
  listingAddress?: string;
  ownerName?: string;
  ownerPhone?: string;
  pricingType?: PricingType;
  totalPrice?: number;
  monthlyRent?: number;
  bookingFeeAmount?: number;
  platformFeeAmount?: number;
  ownerCreditAmount?: number;
  amountDueAtCheckIn?: number;
  guestId: string;
  guestName?: string;
  guestEmail?: string;
  numberOfGuests?: number;
  numberOfNights?: number;
  moveInDate?: string;
  status: BookingStatus;
  bookingFeeStatus: BookingFeeStatus;
  bookingFeePaidAt?: string;
  paymentMethod?: PaymentMethod;
  houseRulesAccepted?: boolean;
  acceptedAt?: string;
  paymentDueAt?: string;
  refundAmount?: number;
  cancellationReason?: string;
  cancelledAt?: string;
  checkedInAt?: string;
  notes?: string;
  canReview?: boolean;
  reviewId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Profile {
  userId: string;
  email: string;
  role: UserRole;
  fullName?: string;
  phoneNumber?: string;
  profileImageUrl?: string;
  isEmailVerified?: boolean;
  createdAt?: string;
}
