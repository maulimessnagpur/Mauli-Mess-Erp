import Customer from '../models/Customer.js'
import Membership from '../models/Membership.js'
import MealRequest from '../models/MealRequest.js'

function dateBounds(dateStr) {
  const start = new Date(`${dateStr}T00:00:00.000Z`)
  const end = new Date(`${dateStr}T23:59:59.999Z`)
  return { start, end }
}

/**
 * Generates Lunch & Dinner preparation quantities and customer distribution for a given date.
 */
export async function generateDailyMealSheet(dateStr) {
  const { start, end } = dateBounds(dateStr)

  const [customers, activeMemberships, approvedRequests] = await Promise.all([
    Customer.find({ isActive: true }).populate('userId', 'name mobile').lean(),
    Membership.find({ status: { $in: ['active', 'paused'] }, startDate: { $lte: end }, endDate: { $gte: start } })
      .populate('planId', 'slots')
      .lean(),
    MealRequest.find({
      status: 'approved',
      startDate: { $lte: end },
      $or: [{ endDate: { $gte: start } }, { endDate: null }],
    }).lean(),
  ])

  const membershipByCustomer = new Map(activeMemberships.map((m) => [String(m.customerId), m]))

  const rows = []
  const totals = { lunch: 0, dinner: 0, extra: 0, skipped: 0, paused: 0 }

  for (const c of customers) {
    const cid = String(c._id)
    const membership = membershipByCustomer.get(cid)
    if (!membership) continue

    const custReqs = approvedRequests.filter((r) => String(r.customerId) === cid)
    const isPaused =
      membership.status === 'paused' ||
      custReqs.some((r) => r.requestType === 'pause')

    const skipLunch = custReqs.some(
      (r) => r.requestType === 'skip' && r.days.some((d) => d.slot === 'lunch')
    )
    const skipDinner = custReqs.some(
      (r) => r.requestType === 'skip' && r.days.some((d) => d.slot === 'dinner')
    )
    const extraLunch = custReqs
      .filter((r) => r.requestType === 'extra')
      .reduce((sum, r) => sum + r.days.filter((d) => d.slot === 'lunch').reduce((s, d) => s + (d.quantity || 1), 0), 0)
    const extraDinner = custReqs
      .filter((r) => r.requestType === 'extra')
      .reduce((sum, r) => sum + r.days.filter((d) => d.slot === 'dinner').reduce((s, d) => s + (d.quantity || 1), 0), 0)

    let lunchState = 'none'
    let lunchTotal = 0
    if (isPaused) {
      lunchState = 'paused'
      totals.paused += 1
    } else if (skipLunch) {
      lunchState = 'skipped'
      totals.skipped += 1
    } else {
      const planSlots = Array.isArray(membership.planId?.slots) ? membership.planId.slots : null
      const baseLunch = planSlots ? (planSlots.includes('lunch') ? Math.max(1, c.lunchQty || 1) : 0) : (c.lunchQty || 0)
      if (baseLunch + extraLunch > 0) {
        lunchTotal = baseLunch + extraLunch
        lunchState = extraLunch > 0 ? 'extra' : 'active'
        totals.lunch += lunchTotal
        totals.extra += extraLunch
      }
    }

    let dinnerState = 'none'
    let dinnerTotal = 0
    if (isPaused) {
      dinnerState = 'paused'
    } else if (skipDinner) {
      dinnerState = 'skipped'
      totals.skipped += 1
    } else {
      const planSlots = Array.isArray(membership.planId?.slots) ? membership.planId.slots : null
      const baseDinner = planSlots ? (planSlots.includes('dinner') ? Math.max(1, c.dinnerQty || 1) : 0) : (c.dinnerQty || 0)
      if (baseDinner + extraDinner > 0) {
        dinnerTotal = baseDinner + extraDinner
        dinnerState = extraDinner > 0 ? 'extra' : 'active'
        totals.dinner += dinnerTotal
        totals.extra += extraDinner
      }
    }

    rows.push({
      customerId: cid,
      customerName: c.userId?.name || 'Customer',
      mobile: c.userId?.mobile || '',
      area: c.area,
      lunchState,
      lunchTotal,
      extraLunch,
      dinnerState,
      dinnerTotal,
      extraDinner,
    })
  }

  return { date: dateStr, rows, totals }
}
