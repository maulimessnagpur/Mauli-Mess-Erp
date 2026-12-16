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
import Setting, { bulkSetSettings, buildNormalizedSettingsMap } from '../models/Setting.js'
import { logAction } from '../src/utils/logAction.js'
import { authenticate, asyncHandler } from '../middleware/auth.js'

const router = express.Router()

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

    const settingsMap = buildNormalizedSettingsMap(settingDocs)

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
      const [latestMembership, myPayments, myRequests, myComplaints, myDeliveries] = await Promise.all([
        Membership.findOne({ customerId: myCustomer._id }).populate('planId').sort({ createdAt: -1 }).lean(),
        Payment.find({ customerId: myCustomer._id }).sort({ createdAt: -1 }).lean(),
        MealRequest.find({ customerId: myCustomer._id }).sort({ createdAt: -1 }).lean(),
        Complaint.find({ customerId: myCustomer._id }).sort({ createdAt: -1 }).lean(),
        Delivery.find({ customerId: myCustomer._id }).sort({ date: -1 }).limit(30).lean(),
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
        membershipStatus: (() => {
          if (!latestMembership) return 'registered'
          if (latestMembership.status === 'pending') {
            if (verifiedPaid >= Number(latestMembership.monthlyCharges || 0) && Number(latestMembership.monthlyCharges || 0) > 0) {
              void Membership.updateOne({ _id: latestMembership._id }, { $set: { status: 'active' } }).catch(() => {})
              return 'active'
            }
            return 'pending_payment'
          }
          return latestMembership.status
        })(),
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
        },
      })
    }

    // Staff / Admin / Super Admin bootstrap
    const [custDocs, memDocs, payDocs, reqDocs, delDocs, fbDocs, cmpDocs, staffDocs] = await Promise.all([
      Customer.find().populate('userId', 'clerkId name mobile email status createdAt').sort({ createdAt: -1 }).lean(),
      Membership.find().populate('planId').sort({ createdAt: -1 }).lean(),
      Payment.find().sort({ createdAt: -1 }).lean(),
      MealRequest.find().sort({ createdAt: -1 }).lean(),
      Delivery.find().sort({ date: -1, createdAt: -1 }).limit(200).lean(),
      Feedback.find().sort({ createdAt: -1 }).limit(100).lean(),
      Complaint.find().sort({ createdAt: -1 }).limit(100).lean(),
      User.find({ role: { $ne: 'customer' } }).sort({ createdAt: -1 }).lean(),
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
          membershipStatus: (() => {
            if (!latestMem) return 'registered'
            const cPaid = paidByCustomer.get(String(c._id)) || 0
            if (latestMem.status === 'pending') {
              if (cPaid >= Number(latestMem.monthlyCharges || 0) && Number(latestMem.monthlyCharges || 0) > 0) {
                void Membership.updateOne({ _id: latestMem._id }, { $set: { status: 'active' } }).catch(() => {})
                return 'active'
              }
              return 'pending_payment'
            }
            return latestMem.status
          })(),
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
      },
    })
  })
)

/**
 * POST /api/v1/erp/action
 * Universal persistence bridge for all ERP actions so every change is saved in MongoDB
 */
