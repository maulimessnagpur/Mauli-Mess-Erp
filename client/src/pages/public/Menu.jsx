import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Clock, Utensils } from 'lucide-react'
import useErp from '../../hooks/useErp'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import PureVegBadge from '../../components/PureVegBadge'

export default function Menu() {
  const { settings, weeklyMenu } = useErp()
  const menuList = weeklyMenu || []
  const rotationNotes = Array.isArray(settings.monthlyRotationNotes) ? settings.monthlyRotationNotes : []
  const [view, setView] = useState('weekly') // weekly | monthly
  const [slotFilter, setSlotFilter] = useState('all') // all | lunch | dinner

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-stone-200 pb-6 md:flex-row md:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-brand-700">
              Nagpur Kitchen Rotation
            </span>
            <PureVegBadge />
          </div>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-stone-900">
            Weekly &amp; Monthly Pure-Veg Menu
          </h1>
          <p className="mt-1.5 text-sm text-stone-600">
            Fresh Vidarbha home-style Lunch and Dinner prepared daily for Nagpur subscribers.
          </p>
        </div>

        <Link to="/plans">
          <Button>View Subscription Plans</Button>
        </Link>
      </div>

      {/* Controls */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5 rounded-lg border border-stone-200 bg-white p-1">
          {[
            { id: 'weekly', label: 'Weekly Menu' },
            { id: 'monthly', label: 'Monthly Rotation' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setView(tab.id)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                view === tab.id ? 'bg-brand-600 text-white' : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {view === 'weekly' && (
          <div className="flex gap-1.5 rounded-lg border border-stone-200 bg-white p-1">
            {[
              { id: 'all', label: 'Lunch + Dinner' },
              { id: 'lunch', label: 'Lunch Only' },
              { id: 'dinner', label: 'Dinner Only' },
            ].map((slot) => (
              <button
                key={slot.id}
                type="button"
                onClick={() => setSlotFilter(slot.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  slotFilter === slot.id ? 'bg-stone-900 text-white' : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                {slot.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {view === 'weekly' ? (
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {menuList.map((entry) => (
            <div key={entry.day} className="rounded-xl border border-stone-200 bg-white p-5">
              <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                <h2 className="text-lg font-bold text-stone-900">{entry.day}</h2>
                <span className="text-xs font-medium text-stone-500">Fresh Batch</span>
              </div>

              <div className="mt-4 space-y-4">
                {(slotFilter === 'all' || slotFilter === 'lunch') && (
                  <div>
                    <div className="flex items-center justify-between">
                      <Badge status="active">Lunch</Badge>
                      <span className="flex items-center gap-1 text-xs text-stone-500">
                        <Clock className="h-3.5 w-3.5" />
                        {settings.lunchWindow}
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-medium text-stone-900">{entry.lunch.main}</p>
                    <p className="mt-0.5 text-xs text-stone-500">Sides: {entry.lunch.sides}</p>
                  </div>
                )}

                {(slotFilter === 'all' || slotFilter === 'dinner') && (
                  <div className={slotFilter === 'all' ? 'border-t border-stone-100 pt-3' : ''}>
                    <div className="flex items-center justify-between">
                      <Badge status="extra">Dinner</Badge>
                      <span className="flex items-center gap-1 text-xs text-stone-500">
                        <Clock className="h-3.5 w-3.5" />
                        {settings.dinnerWindow}
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-medium text-stone-900">{entry.dinner.main}</p>
                    <p className="mt-0.5 text-xs text-stone-500">Sides: {entry.dinner.sides}</p>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-8 space-y-4">
          {rotationNotes.map((item) => (
            <div key={item.week} className="rounded-xl border border-stone-200 bg-white p-6">
              <div className="flex items-center gap-2 text-brand-700">
                <Utensils className="h-4 w-4" />
                <h2 className="text-base font-bold text-stone-900">{item.week}</h2>
              </div>
              <p className="mt-2 text-sm text-stone-700">{item.highlight}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
