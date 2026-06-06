import { Property, Tenant, LeaseAgreement, Invoice, MaintenanceRequest, Expense } from './types';

export const INITIAL_PROPERTIES: Property[] = [
  {
    id: 'prop-1',
    name: 'Summit View Apartments - Apt 4B',
    address: '1420 Ridgecrest Blvd, Denver, CO 80204',
    type: 'apartment',
    status: 'occupied',
    rentAmount: 1850,
    bedrooms: 2,
    bathrooms: 2,
    area: 980,
    photoUrl: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80',
    floorPlanUrl: 'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=800&q=80',
    amenities: ['In-unit Washer/Dryer', 'Balcony', 'Dedicated Parking', 'Fitness Center', 'Cat Friendly'],
    description: 'Stunning 2-bedroom executive apartment with panoramic mountain views, high ceilings, granite countertops, and newly upgraded stainless steel appliances.'
  },
  {
    id: 'prop-2',
    name: 'Oakcrest Mid-Century Family House',
    address: '584 Oakcrest Lane, Austin, TX 78704',
    type: 'house',
    status: 'occupied',
    rentAmount: 3200,
    bedrooms: 3,
    bathrooms: 2.5,
    area: 1850,
    photoUrl: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80',
    floorPlanUrl: 'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=800&q=80',
    amenities: ['Fenced Backyard', 'Smart Thermostat', 'Hardwood Floors', 'Double Garage', 'Solar Panels'],
    description: 'Beautifully preserved mid-century modern home surrounded by mature oak trees. Features an open open-plan living room, modern chef\'s kitchen, and a spacious wooden deck perfect for entertaining.'
  },
  {
    id: 'prop-3',
    name: 'Metropolis Plaza - Office 302',
    address: '88 Broadway Suite 300, Seattle, WA 98122',
    type: 'office',
    status: 'occupied',
    rentAmount: 4500,
    area: 2100,
    photoUrl: 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=800&q=80',
    floorPlanUrl: 'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=800&q=80',
    amenities: ['Fibre Optic Internet', 'Shared Conference Rooms', '24/7 Security Access', 'Bicycle Storage', 'Air Conditioning'],
    description: 'Bright, modern coworking or private office suite located in the heart of Seattle. High-speed network infrastructure, shared kitchen, and dynamic breakout areas.'
  },
  {
    id: 'prop-4',
    name: 'Parkside Garden Townhouse',
    address: '739 W Parkside Ave, Chicago, IL 60614',
    type: 'house',
    status: 'vacant',
    rentAmount: 2400,
    bedrooms: 2,
    bathrooms: 1.5,
    area: 1200,
    photoUrl: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80',
    floorPlanUrl: 'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=800&q=80',
    amenities: ['Private Patio', 'Basement Storage', 'Fireplace', 'Walk-in Closets', 'Pet-friendly'],
    description: 'Charming multi-level garden townhouse located directly opposite Lincoln Park. Hardwood floors throughout, cozy wood-burning fireplace, and master bedroom with walk-in closet.'
  },
  {
    id: 'prop-5',
    name: 'Sunset Heights - Unit 12B (One Bedroom)',
    address: '904 Heights Road, Seattle, WA 98122',
    type: 'one_bedroom',
    status: 'vacant',
    rentAmount: 1200,
    bedrooms: 1,
    bathrooms: 1,
    area: 650,
    photoUrl: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80',
    floorPlanUrl: 'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=800&q=80',
    amenities: ['In-unit Washer', 'Balcony', 'Dedicated Parking'],
    description: 'Charming and spacious one bedroom house perfect for single professionals or couples. Enjoy a modern layout with a sunny balcony.'
  },
  {
    id: 'prop-6',
    name: 'Greenway Cottages - No. 5 (Two Bedrooms)',
    address: '221 Greenway Drive, Denver, CO 80204',
    type: 'two_bedrooms',
    status: 'vacant',
    rentAmount: 1650,
    bedrooms: 2,
    bathrooms: 1.5,
    area: 920,
    photoUrl: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80',
    floorPlanUrl: 'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=800&q=80',
    amenities: ['Private Fenced Backyard', 'Smart Thermostat', 'Ample Storage'],
    description: 'Beautifully crafted two bedroom house with open plan living room and fully updated bathrooms.'
  },
  {
    id: 'prop-7',
    name: 'Lakeside Micro-Cottage (Single Room)',
    address: '12 Lakeview Trace, Austin, TX 78704',
    type: 'single_room',
    status: 'vacant',
    rentAmount: 850,
    bedrooms: 1,
    bathrooms: 1,
    area: 400,
    photoUrl: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80',
    floorPlanUrl: 'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=800&q=80',
    amenities: ['Cozy Fireplace', 'Mini Fridge / Kitchenette Area', 'Scenic Views'],
    description: 'Cute, minimalist single room cottage overlooking the lake. Perfectly cozy, efficient heating, and beautiful surround deck.'
  }
];

