import express from 'express'
import User from '../models/User.js'
import Customer from '../models/Customer.js'
import Plan from '../models/Plan.js'
import Membership from '../models/Membership.js'
import Payment from '../models/Payment.js'
import MealRequest from '../models/MealRequest.js'
import Delivery from '../models/Delivery.js'
import Feedback from '../models/Feedback.js'
import Complaint from '../models/Complaint.js'
import Notification from '../models/Notification.js'
import Setting, { bulkSetSettings, defaultSettings, getSetting } from '../models/Setting.js'
import { authenticate, asyncHandler } from '../middleware/auth.js'
import { triggerSubscriptionConfirmedNotifications } from '../services/subscriptionNotificationService.js'
import { sendOwnerContactInquiryEmail } from '../utils/emailService.js'

const router = express.Router()

const ROLE_LEVEL = {
  super_admin: 5,
  admin: 4,
  manager: 3,
  delivery: 2,
  customer: 1,
}

const OWNER_ONLY_SETTING_KEYS = new Set([
  'upiId',
  'upi_id',
  'upiMerchantName',
  'upi_merchant_name',
  'upiQrLabel',
  'upi_qr_label',
  'upiQrImageUrl',
  'upi_qr_image',
  'default_vupi_id',
  'default_vupi_qr_id',
  'bankAccountHolder',
  'bank_account_holder',
  'bankName',
  'bank_name',
  'bankAccountNumber',
  'bank_account_number',
  'bankIfsc',
  'bank_ifsc',
  'bankBranch',
  'bank_branch',
])

const isOwnerOnlySettingKey = (key) =>
  OWNER_ONLY_SETTING_KEYS.has(key) ||
  key.startsWith('upi_') ||
  key.startsWith('bank_') ||
  key.startsWith('bank')

