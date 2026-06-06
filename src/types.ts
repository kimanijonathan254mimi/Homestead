export type UserRole = 'owner' | 'manager' | 'tenant';

export interface Property {
  id: string;
  name: string;
  address: string;
  type: 'apartment' | 'house' | 'office' | 'commercial' | 'one_bedroom' | 'two_bedrooms' | 'single_room' | 'wearhouse';
  status: 'occupied' | 'vacant' | 'maintenance';
  rentAmount: number;
  bedrooms?: number;
  bathrooms?: number;
  area: number; // square feet
  photoUrl: string;
  floorPlanUrl?: string;
  amenities: string[];
  description: string;
  ownerId?: string;
}

export interface Tenant {
  id: string;
  name: string;
  email: string;
  phone: string;
  propertyId: string; // Linked property ID
  leaseStart: string;
  leaseEnd: string;
  rentDueDate: string; // e.g., "05" for the 5th of each month
  rentStatus: 'paid' | 'unpaid' | 'overdue';
}

export interface LeaseAgreement {
  id: string;
  propertyId: string;
  tenantId: string;
  leaseStart: string;
  leaseEnd: string;
  rentAmount: number;
  depositAmount: number;
  terms: string;
  status: 'active' | 'expired' | 'pending_signature';
  createdAt: string;
}

export interface Invoice {
  id: string;
  tenantId: string;
  propertyId: string;
  amount: number;
  dueDate: string;
  status: 'paid' | 'unpaid' | 'overdue';
  month: string; // e.g. "May 2026"
  paymentMethod?: 'stripe' | 'paypal' | 'bank_transfer' | 'cash' | 'mpesa';
  paidAt?: string;
  paymentReference?: string;
  paidAmount?: number;
}

export interface MaintenanceRequest {
  id: string;
  propertyId: string;
  tenantId: string;
  title: string;
  description: string;
  category: 'plumbing' | 'electrical' | 'hvac' | 'appliance' | 'structural' | 'pest_control' | 'other';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'open' | 'in_progress' | 'closed';
  assignedTo?: string; // staff/contractor name
  createdAt: string;
  imageUrl?: string;
  imageUrls?: string[];
}

export interface Expense {
  id: string;
  propertyId: string;
  category: 'repairs' | 'insurance' | 'taxes' | 'utilities' | 'management' | 'marketing' | 'other';
  amount: number;
  date: string;
  description: string;
  isRecurring?: boolean;
  recurringDay?: number;
  parentRecurringId?: string;
}

export interface ManualRentReceipt {
  id: string;
  tenantId: string;
  propertyId: string;
  amount: number;
  receivedDate: string;
  paymentMethod: 'mpesa' | 'cash' | 'bank_transfer';
  comment: string;
  createdAt: string;
  receiptBookNumber?: string;
  receiptPageNumber?: string;
}

export interface DashboardStats {
  occupancyRate: number;
  totalRevenue: number;
  overdueRent: number;
  activeTenants: number;
  openMaintenance: number;
}