export const INITIAL_TENANTS: Tenant[] = [
  {
    id: 'tenant-1',
    name: 'Sarah Jenkins',
    email: 'sarah.j@example.com',
    phone: '(303) 555-0143',
    propertyId: 'prop-1',
    leaseStart: '2025-06-01',
    leaseEnd: '2026-05-31',
    rentDueDate: '01',
    rentStatus: 'paid'
  },
  {
    id: 'tenant-2',
    name: 'Marcus & Elena Vance',
    email: 'vance.family@example.com',
    phone: '(512) 555-0288',
    propertyId: 'prop-2',
    leaseStart: '2024-10-01',
    leaseEnd: '2025-09-30',
    rentDueDate: '05',
    rentStatus: 'overdue'
  },
  {
    id: 'tenant-3',
    name: 'Apex Innovate Corp (tech startup)',
    email: 'billing@apexinnovate.com',
    phone: '(206) 555-0912',
    propertyId: 'prop-3',
    leaseStart: '2025-01-01',
    leaseEnd: '2026-12-31',
    rentDueDate: '01',
    rentStatus: 'paid'
  }
];

export const INITIAL_LEASES: LeaseAgreement[] = [
  {
    id: 'lease-1',
    propertyId: 'prop-1',
    tenantId: 'tenant-1',
    leaseStart: '2025-06-01',
    leaseEnd: '2026-05-31',
    rentAmount: 1850,
    depositAmount: 1850,
    status: 'active',
    createdAt: '2025-05-15',
    terms: 'PROPERTY LEASE AGREEMENT\n\nThis Lease Agreement is entered into on 2025-05-15, by and between the Landlord / Property Manager and Tenant Sarah Jenkins.\n\n1. PROPERTY: The Landlord agrees to rent out the property located at 1420 Ridgecrest Blvd, Denver, CO 80204, Apt 4B.\n\n2. TERM: The lease is for a period of 12 months, commencing on 2025-06-01 and expiring on 2026-05-31.\n\n3. RENT: Tenant agrees to pay rent of $1,850 on the 1st of each calendar month. Late payment will attract a penalty fee of $50.\n\n4. SECURITY DEPOSIT: Tenant shall provide a deposit of $1,850, which will be returned post-occupancy assessment upon lease expiration.\n\n5. UTILITIES: Electricity and gas fees shall be borne by the tenant. Trash and water collection are covered under the standard HOA/Rent fee.'
  },
  {
    id: 'lease-2',
    propertyId: 'prop-2',
    tenantId: 'tenant-2',
    leaseStart: '2024-10-01',
    leaseEnd: '2025-09-30',
    rentAmount: 3200,
    depositAmount: 3200,
    status: 'active',
    createdAt: '2024-09-10',
    terms: 'SINGLE HOME PROPERTY LEASE AGREEMENT\n\nThis agreement outlines the rental of 584 Oakcrest Lane, Austin, TX 78704.\n\n1. RENT & DURATION: Commencing 2024-10-01, rent is $3,200 due on the 5th of each month.\n\n2. HOME CARE: The tenant is responsible for standard gardening maintenance, pool upkeep, and immediate reporting of structural/interior damage.\n\n3. PETS: Pets are permitted in the house and yard, provided no severe disruption or structural floor tearing occurs.'
  },
  {
    id: 'lease-3',
    propertyId: 'prop-3',
    tenantId: 'tenant-3',
    leaseStart: '2025-01-01',
    leaseEnd: '2026-12-31',
    rentAmount: 4500,
    depositAmount: 9000,
    status: 'active',
    createdAt: '2024-12-01',
    terms: 'COMMERCIAL LEASE AGREEMENT\n\n1. PROPERTY & USE: Seattle Metropolis Plaza Office Suite 302, to be used for general business operations only.\n\n2. RENTAL AMOUNT: $4,500 due on the 1st of each calendar month.\n\n3. LIABILITY: Tenant must obtain and maintain proper commercial liability insurance policies up to $1,000,000 and present proof yearly.'
  }
];