router.post(
  '/action',
  authenticate,
  asyncHandler(async (req, res) => {
    const { action, payload = {} } = req.body

    switch (action) {
      case 'CREATE_CUSTOMER': {
        const cleanEmail = payload.email ? String(payload.email).trim().toLowerCase() : undefined
        const cleanMobile = payload.mobile ? String(payload.mobile).replace(/\D/g, '') : ''
        if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
          return res.status(400).json({ success: false, message: 'A valid 10-digit Indian mobile number is required.' })
        }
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
        const { user, customer } = await resolveCustomerDoc(req.user, payload.customer || payload.patch)
        const patch = payload.patch || {}
        if (patch.mobile !== undefined) {
          const cleanPatchMobile = String(patch.mobile || '').replace(/\D/g, '')
          if (!/^[6-9]\d{9}$/.test(cleanPatchMobile)) {
            return res.status(400).json({ success: false, message: 'A valid 10-digit Indian mobile number is required.' })
          }
          patch.mobile = cleanPatchMobile
        }
        if (patch.name || patch.email || patch.mobile) {
          await User.findByIdAndUpdate(user._id, {
            ...(patch.name ? { name: patch.name } : {}),
            ...(patch.email ? { email: String(patch.email).trim().toLowerCase() } : {}),
            ...(patch.mobile ? { mobile: String(patch.mobile).trim() } : {}),
          })
        }
        await Customer.findByIdAndUpdate(customer._id, {
          ...(patch.area !== undefined ? { area: patch.area } : {}),
          ...(patch.address !== undefined ? { address: patch.address } : {}),
          ...(patch.deliveryInstructions !== undefined ? { deliveryInstructions: patch.deliveryInstructions } : {}),
          ...(patch.lat !== undefined ? { lat: patch.lat } : {}),
          ...(patch.lng !== undefined ? { lng: patch.lng } : {}),
          ...(patch.spiceLevel !== undefined ? { spicyPreference: patch.spiceLevel } : {}),
          ...(patch.dietaryNotes !== undefined ? { dietaryRestrictions: patch.dietaryNotes ? [patch.dietaryNotes] : [] } : {}),
          ...(patch.status !== undefined ? { isActive: patch.status === 'active' } : {}),
          ...(patch.lunchQty !== undefined ? { lunchQty: Number(patch.lunchQty) } : {}),
          ...(patch.dinnerQty !== undefined ? { dinnerQty: Number(patch.dinnerQty) } : {}),
          ...(patch.creditAmount !== undefined ? { creditAmount: Number(patch.creditAmount) } : {}),
        })
        return res.json({ success: true })
      }

      case 'ASSIGN_MEMBERSHIP': {
        const { customer } = await resolveCustomerDoc(req.user, payload.customer)
        if (req.user.role === 'customer') {
          const activePaidMem = await Membership.findOne({
            customerId: customer._id,
            status: 'active',
          }).sort({ createdAt: -1 })
          if (activePaidMem && Number(activePaidMem.monthlyCharges || 0) > 0) {
            const paidAgg = await Payment.aggregate([
              { $match: { customerId: customer._id, status: 'verified' } },
              { $group: { _id: null, total: { $sum: '$amount' } } },
            ])
            const verifiedTotal = paidAgg[0]?.total || 0
            if (verifiedTotal >= Number(activePaidMem.monthlyCharges || 0)) {
              return res.status(403).json({
                success: false,
                message: 'Start date cannot be changed once payment is completed.',
              })
            }
          }
        }
        const plan = await resolvePlanDoc({ code: payload.planId })
        if (!plan) return res.status(404).json({ success: false, message: 'Plan not found' })

        const start = payload.startDate && /^\d{4}-\d{2}-\d{2}$/.test(payload.startDate)
          ? new Date(`${payload.startDate}T12:00:00.000Z`)
          : new Date()
        const end = new Date(start)
        end.setUTCDate(end.getUTCDate() + (plan.durationDays || 30))
        const finalCharge = Math.max(0, plan.price + Number(payload.adjustment || 0))
        const mappedStatus = payload.status === 'pending_payment' ? 'pending' : payload.status || 'active'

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

        return res.json({ success: true, data: membership })
      }

      case 'SUBMIT_REQUEST': {
        const { customer } = await resolveCustomerDoc(req.user, payload.customer)
        const slotsList = payload.slot === 'both' ? ['lunch', 'dinner'] : [payload.slot || 'lunch']
        const start = new Date(`${payload.startDate}T12:00:00.000Z`)
        const end = new Date(`${payload.endDate || payload.startDate}T12:00:00.000Z`)
        const doc = await MealRequest.create({
          customerId: customer._id,
          requestType: payload.type,
          startDate: start,
          endDate: end,
          days: slotsList.map((s) => ({ date: start, slot: s, quantity: Number(payload.quantity) || 1 })),
          notes: payload.reason || '',
          status: payload.status || 'pending',
          adminNotes: payload.adminNote || '',
        })
        return res.json({ success: true, data: doc })
      }

      case 'DECIDE_REQUEST': {
        const { customer } = await resolveCustomerDoc(req.user, payload.customer)
        const latestReq = await MealRequest.findOne({ customerId: customer._id, status: 'pending' }).sort({ createdAt: -1 })
        if (latestReq) {
          latestReq.status = payload.status
          latestReq.adminNotes = payload.adminNote || ''
          latestReq.processedBy = req.user._id
          latestReq.processedAt = new Date()
          await latestReq.save()
        }
        if (payload.status === 'approved') {
          const activeMem = await Membership.findOne({ customerId: customer._id, status: { $in: ['active', 'pending'] } }).sort({ createdAt: -1 })
          if (payload.type === 'pause' && activeMem) {
            activeMem.status = 'paused'
            await activeMem.save()
          }
          if (payload.type === 'extra' && activeMem) {
            const allSettings = buildNormalizedSettingsMap(await Setting.find().lean())
            const extraRate = Number(allSettings.extraTiffinPrice ?? allSettings.extra_tiffin_price ?? 75)
            const qty = Math.max(1, Number(latestReq?.days?.[0]?.quantity ?? payload.quantity ?? 1))
            const addCharge = extraRate * qty
            activeMem.extraCharges = Number(activeMem.extraCharges || 0) + addCharge
            activeMem.totalAmount = Number(activeMem.totalAmount || 0) + addCharge
            await activeMem.save()
          }
          if (payload.type === 'skip' && activeMem) {
            const sMap = buildNormalizedSettingsMap(await Setting.find().lean())
            const policy = sMap.skipDayPolicy ?? sMap.skip_day_policy ?? 'extend_end_date'
            const threshold = Number(sMap.minSkipDaysForExtension ?? sMap.min_skip_days_for_extension ?? 3)
            const configuredExtendDays = Number(sMap.skipExtensionDays ?? sMap.skip_extension_days ?? 0)
            const extraRate = Number(sMap.extraTiffinPrice ?? sMap.extra_tiffin_price ?? 75)

            if (policy === 'extend_end_date') {
              const spanDays = (sDate, eDate) => {
                const d1 = new Date(sDate)
                const d2 = new Date(eDate || sDate)
                if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime()) || d2 < d1) return 1
                return Math.floor((d2.getTime() - d1.getTime()) / (24 * 60 * 60 * 1000)) + 1
              }
              const currentDays = latestReq ? spanDays(latestReq.startDate, latestReq.endDate) : 1
              const otherApproved = await MealRequest.find({
                customerId: customer._id,
                requestType: 'skip',
                status: 'approved',
                ...(latestReq?._id ? { _id: { $ne: latestReq._id } } : {}),
                ...(activeMem.startDate ? { startDate: { $gte: activeMem.startDate } } : {}),
              }).lean()
              const prevDays = otherApproved.reduce((sum, r) => sum + spanDays(r.startDate, r.endDate), 0)
              const totalDays = prevDays + currentDays

              if (totalDays > threshold) {
                const extendBy =
                  configuredExtendDays > 0
                    ? configuredExtendDays
                    : prevDays <= threshold
                      ? totalDays
                      : currentDays
                activeMem.endDate = new Date(activeMem.endDate.getTime() + extendBy * 24 * 60 * 60 * 1000)
                await activeMem.save()
              }
            } else if (policy === 'create_credit') {
              const spanDays = (sDate, eDate) => {
                const d1 = new Date(sDate)
                const d2 = new Date(eDate || sDate)
                if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime()) || d2 < d1) return 1
                return Math.floor((d2.getTime() - d1.getTime()) / (24 * 60 * 60 * 1000)) + 1
              }
              const currentDays = latestReq ? spanDays(latestReq.startDate, latestReq.endDate) : 1
              await Customer.findByIdAndUpdate(customer._id, {
                $inc: { creditAmount: extraRate * currentDays },
              })
            }
          }
          if (payload.type === 'quantity_change') {
            await Customer.findByIdAndUpdate(customer._id, {
              ...(payload.slot === 'lunch' || payload.slot === 'both' ? { lunchQty: Number(payload.quantity) } : {}),
              ...(payload.slot === 'dinner' || payload.slot === 'both' ? { dinnerQty: Number(payload.quantity) } : {}),
            })
          }
        }
        return res.json({ success: true })
      }

      case 'DELIVERY_UPDATE': {
        const { customer } = await resolveCustomerDoc(req.user, payload.customer)
        await Delivery.findOneAndUpdate(
          {
            date: payload.date || new Date().toISOString().slice(0, 10),
            customerId: customer._id,
            slot: payload.slot || 'lunch',
          },
          {
            $set: {
              area: payload.area || customer.area || 'Dharampeth',
              address: payload.address || customer.address || 'Nagpur',
              instructions: payload.instructions || '',
              quantity: Number(payload.quantity || 1),
              ...(payload.rider ? { riderName: payload.rider } : {}),
              ...(payload.status ? { status: payload.status } : {}),
              ...(payload.note !== undefined ? { note: payload.note } : {}),
              ...(payload.status === 'delivered' ? { deliveredAt: new Date() } : {}),
            },
          },
          { upsert: true, new: true }
        )
        return res.json({ success: true })
      }

      case 'BULK_ASSIGN_RIDER': {
        await Delivery.updateMany(
          { date: payload.date || new Date().toISOString().slice(0, 10), area: payload.area },
          { $set: { riderName: payload.rider } }
        )
        return res.json({ success: true })
      }

      case 'SUBMIT_FEEDBACK': {
        const { customer } = await resolveCustomerDoc(req.user, payload.customer)
        await Feedback.create({
          customerId: customer._id,
          category: payload.category,
          rating: Number(payload.rating || 5),
          comment: payload.comment,
        })
        return res.json({ success: true })
      }

      case 'SUBMIT_COMPLAINT': {
        const { customer } = await resolveCustomerDoc(req.user, payload.customer)
        await Complaint.create({
          customerId: customer._id,
          category: payload.category,
          subject: payload.subject,
          description: payload.description,
        })
        return res.json({ success: true })
      }

      case 'UPDATE_COMPLAINT': {
        const { customer } = await resolveCustomerDoc(req.user, payload.customer)
        await Complaint.findOneAndUpdate(
          { customerId: customer._id, subject: payload.subject },
          {
            status: payload.status,
            adminResponse: payload.adminResponse || '',
            resolvedBy: req.user._id,
          },
          { sort: { createdAt: -1 } }
        )
        return res.json({ success: true })
      }

      case 'UPDATE_SETTINGS': {
        if (!['super_admin', 'admin', 'manager'].includes(req.user.role)) {
          return res.status(403).json({ success: false, message: 'Staff access required to update settings' })
        }
        const OWNER_KEYS = new Set([
          'upiId', 'upiMerchantName', 'upiQrLabel', 'upiQrImageUrl',
          'bankAccountHolder', 'bankName', 'bankAccountNumber', 'bankIfsc', 'bankBranch',
        ])
        const entries = Object.entries(payload.patch || {})
        if (req.user.role !== 'super_admin' && entries.some(([k]) => OWNER_KEYS.has(k))) {
          return res.status(403).json({ success: false, message: 'Only Super Admin (Owner) can update UPI QR or bank details.' })
        }
        const pairs = entries.map(([key, value]) => ({ key, value }))
        if (pairs.length > 0) {
          await bulkSetSettings(pairs)
          const safeChanges = Object.fromEntries(
            entries.filter(([k]) => !['deliveryZones', 'areas', 'bankAccountNumber', 'bankIfsc'].includes(k))
          )
          if (Object.keys(safeChanges).length > 0) {
            await logAction({
              req,
              action: 'UPDATE_SETTINGS',
              entityType: 'Setting',
              details: { updatedKeys: Object.keys(safeChanges), changes: safeChanges },
            })
          }
        }
        return res.json({ success: true })
      }

      case 'SAVE_PLAN': {
        if (!['super_admin', 'admin'].includes(req.user.role)) {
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
        if (!['super_admin', 'admin'].includes(req.user.role)) {
          return res.status(403).json({ success: false, message: 'Only Owner or Admin can delete plans' })
        }
        const code = payload.planId
        if (code) {
          await Plan.findOneAndDelete({ code })
        }
        return res.json({ success: true })
      }

      case 'ADD_STAFF': {
        const m = payload.member || {}
        const cleanEmail = m.email ? String(m.email).trim().toLowerCase() : undefined
        const cleanMobile = m.mobile ? String(m.mobile).replace(/\D/g, '') : ''
        if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
          return res.status(400).json({ success: false, message: 'A valid 10-digit Indian mobile number is required.' })
        }
        await User.create({
          clerkId: `staff_${Date.now()}`,
          name: m.name,
          ...(cleanEmail ? { email: cleanEmail } : {}),
          ...(cleanMobile ? { mobile: cleanMobile } : {}),
          role: m.role || 'delivery',
          locations: [{ area: m.area || 'Dharampeth', address: `${m.area || 'Dharampeth'}, Nagpur`, isDefault: true }],
        })
        return res.json({ success: true })
      }

      case 'TOGGLE_STAFF': {
        const m = payload.member || {}
        if (m.mobile || m.email) {
          const query = m.mobile ? { mobile: m.mobile } : { email: m.email }
          await User.findOneAndUpdate(query, { status: payload.nextStatus })
        }
        return res.json({ success: true })
      }

      case 'CANCEL_REQUEST': {
        const { customer } = await resolveCustomerDoc(req.user, payload.customer)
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
        return res.json({ success: true })
    }
  })
)

export default router
