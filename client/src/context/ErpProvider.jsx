import { useCallback, useEffect, useMemo, useState } from 'react'
import { ErpContext } from './erpContext'
import { erpApi } from '../api/erp.api'
import { NAGPUR_ZONES, evaluateDeliveryAvailability, hasValidDeliveryAddress } from '../data/nagpurZones'
import useAuth from '../hooks/useAuth'
import useToast from '../hooks/useToast'

const STORAGE_KEY = 'mauli_mess_nagpur_erp_v2'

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

const DEFAULT_DELIVERY_ZONES = NAGPUR_ZONES.map((z) => ({
  ...z,
  available: z.available !== false,
}))

function parseWindowStartMinutes(windowStr, fallbackMinutes) {
  if (!windowStr || typeof windowStr !== 'string') return fallbackMinutes
  const firstPart = windowStr.split(/[–-]/)[0]?.trim() || ''
  const match = firstPart.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i)
  if (!match) return fallbackMinutes
  let hours = Number(match[1])
  const mins = Number(match[2])
  const meridiem = (match[3] || '').toUpperCase()
  if (meridiem === 'PM' && hours !== 12) hours += 12
  if (meridiem === 'AM' && hours === 12) hours = 0
  return hours * 60 + mins
}

function normalizeRemoteSettings(raw = {}, fallback = INITIAL_SETTINGS) {
  const merged = { ...fallback, ...(raw || {}) }
  return {
    ...merged,
    extraTiffinPrice: Number(raw?.extraTiffinPrice ?? raw?.extra_tiffin_price ?? merged.extraTiffinPrice ?? 75),
    extraTiffinCutoffMinutes: Number(
      raw?.extraTiffinCutoffMinutes ?? raw?.extra_tiffin_cutoff_minutes ?? merged.extraTiffinCutoffMinutes ?? 120
    ),
    skipDayPolicy: raw?.skipDayPolicy ?? raw?.skip_day_policy ?? merged.skipDayPolicy ?? 'extend_end_date',
    minSkipDaysForExtension: Number(
      raw?.minSkipDaysForExtension ?? raw?.min_skip_days_for_extension ?? merged.minSkipDaysForExtension ?? 3
    ),
    skipExtensionDays: Number(
      raw?.skipExtensionDays ?? raw?.skip_extension_days ?? merged.skipExtensionDays ?? 0
    ),
    pauseApprovalRequired: Boolean(
      raw?.pauseApprovalRequired ?? raw?.pause_approval_required ?? merged.pauseApprovalRequired ?? true
    ),
    screenshotRequired: Boolean(
      raw?.screenshotRequired ?? raw?.screenshot_required ?? merged.screenshotRequired ?? false
    ),
    lunchWindow: raw?.lunchWindow || merged.lunchWindow || '12:30 PM – 2:30 PM',
    dinnerWindow: raw?.dinnerWindow || merged.dinnerWindow || '8:00 PM – 10:00 PM',
  }
}

function normalizeDeliveryZones(rawZones) {
  let list = rawZones
  if (typeof list === 'string') {
    try {
      list = JSON.parse(list)
    } catch {
      list = null
    }
  }
  if (!Array.isArray(list) || list.length === 0) {
    return DEFAULT_DELIVERY_ZONES
  }
  return list
    .map((item, idx) => {
      if (typeof item === 'string') {
        const matched = DEFAULT_DELIVERY_ZONES.find(
          (z) => z.name.toLowerCase() === item.trim().toLowerCase()
        )
        return (
          matched || {
            id: `zone-${idx}-${item.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
            name: item.trim(),
            hub: 'Nagpur',
            pincode: '440010',
            lat: 21.1458,
            lng: 79.0882,
            etaLunch: '12:45 PM',
            etaDinner: '8:15 PM',
            rider: 'Assigned Rider',
            available: true,
          }
        )
      }
      return {
        id: item.id || `zone-${idx}-${String(item.name || 'area').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        name: String(item.name || '').trim(),
        hub: String(item.hub || 'Nagpur').trim(),
        pincode: String(item.pincode || '440010').trim(),
        lat: Number(item.lat ?? 21.1458),
        lng: Number(item.lng ?? 79.0882),
        etaLunch: String(item.etaLunch || '12:45 PM').trim(),
        etaDinner: String(item.etaDinner || '8:15 PM').trim(),
        rider: String(item.rider || 'Assigned Rider').trim(),
        available: item.available !== false,
      }
    })
    .filter((z) => z.name)
}

const INITIAL_SETTINGS = {
  messName: 'Mauli Mess, Nagpur',
  kitchenHubLabel: 'Dharampeth, Nagpur',
  kitchenAddress: 'Khare Town, Near Shankar Nagar Square, Dharampeth, Nagpur, Maharashtra 440010',
  kitchenLat: 21.1458,
  kitchenLng: 79.0882,
  deliveryZones: DEFAULT_DELIVERY_ZONES,
  upiId: '',
  upiMerchantName: 'Mauli Mess Nagpur',
  upiQrLabel: 'Official Mauli Mess UPI QR',
  upiQrImageUrl: null,
  bankAccountHolder: 'Mauli Mess Nagpur',
  bankName: '',
  bankAccountNumber: '',
  bankIfsc: '',
  bankBranch: 'Dharampeth, Nagpur',
  extraTiffinPrice: 75,
  skipDayPolicy: 'extend_end_date', // extend_end_date | create_credit | no_change
  minSkipDaysForExtension: 3,
  skipExtensionDays: 0, // 0 = auto extend by exact eligible skipped days
  pauseApprovalRequired: true,
  extraTiffinCutoffMinutes: 120,
  screenshotRequired: false,
  lunchWindow: '12:30 PM – 2:30 PM',
  dinnerWindow: '8:00 PM – 10:00 PM',
  supportPhone: '',
  whatsappNumber: '',
}

function buildInitialData() {
  return {
    plans: INITIAL_PLANS,
    settings: INITIAL_SETTINGS,
    settingLogs: [],
    settingsLastUpdatedAt: null,
    customers: [],
    requests: [],
    deliveries: [],
    payments: [],
    feedback: [],
    complaints: [],
    notifications: [],
    staff: [],
  }
}

const MOJIBAKE_MAP = [
  ['â€“', '–'],
  ['â€”', '—'],
  ['â€œ', '“'],
  ['â€', '”'],
  ['â€™', '’'],
  ['â€˜', '‘'],
  ['â‚¹', '₹'],
  ['Â·', '·'],
  ['â†’', '→'],
  ['â†', '←'],
  ['âœ•', '✕'],
  ['â˜…', '★'],
]

function sanitizeValue(val) {
  if (typeof val === 'string') {
    let out = val
    for (const [bad, good] of MOJIBAKE_MAP) {
      if (out.includes(bad)) out = out.split(bad).join(good)
    }
    return out
  }
  if (Array.isArray(val)) return val.map(sanitizeValue)
  if (val && typeof val === 'object') {
    const cleaned = {}
    for (const [k, v] of Object.entries(val)) {
      cleaned[k] = sanitizeValue(v)
    }
    return cleaned
  }
  return val
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && Array.isArray(parsed.customers) && Array.isArray(parsed.plans)) {
        return sanitizeValue(parsed)
      }
    }
  } catch {
    // ignore storage parse failure
  }
  return buildInitialData()
}