export const INITIAL_INVOICES: Invoice[] = [
  // May Invoices (Sarah paid, Marcus overdue, Apex paid)
  {
    id: 'inv-1',
    tenantId: 'tenant-1',
    propertyId: 'prop-1',
    amount: 1850,
    dueDate: '2026-05-01',
    status: 'paid',
    month: 'May 2026',
    paymentMethod: 'stripe',
    paidAt: '2026-04-30'
  },
  {
    id: 'inv-2',
    tenantId: 'tenant-2',
    propertyId: 'prop-2',
    amount: 3200,
    dueDate: '2026-05-05',
    status: 'overdue',
    month: 'May 2026'
  },
  {
    id: 'inv-3',
    tenantId: 'tenant-3',
    propertyId: 'prop-3',
    amount: 4500,
    dueDate: '2026-05-01',
    status: 'paid',
    month: 'May 2026',
    paymentMethod: 'bank_transfer',
    paidAt: '2026-05-01'
  },
  // April Invoices (All Paid)
  {
    id: 'inv-4',
    tenantId: 'tenant-1',
    propertyId: 'prop-1',
    amount: 1850,
    dueDate: '2026-04-01',
    status: 'paid',
    month: 'April 2026',
    paymentMethod: 'stripe',
    paidAt: '2026-03-31'
  },
  {
    id: 'inv-5',
    tenantId: 'tenant-2',
    propertyId: 'prop-2',
    amount: 3200,
    dueDate: '2026-04-05',
    status: 'paid',
    month: 'April 2026',
    paymentMethod: 'paypal',
    paidAt: '2026-04-04'
  },
  {
    id: 'inv-6',
    tenantId: 'tenant-3',
    propertyId: 'prop-3',
    amount: 4500,
    dueDate: '2026-04-01',
    status: 'paid',
    month: 'April 2026',
    paymentMethod: 'bank_transfer',
    paidAt: '2026-04-01'
  }
];

export const INITIAL_MAINTENANCE: MaintenanceRequest[] = [
  {
    id: 'maint-1',
    propertyId: 'prop-1',
    tenantId: 'tenant-1',
    title: 'Dishwasher leaves dirty marks & leaks water',
    description: 'During the cycles, soapy water starts gathering at the bottom and has begun leaking slightly out of the left corner onto the kitchen tiles. Need someone to check the filter/seal.',
    category: 'appliance',
    priority: 'medium',
    status: 'in_progress',
    assignedTo: 'Dave\'s Appliance Repair',
    createdAt: '2026-05-28',
    imageUrl: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=600&q=80',
    imageUrls: [
      'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=600&q=80',
      'https://images.unsplash.com/photo-1590381105924-c72589b9ef3f?auto=format&fit=crop&w=600&q=80',
      'https://images.unsplash.com/photo-1626806787461-102c1bfaaea1?auto=format&fit=crop&w=600&q=80'
    ]
  },
  {
    id: 'maint-2',
    propertyId: 'prop-2',
    tenantId: 'tenant-2',
    title: 'HVAC system not cooling properly',
    description: 'The outdoor condenser is making a loud buzzing sound, and the house gets extremely hot in the afternoon despite scheduling it to 71F. Air coming out of the vents is room temperature.',
    category: 'hvac',
    priority: 'high',
    status: 'open',
    createdAt: '2026-05-30',
    imageUrl: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=600&q=80',
    imageUrls: [
      'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=600&q=80',
      'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=600&q=80'
    ]
  }
];

export const INITIAL_EXPENSES: Expense[] = [
  {
    id: 'exp-1',
    propertyId: 'prop-1',
    category: 'management',
    amount: 150,
    date: '2026-05-10',
    description: 'Association fee / building maintenance support'
  },
  {
    id: 'exp-2',
    propertyId: 'prop-2',
    category: 'repairs',
    amount: 420,
    date: '2026-05-14',
    description: 'Lawn care & tree pruning backyard'
  },
  {
    id: 'exp-3',
    propertyId: 'prop-3',
    category: 'utilities',
    amount: 310,
    date: '2026-05-20',
    description: 'Internet plumbing, fiber installation split'
  },
  {
    id: 'exp-4',
    propertyId: 'prop-2',
    category: 'insurance',
    amount: 850,
    date: '2026-04-15',
    description: 'Annual hazard / home insurance premium installment'
  }
];
