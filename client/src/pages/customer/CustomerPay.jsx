import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AlertTriangle, CalendarCheck2, CheckCircle2, LocateFixed, MapPin, ShieldAlert } from 'lucide-react'
import Badge from '../../components/ui/Badge'
import CalendarDatePicker from '../../components/ui/CalendarDatePicker'
import { formatReadableDate } from '../../utils/utils'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import Table from '../../components/ui/Table'
import UpiQrCard from '../../components/UpiQrCard'
import NagpurMapPicker from '../../components/NagpurMapPicker'
import {
  evaluateDeliveryAvailability,
  hasValidDeliveryAddress,
  reverseGeocodeNagpur,
} from '../../data/nagpurZones'
import { syncOnboarding } from '../../api/auth.api'
import { erpApi } from '../../api/erp.api'
import useAuth from '../../hooks/useAuth'
import useErp from '../../hooks/useErp'
import useToast from '../../hooks/useToast'

export default function CustomerPay() {
  const { user, refreshDbUser } = useAuth()
  const [searchParams] = useSearchParams()
  const preselectedPlanId = searchParams.get('plan')
  const preselectedStart = searchParams.get('start')
  const {
    plans,
    payments,
    settings,
    deliveryZones,
    activeDeliveryZones,
    today,
    getCustomerForUser,
    updateCustomer,
    assignOrRenewMembership,
    submitPaymentProof,
  } = useErp()
  const { success, error } = useToast()

  const customer = getCustomerForUser(user)
  const selectedPlan = plans.find((p) => p.id === (preselectedPlanId || customer?.planId)) || null
  const pendingDue = Math.max(0, (customer?.monthlyCharges || 0) - (customer?.paidAmount || 0))
  const defaultAmount = pendingDue > 0 ? pendingDue : selectedPlan?.price || 0
  const myPayments = payments.filter((p) => p.customerId === customer?.id)

  const [amountDraft, setAmount] = useState(null)
  const amount = amountDraft ?? defaultAmount
  const [utr, setUtr] = useState('')
  const [note, setNote] = useState('')
  const [screenshotUrl, setScreenshotUrl] = useState(null)
  const [uploadingProof, setUploadingProof] = useState(false)

  // Delivery address, mobile & area verification state
  const [addressOverrides, setAddressOverrides] = useState({})
  const addressDraft = {
    mobile: customer?.mobile || '',
    area: customer?.area || 'Dharampeth',
    address: customer?.address || '',
    deliveryInstructions: customer?.deliveryInstructions || '',
    lat: customer?.lat ?? 21.1422,
    lng: customer?.lng ?? 79.0626,
    ...addressOverrides,
  }
  const setAddressDraft = (updater) => {
    setAddressOverrides((prev) => {
      const base = {
        mobile: customer?.mobile || '',
        area: customer?.area || 'Dharampeth',
        address: customer?.address || '',
        deliveryInstructions: customer?.deliveryInstructions || '',
        lat: customer?.lat ?? 21.1422,
        lng: customer?.lng ?? 79.0626,
        ...prev,
      }
      return typeof updater === 'function' ? updater(base) : updater
    })
  }
  const [editingAddress, setEditingAddress] = useState(false)
  const [savingAddress, setSavingAddress] = useState(false)
  const [fetchingGps, setFetchingGps] = useState(false)

  const savedMobileValid = useMemo(
    () => /^[6-9]\d{9}$/.test(String(customer?.mobile || '').replace(/\D/g, '')),
    [customer?.mobile]
  )

  const savedAddressValid = useMemo(
    () => hasValidDeliveryAddress(customer?.address, customer?.area),
    [customer?.address, customer?.area]
  )

  const savedAreaAvailability = useMemo(
    () =>
      evaluateDeliveryAvailability({
        lat: Number(customer?.lat ?? 21.1422),
        lng: Number(customer?.lng ?? 79.0626),
        displayName: [customer?.address, customer?.area].filter(Boolean).join(', '),
        zones: deliveryZones,
      }),
    [customer?.lat, customer?.lng, customer?.address, customer?.area, deliveryZones]
  )

  const draftAreaAvailability = useMemo(
    () =>
      evaluateDeliveryAvailability({
        lat: Number(addressDraft.lat ?? 21.1422),
        lng: Number(addressDraft.lng ?? 79.0626),
        displayName: [addressDraft.address, addressDraft.area].filter(Boolean).join(', '),
        zones: deliveryZones,
      }),
    [addressDraft.lat, addressDraft.lng, addressDraft.address, addressDraft.area, deliveryZones]
  )

  if (!customer) return null

  const canCompletePayment =
    Boolean(customer.planId || selectedPlan) &&
    savedMobileValid &&
    savedAddressValid &&
    savedAreaAvailability.isAvailable &&
    !editingAddress

  const showAddressEditor = editingAddress || !savedMobileValid || !savedAddressValid || !savedAreaAvailability.isAvailable

  const handleFetchCurrentLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      error('GPS location is not supported in your browser.')
      return
    }
    setFetchingGps(true)
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const gpsLat = Number(pos.coords.latitude.toFixed(6))
        const gpsLng = Number(pos.coords.longitude.toFixed(6))
        const geo = await reverseGeocodeNagpur(gpsLat, gpsLng, deliveryZones)
        const check = evaluateDeliveryAvailability({
          lat: gpsLat,
          lng: gpsLng,
          displayName: geo.address,
          addressDetails: geo.addressDetails,
          zones: deliveryZones,
        })
        setAddressDraft((prev) => ({
          ...prev,
          area: check.zone?.name || geo.zone.name,
          lat: gpsLat,
          lng: gpsLng,
          address: geo.address,
        }))
        setFetchingGps(false)
        if (check.isAvailable) {
          success(`Location detected in ${check.zone.name} — Delivery Available!`)
        } else {
          error(check.reason)
        }
      },
      (err) => {
        setFetchingGps(false)
        error(
          err.code === 1
            ? 'Location permission denied. Allow location access or enter your Nagpur address manually.'
            : 'Could not detect current GPS location. Please search or enter your address below.'
        )
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    )
  }

  const handleSaveDeliveryAddress = async (e) => {
    e.preventDefault()
    const cleanMobile = String(addressDraft.mobile || '').replace(/\D/g, '')
    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      error('Please enter a valid 10-digit Indian mobile number for tiffin delivery.')
      return
    }
    if (!hasValidDeliveryAddress(addressDraft.address, addressDraft.area)) {
      error('Please enter your complete house/flat number, street, and landmark in Nagpur.')
      return
    }
    if (!draftAreaAvailability.isAvailable) {
      error(draftAreaAvailability.reason)
      return
    }

    setSavingAddress(true)
    const cleanPatch = {
      mobile: cleanMobile,
      area: draftAreaAvailability.zone?.name || addressDraft.area,
      address: addressDraft.address.trim(),
      deliveryInstructions: addressDraft.deliveryInstructions.trim(),
      lat: Number(addressDraft.lat),
      lng: Number(addressDraft.lng),
    }

    updateCustomer(customer.id, cleanPatch)
    try {
      await syncOnboarding({
        name: customer.name,
        ...cleanPatch,
      })
      if (refreshDbUser) await refreshDbUser()
    } catch {
      // Local state already updated
    } finally {
      setSavingAddress(false)
    }

    setEditingAddress(false)
    success(`Delivery address verified & saved for ${cleanPatch.area}! You can now complete payment.`)
  }

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/jpg', 'image/webp'].includes(file.type)) {
      error('Please upload a JPG, PNG, or WEBP screenshot.')
      return
    }
    setUploadingProof(true)
    try {
      const { proofUrl } = await erpApi.uploadPaymentProof(file)
      setScreenshotUrl(proofUrl)
      success('Payment screenshot uploaded!')
    } catch (err) {
      error(err?.userMessage || err?.message || 'Failed to upload screenshot.')
    } finally {
      setUploadingProof(false)
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!customer.planId && !selectedPlan) {
      error('Please select a membership plan first before submitting payment.')
      return
    }
    if (!savedMobileValid) {
      error('Please provide and save your 10-digit mobile number in Step 1 before completing payment.')
      setEditingAddress(true)
      return
    }
    if (!savedAddressValid) {
      error('Please provide and save your complete delivery address before completing payment.')
      setEditingAddress(true)
      return
    }
    if (!savedAreaAvailability.isAvailable) {
      error(savedAreaAvailability.reason)
      setEditingAddress(true)
      return
    }
    const isPaymentAlreadyCompleted =
      (customer.monthlyCharges || 0) > 0 &&
      ((customer.paidAmount || 0) >= (customer.monthlyCharges || 0) || customer.membershipStatus === 'active')
    const hasPendingProof = myPayments.some((p) => p.status === 'pending')
    if (isPaymentAlreadyCompleted) {
      error('Payment is already completed and verified. You cannot update payment once completed.')
      return
    }
    if (hasPendingProof) {
      error('Your payment proof is already submitted and awaiting Admin verification.')
      return
    }
    try {
      submitPaymentProof({
        customerId: customer.id,
        amount,
        utr,
        screenshot: screenshotUrl,
        note,
      })
      success('UTR submitted! Payment remains Pending until verified by Admin.')
      setUtr('')
      setNote('')
      setScreenshotUrl(null)
    } catch (err) {
      error(err.message)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">UPI Payment &amp; Ledger</h1>
        <p className="mt-0.5 text-sm text-stone-500">
          Verify your Nagpur delivery address &amp; mess coverage area, then scan the UPI QR and submit your UTR.
        </p>
      </div>

      {!customer.planId && !selectedPlan ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <div>
            <p className="font-semibold">No tiffin plan selected yet</p>
            <p className="text-xs text-amber-800">
              Select a Lunch or Dinner membership plan first so your exact subscription amount appears here.
            </p>
          </div>
          <Link to="/account/membership">
            <Button size="sm">Choose a Plan</Button>
          </Link>
        </div>
      ) : (
        selectedPlan && (
          <div className="rounded-xl border border-stone-200 bg-white p-5">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <CalendarCheck2 className="h-4 w-4 text-brand-700" />
                  <span className="text-xs font-semibold uppercase tracking-wide text-brand-700">
                    Selected Subscription &amp; Start Date
                  </span>
                </div>
                <h2 className="text-base font-bold text-stone-900">
                  {selectedPlan.name} — ₹{selectedPlan.price.toLocaleString('en-IN')} / {selectedPlan.durationDays} days
                </h2>
                <p className="text-xs text-stone-600">
                  Valid from{' '}
                  <span className="font-semibold text-stone-900">
                    {formatReadableDate(customer.startDate || preselectedStart || today)}
                  </span>
                  {customer.endDate && (
                    <>
                      {' '}to{' '}
                      <span className="font-semibold text-stone-900">
                        {formatReadableDate(customer.endDate)}
                      </span>
                    </>
                  )}
                </p>
              </div>

              <div className="w-full sm:w-64">
                {(customer.monthlyCharges || 0) > 0 &&
                ((customer.paidAmount || 0) >= (customer.monthlyCharges || 0) ||
                  customer.membershipStatus === 'active' ||
                  myPayments.some((p) => p.status === 'pending')) ? (
                  <div className="rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-right">
                    <span className="block text-[11px] font-medium text-stone-500">
                      Tiffin Start Date (Locked)
                    </span>
                    <p className="mt-0.5 text-sm font-bold text-stone-900">
                      {formatReadableDate(customer.startDate || preselectedStart || today)}
                    </p>
                    <span className="text-[11px] font-medium text-emerald-700">
                      Cannot change after payment
                    </span>
                  </div>
                ) : (
                  <CalendarDatePicker
                    label="Tiffin Start Date"
                    value={customer.startDate || preselectedStart || today}
                    minDate={today}
                    align="right"
                    onChange={(nextStart) => {
                      assignOrRenewMembership(customer.id, {
                        planId: selectedPlan.id,
                        startDate: nextStart,
                        reason: `Customer updated start date to ${nextStart}`,
                        customerMeta: user,
                        status: 'pending_payment',
                      })
                      success(`Tiffin start date updated to ${formatReadableDate(nextStart)}.`)
                    }}
                  />
                )}
              </div>
            </div>
          </div>
        )
      )}

      {/* Mandatory Step 1: Delivery Address & Mess Availability Check */}
      <div
        className={`rounded-xl border p-5 ${
          savedMobileValid && savedAddressValid && savedAreaAvailability.isAvailable
            ? 'border-emerald-200 bg-emerald-50/50'
            : 'border-amber-300 bg-amber-50/70'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            {savedMobileValid && savedAddressValid && savedAreaAvailability.isAvailable ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            ) : (
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold text-stone-900">
                  Step 1: Mobile, Delivery Address &amp; Mess Area Availability
                </h2>
                {savedMobileValid && savedAddressValid && savedAreaAvailability.isAvailable ? (
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                    Available · {savedAreaAvailability.zone.name} ({savedAreaAvailability.zone.hub})
                  </span>
                ) : !savedMobileValid ? (
                  <span className="rounded-full bg-amber-200/80 px-2.5 py-0.5 text-[11px] font-semibold text-amber-950">
                    Mobile Number Required Before Payment
                  </span>
                ) : !savedAddressValid ? (
                  <span className="rounded-full bg-amber-200/80 px-2.5 py-0.5 text-[11px] font-semibold text-amber-950">
                    Address Required Before Payment
                  </span>
                ) : (
                  <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-semibold text-red-800">
                    Location Outside Mess Area
                  </span>
                )}
              </div>

              {savedAddressValid ? (
                <p className="mt-1 text-xs text-stone-700">
                  <span className="font-semibold">Saved Address:</span> {customer.address} ({customer.area}, Nagpur)
                  {savedMobileValid && <span className="ml-2">· Mobile: {customer.mobile}</span>}
                  {savedAreaAvailability.isAvailable && (
                    <span className="ml-2 text-emerald-800">
                      · Lunch ETA {savedAreaAvailability.zone.etaLunch} · Dinner ETA {savedAreaAvailability.zone.etaDinner}
                    </span>
                  )}
                </p>
              ) : (
                <p className="mt-1 text-xs text-amber-900">
                  You must provide your complete Nagpur house/flat/hostel delivery address and verify that it falls inside our active delivery area before completing payment.
                </p>
              )}

              {!savedAreaAvailability.isAvailable && (
                <p className="mt-1 text-xs font-medium text-red-700">
                  {savedAreaAvailability.reason}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setEditingAddress((prev) => !prev)}
            >
              <MapPin className="h-3.5 w-3.5 text-brand-700" />
              {showAddressEditor ? 'Close Editor' : 'Change Address'}
            </Button>
          </div>
        </div>

        {showAddressEditor && (
          <form
            onSubmit={handleSaveDeliveryAddress}
            className="mt-4 grid gap-4 border-t border-stone-200/80 pt-4 lg:grid-cols-12"
          >
            <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-4 lg:col-span-6">
              <Input
                label="Mobile Number"
                type="tel"
                inputMode="numeric"
                pattern="[6-9][0-9]{9}"
                maxLength={10}
                placeholder="10-digit Nagpur mobile number"
                value={addressDraft.mobile}
                onChange={(e) =>
                  setAddressDraft((prev) => ({
                    ...prev,
                    mobile: e.target.value.replace(/\D/g, '').slice(0, 10),
                  }))
                }
                required
              />

              <Select
                label="Nagpur Delivery Zone"
                value={addressDraft.area}
                onChange={(e) => {
                  const pool = activeDeliveryZones.length ? activeDeliveryZones : deliveryZones
                  const picked = pool.find((z) => z.name === e.target.value)
                  setAddressDraft((prev) => ({
                    ...prev,
                    area: e.target.value,
                    ...(picked ? { lat: picked.lat, lng: picked.lng } : {}),
                    address: prev.address || (picked ? `${picked.name}, Nagpur ${picked.pincode}` : prev.address),
                  }))
                }}
                options={(activeDeliveryZones.length ? activeDeliveryZones : deliveryZones).map((z) => ({
                  value: z.name,
                  label: `${z.name} (${z.hub} · ${z.pincode})`,
                }))}
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-sm font-semibold text-stone-800">
                  Full Delivery Address <span className="text-red-500">*</span>
                </label>
                <button
                  type="button"
                  onClick={handleFetchCurrentLocation}
                  disabled={fetchingGps}
                  className="inline-flex items-center gap-1 rounded-md bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-100 disabled:opacity-60"
                >
                  <LocateFixed className="h-3.5 w-3.5" />
                  {fetchingGps ? 'Detecting GPS...' : 'Use Current Location'}
                </button>
              </div>

              <Input
                placeholder="House / Flat No., Building, Street, Landmark, Nagpur"
                value={addressDraft.address}
                onChange={(e) =>
                  setAddressDraft((prev) => ({ ...prev, address: e.target.value }))
                }
                required
              />

              <Input
                label="Gate / Delivery Instructions (Optional)"
                placeholder="e.g. Ring bell on 2nd floor, leave at security gate"
                value={addressDraft.deliveryInstructions}
                onChange={(e) =>
                  setAddressDraft((prev) => ({ ...prev, deliveryInstructions: e.target.value }))
                }
              />

              {/* Live Area Coverage Check Banner */}
              <div
                className={`rounded-lg border p-3 text-xs ${
                  draftAreaAvailability.isAvailable
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-red-200 bg-red-50 text-red-900'
                }`}
              >
                <p className="font-semibold">
                  {draftAreaAvailability.isAvailable
                    ? `Mess Delivery Available in ${draftAreaAvailability.zone.name}`
                    : 'Delivery Not Available at This Pin'}
                </p>
                <p className="mt-0.5 opacity-90">{draftAreaAvailability.reason}</p>
                <Link
                  to="/areas"
                  className="mt-1.5 inline-block font-semibold underline hover:opacity-80"
                >
                  View all {activeDeliveryZones.length} Nagpur Mess Availability Areas →
                </Link>
              </div>

              <Button
                type="submit"
                className="w-full"
                loading={savingAddress}
                disabled={!draftAreaAvailability.isAvailable}
              >
                Save &amp; Verify Delivery Address
              </Button>
            </div>

            <div className="lg:col-span-6">
              <NagpurMapPicker
                compact
                area={addressDraft.area}
                address={addressDraft.address}
                lat={addressDraft.lat}
                lng={addressDraft.lng}
                onSelectLocation={({ area, lat, lng, address }) =>
                  setAddressDraft((prev) => ({
                    ...prev,
                    area,
                    lat,
                    lng,
                    address: address || prev.address,
                  }))
                }
              />
            </div>
          </form>
        )}
      </div>

      {/* Balance Summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <span className="text-xs text-stone-500">Total Billed (Plan + Extras)</span>
          <p className="mt-1 text-xl font-bold tabular-nums text-stone-900">
            ₹{(customer.monthlyCharges || 0).toLocaleString('en-IN')}
          </p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <span className="text-xs text-stone-500">Verified Paid</span>
          <p className="mt-1 text-xl font-bold tabular-nums text-brand-700">
            ₹{(customer.paidAmount || 0).toLocaleString('en-IN')}
          </p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <span className="text-xs text-stone-500">Amount Due</span>
          <p className="mt-1 text-xl font-bold tabular-nums text-amber-700">
            ₹{pendingDue.toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <UpiQrCard
            upiId={settings.upiId}
            merchantName={settings.upiMerchantName}
            amount={amount}
            qrImageUrl={settings.upiQrImageUrl}
            bankDetails={settings}
          />
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-stone-200 bg-white p-5 lg:col-span-7"
        >
          <h2 className="text-base font-bold text-stone-900">Step 2: Submit Payment Proof</h2>

          {(customer.monthlyCharges || 0) > 0 &&
          ((customer.paidAmount || 0) >= (customer.monthlyCharges || 0) ||
            customer.membershipStatus === 'active') ? (
            <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs text-emerald-950">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <div>
                <p className="font-bold">Payment Completed &amp; Verified</p>
                <p className="mt-0.5 text-emerald-800">
                  Your membership payment has been completed and verified. Payment details and start date are now locked and cannot be updated.
                </p>
              </div>
            </div>
          ) : myPayments.some((p) => p.status === 'pending') ? (
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-950">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <div>
                <p className="font-bold">Payment Submitted — Under Admin Verification</p>
                <p className="mt-0.5 text-amber-800">
                  Your UTR proof is currently being verified. You cannot update or re-submit payment while verification is pending.
                </p>
              </div>
            </div>
          ) : (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              Important: Uploading a screenshot or UTR does not confirm payment automatically. Admin marks it Verified after checking the bank statement.
            </p>
          )}

          {(!savedMobileValid || !savedAddressValid || !savedAreaAvailability.isAvailable) && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-900">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
              <span>
                {!savedMobileValid
                  ? 'Payment locked: Save your 10-digit mobile number in Step 1 above before submitting payment.'
                  : !savedAddressValid
                    ? 'Payment locked: Save your complete Nagpur street/house address in Step 1 above before submitting payment.'
                    : 'Payment locked: Your pinned location is outside our active Mess Delivery Area. Update your address to a covered Nagpur zone.'}
              </span>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Paid Amount (₹)"
              type="number"
              min={1}
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
              required
            />
            <Input
              label="UTR / Reference Number"
              placeholder="e.g. 434519002311"
              value={utr}
              onChange={(e) => setUtr(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-stone-700">
              Payment Screenshot ({settings.screenshotRequired ? 'Required' : 'Optional'})
            </label>
            <input
              type="file"
              accept="image/png,image/jpeg,image/jpg,image/webp"
              disabled={uploadingProof}
              onChange={handleFileChange}
              className="block w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-xs text-stone-600 file:mr-3 file:rounded file:border-0 file:bg-brand-50 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-brand-700 disabled:opacity-50"
            />
            {uploadingProof && (
              <p className="mt-1.5 text-xs font-medium text-brand-700">Uploading screenshot...</p>
            )}
            {screenshotUrl && !uploadingProof && (
              <img
                src={screenshotUrl}
                alt="Payment proof preview"
                className="mt-2 h-28 rounded-lg border border-stone-200 object-contain"
              />
            )}
          </div>

          <Input
            label="Note (Optional)"
            placeholder="e.g. Paid via GPay for December cycle"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />

          {(() => {
            const isPaidDone =
              (customer.monthlyCharges || 0) > 0 &&
              ((customer.paidAmount || 0) >= (customer.monthlyCharges || 0) ||
                customer.membershipStatus === 'active')
            const hasPending = myPayments.some((p) => p.status === 'pending')
            return (
              <Button
                type="submit"
                className="w-full"
                disabled={uploadingProof || !canCompletePayment || isPaidDone || hasPending}
              >
                {isPaidDone
                  ? 'Payment Completed (Locked)'
                  : hasPending
                    ? 'Payment Proof Under Verification'
                    : uploadingProof
                      ? 'Uploading Screenshot...'
                      : !savedAddressValid
                        ? 'Save Delivery Address Above to Pay'
                        : !savedAreaAvailability.isAvailable
                          ? 'Location Outside Mess Delivery Area'
                          : 'Submit Proof for Verification'}
              </Button>
            )
          })()}
        </form>
      </div>

      {/* Payment History */}
      <div>
        <h2 className="mb-3 text-base font-bold text-stone-900">Payment History</h2>
        <Table
          rowKey="id"
          data={myPayments}
          columns={[
            { key: 'createdAt', header: 'Date' },
            {
              key: 'amount',
              header: 'Amount',
              render: (row) => <span className="font-semibold tabular-nums">₹{row.amount.toLocaleString('en-IN')}</span>,
            },
            { key: 'type', header: 'Method', render: (row) => <span className="uppercase">{row.type}</span> },
            { key: 'utr', header: 'UTR / Ref', render: (row) => <code className="font-mono text-xs">{row.utr}</code> },
            { key: 'status', header: 'Status', render: (row) => <Badge status={row.status} /> },
            { key: 'note', header: 'Admin / Note' },
          ]}
        />
      </div>
    </div>
  )
}
