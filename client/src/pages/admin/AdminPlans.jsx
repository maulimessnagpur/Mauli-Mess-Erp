import { useState } from 'react'
import { Copy, Eye, EyeOff, Pencil, Plus, Star, Trash2 } from 'lucide-react'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import Input from '../../components/ui/Input'
import Modal from '../../components/ui/Modal'
import Select from '../../components/ui/Select'
import useErp from '../../hooks/useErp'
import useToast from '../../hooks/useToast'

const EMPTY_PLAN_FORM = {
  id: '',
  name: '',
  description: '',
  slotsType: 'both',
  schedule: 'mon_sat',
  durationDays: 30,
  price: 3000,
  badgeText: 'Most Popular',
  featuresText: 'Fresh home-style pure-veg tiffin\nSkip / pause requests supported\nDoorstep delivery across Nagpur',
  sortOrder: 10,
  popular: false,
  active: true,
}

export default function AdminPlans() {
  const { customers, plans, savePlan, deletePlan } = useErp()
  const { success } = useToast()

  const [slotFilter, setSlotFilter] = useState('all')
  const [planModal, setPlanModal] = useState(false)
  const [planForm, setPlanForm] = useState(EMPTY_PLAN_FORM)

  const filteredPlans = plans.filter((p) => {
    if (slotFilter === 'both') return p.slots?.includes('lunch') && p.slots?.includes('dinner')
    if (slotFilter === 'lunch') return p.slots?.length === 1 && p.slots[0] === 'lunch'
    if (slotFilter === 'dinner') return p.slots?.length === 1 && p.slots[0] === 'dinner'
    if (slotFilter === 'hidden') return p.active === false
    return true
  })

  const openNewPlanModal = () => {
    setPlanForm({
      ...EMPTY_PLAN_FORM,
      sortOrder: (plans.length + 1) * 10,
    })
    setPlanModal(true)
  }

  const openEditPlanModal = (plan) => {
    const slotsType =
      plan.slots?.includes('lunch') && plan.slots?.includes('dinner')
        ? 'both'
        : plan.slots?.[0] === 'dinner'
          ? 'dinner'
          : 'lunch'
    setPlanForm({
      id: plan.id,
      name: plan.name || '',
      description: plan.description || '',
      slotsType,
      schedule: plan.schedule || 'mon_sat',
      durationDays: plan.durationDays || 30,
      price: plan.price || 0,
      badgeText: plan.badgeText || 'Most Popular',
      featuresText: Array.isArray(plan.features) ? plan.features.join('\n') : '',
      sortOrder: plan.sortOrder ?? 10,
      popular: Boolean(plan.popular),
      active: plan.active !== false,
    })
    setPlanModal(true)
  }

  const handleDuplicatePlan = (plan) => {
    savePlan({
      ...plan,
      id: `plan-${Date.now()}`,
      name: `${plan.name} (Copy)`,
      popular: false,
      sortOrder: (plan.sortOrder ?? 10) + 1,
    })
    success(`Duplicated "${plan.name}"!`)
  }

  const handleSavePlan = (e) => {
    e.preventDefault()
    const slots =
      planForm.slotsType === 'both'
        ? ['lunch', 'dinner']
        : planForm.slotsType === 'lunch'
          ? ['lunch']
          : ['dinner']
    const features = planForm.featuresText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)

    savePlan({
      ...(planForm.id ? { id: planForm.id } : {}),
      name: planForm.name.trim(),
      description: planForm.description.trim(),
      slots,
      schedule: planForm.schedule,
      durationDays: Number(planForm.durationDays),
      price: Number(planForm.price),
      badgeText: planForm.badgeText.trim() || 'Most Popular',
      features,
      sortOrder: Number(planForm.sortOrder || 10),
      popular: Boolean(planForm.popular),
      active: Boolean(planForm.active),
    })
    success(planForm.id ? `Plan "${planForm.name}" updated!` : `Plan "${planForm.name}" created!`)
    setPlanModal(false)
    setPlanForm(EMPTY_PLAN_FORM)
  }

  const handleDeletePlan = (plan) => {
    if (!window.confirm(`Delete "${plan.name}"? Existing subscribers keep their records, and the plan is removed from the catalog.`)) {
      return
    }
    deletePlan(plan.id)
    success(`Deleted "${plan.name}".`)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Subscription Plans
          </h1>
          <p className="text-sm text-stone-500">
            Create and customize tiffin packages—edit pricing, duration, meal slots, schedule, bullet highlights, badges, and public visibility.
          </p>
        </div>

        <Button size="sm" onClick={openNewPlanModal}>
          <Plus className="h-4 w-4" />
          New Plan
        </Button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {[
          { id: 'all', label: `All Plans (${plans.length})` },
          { id: 'both', label: 'Lunch + Dinner' },
          { id: 'lunch', label: 'Lunch Only' },
          { id: 'dinner', label: 'Dinner Only' },
          { id: 'hidden', label: 'Hidden' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSlotFilter(tab.id)}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              slotFilter === tab.id
                ? 'bg-stone-900 text-white'
                : 'border border-stone-200 bg-white text-stone-600'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filteredPlans.length === 0 ? (
        <EmptyState
          title="No plans match this filter"
          description="Create a new meal subscription plan or switch to All Plans."
          action={
            <Button size="sm" onClick={openNewPlanModal}>
              <Plus className="h-4 w-4" />
              New Plan
            </Button>
          }
        />
      ) : (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filteredPlans.map((p) => {
          const isActive = p.active !== false
          const subscriberCount = customers.filter((c) => c.planId === p.id && c.membershipStatus === 'active').length
          return (
            <div
              key={p.id}
              className={`flex flex-col justify-between rounded-xl border p-5 transition-opacity ${
                isActive ? 'border-stone-200 bg-white' : 'border-dashed border-stone-300 bg-stone-50/80 opacity-75'
              }`}
            >
              <div>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h2 className="text-base font-bold text-stone-900">{p.name}</h2>
                  <div className="flex items-center gap-1.5">
                    {!isActive && <Badge status="paused">Hidden</Badge>}
                    {p.popular && <Badge status="active">{p.badgeText || 'Popular'}</Badge>}
                  </div>
                </div>
                <p className="mt-1 text-xs text-stone-600">{p.description}</p>
                <div className="mt-3 flex items-baseline justify-between">
                  <p className="text-xl font-bold tabular-nums text-stone-900">
                    ₹{Number(p.price || 0).toLocaleString('en-IN')}{' '}
                    <span className="text-xs font-normal text-stone-500">/ {p.durationDays}d</span>
                  </p>
                  <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-600">
                    {subscriberCount} active
                  </span>
                </div>
                <p className="mt-1 text-xs capitalize text-brand-700">
                  Slots: {p.slots.join(' + ')} · {p.schedule === 'daily' ? 'Daily (7d)' : 'Mon–Sat'} · Order #{p.sortOrder ?? 10}
                </p>
                {Array.isArray(p.features) && p.features.length > 0 && (
                  <ul className="mt-2.5 space-y-1 border-t border-stone-100 pt-2 text-xs text-stone-600">
                    {p.features.map((feat, idx) => (
                      <li key={idx}>• {feat}</li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-stone-100 pt-3">
                <Button size="sm" variant="secondary" onClick={() => openEditPlanModal(p)}>
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  title="Toggle Popular Badge"
                  onClick={() => {
                    savePlan({ ...p, popular: !p.popular })
                    success(!p.popular ? `Marked "${p.name}" as Popular` : `Removed Popular badge from "${p.name}"`)
                  }}
                >
                  <Star className={`h-3.5 w-3.5 ${p.popular ? 'fill-amber-400 text-amber-500' : ''}`} />
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  title={isActive ? 'Hide from Customers' : 'Publish to Customers'}
                  onClick={() => {
                    savePlan({ ...p, active: !isActive })
                    success(isActive ? `Hidden "${p.name}" from public catalog` : `Published "${p.name}"`)
                  }}
                >
                  {isActive ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  title="Duplicate Plan"
                  onClick={() => handleDuplicatePlan(p)}
                >
                  <Copy className="h-3.5 w-3.5" />
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  title="Delete Plan"
                  onClick={() => handleDeletePlan(p)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )
        })}
      </div>
      )}

      <Modal
        open={planModal}
        onClose={() => setPlanModal(false)}
        title={planForm.id ? `Edit Plan — ${planForm.name}` : 'Create Lunch / Dinner Plan'}
      >
        <form onSubmit={handleSavePlan} className="space-y-4">
          <Input
            label="Plan Name"
            placeholder="e.g. Corporate Lunch Pack"
            value={planForm.name}
            onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
            required
          />
          <Input
            label="Description"
            placeholder="Short summary displayed on plan cards"
            value={planForm.description}
            onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })}
            required
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              label="Meal Slots"
              value={planForm.slotsType}
              onChange={(e) => setPlanForm({ ...planForm, slotsType: e.target.value })}
              options={[
                { value: 'both', label: 'Lunch + Dinner' },
                { value: 'lunch', label: 'Lunch Only' },
                { value: 'dinner', label: 'Dinner Only' },
              ]}
            />
            <Select
              label="Schedule"
              value={planForm.schedule}
              onChange={(e) => setPlanForm({ ...planForm, schedule: e.target.value })}
              options={[
                { value: 'mon_sat', label: 'Mon–Sat' },
                { value: 'daily', label: 'Daily (7 Days)' },
              ]}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Input
              label="Duration (Days)"
              type="number"
              min={1}
              value={planForm.durationDays}
              onChange={(e) => setPlanForm({ ...planForm, durationDays: e.target.value })}
              required
            />
            <Input
              label="Price (₹)"
              type="number"
              min={0}
              value={planForm.price}
              onChange={(e) => setPlanForm({ ...planForm, price: e.target.value })}
              required
            />
            <Input
              label="Display Order"
              type="number"
              min={1}
              value={planForm.sortOrder}
              onChange={(e) => setPlanForm({ ...planForm, sortOrder: e.target.value })}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Highlight Badge Label"
              placeholder="e.g. Most Popular, Best Value"
              value={planForm.badgeText}
              onChange={(e) => setPlanForm({ ...planForm, badgeText: e.target.value })}
            />
            <div className="flex flex-col justify-end gap-2 pb-1 text-xs font-medium text-stone-700">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={planForm.popular}
                  onChange={(e) => setPlanForm({ ...planForm, popular: e.target.checked })}
                  className="rounded border-stone-300 text-brand-600"
                />
                Highlight as Popular / Featured
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={planForm.active}
                  onChange={(e) => setPlanForm({ ...planForm, active: e.target.checked })}
                  className="rounded border-stone-300 text-brand-600"
                />
                Visible to Customers &amp; Public Site
              </label>
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-stone-700">
              Plan Bullet Highlights (One per line)
            </label>
            <textarea
              rows={3}
              value={planForm.featuresText}
              onChange={(e) => setPlanForm({ ...planForm, featuresText: e.target.value })}
              placeholder="e.g. 5 Rotis + Dal + Rice + 2 Sabjis&#10;Skip / pause requests supported"
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs text-stone-900 focus:border-brand-600 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setPlanModal(false)}>
              Cancel
            </Button>
            <Button type="submit">{planForm.id ? 'Save Plan Changes' : 'Create Plan'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