const DEFAULT_PLANS = [
  {
    code: 'plan-ld-daily',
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
    code: 'plan-ld-monsat',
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
    code: 'plan-l-daily',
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
    code: 'plan-l-monsat',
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
    code: 'plan-d-daily',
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
    code: 'plan-trial-15',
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

async function ensureDefaultPlans() {
  const count = await Plan.countDocuments()
  if (count === 0) {
    await Plan.insertMany(DEFAULT_PLANS)
  }
}

async function resolveCustomerDoc(reqUser, customerHint = {}) {
  const isStaff = ['super_admin', 'admin', 'manager'].includes(reqUser.role)
  let targetUser = reqUser

  if (isStaff && (customerHint?.email || customerHint?.mobile)) {
    const cleanEmail = customerHint.email ? String(customerHint.email).trim().toLowerCase() : ''
    const cleanMobile = customerHint.mobile ? String(customerHint.mobile).trim() : ''
    const found =
      (cleanEmail && (await User.findOne({ email: cleanEmail }))) ||
      (cleanMobile && (await User.findOne({ mobile: cleanMobile })))
    if (found) targetUser = found
  }

  let customer = await Customer.findOne({ userId: targetUser._id })
  if (!customer) {
    customer = await Customer.create({
      userId: targetUser._id,
      area: customerHint?.area || 'Dharampeth',
      address: customerHint?.address || 'Dharampeth, Nagpur',
    })
  }
  return { user: targetUser, customer }
}

async function resolvePlanDoc(planHint = {}) {
  await ensureDefaultPlans()
  const code = planHint?.code || planHint?.id
  const plan =
    (code && (await Plan.findOne({ code }))) ||
    (planHint?.name && (await Plan.findOne({ name: planHint.name }))) ||
    (await Plan.findOne({ active: true }))
  return plan
}

/**
 * GET /api/v1/erp/bootstrap
 * Loads real MongoDB records for the signed-in user (or full mess datasets for Admin/Super Admin)
 */
router.get(
  '/bootstrap',
  authenticate,
  asyncHandler(async (req, res) => {
    await ensureDefaultPlans()
    const isStaff = ['super_admin', 'admin', 'manager', 'delivery'].includes(req.user.role)

    const [plansDocs, settingDocs] = await Promise.all([
      Plan.find(isStaff ? {} : { active: true }).sort({ sortOrder: 1, price: 1 }).lean(),
      Setting.find().lean(),
    ])

    const settingsMap = { ...defaultSettings }
    for (const s of settingDocs) {
      settingsMap[s.key] = s.value
    }

    const plans = plansDocs.map((p) => ({
      id: p.code || String(p._id),
      dbId: String(p._id),
      name: p.name,
      description: p.description,
      slots: p.slots,
      schedule: p.schedule,
      durationDays: p.durationDays,
      price: p.price,
      badgeText: p.badgeText || 'Most Popular',
      features: Array.isArray(p.features) ? p.features : [],
      sortOrder: Number(p.sortOrder ?? 10),
      popular: Boolean(p.popular),
      active: p.active !== false,
    }))

    if (!isStaff) {
      const myCustomer = await Customer.findOne({ userId: req.user._id }).lean()
      if (!myCustomer) {
        return res.json({ success: true, data: { plans, settings: settingsMap } })
      }
      const [latestMembership, myPayments, myRequests, myComplaints, myDeliveries, myNotifications] = await Promise.all([
        Membership.findOne({ customerId: myCustomer._id }).populate('planId').sort({ createdAt: -1 }).lean(),
        Payment.find({ customerId: myCustomer._id }).sort({ createdAt: -1 }).lean(),
        MealRequest.find({ customerId: myCustomer._id }).sort({ createdAt: -1 }).lean(),
        Complaint.find({ customerId: myCustomer._id }).sort({ createdAt: -1 }).lean(),
        Delivery.find({ customerId: myCustomer._id }).sort({ date: -1 }).limit(30).lean(),
        Notification.find({ targetRole: 'customer', customerId: myCustomer._id }).sort({ createdAt: -1 }).limit(30).lean(),
      ])

      const verifiedPaid = myPayments
        .filter((p) => p.status === 'verified')
        .reduce((sum, p) => sum + Number(p.amount || 0), 0)

      const customerObj = {
        id: `cust-${req.user.clerkId}`,
        dbId: String(myCustomer._id),
        userId: req.user.clerkId,
        name: req.user.name,
        mobile: req.user.mobile || '',
        email: req.user.email || '',
        area: myCustomer.area || 'Dharampeth',
        address: myCustomer.address || '',
        deliveryInstructions: myCustomer.deliveryInstructions || '',
        lat: myCustomer.lat ?? 21.1422,
        lng: myCustomer.lng ?? 79.0626,
        spiceLevel: myCustomer.spicyPreference || 'medium',
        dietaryNotes: Array.isArray(myCustomer.dietaryRestrictions) ? myCustomer.dietaryRestrictions.join(', ') : '',
        status: myCustomer.isActive ? 'active' : 'inactive',
        planId: latestMembership?.planId?.code || null,
        lunchQty: myCustomer.lunchQty ?? 0,
        dinnerQty: myCustomer.dinnerQty ?? 0,
        membershipStatus: latestMembership
          ? latestMembership.status === 'pending'
            ? 'pending_payment'
            : latestMembership.status
          : 'registered',
        startDate: latestMembership?.startDate ? new Date(latestMembership.startDate).toISOString().slice(0, 10) : null,
        endDate: latestMembership?.endDate ? new Date(latestMembership.endDate).toISOString().slice(0, 10) : null,
        creditAmount: myCustomer.creditAmount || 0,
        monthlyCharges: latestMembership?.monthlyCharges || 0,
        paidAmount: verifiedPaid,
        joinedAt: myCustomer.createdAt ? new Date(myCustomer.createdAt).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
      }

      return res.json({
        success: true,
        data: {
          plans,
          settings: settingsMap,
          customers: [customerObj],
          payments: myPayments.map((p) => ({
            id: String(p._id),
            customerId: customerObj.id,
            customerName: customerObj.name,
            amount: p.amount,
            type: p.type,
            utr: p.utr,
            screenshot: p.proofUrl || p.imageUrl || null,
            status: p.status,
            note: p.notes || '',
            createdAt: p.createdAt ? new Date(p.createdAt).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
            verifiedAt: p.verifiedAt ? new Date(p.verifiedAt).toISOString().slice(0, 10) : null,
          })),
          requests: myRequests.map((r) => ({
            id: String(r._id),
            customerId: customerObj.id,
            customerName: customerObj.name,
            area: customerObj.area,
            type: r.requestType,
            slot: r.days?.length > 1 ? 'both' : r.days?.[0]?.slot || 'lunch',
            startDate: new Date(r.startDate).toISOString().slice(0, 10),
            endDate: new Date(r.endDate || r.startDate).toISOString().slice(0, 10),
            quantity: r.days?.[0]?.quantity || 1,
            reason: r.notes || '',
            status: r.status,
            adminNote: r.adminNotes || '',
            createdAt: r.createdAt ? new Date(r.createdAt).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
          })),
          complaints: myComplaints.map((c) => ({
            id: String(c._id),
            customerId: customerObj.id,
            customerName: customerObj.name,
            category: c.category,
            subject: c.subject,
            description: c.description,
            status: c.status,
            adminResponse: c.adminResponse || '',
            createdAt: c.createdAt ? new Date(c.createdAt).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
          })),
          deliveries: myDeliveries.map((d) => ({
            id: String(d._id),
            date: d.date,
            customerId: customerObj.id,
            customerName: customerObj.name,
            mobile: customerObj.mobile,
            area: d.area,
            address: d.address,
            instructions: d.instructions,
            lat: d.lat,
            lng: d.lng,
            slot: d.slot,
            quantity: d.quantity,
            rider: d.riderName || 'Unassigned',
            status: d.status,
            note: d.note || '',
          })),
          notifications: myNotifications.map((n) => ({
            id: String(n._id),
            targetRole: n.targetRole,
            customerId: customerObj.id,
            title: n.title,
            message: n.message,
            read: Boolean(n.read),
            createdAt: n.createdAt ? new Date(n.createdAt).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
          })),
        },
      })
    }

    // Staff / Admin / Super Admin bootstrap
    const [custDocs, memDocs, payDocs, reqDocs, delDocs, fbDocs, cmpDocs, staffDocs, adminNotifDocs] = await Promise.all([
      Customer.find().populate('userId', 'clerkId name mobile email status createdAt').sort({ createdAt: -1 }).lean(),
      Membership.find().populate('planId').sort({ createdAt: -1 }).lean(),
      Payment.find().sort({ createdAt: -1 }).lean(),
      MealRequest.find().sort({ createdAt: -1 }).lean(),
      Delivery.find().sort({ date: -1, createdAt: -1 }).limit(200).lean(),
      Feedback.find().sort({ createdAt: -1 }).limit(100).lean(),
      Complaint.find().sort({ createdAt: -1 }).limit(100).lean(),
      User.find({ role: { $ne: 'customer' } }).sort({ createdAt: -1 }).lean(),
      Notification.find({ targetRole: 'admin' }).sort({ createdAt: -1 }).limit(30).lean(),
    ])

    const memByCustomer = new Map()
    for (const m of memDocs) {
      const k = String(m.customerId)
      if (!memByCustomer.has(k)) memByCustomer.set(k, m)
    }

    const paidByCustomer = new Map()
    for (const p of payDocs) {
      if (p.status !== 'verified') continue
      const k = String(p.customerId)
      paidByCustomer.set(k, (paidByCustomer.get(k) || 0) + Number(p.amount || 0))
    }

    const custIdMap = new Map()
    const customers = custDocs
      .filter((c) => c.userId)
      .map((c) => {
        const u = c.userId
        const frontendId = u.clerkId ? `cust-${u.clerkId}` : String(c._id)
        const latestMem = memByCustomer.get(String(c._id))
        const obj = {
          id: frontendId,
          dbId: String(c._id),
          userId: u.clerkId || String(u._id),
          name: u.name,
          mobile: u.mobile || '',
          email: u.email || '',
          area: c.area || 'Dharampeth',
          address: c.address || '',
          deliveryInstructions: c.deliveryInstructions || '',
          lat: c.lat ?? 21.1422,
          lng: c.lng ?? 79.0626,
          spiceLevel: c.spicyPreference || 'medium',
          dietaryNotes: Array.isArray(c.dietaryRestrictions) ? c.dietaryRestrictions.join(', ') : '',
          status: c.isActive ? 'active' : 'inactive',
          planId: latestMem?.planId?.code || null,
          lunchQty: c.lunchQty ?? 0,
          dinnerQty: c.dinnerQty ?? 0,
          membershipStatus: latestMem
            ? latestMem.status === 'pending'
              ? 'pending_payment'
              : latestMem.status
            : 'registered',
          startDate: latestMem?.startDate ? new Date(latestMem.startDate).toISOString().slice(0, 10) : null,
          endDate: latestMem?.endDate ? new Date(latestMem.endDate).toISOString().slice(0, 10) : null,
          creditAmount: c.creditAmount || 0,
          monthlyCharges: latestMem?.monthlyCharges || 0,
          paidAmount: paidByCustomer.get(String(c._id)) || 0,
          joinedAt: c.createdAt ? new Date(c.createdAt).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
        }
        custIdMap.set(String(c._id), obj)
        return obj
      })

    res.json({
      success: true,
      data: {
        plans,
        settings: settingsMap,
        customers,
        payments: payDocs.map((p) => {
          const cObj = custIdMap.get(String(p.customerId))
          return {
            id: String(p._id),
            customerId: cObj?.id || String(p.customerId),
            customerName: cObj?.name || 'Member',
            amount: p.amount,
            type: p.type,
            utr: p.utr,
            screenshot: p.proofUrl || p.imageUrl || null,
            status: p.status,
            note: p.notes || '',
            createdAt: p.createdAt ? new Date(p.createdAt).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
            verifiedAt: p.verifiedAt ? new Date(p.verifiedAt).toISOString().slice(0, 10) : null,
          }
        }),
        requests: reqDocs.map((r) => {
          const cObj = custIdMap.get(String(r.customerId))
          return {
            id: String(r._id),
            customerId: cObj?.id || String(r.customerId),
            customerName: cObj?.name || 'Member',
            area: cObj?.area || 'Dharampeth',
            type: r.requestType,
            slot: r.days?.length > 1 ? 'both' : r.days?.[0]?.slot || 'lunch',
            startDate: new Date(r.startDate).toISOString().slice(0, 10),
            endDate: new Date(r.endDate || r.startDate).toISOString().slice(0, 10),
            quantity: r.days?.[0]?.quantity || 1,
            reason: r.notes || '',
            status: r.status,
            adminNote: r.adminNotes || '',
            createdAt: r.createdAt ? new Date(r.createdAt).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
          }
        }),
        deliveries: delDocs.map((d) => {
          const cObj = custIdMap.get(String(d.customerId))
          return {
            id: String(d._id),
            date: d.date,
            customerId: cObj?.id || String(d.customerId),
            customerName: cObj?.name || 'Member',
            mobile: cObj?.mobile || '',
            area: d.area,
            address: d.address,
            instructions: d.instructions,
            lat: d.lat,
            lng: d.lng,
            slot: d.slot,
            quantity: d.quantity,
            rider: d.riderName || 'Unassigned',
            status: d.status,
            note: d.note || '',
          }
        }),
        feedback: fbDocs.map((f) => {
          const cObj = custIdMap.get(String(f.customerId))
          return {
            id: String(f._id),
            customerId: cObj?.id || String(f.customerId),
            customerName: cObj?.name || 'Member',
            category: f.category,
            rating: f.rating,
            comment: f.comment,
            createdAt: f.createdAt ? new Date(f.createdAt).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
          }
        }),
        complaints: cmpDocs.map((c) => {
          const cObj = custIdMap.get(String(c.customerId))
          return {
            id: String(c._id),
            customerId: cObj?.id || String(c.customerId),
            customerName: cObj?.name || 'Member',
            category: c.category,
            subject: c.subject,
            description: c.description,
            status: c.status,
            adminResponse: c.adminResponse || '',
            createdAt: c.createdAt ? new Date(c.createdAt).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
          }
        }),
        staff: staffDocs.map((s) => ({
          id: String(s._id),
          name: s.name,
          mobile: s.mobile || '',
          email: s.email || '',
          role: s.role,
          area: s.locations?.[0]?.area || 'Dharampeth',
          status: s.status,
        })),
        notifications: adminNotifDocs.map((n) => ({
          id: String(n._id),
          targetRole: n.targetRole,
          customerId: n.customerId ? (custIdMap.get(String(n.customerId))?.id || String(n.customerId)) : null,
          title: n.title,
          message: n.message,
          read: Boolean(n.read),
          createdAt: n.createdAt ? new Date(n.createdAt).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10),
        })),
      },
    })
  })
)

/**
 * POST /api/v1/erp/contact
 * Public inquiry endpoint from the Contact page
 */
router.post(
  '/contact',
  asyncHandler(async (req, res) => {
    const { name, mobile, area = 'Nagpur', message } = req.body || {}
    if (!name || !mobile || !message) {
      return res.status(400).json({ success: false, message: 'Name, mobile, and message are required' })
    }

    await Notification.create({
      targetRole: 'admin',
      title: `New Contact Inquiry from ${String(name).trim()}`,
      message: `${String(mobile).trim()} (${String(area).trim()}): ${String(message).trim().slice(0, 220)}`,
    }).catch(() => {})

    const emailResult = await sendOwnerContactInquiryEmail({
      name: String(name).trim(),
      mobile: String(mobile).trim(),
      area: String(area).trim(),
      message: String(message).trim(),
    }).catch((err) => ({ sent: false, error: err.message }))

    res.status(201).json({ success: true, email: emailResult })
  })
)

/**
 * POST /api/v1/erp/action
 * Universal persistence bridge for all ERP actions with strict RBAC & ownership checks
 */
router.post(
  '/action',
  authenticate,
  asyncHandler(async (req, res) => {
    const { action, payload = {} } = req.body
    const isStaff = ['super_admin', 'admin', 'manager'].includes(req.user.role)
    const isAdmin = ['super_admin', 'admin'].includes(req.user.role)
    const isOwner = req.user.role === 'super_admin'
    const isRiderOrStaff = ['super_admin', 'admin', 'manager', 'delivery'].includes(req.user.role)

    switch (action) {
      case 'CREATE_CUSTOMER': {
        if (!isStaff) {
          return res.status(403).json({ success: false, message: 'Only staff can create customers' })
        }
        const cleanEmail = payload.email ? String(payload.email).trim().toLowerCase() : undefined
        const cleanMobile = payload.mobile ? String(payload.mobile).trim() : undefined
        let user =
          (cleanMobile && (await User.findOne({ mobile: cleanMobile }))) ||
          (cleanEmail && (await User.findOne({ email: cleanEmail })))

        if (!user) {
          user = await User.create({
            clerkId: `cust_${Date.now()}`,
            name: payload.name || 'Mauli Member',
            ...(cleanEmail ? { email: cleanEmail } : {}),
            ...(cleanMobile ? { mobile: cleanMobile } : {}),
            role: 'customer',
          })
        }

        const plan = await resolvePlanDoc({ code: payload.planId })
        const customer = await Customer.findOneAndUpdate(
          { userId: user._id },
          {
            userId: user._id,
            area: payload.area || 'Dharampeth',
            address: payload.address || `${payload.area || 'Dharampeth'}, Nagpur`,
            deliveryInstructions: payload.deliveryInstructions || '',
            lat: payload.lat ?? 21.1458,
            lng: payload.lng ?? 79.0882,
            spicyPreference: payload.spiceLevel || 'medium',
            dietaryRestrictions: payload.dietaryNotes ? [payload.dietaryNotes] : [],
            lunchQty: plan?.slots?.includes('lunch') ? Number(payload.lunchQty ?? 1) : 0,
            dinnerQty: plan?.slots?.includes('dinner') ? Number(payload.dinnerQty ?? 1) : 0,
            isActive: true,
          },
          { upsert: true, new: true }
        )

        if (plan) {
          const start = new Date()
          const end = new Date(start)
          end.setDate(end.getDate() + (plan.durationDays || 30))
          await Membership.create({
            customerId: customer._id,
            planId: plan._id,
            startDate: start,
            endDate: end,
            renewalDate: end,
            status: 'active',
            monthlyCharges: plan.price,
          })
        }

        return res.json({ success: true })
      }

      case 'UPDATE_CUSTOMER': {
        const { user, customer } = await resolveCustomerDoc(
          req.user,
          isStaff ? payload.customer || payload.patch : {}
        )
        const patch = payload.patch || {}
        if (patch.name || patch.email || patch.mobile) {
          const userPatch = {}
          if (patch.name) userPatch.name = String(patch.name).trim()
          if (patch.email) userPatch.email = String(patch.email).trim().toLowerCase()
          if (patch.mobile) {
            const cleanMob = String(patch.mobile).replace(/^\+91/, '').trim()
            const conflict = await User.findOne({ mobile: cleanMob, _id: { $ne: user._id } }).lean()
            if (!conflict) userPatch.mobile = cleanMob
          }
          if (Object.keys(userPatch).length > 0) {
            await User.findByIdAndUpdate(user._id, userPatch)
          }
        }
        await Customer.findByIdAndUpdate(customer._id, {
          ...(patch.area !== undefined ? { area: patch.area } : {}),
          ...(patch.address !== undefined ? { address: patch.address } : {}),
          ...(patch.deliveryInstructions !== undefined ? { deliveryInstructions: patch.deliveryInstructions } : {}),
          ...(patch.lat !== undefined ? { lat: patch.lat } : {}),
          ...(patch.lng !== undefined ? { lng: patch.lng } : {}),
          ...(patch.spiceLevel !== undefined ? { spicyPreference: patch.spiceLevel } : {}),
          ...(patch.dietaryNotes !== undefined ? { dietaryRestrictions: patch.dietaryNotes ? [patch.dietaryNotes] : [] } : {}),
          ...(isStaff && patch.status !== undefined ? { isActive: patch.status === 'active' } : {}),
          ...(isStaff && patch.lunchQty !== undefined ? { lunchQty: Number(patch.lunchQty) } : {}),
          ...(isStaff && patch.dinnerQty !== undefined ? { dinnerQty: Number(patch.dinnerQty) } : {}),
          ...(isStaff && patch.creditAmount !== undefined ? { creditAmount: Number(patch.creditAmount) } : {}),
        })
        return res.json({ success: true })
      }

      case 'ASSIGN_MEMBERSHIP': {
        const { customer } = await resolveCustomerDoc(req.user, isStaff ? payload.customer : {})
        const plan = await resolvePlanDoc({ code: payload.planId })
        if (!plan) return res.status(404).json({ success: false, message: 'Plan not found' })

        const start = payload.startDate ? new Date(`${payload.startDate}T00:00:00`) : new Date()
        const end = new Date(start)
        end.setDate(end.getDate() + (plan.durationDays || 30))

        const adjustment = isStaff ? Number(payload.adjustment || 0) : 0
        const finalCharge = Math.max(0, plan.price + adjustment)
        const mappedStatus = isStaff
          ? payload.status === 'pending_payment'
            ? 'pending'
            : ['active', 'pending', 'paused', 'cancelled', 'expired'].includes(payload.status)
              ? payload.status
              : 'active'
          : 'pending'

        await Membership.updateMany(
          { customerId: customer._id, status: { $in: ['active', 'pending'] } },
          { $set: { status: 'cancelled', cancelledDate: new Date() } }
        )

        const membership = await Membership.create({
          customerId: customer._id,
          planId: plan._id,
          startDate: start,
          endDate: end,
          renewalDate: end,
          status: mappedStatus,
          monthlyCharges: finalCharge,
          notes: payload.reason || null,
        })

        await Customer.findByIdAndUpdate(customer._id, {
          lunchQty: plan.slots.includes('lunch') ? Math.max(1, customer.lunchQty || 1) : 0,
          dinnerQty: plan.slots.includes('dinner') ? Math.max(1, customer.dinnerQty || 1) : 0,
        })

        if (mappedStatus === 'active') {
          void triggerSubscriptionConfirmedNotifications({
            customerId: customer._id,
            membershipId: membership._id,
            amountPaid: finalCharge,
          })
        } else {
          await Notification.create({
            targetRole: 'customer',
            customerId: customer._id,
            title: 'Plan Selected · Payment Due',
            message: `${plan.name} (₹${finalCharge.toLocaleString('en-IN')}) selected. Complete UPI payment to activate.`,
          }).catch(() => {})
        }

        return res.json({ success: true, data: membership })
      }

      case 'SUBMIT_REQUEST': {
        const { user, customer } = await resolveCustomerDoc(req.user, isStaff ? payload.customer : {})
        if (payload.slot === 'breakfast') {
          return res.status(400).json({ success: false, message: 'Only lunch and dinner slots are available' })
        }
        const slotsList = payload.slot === 'both' ? ['lunch', 'dinner'] : [payload.slot || 'lunch']
        const start = new Date(`${payload.startDate}T00:00:00`)
        const end = new Date(`${payload.endDate || payload.startDate}T00:00:00`)

        const todayStart = new Date()
        todayStart.setUTCHours(0, 0, 0, 0)
        if (!isStaff && start < todayStart) {
          return res.status(400).json({ success: false, message: 'Cannot submit meal requests for past dates' })
        }

        const pauseApproval = await getSetting('pause_approval_required', true)
        const computedStatus =
          payload.type === 'pause' && pauseApproval === false ? 'approved' : 'pending'
        const finalStatus =
          isStaff && ['pending', 'approved', 'rejected', 'modified'].includes(payload.status)
            ? payload.status
            : computedStatus

        const doc = await MealRequest.create({
          customerId: customer._id,
          requestType: payload.type,
          startDate: start,
          endDate: end,
          days: slotsList.map((s) => ({ date: start, slot: s, quantity: Number(payload.quantity) || 1 })),
          notes: payload.reason || '',
          status: finalStatus,
          adminNotes: payload.adminNote || '',
        })

        await Notification.create({
          targetRole: 'admin',
          customerId: customer._id,
          title: `New ${payload.type} request from ${user.name || 'Member'}`,
          message: `${String(payload.slot || 'lunch').toUpperCase()} (${payload.startDate}) in ${customer.area || 'Nagpur'}`,
        }).catch(() => {})

        return res.json({ success: true, data: doc })
      }

      case 'DECIDE_REQUEST': {
        if (!isStaff) {
          return res.status(403).json({ success: false, message: 'Only staff can approve or reject meal requests' })
        }
        const { customer } = await resolveCustomerDoc(req.user, payload.customer)
        let targetReq = null
        if (payload.requestId && /^[a-f\d]{24}$/i.test(String(payload.requestId))) {
          targetReq = await MealRequest.findById(payload.requestId)
        }
        if (!targetReq) {
          targetReq = await MealRequest.findOne({ customerId: customer._id, status: 'pending' }).sort({
            createdAt: -1,
          })
        }
        if (targetReq) {
          targetReq.status = payload.status
          targetReq.adminNotes = payload.adminNote || ''
          targetReq.processedBy = req.user._id
          targetReq.processedAt = new Date()
          await targetReq.save()
        }
        if (payload.status === 'approved') {
          const activeMem = await Membership.findOne({
            customerId: customer._id,
            status: { $in: ['active', 'pending'] },
          }).sort({ createdAt: -1 })
          const reqType = targetReq?.requestType || payload.type
          const reqQty = Number(targetReq?.days?.[0]?.quantity ?? payload.quantity ?? 1)

          if (reqType === 'pause' && activeMem) {
            const now = new Date()
            if (targetReq?.startDate && targetReq?.endDate) {
              if (now >= targetReq.startDate && now <= targetReq.endDate) {
                activeMem.status = 'paused'
                await activeMem.save()
              }
            } else {
              activeMem.status = 'paused'
              await activeMem.save()
            }
          }
          if (reqType === 'skip') {
            const policy = await getSetting('skip_day_policy', 'extend_end_date')
            if (policy === 'extend_end_date' && activeMem) {
              activeMem.endDate = new Date(activeMem.endDate.getTime() + 24 * 60 * 60 * 1000)
              await activeMem.save()
            } else if (policy === 'create_credit') {
              const extraPrice = Number(await getSetting('extra_tiffin_price', 75))
              await Customer.findByIdAndUpdate(customer._id, { $inc: { creditAmount: extraPrice } })
            }
          }
          if (reqType === 'extra' && activeMem) {
            const extraPrice = Number(await getSetting('extra_tiffin_price', 75))
            activeMem.monthlyCharges = Number(activeMem.monthlyCharges || 0) + reqQty * extraPrice
            await activeMem.save()
          }
          if (reqType === 'quantity_change') {
            await Customer.findByIdAndUpdate(customer._id, {
              ...(payload.slot === 'lunch' || payload.slot === 'both' ? { lunchQty: reqQty } : {}),
              ...(payload.slot === 'dinner' || payload.slot === 'both' ? { dinnerQty: reqQty } : {}),
            })
          }
        }

        await Notification.create({
          targetRole: 'customer',
          customerId: customer._id,
          title: `Meal request ${payload.status}`,
          message: `${String(payload.type || 'meal').toUpperCase()} request was ${payload.status}${payload.adminNote ? `: ${payload.adminNote}` : '.'}`,
        }).catch(() => {})

        return res.json({ success: true })
      }

      case 'DELIVERY_UPDATE': {
        if (!isRiderOrStaff) {
          return res.status(403).json({ success: false, message: 'Only delivery staff or admins can update deliveries' })
        }
        const { customer } = await resolveCustomerDoc(req.user, payload.customer)
        const delFilter = {
          date: payload.date || new Date().toISOString().slice(0, 10),
          customerId: customer._id,
          slot: payload.slot || 'lunch',
        }

        if (req.user.role === 'delivery') {
          const existingDel = await Delivery.findOne(delFilter)
          if (!existingDel) {
            return res.status(404).json({ success: false, message: 'Delivery record not found' })
          }
          const assignedById = existingDel.assignedTo && String(existingDel.assignedTo) === String(req.user._id)
          const assignedByName =
            existingDel.riderName &&
            req.user.name &&
            existingDel.riderName.toLowerCase().trim() === req.user.name.toLowerCase().trim()
          if (!assignedById && !assignedByName) {
            return res.status(403).json({ success: false, message: 'Cannot update another rider delivery' })
          }
          if (payload.status) existingDel.status = payload.status
          if (payload.note !== undefined) existingDel.note = payload.note
          if (payload.status === 'delivered') existingDel.deliveredAt = new Date()
          await existingDel.save()
        } else {
          let assignedTo = undefined
          if (payload.rider) {
            const riderUser = await User.findOne({ name: payload.rider, role: 'delivery' }).select('_id').lean()
            if (riderUser) assignedTo = riderUser._id
          }
          await Delivery.findOneAndUpdate(
            delFilter,
            {
              $set: {
                area: payload.area || customer.area || 'Dharampeth',
                address: payload.address || customer.address || 'Nagpur',
                instructions: payload.instructions || '',
                quantity: Number(payload.quantity || 1),
                ...(payload.rider ? { riderName: payload.rider } : {}),
                ...(assignedTo ? { assignedTo } : {}),
                ...(payload.status ? { status: payload.status } : {}),
                ...(payload.note !== undefined ? { note: payload.note } : {}),
                ...(payload.status === 'delivered' ? { deliveredAt: new Date() } : {}),
              },
            },
            { upsert: true, new: true }
          )
        }

        if (payload.status) {
          await Notification.create({
            targetRole: 'customer',
            customerId: customer._id,
            title: `Delivery ${String(payload.status).replace(/_/g, ' ')}`,
            message: `Your ${payload.slot || 'lunch'} tiffin in ${customer.area || 'Nagpur'} is marked ${String(payload.status).replace(/_/g, ' ')}.`,
          }).catch(() => {})
        }

        return res.json({ success: true })
      }

      case 'BULK_ASSIGN_RIDER': {
        if (!isStaff) {
          return res.status(403).json({ success: false, message: 'Only staff can assign riders' })
        }
        const riderUser = payload.rider
          ? await User.findOne({ name: payload.rider, role: 'delivery' }).select('_id').lean()
          : null
        await Delivery.updateMany(
          { date: payload.date || new Date().toISOString().slice(0, 10), area: payload.area },
          { $set: { riderName: payload.rider, ...(riderUser ? { assignedTo: riderUser._id } : {}) } }
        )
        return res.json({ success: true })
      }

      case 'SUBMIT_FEEDBACK': {
        const { customer } = await resolveCustomerDoc(req.user, isStaff ? payload.customer : {})
        await Feedback.create({
          customerId: customer._id,
          category: payload.category,
          rating: Number(payload.rating || 5),
          comment: payload.comment,
        })
        return res.json({ success: true })
      }

      case 'SUBMIT_COMPLAINT': {
        const { user, customer } = await resolveCustomerDoc(req.user, isStaff ? payload.customer : {})
        const doc = await Complaint.create({
          customerId: customer._id,
          category: payload.category,
          subject: payload.subject,
          description: payload.description,
        })
        await Notification.create({
          targetRole: 'admin',
          customerId: customer._id,
          title: `New Complaint: ${payload.subject}`,
          message: `${user.name || 'Member'} (${customer.area || 'Nagpur'}) raised a ${payload.category} ticket.`,
        }).catch(() => {})
        return res.json({ success: true, data: doc })
      }

      case 'UPDATE_COMPLAINT': {
        if (!isStaff) {
          return res.status(403).json({ success: false, message: 'Only staff can update complaints' })
        }
        const { customer } = await resolveCustomerDoc(req.user, payload.customer)
        const updateData = {
          status: payload.status,
          adminResponse: payload.adminResponse || '',
          resolvedBy: req.user._id,
        }
        if (payload.complaintId && /^[a-f\d]{24}$/i.test(String(payload.complaintId))) {
          await Complaint.findByIdAndUpdate(payload.complaintId, updateData)
        } else {
          await Complaint.findOneAndUpdate(
            { customerId: customer._id, subject: payload.subject },
            updateData,
            { sort: { createdAt: -1 } }
          )
        }
        await Notification.create({
          targetRole: 'customer',
          customerId: customer._id,
          title: `Complaint ${String(payload.status || '').replace(/_/g, ' ')}`,
          message: payload.adminResponse || `Ticket "${payload.subject}" updated to ${payload.status}.`,
        }).catch(() => {})
        return res.json({ success: true })
      }

      case 'UPDATE_SETTINGS': {
        if (!isAdmin) {
          return res.status(403).json({ success: false, message: 'Only Owner or Admin can update settings' })
        }
        const pairs = Object.entries(payload.patch || {}).map(([key, value]) => ({ key, value }))
        const touchesOwnerFields = pairs.some(({ key }) => isOwnerOnlySettingKey(key))
        if (touchesOwnerFields && !isOwner) {
          return res.status(403).json({
            success: false,
            message: 'Only Super Admin (Owner) can update UPI QR or bank details.',
          })
        }
        if (pairs.length > 0) await bulkSetSettings(pairs)
        return res.json({ success: true })
      }

      case 'SAVE_PLAN': {
        if (!isAdmin) {
          return res.status(403).json({ success: false, message: 'Only Owner or Admin can modify plans' })
        }
        const p = payload.plan || {}
        const code = p.id || p.code || `plan-${Date.now()}`
        const features = Array.isArray(p.features)
          ? p.features.map((f) => String(f).trim()).filter(Boolean)
          : []
        await Plan.findOneAndUpdate(
          { code },
          {
            code,
            name: p.name,
            description: p.description || '',
            slots: Array.isArray(p.slots) && p.slots.length > 0 ? p.slots : ['lunch', 'dinner'],
            schedule: p.schedule || 'daily',
            durationDays: Number(p.durationDays || 30),
            price: Number(p.price || 0),
            badgeText: String(p.badgeText || 'Most Popular').trim(),
            features,
            sortOrder: Number(p.sortOrder ?? 10),
            popular: Boolean(p.popular),
            active: p.active !== false,
          },
          { upsert: true, new: true }
        )
        return res.json({ success: true })
      }

      case 'DELETE_PLAN': {
        if (!isAdmin) {
          return res.status(403).json({ success: false, message: 'Only Owner or Admin can delete plans' })
        }
        const code = payload.planId
        if (code) {
          await Plan.findOneAndDelete({ code })
        }
        return res.json({ success: true })
      }

      case 'ADD_STAFF': {
        if (!isAdmin) {
          return res.status(403).json({ success: false, message: 'Only Owner or Admin can add staff' })
        }
        const m = payload.member || {}
        const targetRole = m.role || 'delivery'
        if (!ROLE_LEVEL[targetRole] || ROLE_LEVEL[targetRole] >= (ROLE_LEVEL[req.user.role] || 0)) {
          return res.status(403).json({
            success: false,
            message: 'Cannot add staff at or above your privilege level',
          })
        }
        const cleanEmail = m.email ? String(m.email).trim().toLowerCase() : undefined
        const cleanMobile = m.mobile ? String(m.mobile).trim() : undefined
        await User.create({
          clerkId: `staff_${Date.now()}`,
          name: m.name,
          ...(cleanEmail ? { email: cleanEmail } : {}),
          ...(cleanMobile ? { mobile: cleanMobile } : {}),
          role: targetRole,
          locations: [{ area: m.area || 'Dharampeth', address: `${m.area || 'Dharampeth'}, Nagpur`, isDefault: true }],
        })
        return res.json({ success: true })
      }

      case 'TOGGLE_STAFF': {
        if (!isAdmin) {
          return res.status(403).json({ success: false, message: 'Only Owner or Admin can update staff status' })
        }
        const m = payload.member || {}
        if (m.mobile || m.email) {
          const query = m.mobile ? { mobile: m.mobile } : { email: m.email }
          const targetUser = await User.findOne(query)
          if (targetUser && (ROLE_LEVEL[targetUser.role] || 0) >= (ROLE_LEVEL[req.user.role] || 0)) {
            return res.status(403).json({
              success: false,
              message: 'Cannot modify a user at or above your privilege level',
            })
          }
          if (targetUser && ['active', 'inactive', 'suspended'].includes(payload.nextStatus)) {
            targetUser.status = payload.nextStatus
            await targetUser.save()
          }
        }
        return res.json({ success: true })
      }

      case 'CANCEL_REQUEST': {
        const { customer } = await resolveCustomerDoc(req.user, isStaff ? payload.customer : {})
        if (payload.requestId && /^[a-f\d]{24}$/i.test(String(payload.requestId))) {
          await MealRequest.findOneAndDelete({
            _id: payload.requestId,
            customerId: customer._id,
            status: 'pending',
          })
        } else {
          const latestPending = await MealRequest.findOne({
            customerId: customer._id,
            status: 'pending',
          }).sort({ createdAt: -1 })
          if (latestPending) await MealRequest.findByIdAndDelete(latestPending._id)
        }
        return res.json({ success: true })
      }

      default:
        return res.status(400).json({ success: false, message: `Unknown ERP action: ${action}` })
    }
  })
)

export default router