export default function ErpProvider({ children }) {
  const { isLoggedIn, user, loading: authLoading } = useAuth()
  const { error: toastError, success: toastSuccess } = useToast()
  const [state, setState] = useState(loadState)
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  )
  const [serverStatus, setServerStatus] = useState('ok') // ok | down
  const [authSyncError, setAuthSyncError] = useState('')
  const [syncError, setSyncError] = useState('')
  const [isBootstrapping, setIsBootstrapping] = useState(false)
  const [hasBootstrapped, setHasBootstrapped] = useState(false)
  const [syncTrigger, setSyncTrigger] = useState(0)

  const retrySync = useCallback(() => {
    setSyncTrigger((n) => n + 1)
  }, [])

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true)
      setSyncTrigger((n) => n + 1)
    }
    const handleOffline = () => {
      setIsOnline(false)
      setSyncError('No internet connection. Please check your Wi-Fi or mobile data.')
    }
    const handleNetworkErr = (e) => {
      if (e.detail?.isOffline) {
        setIsOnline(false)
      } else {
        setServerStatus('down')
      }
      if (e.detail?.message) setSyncError(e.detail.message)
    }
    const handleNetworkOk = () => {
      setIsOnline(true)
      setServerStatus('ok')
      setSyncError('')
    }

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    window.addEventListener('mauli:network-error', handleNetworkErr)
    window.addEventListener('mauli:network-ok', handleNetworkOk)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      window.removeEventListener('mauli:network-error', handleNetworkErr)
      window.removeEventListener('mauli:network-ok', handleNetworkOk)
    }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // ignore storage quota errors
    }
  }, [state])

  useEffect(() => {
    let cancelled = false
    Promise.all([
      erpApi.getSettings().catch(() => null),
      erpApi.getSettingLogs().catch(() => null),
    ]).then(([remoteSettings, logsPayload]) => {
      if (cancelled) return
      setState((prev) => ({
        ...prev,
        ...(remoteSettings
          ? {
              settings: {
                ...normalizeRemoteSettings(remoteSettings, prev.settings),
                deliveryZones: normalizeDeliveryZones(
                  remoteSettings.deliveryZones ?? prev.settings.deliveryZones
                ),
              },
            }
          : {}),
        ...(logsPayload
          ? {
              settingLogs: Array.isArray(logsPayload.logs) ? logsPayload.logs : prev.settingLogs || [],
              settingsLastUpdatedAt: logsPayload.lastUpdatedAt || prev.settingsLastUpdatedAt || null,
            }
          : {}),
      }))
    })
    return () => {
      cancelled = true
    }
  }, [])

  // Hydrate ERP state from MongoDB whenever user logs in or retries connection
  useEffect(() => {
    if (authLoading) return
    if (!isLoggedIn || !user) {
      setIsBootstrapping(false)
      setHasBootstrapped(false)
      return
    }
    let cancelled = false

    const hydrateFromMongo = async () => {
      setIsBootstrapping(true)
      try {
        const remote = await erpApi.bootstrapErp()
        if (cancelled || !remote) return
        setServerStatus('ok')
        setAuthSyncError('')
        setSyncError('')
        setState((prev) => {
          const mergedCustomers = Array.isArray(remote.customers) && remote.customers.length > 0
            ? [
                ...remote.customers,
                ...prev.customers.filter(
                  (localC) =>
                    !remote.customers.some(
                      (rc) =>
                        rc.id === localC.id ||
                        (rc.email && localC.email && rc.email.toLowerCase() === localC.email.toLowerCase())
                    )
                ),
              ]
            : prev.customers

          return {
            ...prev,
            ...(Array.isArray(remote.plans) && remote.plans.length > 0 ? { plans: remote.plans } : {}),
            ...(remote.settings ? { settings: { ...normalizeRemoteSettings(remote.settings, prev.settings), deliveryZones: normalizeDeliveryZones(remote.settings.deliveryZones ?? prev.settings.deliveryZones) } } : {}),
            customers: mergedCustomers,
            ...(Array.isArray(remote.payments) && remote.payments.length > 0 ? { payments: remote.payments } : {}),
            ...(Array.isArray(remote.requests) && remote.requests.length > 0 ? { requests: remote.requests } : {}),
            ...(Array.isArray(remote.deliveries) && remote.deliveries.length > 0 ? { deliveries: remote.deliveries } : {}),
            ...(Array.isArray(remote.feedback) && remote.feedback.length > 0 ? { feedback: remote.feedback } : {}),
            ...(Array.isArray(remote.complaints) && remote.complaints.length > 0 ? { complaints: remote.complaints } : {}),
            ...(Array.isArray(remote.staff) && remote.staff.length > 0 ? { staff: remote.staff } : {}),
          }
        })
        if (syncTrigger > 0) {
          toastSuccess('Reconnected to Mauli Mess server.')
        }
      } catch (err) {
        if (cancelled) return
        const msg =
          err?.userMessage ||
          'Unable to reach Mauli Mess server. Check your internet connection.'
        if (err?.isOffline) {
          setSyncError(msg)
          setIsOnline(false)
        } else if (err?.isAuthError || err?.response?.status === 401) {
          setServerStatus('ok')
          setAuthSyncError(msg)
        } else {
          setSyncError(msg)
          setServerStatus('down')
        }
      } finally {
        if (!cancelled) {
          setIsBootstrapping(false)
          setHasBootstrapped(true)
        }
      }
    }

    hydrateFromMongo()
    return () => {
      cancelled = true
    }
  }, [authLoading, isLoggedIn, user, syncTrigger, toastSuccess])

  const buildNewCustomerRecord = useCallback((user) => {
    const today = toIsoDate(0)
    return {
      id: `cust-${user.id}`,
      userId: user.id,
      name: user.name || 'New Member',
      mobile: user.mobile || '',
      email: user.email || '',
      area: 'Dharampeth',
      address: '',
      deliveryInstructions: '',
      lat: 21.1422,
      lng: 79.0626,
      spiceLevel: 'medium',
      dietaryNotes: '',
      status: 'active',
      planId: null,
      lunchQty: 0,
      dinnerQty: 0,
      membershipStatus: 'registered',
      startDate: null,
      endDate: null,
      creditAmount: 0,
      monthlyCharges: 0,
      paidAmount: 0,
      joinedAt: today,
    }
  }, [])

  const getCustomerForUser = useCallback(
    (user) => {
      if (!user) return null
      const existing = state.customers.find(
        (c) =>
          c.userId === user.id ||
          (user.mobile && c.mobile === user.mobile) ||
          (user.email && c.email && c.email.toLowerCase() === user.email.toLowerCase())
      )
      return existing || buildNewCustomerRecord(user)
    },
    [state.customers, buildNewCustomerRecord]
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
    void erpApi.dispatchErpAction('CREATE_CUSTOMER', newCustomer).catch((err) => { if (err?.userMessage) toastError(err.userMessage) })
    return newCustomer
  }, [state.plans])

  const updateCustomer = useCallback((customerId, patch) => {
    const existing = state.customers.find((c) => c.id === customerId)
    void erpApi.dispatchErpAction('UPDATE_CUSTOMER', { customer: existing || patch, patch }).catch((err) => { if (err?.userMessage) toastError(err.userMessage) })
    setState((prev) => {
      const exists = prev.customers.some((c) => c.id === customerId)
      if (exists) {
        return {
          ...prev,
          customers: prev.customers.map((c) => (c.id === customerId ? { ...c, ...patch } : c)),
        }
      }
      const created = {
        id: customerId,
        userId: String(customerId).replace(/^cust-/, ''),
        name: patch.name || 'New Member',
        mobile: patch.mobile || '',
        email: patch.email || '',
        area: patch.area || 'Dharampeth',
        address: patch.address || '',
        deliveryInstructions: patch.deliveryInstructions || '',
        lat: patch.lat ?? 21.1422,
        lng: patch.lng ?? 79.0626,
        spiceLevel: patch.spiceLevel || 'medium',
        dietaryNotes: patch.dietaryNotes || '',
        status: 'active',
        planId: null,
        lunchQty: 0,
        dinnerQty: 0,
        membershipStatus: 'registered',
        startDate: null,
        endDate: null,
        creditAmount: 0,
        monthlyCharges: 0,
        paidAmount: 0,
        joinedAt: toIsoDate(0),
        ...patch,
      }
      return {
        ...prev,
        customers: [created, ...prev.customers],
      }
    })
  }, [state.customers])

  const assignOrRenewMembership = useCallback((customerId, { planId, startDate, adjustment = 0, reason = '', customerMeta = null, status = 'active' }) => {
    const existingCust = state.customers.find((c) => c.id === customerId) || customerMeta
    if (
      user?.role === 'customer' &&
      existingCust &&
      (existingCust.membershipStatus === 'active' ||
        ((existingCust.monthlyCharges || 0) > 0 &&
          (existingCust.paidAmount || 0) >= (existingCust.monthlyCharges || 0)))
    ) {
      toastError('Start date cannot be changed once payment is completed.')
      return
    }
    void erpApi
      .dispatchErpAction('ASSIGN_MEMBERSHIP', {
        customer: existingCust,
        planId,
        startDate: startDate || toIsoDate(0),
        adjustment,
        reason,
        status,
      })
      .catch((err) => { if (err?.userMessage) toastError(err.userMessage) })
    setState((prev) => {
      const plan = prev.plans.find((p) => p.id === planId)
      if (!plan) return prev
      const start = startDate || toIsoDate(0)
      const end = addDays(start, plan.durationDays)
      const finalCharge = Math.max(0, plan.price + Number(adjustment || 0))
      const exists = prev.customers.some((c) => c.id === customerId)

      const applyPlan = (c) => ({
        ...c,
        planId: plan.id,
        lunchQty: plan.slots.includes('lunch') ? Math.max(1, c.lunchQty || 1) : 0,
        dinnerQty: plan.slots.includes('dinner') ? Math.max(1, c.dinnerQty || 1) : 0,
        membershipStatus: status,
        startDate: start,
        endDate: end,
        monthlyCharges: finalCharge,
      })

      const nextCustomers = exists
        ? prev.customers.map((c) => (c.id === customerId ? applyPlan(c) : c))
        : [
            applyPlan({
              id: customerId,
              userId: customerMeta?.id || String(customerId).replace(/^cust-/, ''),
              name: customerMeta?.name || 'New Member',
              mobile: customerMeta?.mobile || '',
              email: customerMeta?.email || '',
              area: 'Dharampeth',
              address: '',
              deliveryInstructions: '',
              lat: 21.1422,
              lng: 79.0626,
              spiceLevel: 'medium',
              dietaryNotes: '',
              status: 'active',
              creditAmount: 0,
              paidAmount: 0,
              joinedAt: toIsoDate(0),
            }),
            ...prev.customers,
          ]

      return {
        ...prev,
        customers: nextCustomers,
        notifications: [
          {
            id: `not-${Date.now()}`,
            targetRole: 'customer',
            customerId,
            title: status === 'pending_payment' ? 'Plan Selected · Payment Due' : 'Membership Updated',
            message:
              status === 'pending_payment'
                ? `${plan.name} (₹${finalCharge.toLocaleString('en-IN')}) selected. Complete UPI payment to activate.`
                : `${plan.name} active from ${start} to ${end}${reason ? ` (${reason})` : ''}.`,
            read: false,
            createdAt: toIsoDate(0),
          },
          ...prev.notifications,
        ],
      }
    })
  }, [state.customers])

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

      const cutoffMins = Math.max(0, Number(state.settings.extraTiffinCutoffMinutes ?? 120))
      if (startDate === today && cutoffMins > 0) {
        const now = new Date()
        const nowMins = now.getHours() * 60 + now.getMinutes()
        const lunchStartMins = parseWindowStartMinutes(state.settings.lunchWindow, 12 * 60 + 30)
        const dinnerStartMins = parseWindowStartMinutes(state.settings.dinnerWindow, 20 * 60)

        if ((slot === 'lunch' || slot === 'both') && nowMins > lunchStartMins - cutoffMins) {
          throw new Error(
            `Lunch requests must be submitted at least ${cutoffMins} minutes before ${state.settings.lunchWindow || '12:30 PM'}.`
          )
        }
        if (slot === 'dinner' && nowMins > dinnerStartMins - cutoffMins) {
          throw new Error(
            `Dinner requests must be submitted at least ${cutoffMins} minutes before ${state.settings.dinnerWindow || '8:00 PM'}.`
          )
        }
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

      void erpApi
        .dispatchErpAction('SUBMIT_REQUEST', {
          ...newReq,
          customer,
        })
        .catch((err) => { if (err?.userMessage) toastError(err.userMessage) })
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
    const targetReq = state.requests.find((r) => r.id === requestId)
    const targetCust = targetReq ? state.customers.find((c) => c.id === targetReq.customerId) : null
    void erpApi
      .dispatchErpAction('CANCEL_REQUEST', {
        requestId,
        customer: targetCust,
      })
      .catch((err) => { if (err?.userMessage) toastError(err.userMessage) })
    setState((prev) => ({
      ...prev,
      requests: prev.requests.filter((r) => !(r.id === requestId && r.status === 'pending')),
    }))
  }, [state.requests, state.customers])

  const decideMealRequest = useCallback((requestId, status, adminNote = '') => {
    const targetReq = state.requests.find((r) => r.id === requestId)
    const targetCust = targetReq ? state.customers.find((c) => c.id === targetReq.customerId) : null
    if (targetReq) {
      void erpApi
        .dispatchErpAction('DECIDE_REQUEST', {
          customer: targetCust,
          type: targetReq.type,
          slot: targetReq.slot,
          quantity: targetReq.quantity,
          status,
          adminNote,
        })
        .catch((err) => { if (err?.userMessage) toastError(err.userMessage) })
    }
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
            const countSpanDays = (s, e) => {
              if (!s) return 1
              const d1 = new Date(`${s}T00:00:00`)
              const d2 = new Date(`${e || s}T00:00:00`)
              if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime()) || d2 < d1) return 1
              return Math.floor((d2 - d1) / (24 * 60 * 60 * 1000)) + 1
            }
            const currentSkipDays = countSpanDays(req.startDate, req.endDate)
            if (prev.settings.skipDayPolicy === 'extend_end_date') {
              const threshold = Number(prev.settings.minSkipDaysForExtension ?? 3)
              const configuredExtendDays = Number(prev.settings.skipExtensionDays ?? 0)
              const prevApprovedSkipDays = prev.requests
                .filter(
                  (other) =>
                    other.id !== req.id &&
                    other.customerId === c.id &&
                    other.type === 'skip' &&
                    other.status === 'approved' &&
                    (!c.startDate || other.startDate >= c.startDate)
                )
                .reduce((sum, other) => sum + countSpanDays(other.startDate, other.endDate), 0)

              const totalSkipDays = prevApprovedSkipDays + currentSkipDays
              if (totalSkipDays > threshold && c.endDate) {
                let extendBy = 0
                if (configuredExtendDays > 0) {
                  extendBy = configuredExtendDays
                } else if (prevApprovedSkipDays <= threshold) {
                  extendBy = totalSkipDays
                } else {
                  extendBy = currentSkipDays
                }
                return { ...c, endDate: addDays(c.endDate, extendBy) }
              }
              return c
            }
            if (prev.settings.skipDayPolicy === 'create_credit') {
              return {
                ...c,
                creditAmount: (c.creditAmount || 0) + prev.settings.extraTiffinPrice * currentSkipDays,
              }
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
  }, [state.customers])

  const getDailyMealSheet = useCallback(
    (dateStr) => {
      const targetDate = dateStr || toIsoDate(0)
      const rows = state.customers
        .filter((c) => c.status === 'active' && !['expired', 'cancelled', 'registered', 'pending_payment'].includes(c.membershipStatus))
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

  const [shiftSurplusLogs, setShiftSurplusLogs] = useState([])
  const [confirmedMealKeys, setConfirmedMealKeys] = useState({})
  const [nudgedMealKeys, setNudgedMealKeys] = useState({})

  const getKitchenPrepForecast = useCallback(
    (dateStr, slot = 'lunch', customBufferPct = null) => {
      const targetDate = dateStr || toIsoDate(0)
      const cleanSlot = slot === 'dinner' ? 'dinner' : 'lunch'
      const targetObj = new Date(`${targetDate}T12:00:00`)
      const targetDow = targetObj.getDay()
      const mmdd = targetDate.slice(5)
      const holidaySet = new Set([
        '01-26', '02-19', '03-14', '03-30', '04-14', '05-01',
        '08-15', '08-27', '10-02', '10-20', '11-01', '12-25',
      ])
      const isHoliday = holidaySet.has(mmdd)
      const isWeekend = targetDow === 0 || targetDow === 6

      let safetyBufferPct =
        customBufferPct !== null && !Number.isNaN(Number(customBufferPct))
          ? Math.max(0, Math.min(25, Number(customBufferPct)))
          : 5
      let consecutiveSkipWeight = 0.35
      let dayOfWeekWeight = 0.45
      const holidayWeight = 0.2

      if (shiftSurplusLogs.length > 0 && customBufferPct === null) {
        const totals = shiftSurplusLogs.reduce(
          (acc, s) => {
            acc.surplus += Math.max(0, s.cookedTiffins - s.consumedTiffins)
            acc.shortage += Math.max(0, s.consumedTiffins - s.cookedTiffins)
            acc.cooked += Math.max(1, s.cookedTiffins)
            return acc
          },
          { surplus: 0, shortage: 0, cooked: 0 }
        )
        if (totals.surplus / totals.cooked > 0.08) {
          safetyBufferPct = 3
          consecutiveSkipWeight = 0.4
          dayOfWeekWeight = 0.4
        } else if (totals.shortage / totals.cooked > 0.03) {
          safetyBufferPct = 8
          consecutiveSkipWeight = 0.3
          dayOfWeekWeight = 0.5
        }
      }

      const sheet = getDailyMealSheet(targetDate)
      let hardConfirmedTiffins = 0
      let expectedAttendance = 0
      let extraGuestTiffins = 0
      const byTier = { confirmed: 0, likely_attending: 0, high_skip_risk: 0 }
      const subscriberForecasts = []

      for (const row of sheet.rows) {
        const slotState = cleanSlot === 'lunch' ? row.lunchState : row.dinnerState
        const tiffins = cleanSlot === 'lunch' ? row.lunchTotal : row.dinnerTotal
        const extraQty = cleanSlot === 'lunch' ? row.extraLunch : row.extraDinner
        if (!['active', 'extra'].includes(slotState) || tiffins <= 0) continue

        extraGuestTiffins += extraQty
        const key = `${targetDate}:${cleanSlot}:${row.customerId}`
        const isConfirmedByMember = Boolean(confirmedMealKeys[key])
        const isNudged = Boolean(nudgedMealKeys[key])

        const custSkips = state.requests.filter(
          (r) =>
            r.customerId === row.customerId &&
            (r.type === 'skip' || r.type === 'pause') &&
            r.status === 'approved' &&
            r.startDate < targetDate
        )
        const sameDowSkips = custSkips.filter(
          (r) => new Date(`${r.startDate}T12:00:00`).getDay() === targetDow
        ).length
        const recentNotDelivered = state.deliveries.filter(
          (d) =>
            d.customerId === row.customerId &&
            d.slot === cleanSlot &&
            d.date < targetDate &&
            d.status === 'not_delivered'
        ).length

        const dowSkipRate =
          sameDowSkips > 0 ? Math.min(0.85, sameDowSkips * 0.32) : isWeekend ? 0.24 : 0.08
        const consecutiveScore = Math.min(1, (custSkips.slice(0, 2).length + recentNotDelivered) * 0.32)
        const holidayScore = isHoliday ? 0.72 : isWeekend ? 0.25 : 0.05

        let skipProbability =
          dayOfWeekWeight * dowSkipRate +
          consecutiveSkipWeight * consecutiveScore +
          holidayWeight * holidayScore

        if (isConfirmedByMember || extraQty > 0) {
          skipProbability = 0.02
        }
        skipProbability = Number(Math.max(0.02, Math.min(0.95, skipProbability)).toFixed(2))

        let riskTier = 'confirmed'
        if (isConfirmedByMember || extraQty > 0 || skipProbability < 0.22) {
          riskTier = 'confirmed'
        } else if (skipProbability < 0.52) {
          riskTier = 'likely_attending'
        } else {
          riskTier = 'high_skip_risk'
        }

        byTier[riskTier] += tiffins
        if (riskTier === 'confirmed') {
          hardConfirmedTiffins += tiffins
          expectedAttendance += tiffins
        } else {
          expectedAttendance += tiffins * (1 - skipProbability)
        }

        const factors = []
        if (isConfirmedByMember) factors.push('One-tap confirmed by member')
        if (extraQty > 0) factors.push(`+${extraQty} guest tiffin booked`)
        if (sameDowSkips > 0) factors.push('Historical weekday skip pattern')
        if (recentNotDelivered > 0) factors.push('Recent missed delivery signal')
        if (isHoliday) factors.push('Nagpur holiday / break window')
        if (factors.length === 0) factors.push('Consistent 30-day attendance')

        subscriberForecasts.push({
          customerId: row.customerId,
          customerName: row.customerName,
          area: row.area,
          tiffins,
          extraQty,
          skipProbability,
          riskTier,
          factors,
          nudged: isNudged,
          confirmed: isConfirmedByMember,
        })
      }

      const priority = { high_skip_risk: 0, likely_attending: 1, confirmed: 2 }
      subscriberForecasts.sort(
        (a, b) => priority[a.riskTier] - priority[b.riskTier] || b.skipProbability - a.skipProbability
      )

      const totalScheduledTiffins =
        byTier.confirmed + byTier.likely_attending + byTier.high_skip_risk
      const expectedAttendanceTiffins = Math.round(expectedAttendance)
      const bufferedEstimate = Math.round(expectedAttendanceTiffins * (1 + safetyBufferPct / 100))
      const recommendedPrepTiffins =
        totalScheduledTiffins === 0
          ? 0
          : Math.max(hardConfirmedTiffins, bufferedEstimate)
      const safetyBufferTiffins = Math.max(0, recommendedPrepTiffins - expectedAttendanceTiffins)

      const makeQuantities = (count, bufPct = 0) => {
        const factor = 1 + Math.max(0, Number(bufPct || 0)) / 100
        const baseChapatis = count * 5
        return {
          totalTiffins: count,
          chapatiCount: bufPct > 0 && count > 0 ? Math.ceil(baseChapatis * factor) : baseChapatis,
          riceKg: Number((count * (cleanSlot === 'lunch' ? 0.14 : 0.11) * factor).toFixed(1)),
          dalLiters: Number((count * 0.16 * factor).toFixed(1)),
          sabziKg: Number((count * 0.15 * factor).toFixed(1)),
          saladKoshimbirKg: Number((count * 0.06 * factor).toFixed(1)),
        }
      }

      return {
        date: targetDate,
        slot: cleanSlot,
        isHoliday,
        isWeekend,
        safetyBufferPct,
        weights: { dayOfWeekWeight, consecutiveSkipWeight, holidayWeight, safetyBufferPct },
        counts: {
          totalScheduledTiffins,
          hardConfirmedTiffins,
          expectedAttendanceTiffins,
          safetyBufferTiffins,
          recommendedPrepTiffins,
          extraGuestTiffins,
          byTier,
        },
        prepQuantities: makeQuantities(recommendedPrepTiffins, safetyBufferPct),
        hardConfirmedPrepQuantities: makeQuantities(totalScheduledTiffins),
        subscriberForecasts,
        recentShiftSurplus: shiftSurplusLogs,
      }
    },
    [getDailyMealSheet, state.requests, state.deliveries, shiftSurplusLogs, confirmedMealKeys, nudgedMealKeys]
  )

  const nudgeHighSkipRiskMembers = useCallback(
    async (dateStr, slot = 'lunch') => {
      const targetDate = dateStr || toIsoDate(0)
      const cleanSlot = slot === 'dinner' ? 'dinner' : 'lunch'
      const forecast = getKitchenPrepForecast(targetDate, cleanSlot)
      const highRiskList = forecast.subscriberForecasts.filter((s) => s.riskTier === 'high_skip_risk')

      if (highRiskList.length > 0) {
        setNudgedMealKeys((prev) => {
          const next = { ...prev }
          for (const item of highRiskList) {
            next[`${targetDate}:${cleanSlot}:${item.customerId}`] = true
          }
          return next
        })

        setState((prev) => ({
          ...prev,
          notifications: [
            ...highRiskList.map((item) => ({
              id: `nudge-${Date.now()}-${item.customerId}`,
              targetRole: 'customer',
              customerId: item.customerId,
              title: `Confirm Today's ${cleanSlot === 'lunch' ? 'Lunch' : 'Dinner'} Tiffin`,
              message: `Namaskar ${item.customerName}! Please confirm or skip today's ${cleanSlot} tiffin before kitchen cutoff so we cook fresh without wastage.`,
              read: false,
              createdAt: targetDate,
            })),
            ...prev.notifications,
          ],
        }))
      }

      try {
        const res = await erpApi.nudgeHighRiskMembers({ date: targetDate, slot: cleanSlot })
        return res
      } catch {
        return { nudgedCount: highRiskList.length }
      }
    },
    [getKitchenPrepForecast]
  )

  const confirmOrSkipNudgedMeal = useCallback(
    async ({ customerId, dateStr, slot = 'lunch', action = 'confirm' }) => {
      const targetDate = dateStr || toIsoDate(0)
      const cleanSlot = slot === 'dinner' ? 'dinner' : 'lunch'
      const key = `${targetDate}:${cleanSlot}:${customerId}`

      if (action === 'skip') {
        submitMealRequest({
          customerId,
          type: 'skip',
          slot: cleanSlot,
          startDate: targetDate,
          endDate: targetDate,
          quantity: 1,
          reason: 'Skipped via one-tap pre-cutoff reminder',
        })
      } else {
        setConfirmedMealKeys((prev) => ({ ...prev, [key]: true }))
      }

      try {
        await erpApi.quickConfirmMeal({ date: targetDate, slot: cleanSlot, action })
      } catch {
        // local optimistic state already applied
      }
    },
    [submitMealRequest]
  )

  const recordKitchenShiftSurplus = useCallback(
    async ({ dateStr, slot = 'lunch', predictedTiffins, cookedTiffins, consumedTiffins, notes = '' }) => {
      const targetDate = dateStr || toIsoDate(0)
      const cleanSlot = slot === 'dinner' ? 'dinner' : 'lunch'
      const cooked = Number(cookedTiffins || 0)
      const consumed = Number(consumedTiffins || 0)
      const entry = {
        id: `surplus-${Date.now()}`,
        date: targetDate,
        slot: cleanSlot,
        predictedTiffins: Number(predictedTiffins || cooked),
        cookedTiffins: cooked,
        consumedTiffins: consumed,
        surplusTiffins: Math.max(0, cooked - consumed),
        shortageTiffins: Math.max(0, consumed - cooked),
        notes,
      }
      setShiftSurplusLogs((prev) => [
        entry,
        ...prev.filter((item) => !(item.date === targetDate && item.slot === cleanSlot)),
      ])
      try {
        return await erpApi.logShiftSurplus({
          date: targetDate,
          slot: cleanSlot,
          predictedTiffins: entry.predictedTiffins,
          cookedTiffins: cooked,
          consumedTiffins: consumed,
          notes,
        })
      } catch {
        return { entry }
      }
    },
    []
  )

  const assignRiderToDelivery = useCallback((deliveryId, rider) => {
    const target = state.deliveries.find((d) => d.id === deliveryId)
    const cust = target ? state.customers.find((c) => c.id === target.customerId) : null
    if (target) {
      void erpApi.dispatchErpAction('DELIVERY_UPDATE', { ...target, customer: cust, rider }).catch((err) => { if (err?.userMessage) toastError(err.userMessage) })
    }
    setState((prev) => ({
      ...prev,
      deliveries: prev.deliveries.map((d) => (d.id === deliveryId ? { ...d, rider } : d)),
    }))
  }, [state.deliveries, state.customers])

  const bulkAssignRiderByArea = useCallback((area, rider) => {
    void erpApi.dispatchErpAction('BULK_ASSIGN_RIDER', { date: toIsoDate(0), area, rider }).catch((err) => { if (err?.userMessage) toastError(err.userMessage) })
    setState((prev) => ({
      ...prev,
      deliveries: prev.deliveries.map((d) => (d.area === area ? { ...d, rider } : d)),
    }))
  }, [])

  const updateDeliveryStatus = useCallback((deliveryId, status, note = '') => {
    const nowTime = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
    const targetDel = state.deliveries.find((d) => d.id === deliveryId)
    const custDel = targetDel ? state.customers.find((c) => c.id === targetDel.customerId) : null
    if (targetDel) {
      void erpApi
        .dispatchErpAction('DELIVERY_UPDATE', {
          ...targetDel,
          customer: custDel,
          status,
          note: note || targetDel.note,
        })
        .catch((err) => { if (err?.userMessage) toastError(err.userMessage) })
    }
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
  }, [state.deliveries, state.customers])

  const deliveryZones = useMemo(
    () => normalizeDeliveryZones(state.settings?.deliveryZones),
    [state.settings?.deliveryZones]
  )

  const activeDeliveryZones = useMemo(
    () => deliveryZones.filter((z) => z.available !== false),
    [deliveryZones]
  )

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
      if (!hasValidDeliveryAddress(customer.address, customer.area)) {
        throw new Error('Please enter and save your complete Nagpur delivery address before completing payment.')
      }
      const areaCheck = evaluateDeliveryAvailability({
        lat: Number(customer.lat ?? 21.1458),
        lng: Number(customer.lng ?? 79.0882),
        displayName: [customer.address, customer.area].filter(Boolean).join(', '),
        zones: deliveryZones,
      })
      if (!areaCheck.isAvailable) {
        throw new Error(areaCheck.reason || 'Delivery is currently unavailable at your selected location.')
      }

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

      const proofUrl = typeof screenshot === 'string' && !screenshot.startsWith('data:') ? screenshot : null
      const plan = state.plans.find((pl) => pl.id === customer.planId)

      void erpApi
        .syncPaymentRecord({
          customerDbId: customer.dbId || null,
          customerEmail: customer.email || authUser?.email || '',
          customerMobile: customer.mobile,
          amount: Number(amount),
          type: 'upi',
          utr: cleanUtr,
          proofUrl,
          status: 'pending',
          notes: note.trim() || 'Submitted via customer UPI QR portal',
        })
        .catch((err) => { if (err?.userMessage) toastError(err.userMessage) })

      void erpApi
        .notifyPaymentSubmitted({
          customerName: customer.name,
          customerEmail: customer.email,
          customerPhone: customer.mobile,
          deliveryAddress: [customer.address, customer.area].filter(Boolean).join(', ') || 'Nagpur',
          planName: plan?.name || 'Mauli Mess Tiffin Plan',
          mealSlots: Array.isArray(plan?.slots)
            ? plan.slots.map((s) => (s === 'lunch' ? 'Lunch' : 'Dinner')).join(' + ')
            : 'Lunch + Dinner',
          amountPaid: Number(amount),
          utrNumber: cleanUtr,
          proofUrl,
        })
        .catch(() => {})

      return newPayment
    },
    [state.customers, state.payments, state.plans, state.settings.screenshotRequired, deliveryZones]
  )

  const verifyOrRejectPayment = useCallback((paymentId, status, note = '') => {
    const payment = state.payments.find((p) => p.id === paymentId)
    const customer = payment ? state.customers.find((c) => c.id === payment.customerId) : null
    const plan = customer ? state.plans.find((pl) => pl.id === customer.planId) : null

    setState((prev) => {
      const targetPay = prev.payments.find((p) => p.id === paymentId)
      if (!targetPay || targetPay.status === status) return prev

      let nextCustomers = prev.customers
      if (status === 'verified' && targetPay.status !== 'verified') {
        nextCustomers = prev.customers.map((c) => {
          if (c.id !== targetPay.customerId) return c
          const nextPaid = (c.paidAmount || 0) + targetPay.amount
          const shouldActivate =
            c.membershipStatus === 'pending_payment' && nextPaid >= (c.monthlyCharges || 0)
          return {
            ...c,
            paidAmount: nextPaid,
            membershipStatus: shouldActivate ? 'active' : c.membershipStatus,
          }
        })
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
            customerId: targetPay.customerId,
            title: `Payment ${status}`,
            message: `₹${targetPay.amount} (UTR: ${targetPay.utr}) was marked ${status}${note ? ` — ${note}` : '.'}`,
            read: false,
            createdAt: toIsoDate(0),
          },
          ...prev.notifications,
        ],
      }
    })

    if (payment && (status === 'verified' || status === 'rejected')) {
      void erpApi
        .syncPaymentRecord({
          customerDbId: customer?.dbId || null,
          customerEmail: customer?.email,
          customerMobile: customer?.mobile,
          amount: payment.amount,
          type: payment.type || 'upi',
          utr: payment.utr,
          status,
          notes: note || payment.note,
        })
        .catch((err) => { if (err?.userMessage) toastError(err.userMessage) })
    }

    if (status === 'verified' && payment && payment.status !== 'verified') {
      void erpApi
        .notifyPaymentConfirmed({
          customerName: customer?.name || payment.customerName || 'Member',
          customerEmail: customer?.email || '',
          customerPhone: customer?.mobile || '',
          deliveryAddress: [customer?.address, customer?.area].filter(Boolean).join(', ') || 'Nagpur',
          planName: plan?.name || 'Mauli Mess Tiffin Plan',
          mealSlots: Array.isArray(plan?.slots)
            ? plan.slots.map((s) => (s === 'lunch' ? 'Lunch' : 'Dinner')).join(' + ')
            : 'Lunch + Dinner',
          durationDays: plan?.durationDays || 30,
          startDate: customer?.startDate || toIsoDate(0),
          endDate: customer?.endDate || '',
          amountPaid: payment.amount,
          utrNumber: payment.utr,
        })
        .then((res) => {
          const reason = res?.email?.reason
          if (reason === 'smtp_not_configured') {
            toastError('Payment verified, but user email was not sent: configure SMTP_HOST, SMTP_USER, and SMTP_PASS in server/.env.')
          } else if (reason === 'missing_recipient_email') {
            toastError('Payment verified, but customer email address is missing on their profile.')
          } else if (res?.email?.error) {
            toastError(`User email delivery error: ${res.email.error}`)
          }
        })
        .catch((err) => {
          if (err?.userMessage) toastError(err.userMessage)
        })
    }
  }, [state.payments, state.customers, state.plans])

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
      customers: prev.customers.map((c) => {
        if (c.id !== customerId) return c
        const nextPaid = (c.paidAmount || 0) + amt
        const shouldActivate =
          c.membershipStatus === 'pending_payment' && nextPaid >= (c.monthlyCharges || 0)
        return {
          ...c,
          paidAmount: nextPaid,
          membershipStatus: shouldActivate ? 'active' : c.membershipStatus,
        }
      }),
      payments: [newPayment, ...prev.payments],
    }))

    void erpApi
      .syncPaymentRecord({
        customerEmail: customer.email,
        customerMobile: customer.mobile,
        amount: amt,
        type,
        utr: newPayment.utr,
        status: 'verified',
        notes: newPayment.note,
      })
      .catch((err) => { if (err?.userMessage) toastError(err.userMessage) })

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
    void erpApi.dispatchErpAction('SUBMIT_FEEDBACK', { ...item, customer }).catch((err) => { if (err?.userMessage) toastError(err.userMessage) })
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
    void erpApi.dispatchErpAction('SUBMIT_COMPLAINT', { ...item, customer }).catch((err) => { if (err?.userMessage) toastError(err.userMessage) })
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
    const targetCmp = state.complaints.find((c) => c.id === complaintId)
    const targetCust = targetCmp ? state.customers.find((c) => c.id === targetCmp.customerId) : null
    if (targetCmp) {
      void erpApi
        .dispatchErpAction('UPDATE_COMPLAINT', {
          customer: targetCust,
          subject: targetCmp.subject,
          status,
          adminResponse,
        })
        .catch((err) => { if (err?.userMessage) toastError(err.userMessage) })
    }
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
  }, [state.deliveries, state.customers])

  const updateSettings = useCallback((patch, actorRole = '') => {
    const OWNER_ONLY_KEYS = [
      'upiId',
      'upiMerchantName',
      'upiQrLabel',
      'upiQrImageUrl',
      'bankAccountHolder',
      'bankName',
      'bankAccountNumber',
      'bankIfsc',
      'bankBranch',
    ]
    const touchesOwnerFields = Object.keys(patch || {}).some((k) => OWNER_ONLY_KEYS.includes(k))
    if (touchesOwnerFields && actorRole !== 'super_admin') {
      throw new Error('Only Super Admin (Owner) can update UPI QR or bank details.')
    }
    const nowIso = new Date().toISOString()
    const newEntries = Object.entries(patch || {})
      .filter(([k]) => !['deliveryZones', 'areas', 'bankAccountNumber', 'bankIfsc'].includes(k))
      .map(([key, value]) => ({
        id: `log-${Date.now()}-${key}`,
        key,
        label: key,
        value,
        actorRole: actorRole || user?.role || 'admin',
        updatedAt: nowIso,
      }))
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
      settingsLastUpdatedAt: newEntries.length > 0 ? nowIso : prev.settingsLastUpdatedAt,
      settingLogs:
        newEntries.length > 0
          ? [...newEntries, ...(prev.settingLogs || [])].slice(0, 20)
          : prev.settingLogs || [],
    }))
    void erpApi.dispatchErpAction('UPDATE_SETTINGS', { patch }).catch((err) => { if (err?.userMessage) toastError(err.userMessage) })
  }, [])

  const savePlan = useCallback((plan) => {
    const planId = plan.id || `plan-${Date.now()}`
    const normalizedPlan = {
      ...plan,
      id: planId,
      badgeText: plan.badgeText || 'Most Popular',
      features: Array.isArray(plan.features) ? plan.features : [],
      sortOrder: Number(plan.sortOrder ?? 10),
      popular: Boolean(plan.popular),
      active: plan.active !== false,
    }
    void erpApi.dispatchErpAction('SAVE_PLAN', { plan: normalizedPlan }).catch((err) => { if (err?.userMessage) toastError(err.userMessage) })
    setState((prev) => {
      const exists = prev.plans.some((p) => p.id === planId)
      const nextPlans = exists
        ? prev.plans.map((p) => (p.id === planId ? { ...p, ...normalizedPlan } : p))
        : [...prev.plans, normalizedPlan]
      return {
        ...prev,
        plans: [...nextPlans].sort((a, b) => (a.sortOrder ?? 10) - (b.sortOrder ?? 10) || a.price - b.price),
      }
    })
    return normalizedPlan
  }, [])

  const deletePlan = useCallback((planId) => {
    void erpApi.dispatchErpAction('DELETE_PLAN', { planId }).catch((err) => { if (err?.userMessage) toastError(err.userMessage) })
    setState((prev) => ({
      ...prev,
      plans: prev.plans.filter((p) => p.id !== planId),
    }))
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
    void erpApi.dispatchErpAction('ADD_STAFF', { member }).catch((err) => { if (err?.userMessage) toastError(err.userMessage) })
    setState((prev) => ({
      ...prev,
      staff: [{ ...member, id: `st-${Date.now()}`, status: 'active' }, ...prev.staff],
    }))
  }, [])

  const toggleStaffStatus = useCallback((staffId) => {
    const targetStaff = state.staff.find((s) => s.id === staffId)
    if (targetStaff) {
      const nextStatus = targetStaff.status === 'active' ? 'inactive' : 'active'
      void erpApi.dispatchErpAction('TOGGLE_STAFF', { member: targetStaff, nextStatus }).catch((err) => { if (err?.userMessage) toastError(err.userMessage) })
    }
    setState((prev) => ({
      ...prev,
      staff: prev.staff.map((s) =>
        s.id === staffId ? { ...s, status: s.status === 'active' ? 'inactive' : 'active' } : s
      ),
    }))
  }, [state.staff])

  const value = useMemo(
    () => ({
      ...state,
      settingLogs: state.settingLogs || [],
      settingsLastUpdatedAt: state.settingsLastUpdatedAt || null,
      deliveryZones,
      activeDeliveryZones,
      today: toIsoDate(0),
      isOnline,
      serverStatus,
      syncError,
      isBootstrapping,
      hasBootstrapped,
      retrySync,
      getCustomerForUser,
      addCustomer,
      updateCustomer,
      assignOrRenewMembership,
      submitMealRequest,
      cancelMealRequest,
      decideMealRequest,
      getDailyMealSheet,
      getKitchenPrepForecast,
      nudgeHighSkipRiskMembers,
      confirmOrSkipNudgedMeal,
      recordKitchenShiftSurplus,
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
      deletePlan,
      markNotificationsRead,
      addStaffMember,
      toggleStaffStatus,
    }),
    [
      state,
      deliveryZones,
      activeDeliveryZones,
      isOnline,
      serverStatus,
      syncError,
      isBootstrapping,
      hasBootstrapped,
      retrySync,
      getCustomerForUser,
      addCustomer,
      updateCustomer,
      assignOrRenewMembership,
      submitMealRequest,
      cancelMealRequest,
      decideMealRequest,
      getDailyMealSheet,
      getKitchenPrepForecast,
      nudgeHighSkipRiskMembers,
      confirmOrSkipNudgedMeal,
      recordKitchenShiftSurplus,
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
      deletePlan,
      markNotificationsRead,
      addStaffMember,
      toggleStaffStatus,
    ]
  )

  return <ErpContext.Provider value={value}>{children}</ErpContext.Provider>
}
