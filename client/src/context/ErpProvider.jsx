import { useCallback, useEffect, useMemo, useState } from 'react'
import { ErpContext } from './erpContext'

const STORAGE_KEY = 'mauli_mess_nagpur_erp_v1'

function toIsoDate(offsetDays = 0) {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  return d.toISOString().slice(0, 10)
}

function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00`)
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

const INITIAL_PLANS = [
  {
    id: 'plan-ld-daily',
    name: 'Lunch + Dinner (Daily)',
    description: 'Complete home-style Lunch and Dinner delivered all 7 days a week across Nagpur.',
    slots: ['lunch', 'dinner'],
    schedule: 'daily',
    durationDays: 30,
    price: 3600,
    popular: false,
    active: true,
  },
  {
    id: 'plan-ld-monsat',
    name: 'Lunch + Dinner (Mon–Sat)',
    description: 'Ideal for students and working professionals in Nagpur; Sundays off.',
    slots: ['lunch', 'dinner'],
    schedule: 'mon_sat',
    durationDays: 30,
    price: 3100,
    popular: true,
    active: true,
  },
  {
    id: 'plan-l-daily',
    name: 'Lunch Only (Daily)',
    description: 'Fresh afternoon tiffin delivered to your office, hostel, or home every day.',
    slots: ['lunch'],
    schedule: 'daily',
    durationDays: 30,
    price: 1950,
    popular: false,
    active: true,
  },
  {
    id: 'plan-l-monsat',
    name: 'Lunch Only (Mon–Sat)',
    description: 'Weekday & Saturday afternoon tiffin for offices in Sitabuldi, Civil Lines, and Hingna.',
    slots: ['lunch'],
    schedule: 'mon_sat',
    durationDays: 30,
    price: 1650,
    popular: false,
    active: true,
  },
  {
    id: 'plan-d-daily',
    name: 'Dinner Only (Daily)',
    description: 'Light, comforting homestyle dinner delivered between 8:00 PM and 10:00 PM.',
    slots: ['dinner'],
    schedule: 'daily',
    durationDays: 30,
    price: 1950,
    popular: false,
    active: true,
  },
  {
    id: 'plan-trial-15',
    name: '15-Day Trial (Lunch + Dinner)',
    description: 'Short trial pack with both Lunch and Dinner before committing to a monthly cycle.',
    slots: ['lunch', 'dinner'],
    schedule: 'daily',
    durationDays: 15,
    price: 1850,
    popular: false,
    active: true,
  },
]

const INITIAL_SETTINGS = {
  messName: 'Mauli Mess, Nagpur',
  upiId: 'maulimess.nagpur@oksbi',
  upiMerchantName: 'Mauli Mess Nagpur',
  upiQrLabel: 'Official Mauli Mess UPI QR',
  extraTiffinPrice: 75,
  skipDayPolicy: 'extend_end_date', // extend_end_date | create_credit | no_change
  pauseApprovalRequired: true,
  extraTiffinCutoffMinutes: 120,
  screenshotRequired: false,
  lunchWindow: '12:30 PM – 2:30 PM',
  dinnerWindow: '8:00 PM – 10:00 PM',
  supportPhone: '+91 90000 00001',
  whatsappNumber: '919000000001',
}

function buildInitialData() {
  const today = toIsoDate(0)
  const yesterday = toIsoDate(-1)
  const tomorrow = toIsoDate(1)

  const customers = [
    {
      id: 'cust-1',
      userId: '5',
      name: 'Aarav Deshmukh',
      mobile: '9000000005',
      email: 'aarav@nagpurmail.in',
      area: 'Dharampeth',
      address: 'Flat 204, Shraddha Residency, Khare Town, Dharampeth, Nagpur 440010',
      deliveryInstructions: 'Call on arrival; leave with watchman if unavailable.',
      lat: 21.1422,
      lng: 79.0626,
      spiceLevel: 'medium',
      dietaryNotes: 'No brinjal; extra phulka when available',
      status: 'active',
      planId: 'plan-ld-daily',
      lunchQty: 1,
      dinnerQty: 1,
      membershipStatus: 'active',
      startDate: toIsoDate(-12),
      endDate: toIsoDate(18),
      creditAmount: 0,
      monthlyCharges: 3600,
      paidAmount: 2600,
      joinedAt: toIsoDate(-45),
    },
    {
      id: 'cust-2',
      userId: '102',
      name: 'Pranjal Kulkarni',
      mobile: '9823011202',
      email: 'pranjal.k@nagpurmail.in',
      area: 'Ramdaspeth',
      address: '14, Canal Road, Near Lokmat Square, Ramdaspeth, Nagpur 440010',
      deliveryInstructions: 'Deliver at reception desk (Ground Floor)',
      lat: 21.1355,
      lng: 79.0715,
      spiceLevel: 'light',
      dietaryNotes: 'Less oil',
      status: 'active',
      planId: 'plan-ld-monsat',
      lunchQty: 1,
      dinnerQty: 1,
      membershipStatus: 'active',
      startDate: toIsoDate(-20),
      endDate: toIsoDate(10),
      creditAmount: 0,
      monthlyCharges: 3100,
      paidAmount: 3100,
      joinedAt: toIsoDate(-75),
    },
    {
      id: 'cust-3',
      userId: '103',
      name: 'Rohan Meshram',
      mobile: '9765022303',
      email: 'rohan.m@nagpurmail.in',
      area: 'Manish Nagar',
      address: 'Plot 42, Somalwada Road, Manish Nagar, Nagpur 440015',
      deliveryInstructions: 'Ring bell twice, 2nd floor',
      lat: 21.0894,
      lng: 79.0706,
      spiceLevel: 'full',
      dietaryNotes: 'Prefers spicy Saoji gravy',
      status: 'active',
      planId: 'plan-ld-daily',
      lunchQty: 1,
      dinnerQty: 1,
      membershipStatus: 'paused',
      startDate: toIsoDate(-15),
      endDate: toIsoDate(15),
      creditAmount: 150,
      monthlyCharges: 3600,
      paidAmount: 3600,
      joinedAt: toIsoDate(-90),
    },
    {
      id: 'cust-4',
      userId: '104',
      name: 'Neha Bawankule',
      mobile: '9890033404',
      email: 'neha.b@nagpurmail.in',
      area: 'Pratap Nagar',
      address: '301, Sai Enclave, Ring Road, Pratap Nagar, Nagpur 440022',
      deliveryInstructions: 'Gate code 4410',
      lat: 21.1157,
      lng: 79.0537,
      spiceLevel: 'medium',
      dietaryNotes: 'Standard homestyle',
      status: 'active',
      planId: 'plan-l-daily',
      lunchQty: 1,
      dinnerQty: 0,
      membershipStatus: 'active',
      startDate: toIsoDate(-27),
      endDate: toIsoDate(3),
      creditAmount: 0,
      monthlyCharges: 1950,
      paidAmount: 1950,
      joinedAt: toIsoDate(-60),
    },
    {
      id: 'cust-5',
      userId: '105',
      name: 'Siddharth Wagh',
      mobile: '9922044505',
      email: 'siddharth.w@nagpurmail.in',
      area: 'Sitabuldi',
      address: '2nd Floor, Tekdi Road Office Complex, Sitabuldi, Nagpur 440012',
      deliveryInstructions: 'Hand over at 2nd floor pantry',
      lat: 21.1445,
      lng: 79.0819,
      spiceLevel: 'medium',
      dietaryNotes: 'No raw onion',
      status: 'active',
      planId: 'plan-l-monsat',
      lunchQty: 2,
      dinnerQty: 0,
      membershipStatus: 'active',
      startDate: toIsoDate(-10),
      endDate: toIsoDate(20),
      creditAmount: 0,
      monthlyCharges: 3300,
      paidAmount: 2000,
      joinedAt: toIsoDate(-40),
    },
    {
      id: 'cust-6',
      userId: '106',
      name: 'Vaishnavi Gadkari',
      mobile: '9850055606',
      email: 'vaishnavi.g@nagpurmail.in',
      area: 'Bajaj Nagar',
      address: 'B-12, VNIT Gate Lane, Bajaj Nagar, Nagpur 440010',
      deliveryInstructions: 'Deliver to Girls Hostel Gate 2',
      lat: 21.1292,
      lng: 79.0558,
      spiceLevel: 'light',
      dietaryNotes: 'Pure veg',
      status: 'active',
      planId: 'plan-d-daily',
      lunchQty: 0,
      dinnerQty: 1,
      membershipStatus: 'active',
      startDate: toIsoDate(-26),
      endDate: toIsoDate(4),
      creditAmount: 0,
      monthlyCharges: 1950,
      paidAmount: 1950,
      joinedAt: toIsoDate(-35),
    },
    {
      id: 'cust-7',
      userId: '107',
      name: 'Kunal Patwardhan',
      mobile: '9822066707',
      email: 'kunal.p@nagpurmail.in',
      area: 'Civil Lines',
      address: 'Plot 8, Seminary Road, Civil Lines, Nagpur 440001',
      deliveryInstructions: 'Security gate drop-off',
      lat: 21.1538,
      lng: 79.0717,
      spiceLevel: 'medium',
      dietaryNotes: 'None',
      status: 'active',
      planId: 'plan-ld-daily',
      lunchQty: 1,
      dinnerQty: 1,
      membershipStatus: 'expired',
      startDate: toIsoDate(-35),
      endDate: toIsoDate(-5),
      creditAmount: 0,
      monthlyCharges: 3600,
      paidAmount: 3600,
      joinedAt: toIsoDate(-120),
    },
    {
      id: 'cust-8',
      userId: '108',
      name: 'Mayur Chavan',
      mobile: '9764077808',
      email: 'mayur.c@nagpurmail.in',
      area: 'Laxmi Nagar',
      address: '19, West High Court Road, Laxmi Nagar, Nagpur 440022',
      deliveryInstructions: 'Ground floor verandah',
      lat: 21.1235,
      lng: 79.0628,
      spiceLevel: 'full',
      dietaryNotes: 'Extra dal preferred',
      status: 'active',
      planId: 'plan-ld-daily',
      lunchQty: 1,
      dinnerQty: 1,
      membershipStatus: 'active',
      startDate: toIsoDate(-8),
      endDate: toIsoDate(22),
      creditAmount: 0,
      monthlyCharges: 3600,
      paidAmount: 3600,
      joinedAt: toIsoDate(-18),
    },
  ]

  const requests = [
    {
      id: 'req-1',
      customerId: 'cust-2',
      customerName: 'Pranjal Kulkarni',
      area: 'Ramdaspeth',
      type: 'skip',
      slot: 'lunch',
      startDate: today,
      endDate: today,
      quantity: 1,
      reason: 'Office team lunch outside',
      status: 'approved',
      adminNote: 'Approved — 1 day extended per policy',
      createdAt: yesterday,
    },
    {
      id: 'req-2',
      customerId: 'cust-3',
      customerName: 'Rohan Meshram',
      area: 'Manish Nagar',
      type: 'pause',
      slot: 'both',
      startDate: yesterday,
      endDate: tomorrow,
      quantity: 1,
      reason: 'Travelling to Amravati for 3 days',
      status: 'approved',
      adminNote: 'Service paused for 3 days',
      createdAt: toIsoDate(-2),
    },
    {
      id: 'req-3',
      customerId: 'cust-5',
      customerName: 'Siddharth Wagh',
      area: 'Sitabuldi',
      type: 'extra',
      slot: 'lunch',
      startDate: today,
      endDate: today,
      quantity: 2,
      reason: 'Two colleagues visiting office today',
      status: 'approved',
      adminNote: 'Added 2 extra lunch tiffins (₹150)',
      createdAt: today,
    },
    {
      id: 'req-4',
      customerId: 'cust-1',
      customerName: 'Aarav Deshmukh',
      area: 'Dharampeth',
      type: 'extra',
      slot: 'dinner',
      startDate: tomorrow,
      endDate: tomorrow,
      quantity: 1,
      reason: 'Friend visiting hostel room for dinner',
      status: 'pending',
      adminNote: '',
      createdAt: today,
    },
    {
      id: 'req-5',
      customerId: 'cust-8',
      customerName: 'Mayur Chavan',
      area: 'Laxmi Nagar',
      type: 'skip',
      slot: 'dinner',
      startDate: tomorrow,
      endDate: tomorrow,
      quantity: 1,
      reason: 'Family dinner function',
      status: 'pending',
      adminNote: '',
      createdAt: today,
    },
  ]

  const deliveries = [
    { id: 'del-1', date: today, customerId: 'cust-1', customerName: 'Aarav Deshmukh', mobile: '9000000005', area: 'Dharampeth', address: customers[0].address, instructions: customers[0].deliveryInstructions, lat: customers[0].lat, lng: customers[0].lng, slot: 'lunch', quantity: 1, rider: 'Ramesh Kawale', status: 'delivered', note: 'Handed over at gate', updatedAt: '12:52 PM' },
    { id: 'del-2', date: today, customerId: 'cust-4', customerName: 'Neha Bawankule', mobile: '9890033404', area: 'Pratap Nagar', address: customers[3].address, instructions: customers[3].deliveryInstructions, lat: customers[3].lat, lng: customers[3].lng, slot: 'lunch', quantity: 1, rider: 'Suresh Thakare', status: 'out_for_delivery', note: '', updatedAt: '1:05 PM' },
    { id: 'del-3', date: today, customerId: 'cust-5', customerName: 'Siddharth Wagh', mobile: '9922044505', area: 'Sitabuldi', address: customers[4].address, instructions: customers[4].deliveryInstructions, lat: customers[4].lat, lng: customers[4].lng, slot: 'lunch', quantity: 4, rider: 'Ramesh Kawale', status: 'delivered', note: '2 regular + 2 extra', updatedAt: '1:10 PM' },
    { id: 'del-4', date: today, customerId: 'cust-8', customerName: 'Mayur Chavan', mobile: '9764077808', area: 'Laxmi Nagar', address: customers[7].address, instructions: customers[7].deliveryInstructions, lat: customers[7].lat, lng: customers[7].lng, slot: 'lunch', quantity: 1, rider: 'Suresh Thakare', status: 'pending', note: '', updatedAt: '12:20 PM' },
    { id: 'del-5', date: today, customerId: 'cust-1', customerName: 'Aarav Deshmukh', mobile: '9000000005', area: 'Dharampeth', address: customers[0].address, instructions: customers[0].deliveryInstructions, lat: customers[0].lat, lng: customers[0].lng, slot: 'dinner', quantity: 1, rider: 'Ramesh Kawale', status: 'pending', note: '', updatedAt: '—' },
    { id: 'del-6', date: today, customerId: 'cust-2', customerName: 'Pranjal Kulkarni', mobile: '9823011202', area: 'Ramdaspeth', address: customers[1].address, instructions: customers[1].deliveryInstructions, lat: customers[1].lat, lng: customers[1].lng, slot: 'dinner', quantity: 1, rider: 'Ramesh Kawale', status: 'pending', note: '', updatedAt: '—' },
    { id: 'del-7', date: today, customerId: 'cust-6', customerName: 'Vaishnavi Gadkari', mobile: '9850055606', area: 'Bajaj Nagar', address: customers[5].address, instructions: customers[5].deliveryInstructions, lat: customers[5].lat, lng: customers[5].lng, slot: 'dinner', quantity: 1, rider: 'Suresh Thakare', status: 'pending', note: '', updatedAt: '—' },
    { id: 'del-8', date: today, customerId: 'cust-8', customerName: 'Mayur Chavan', mobile: '9764077808', area: 'Laxmi Nagar', address: customers[7].address, instructions: customers[7].deliveryInstructions, lat: customers[7].lat, lng: customers[7].lng, slot: 'dinner', quantity: 1, rider: 'Suresh Thakare', status: 'pending', note: '', updatedAt: '—' },
  ]

  const payments = [
    {
      id: 'pay-1',
      customerId: 'cust-1',
      customerName: 'Aarav Deshmukh',
      amount: 2600,
      type: 'upi',
      utr: '434109882145',
      screenshot: null,
      status: 'verified',
      note: 'Verified against SBI UPI statement',
      createdAt: toIsoDate(-12),
      verifiedAt: toIsoDate(-12),
    },
    {
      id: 'pay-2',
      customerId: 'cust-1',
      customerName: 'Aarav Deshmukh',
      amount: 1000,
      type: 'upi',
      utr: '434519002311',
      screenshot: null,
      status: 'pending',
      note: 'Balance for current month cycle',
      createdAt: today,
      verifiedAt: null,
    },
    {
      id: 'pay-3',
      customerId: 'cust-2',
      customerName: 'Pranjal Kulkarni',
      amount: 3100,
      type: 'upi',
      utr: '434001129844',
      screenshot: null,
      status: 'verified',
      note: 'Paid in full',
      createdAt: toIsoDate(-20),
      verifiedAt: toIsoDate(-20),
    },
    {
      id: 'pay-4',
      customerId: 'cust-5',
      customerName: 'Siddharth Wagh',
      amount: 1300,
      type: 'upi',
      utr: '434520194402',
      screenshot: null,
      status: 'pending',
      note: 'Remaining balance + extra tiffins',
      createdAt: today,
      verifiedAt: null,
    },
    {
      id: 'pay-5',
      customerId: 'cust-4',
      customerName: 'Neha Bawankule',
      amount: 1950,
      type: 'cash',
      utr: 'CASH-2026-104',
      screenshot: null,
      status: 'verified',
      note: 'Collected by Ramesh Kawale',
      createdAt: toIsoDate(-26),
      verifiedAt: toIsoDate(-26),
    },
  ]

  const feedback = [
    {
      id: 'fb-1',
      customerId: 'cust-1',
      customerName: 'Aarav Deshmukh',
      category: 'food_quality',
      rating: 5,
      comment: 'Wednesday Patodi Rassa tasted just like home. Phulkas were soft and warm.',
      createdAt: toIsoDate(-3),
    },
    {
      id: 'fb-2',
      customerId: 'cust-2',
      customerName: 'Pranjal Kulkarni',
      category: 'delivery',
      rating: 4,
      comment: 'Consistent 12:40 PM drop at Ramdaspeth office reception.',
      createdAt: toIsoDate(-5),
    },
  ]

  const complaints = [
    {
      id: 'cmp-1',
      customerId: 'cust-1',
      customerName: 'Aarav Deshmukh',
      category: 'quantity',
      subject: 'Missing extra phulka on Tuesday',
      description: 'Requested medium spice and 4 phulkas, received 3 in Tuesday lunch box.',
      status: 'in_progress',
      adminResponse: 'Noted with packing counter; added 1 complimentary sweet with Thursday lunch.',
      createdAt: yesterday,
    },
    {
      id: 'cmp-2',
      customerId: 'cust-6',
      customerName: 'Vaishnavi Gadkari',
      category: 'delivery',
      subject: 'Dinner arrived 20 mins late',
      description: 'Bajaj Nagar hostel gate drop was at 9:15 PM instead of 8:50 PM.',
      status: 'resolved',
      adminResponse: 'Route sequence adjusted for VNIT gate lane.',
      createdAt: toIsoDate(-4),
    },
  ]

  const notifications = [
    {
      id: 'not-1',
      targetRole: 'customer',
      customerId: 'cust-1',
      title: 'Today’s Lunch Delivered',
      message: 'Your Dharampeth lunch tiffin was delivered at 12:52 PM by Ramesh Kawale.',
      read: false,
      createdAt: today,
    },
    {
      id: 'not-2',
      targetRole: 'customer',
      customerId: 'cust-1',
      title: 'Payment Verification Pending',
      message: 'UTR 434519002311 (₹1,000) is queued for admin bank check.',
      read: false,
      createdAt: today,
    },
    {
      id: 'not-3',
      targetRole: 'admin',
      customerId: null,
      title: '2 UPI Proofs Pending Verification',
      message: 'Aarav Deshmukh and Siddharth Wagh submitted UTR references today.',
      read: false,
      createdAt: today,
    },
    {
      id: 'not-4',
      targetRole: 'admin',
      customerId: null,
      title: '2 Memberships Expiring Within 5 Days',
      message: 'Neha Bawankule (3 days) and Vaishnavi Gadkari (4 days) are due for renewal.',
      read: false,
      createdAt: today,
    },
  ]

  const staff = [
    { id: 'st-1', name: 'Rajesh Deshpande', mobile: '9000000001', role: 'super_admin', area: 'All Nagpur Zones', status: 'active' },
    { id: 'st-2', name: 'Sneha Kulkarni', mobile: '9000000002', role: 'admin', area: 'Central Hub', status: 'active' },
    { id: 'st-3', name: 'Amol Joshi', mobile: '9000000003', role: 'manager', area: 'Kitchen & Dispatch', status: 'active' },
    { id: 'st-4', name: 'Ramesh Kawale', mobile: '9000000004', role: 'delivery', area: 'Dharampeth, Sitabuldi, Civil Lines, Ramdaspeth', status: 'active' },
    { id: 'st-5', name: 'Suresh Thakare', mobile: '9823100005', role: 'delivery', area: 'Bajaj Nagar, Laxmi Nagar, Pratap Nagar, Manish Nagar, Besa', status: 'active' },
    { id: 'st-6', name: 'Prashant Meshram', mobile: '9823100006', role: 'delivery', area: 'Sadar, Jaripatka, Wardhaman Nagar, Nandanvan', status: 'active' },
    { id: 'st-7', name: 'Vikram Gadkari', mobile: '9823100007', role: 'delivery', area: 'Ambazari, Trimurti Nagar, Hingna Road', status: 'active' },
  ]

  return {
    plans: INITIAL_PLANS,
    settings: INITIAL_SETTINGS,
    customers,
    requests,
    deliveries,
    payments,
    feedback,
    complaints,
    notifications,
    staff,
  }
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && Array.isArray(parsed.customers) && Array.isArray(parsed.plans)) {
        return parsed
      }
    }
  } catch {
    // ignore storage parse failure
  }
  return buildInitialData()
}

export default function ErpProvider({ children }) {
  const [state, setState] = useState(loadState)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // ignore storage quota errors
    }
  }, [state])

  const resetDemoData = useCallback(() => {
    const fresh = buildInitialData()
    setState(fresh)
  }, [])

  const getCustomerForUser = useCallback(
    (user) => {
      if (!user) return null
      return (
        state.customers.find(
          (c) => c.userId === user.id || (user.mobile && c.mobile === user.mobile) || (user.email && c.email === user.email)
        ) || state.customers[0]
      )
    },
    [state.customers]
  )

  const addCustomer = useCallback((payload) => {
    const plan = state.plans.find((p) => p.id === payload.planId) || state.plans[0]
    const today = toIsoDate(0)
    const endDate = addDays(today, plan.durationDays)
    const newCustomer = {
      id: `cust-${Date.now()}`,
      userId: payload.userId || String(Date.now()),
      name: payload.name.trim(),
      mobile: payload.mobile.trim(),
      email: (payload.email || '').trim(),
      area: payload.area || 'Dharampeth',
      address: payload.address || `${payload.area || 'Dharampeth'}, Nagpur`,
      deliveryInstructions: payload.deliveryInstructions || '',
      lat: payload.lat ?? 21.1458,
      lng: payload.lng ?? 79.0882,
      spiceLevel: payload.spiceLevel || 'medium',
      dietaryNotes: payload.dietaryNotes || '',
      status: 'active',
      planId: plan.id,
      lunchQty: plan.slots.includes('lunch') ? Number(payload.lunchQty ?? 1) : 0,
      dinnerQty: plan.slots.includes('dinner') ? Number(payload.dinnerQty ?? 1) : 0,
      membershipStatus: 'active',
      startDate: today,
      endDate,
      creditAmount: 0,
      monthlyCharges: plan.price,
      paidAmount: Number(payload.paidAmount || 0),
      joinedAt: today,
    }
    setState((prev) => ({
      ...prev,
      customers: [newCustomer, ...prev.customers],
    }))
    return newCustomer
  }, [state.plans])

  const updateCustomer = useCallback((customerId, patch) => {
    setState((prev) => ({
      ...prev,
      customers: prev.customers.map((c) => (c.id === customerId ? { ...c, ...patch } : c)),
    }))
  }, [])

  const assignOrRenewMembership = useCallback((customerId, { planId, startDate, adjustment = 0, reason = '' }) => {
    setState((prev) => {
      const plan = prev.plans.find((p) => p.id === planId)
      if (!plan) return prev
      const start = startDate || toIsoDate(0)
      const end = addDays(start, plan.durationDays)
      const finalCharge = Math.max(0, plan.price + Number(adjustment || 0))
      return {
        ...prev,
        customers: prev.customers.map((c) =>
          c.id === customerId
            ? {
                ...c,
                planId: plan.id,
                lunchQty: plan.slots.includes('lunch') ? Math.max(1, c.lunchQty || 1) : 0,
                dinnerQty: plan.slots.includes('dinner') ? Math.max(1, c.dinnerQty || 1) : 0,
                membershipStatus: 'active',
                startDate: start,
                endDate: end,
                monthlyCharges: finalCharge,
              }
            : c
        ),
        notifications: [
          {
            id: `not-${Date.now()}`,
            targetRole: 'customer',
            customerId,
            title: 'Membership Updated',
            message: `${plan.name} active from ${start} to ${end}${reason ? ` (${reason})` : ''}.`,
            read: false,
            createdAt: toIsoDate(0),
          },
          ...prev.notifications,
        ],
      }
    })
  }, [])

  const submitMealRequest = useCallback(
    ({ customerId, type, slot, startDate, endDate, quantity = 1, reason = '' }) => {
      const today = toIsoDate(0)
      if (startDate < today) {
        throw new Error('Cannot submit a meal request for past dates.')
      }
      if (slot === 'breakfast') {
        throw new Error('Mauli Mess serves Lunch and Dinner only.')
      }

      const customer = state.customers.find((c) => c.id === customerId)
      if (!customer) throw new Error('Customer record not found.')
      if (customer.membershipStatus === 'expired' || customer.membershipStatus === 'cancelled') {
        throw new Error('Active membership required to submit meal requests.')
      }

      const autoApprove = type === 'pause' && !state.settings.pauseApprovalRequired
      const newReq = {
        id: `req-${Date.now()}`,
        customerId: customer.id,
        customerName: customer.name,
        area: customer.area,
        type,
        slot,
        startDate,
        endDate: endDate || startDate,
        quantity: Number(quantity) || 1,
        reason: reason.trim(),
        status: autoApprove ? 'approved' : 'pending',
        adminNote: autoApprove ? 'Auto-approved per mess settings' : '',
        createdAt: today,
      }

      setState((prev) => ({
        ...prev,
        requests: [newReq, ...prev.requests],
        notifications: [
          {
            id: `not-${Date.now()}`,
            targetRole: 'admin',
            customerId: null,
            title: `New ${type} request from ${customer.name}`,
            message: `${slot.toUpperCase()} (${startDate}${endDate && endDate !== startDate ? ` → ${endDate}` : ''}) in ${customer.area}`,
            read: false,
            createdAt: today,
          },
          ...prev.notifications,
        ],
      }))
      return newReq
    },
    [state.customers, state.settings.pauseApprovalRequired]
  )

  const cancelMealRequest = useCallback((requestId) => {
    setState((prev) => ({
      ...prev,
      requests: prev.requests.filter((r) => !(r.id === requestId && r.status === 'pending')),
    }))
  }, [])

  const decideMealRequest = useCallback((requestId, status, adminNote = '') => {
    setState((prev) => {
      const req = prev.requests.find((r) => r.id === requestId)
      if (!req) return prev

      let nextCustomers = prev.customers
      if (status === 'approved') {
        nextCustomers = prev.customers.map((c) => {
          if (c.id !== req.customerId) return c
          if (req.type === 'pause') {
            return { ...c, membershipStatus: 'paused' }
          }
          if (req.type === 'skip') {
            if (prev.settings.skipDayPolicy === 'extend_end_date') {
              return { ...c, endDate: addDays(c.endDate, 1) }
            }
            if (prev.settings.skipDayPolicy === 'create_credit') {
              return { ...c, creditAmount: (c.creditAmount || 0) + prev.settings.extraTiffinPrice }
            }
          }
          if (req.type === 'extra') {
            const charge = req.quantity * prev.settings.extraTiffinPrice
            return { ...c, monthlyCharges: (c.monthlyCharges || 0) + charge }
          }
          if (req.type === 'quantity_change') {
            return {
              ...c,
              lunchQty: req.slot === 'lunch' || req.slot === 'both' ? req.quantity : c.lunchQty,
              dinnerQty: req.slot === 'dinner' || req.slot === 'both' ? req.quantity : c.dinnerQty,
            }
          }
          return c
        })
      }

      return {
        ...prev,
        customers: nextCustomers,
        requests: prev.requests.map((r) =>
          r.id === requestId ? { ...r, status, adminNote } : r
        ),
        notifications: [
          {
            id: `not-${Date.now()}`,
            targetRole: 'customer',
            customerId: req.customerId,
            title: `Meal request ${status}`,
            message: `${req.type.toUpperCase()} for ${req.startDate} was ${status}${adminNote ? `: ${adminNote}` : '.'}`,
            read: false,
            createdAt: toIsoDate(0),
          },
          ...prev.notifications,
        ],
      }
    })
  }, [])

  const getDailyMealSheet = useCallback(
    (dateStr) => {
      const targetDate = dateStr || toIsoDate(0)
      const rows = state.customers
        .filter((c) => c.status === 'active' && c.membershipStatus !== 'expired' && c.membershipStatus !== 'cancelled')
        .map((c) => {
          const activePause = state.requests.find(
            (r) =>
              r.customerId === c.id &&
              r.type === 'pause' &&
              r.status === 'approved' &&
              targetDate >= r.startDate &&
              targetDate <= r.endDate
          )

          const skipLunch = state.requests.find(
            (r) =>
              r.customerId === c.id &&
              r.type === 'skip' &&
              r.status === 'approved' &&
              (r.slot === 'lunch' || r.slot === 'both') &&
              targetDate >= r.startDate &&
              targetDate <= r.endDate
          )

          const skipDinner = state.requests.find(
            (r) =>
              r.customerId === c.id &&
              r.type === 'skip' &&
              r.status === 'approved' &&
              (r.slot === 'dinner' || r.slot === 'both') &&
              targetDate >= r.startDate &&
              targetDate <= r.endDate
          )

          const extraLunch = state.requests
            .filter(
              (r) =>
                r.customerId === c.id &&
                r.type === 'extra' &&
                r.status === 'approved' &&
                (r.slot === 'lunch' || r.slot === 'both') &&
                targetDate >= r.startDate &&
                targetDate <= r.endDate
            )
            .reduce((sum, r) => sum + r.quantity, 0)

          const extraDinner = state.requests
            .filter(
              (r) =>
                r.customerId === c.id &&
                r.type === 'extra' &&
                r.status === 'approved' &&
                (r.slot === 'dinner' || r.slot === 'both') &&
                targetDate >= r.startDate &&
                targetDate <= r.endDate
            )
            .reduce((sum, r) => sum + r.quantity, 0)

          let lunchState = 'none'
          let lunchTotal = 0
          if (activePause || c.membershipStatus === 'paused') {
            lunchState = 'paused'
          } else if (skipLunch) {
            lunchState = 'skipped'
          } else if (c.lunchQty > 0 || extraLunch > 0) {
            lunchTotal = c.lunchQty + extraLunch
            lunchState = extraLunch > 0 ? 'extra' : 'active'
          }

          let dinnerState = 'none'
          let dinnerTotal = 0
          if (activePause || c.membershipStatus === 'paused') {
            dinnerState = 'paused'
          } else if (skipDinner) {
            dinnerState = 'skipped'
          } else if (c.dinnerQty > 0 || extraDinner > 0) {
            dinnerTotal = c.dinnerQty + extraDinner
            dinnerState = extraDinner > 0 ? 'extra' : 'active'
          }

          return {
            customerId: c.id,
            customerName: c.name,
            area: c.area,
            lunchState,
            lunchBase: c.lunchQty,
            extraLunch,
            lunchTotal,
            dinnerState,
            dinnerBase: c.dinnerQty,
            extraDinner,
            dinnerTotal,
          }
        })

      const totals = rows.reduce(
        (acc, r) => {
          acc.lunch += r.lunchTotal
          acc.dinner += r.dinnerTotal
          acc.extra += r.extraLunch + r.extraDinner
          if (r.lunchState === 'skipped') acc.skipped += 1
          if (r.dinnerState === 'skipped') acc.skipped += 1
          if (r.lunchState === 'paused' || r.dinnerState === 'paused') acc.paused += 1
          return acc
        },
        { lunch: 0, dinner: 0, extra: 0, skipped: 0, paused: 0 }
      )

      return { date: targetDate, rows, totals }
    },
    [state.customers, state.requests]
  )

  const assignRiderToDelivery = useCallback((deliveryId, rider) => {
    setState((prev) => ({
      ...prev,
      deliveries: prev.deliveries.map((d) => (d.id === deliveryId ? { ...d, rider } : d)),
    }))
  }, [])

  const bulkAssignRiderByArea = useCallback((area, rider) => {
    setState((prev) => ({
      ...prev,
      deliveries: prev.deliveries.map((d) => (d.area === area ? { ...d, rider } : d)),
    }))
  }, [])

  const updateDeliveryStatus = useCallback((deliveryId, status, note = '') => {
    const nowTime = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
    setState((prev) => {
      const target = prev.deliveries.find((d) => d.id === deliveryId)
      return {
        ...prev,
        deliveries: prev.deliveries.map((d) =>
          d.id === deliveryId ? { ...d, status, note: note || d.note, updatedAt: nowTime } : d
        ),
        notifications: target
          ? [
              {
                id: `not-${Date.now()}`,
                targetRole: 'customer',
                customerId: target.customerId,
                title: `Delivery ${status.replace(/_/g, ' ')}`,
                message: `Your ${target.slot} tiffin in ${target.area} is marked ${status.replace(/_/g, ' ')} (${nowTime}).`,
                read: false,
                createdAt: toIsoDate(0),
              },
              ...prev.notifications,
            ]
          : prev.notifications,
      }
    })
  }, [])

  const submitPaymentProof = useCallback(
    ({ customerId, amount, utr, screenshot = null, note = '' }) => {
      const cleanUtr = utr.trim()
      if (!cleanUtr) throw new Error('Please enter a valid UTR / transaction reference number.')
      const duplicate = state.payments.find(
        (p) => p.utr && p.utr.toLowerCase() === cleanUtr.toLowerCase() && p.status !== 'rejected'
      )
      if (duplicate) {
        throw new Error(`Duplicate UTR detected (${cleanUtr} was already submitted).`)
      }
      if (state.settings.screenshotRequired && !screenshot) {
        throw new Error('Payment screenshot upload is required by mess settings.')
      }
      const customer = state.customers.find((c) => c.id === customerId)
      if (!customer) throw new Error('Customer record not found.')

      const newPayment = {
        id: `pay-${Date.now()}`,
        customerId,
        customerName: customer.name,
        amount: Number(amount),
        type: 'upi',
        utr: cleanUtr,
        screenshot,
        status: 'pending',
        note: note.trim() || 'Submitted via customer UPI QR portal',
        createdAt: toIsoDate(0),
        verifiedAt: null,
      }

      setState((prev) => ({
        ...prev,
        payments: [newPayment, ...prev.payments],
        notifications: [
          {
            id: `not-${Date.now()}`,
            targetRole: 'admin',
            customerId: null,
            title: 'New UPI Proof Submitted',
            message: `${customer.name} submitted ₹${amount} (UTR: ${cleanUtr}) for verification.`,
            read: false,
            createdAt: toIsoDate(0),
          },
          ...prev.notifications,
        ],
      }))
      return newPayment
    },
    [state.customers, state.payments, state.settings.screenshotRequired]
  )

  const verifyOrRejectPayment = useCallback((paymentId, status, note = '') => {
    setState((prev) => {
      const payment = prev.payments.find((p) => p.id === paymentId)
      if (!payment || payment.status === status) return prev

      let nextCustomers = prev.customers
      if (status === 'verified' && payment.status !== 'verified') {
        nextCustomers = prev.customers.map((c) =>
          c.id === payment.customerId
            ? { ...c, paidAmount: (c.paidAmount || 0) + payment.amount }
            : c
        )
      }

      return {
        ...prev,
        customers: nextCustomers,
        payments: prev.payments.map((p) =>
          p.id === paymentId
            ? {
                ...p,
                status,
                note: note || p.note,
                verifiedAt: status === 'verified' ? toIsoDate(0) : null,
              }
            : p
        ),
        notifications: [
          {
            id: `not-${Date.now()}`,
            targetRole: 'customer',
            customerId: payment.customerId,
            title: `Payment ${status}`,
            message: `₹${payment.amount} (UTR: ${payment.utr}) was marked ${status}${note ? ` — ${note}` : '.'}`,
            read: false,
            createdAt: toIsoDate(0),
          },
          ...prev.notifications,
        ],
      }
    })
  }, [])

  const recordOfflinePayment = useCallback(({ customerId, amount, type = 'cash', note = '' }) => {
    const customer = state.customers.find((c) => c.id === customerId)
    if (!customer) throw new Error('Customer not found')
    const amt = Number(amount)
    if (!amt || amt <= 0) throw new Error('Enter a valid positive amount')

    const newPayment = {
      id: `pay-${Date.now()}`,
      customerId,
      customerName: customer.name,
      amount: amt,
      type,
      utr: `${type.toUpperCase()}-${Date.now().toString().slice(-6)}`,
      screenshot: null,
      status: 'verified',
      note: note.trim() || `Recorded offline (${type})`,
      createdAt: toIsoDate(0),
      verifiedAt: toIsoDate(0),
    }

    setState((prev) => ({
      ...prev,
      customers: prev.customers.map((c) =>
        c.id === customerId ? { ...c, paidAmount: (c.paidAmount || 0) + amt } : c
      ),
      payments: [newPayment, ...prev.payments],
    }))
    return newPayment
  }, [state.customers])

  const submitFeedback = useCallback(({ customerId, category, rating, comment }) => {
    const customer = state.customers.find((c) => c.id === customerId)
    if (!customer) throw new Error('Customer not found')
    const item = {
      id: `fb-${Date.now()}`,
      customerId,
      customerName: customer.name,
      category,
      rating: Number(rating),
      comment: comment.trim(),
      createdAt: toIsoDate(0),
    }
    setState((prev) => ({ ...prev, feedback: [item, ...prev.feedback] }))
    return item
  }, [state.customers])

  const submitComplaint = useCallback(({ customerId, category, subject, description }) => {
    const customer = state.customers.find((c) => c.id === customerId)
    if (!customer) throw new Error('Customer not found')
    const item = {
      id: `cmp-${Date.now()}`,
      customerId,
      customerName: customer.name,
      category,
      subject: subject.trim(),
      description: description.trim(),
      status: 'open',
      adminResponse: '',
      createdAt: toIsoDate(0),
    }
    setState((prev) => ({
      ...prev,
      complaints: [item, ...prev.complaints],
      notifications: [
        {
          id: `not-${Date.now()}`,
          targetRole: 'admin',
          customerId: null,
          title: `New Complaint: ${subject.trim()}`,
          message: `${customer.name} (${customer.area}) raised a ${category} ticket.`,
          read: false,
          createdAt: toIsoDate(0),
        },
        ...prev.notifications,
      ],
    }))
    return item
  }, [state.customers])

  const updateComplaint = useCallback((complaintId, status, adminResponse) => {
    setState((prev) => {
      const target = prev.complaints.find((c) => c.id === complaintId)
      return {
        ...prev,
        complaints: prev.complaints.map((c) =>
          c.id === complaintId ? { ...c, status, adminResponse } : c
        ),
        notifications: target
          ? [
              {
                id: `not-${Date.now()}`,
                targetRole: 'customer',
                customerId: target.customerId,
                title: `Complaint ${status.replace(/_/g, ' ')}`,
                message: adminResponse || `Ticket "${target.subject}" updated to ${status}.`,
                read: false,
                createdAt: toIsoDate(0),
              },
              ...prev.notifications,
            ]
          : prev.notifications,
      }
    })
  }, [])

  const updateSettings = useCallback((patch) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }))
  }, [])

  const savePlan = useCallback((plan) => {
    setState((prev) => {
      const exists = prev.plans.some((p) => p.id === plan.id)
      if (exists) {
        return {
          ...prev,
          plans: prev.plans.map((p) => (p.id === plan.id ? { ...p, ...plan } : p)),
        }
      }
      return {
        ...prev,
        plans: [...prev.plans, { ...plan, id: `plan-${Date.now()}`, active: true }],
      }
    })
  }, [])

  const markNotificationsRead = useCallback((role, customerId = null) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => {
        if (role === 'customer' && n.targetRole === 'customer' && n.customerId === customerId) {
          return { ...n, read: true }
        }
        if (role !== 'customer' && n.targetRole === 'admin') {
          return { ...n, read: true }
        }
        return n
      }),
    }))
  }, [])

  const addStaffMember = useCallback((member) => {
    setState((prev) => ({
      ...prev,
      staff: [{ ...member, id: `st-${Date.now()}`, status: 'active' }, ...prev.staff],
    }))
  }, [])

  const toggleStaffStatus = useCallback((staffId) => {
    setState((prev) => ({
      ...prev,
      staff: prev.staff.map((s) =>
        s.id === staffId ? { ...s, status: s.status === 'active' ? 'inactive' : 'active' } : s
      ),
    }))
  }, [])

  const value = useMemo(
    () => ({
      ...state,
      today: toIsoDate(0),
      resetDemoData,
      getCustomerForUser,
      addCustomer,
      updateCustomer,
      assignOrRenewMembership,
      submitMealRequest,
      cancelMealRequest,
      decideMealRequest,
      getDailyMealSheet,
      assignRiderToDelivery,
      bulkAssignRiderByArea,
      updateDeliveryStatus,
      submitPaymentProof,
      verifyOrRejectPayment,
      recordOfflinePayment,
      submitFeedback,
      submitComplaint,
      updateComplaint,
      updateSettings,
      savePlan,
      markNotificationsRead,
      addStaffMember,
      toggleStaffStatus,
    }),
    [
      state,
      resetDemoData,
      getCustomerForUser,
      addCustomer,
      updateCustomer,
      assignOrRenewMembership,
      submitMealRequest,
      cancelMealRequest,
      decideMealRequest,
      getDailyMealSheet,
      assignRiderToDelivery,
      bulkAssignRiderByArea,
      updateDeliveryStatus,
      submitPaymentProof,
      verifyOrRejectPayment,
      recordOfflinePayment,
      submitFeedback,
      submitComplaint,
      updateComplaint,
      updateSettings,
      savePlan,
      markNotificationsRead,
      addStaffMember,
      toggleStaffStatus,
    ]
  )

  return <ErpContext.Provider value={value}>{children}</ErpContext.Provider>
}
