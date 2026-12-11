import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { AlertCircle, ArrowRight, IndianRupee, Truck, Users, Utensils } from 'lucide-react'
import Badge from '../../components/ui/Badge'
import EmptyState from '../../components/ui/EmptyState'
import useErp from '../../hooks/useErp'

export default function AdminDashboard() {
  const { customers, requests, deliveries, payments, today, getDailyMealSheet } = useErp()

  const sheet = useMemo(() => getDailyMealSheet(today), [getDailyMealSheet, today])
  const activeCount = customers.filter((c) => c.membershipStatus === 'active').length
  const pausedCount = customers.filter((c) => c.membershipStatus === 'paused').length
  const totalCollected = customers.reduce((sum, c) => sum + (c.paidAmount || 0), 0)
  const totalBilled = customers.reduce((sum, c) => sum + (c.monthlyCharges || 0), 0)
  const totalPendingBalance = Math.max(0, totalBilled - totalCollected)

  const pendingRequests = requests.filter((r) => r.status === 'pending')
  const pendingPayments = payments.filter((p) => p.status === 'pending')
  const todayDeliveries = deliveries.filter((d) => d.date === today)
  const deliveredToday = todayDeliveries.filter((d) => d.status === 'delivered').length

  const monthlyRevenueSeries = useMemo(() => {
    const byMonth = {}

    payments.forEach((p) => {
      const monthKey = (p.createdAt || today).slice(0, 7)
      if (!byMonth[monthKey]) {
        byMonth[monthKey] = { monthKey, collected: 0, pending: 0 }
      }
      if (p.status === 'verified') {
        byMonth[monthKey].collected += Number(p.amount) || 0
      } else if (p.status === 'pending') {
        byMonth[monthKey].pending += Number(p.amount) || 0
      }
    })

    customers.forEach((c) => {
      const due = Math.max(0, (Number(c.monthlyCharges) || 0) - (Number(c.paidAmount) || 0))
      if (due > 0) {
        const monthKey = (c.startDate || c.joinedAt || today).slice(0, 7)
        if (!byMonth[monthKey]) {
          byMonth[monthKey] = { monthKey, collected: 0, pending: 0 }
        }
        byMonth[monthKey].pending += due
      }
    })

    return Object.values(byMonth)
      .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
      .slice(-6)
      .map((item) => {
        const [year, month] = item.monthKey.split('-')
        const label = new Date(Number(year), Number(month) - 1, 1).toLocaleDateString('en-IN', {
          month: 'short',
          year: '2-digit',
        })
        return {
          month: label,
          collected: item.collected,
          pending: item.pending,
        }
      })
  }, [payments, customers, today])

  const zoneData = useMemo(() => {
    const counts = {}
    customers.forEach((c) => {
      if (!c.area) return
      counts[c.area] = (counts[c.area] || 0) + 1
    })
    return Object.entries(counts)
      .map(([area, count]) => ({ area, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6)
  }, [customers])

  const expiringSoon = useMemo(() => {
    const inFiveDays = new Date()
    inFiveDays.setDate(inFiveDays.getDate() + 5)
    const limit = inFiveDays.toISOString().slice(0, 10)
    return customers.filter(
      (c) => c.membershipStatus === 'active' && c.endDate >= today && c.endDate <= limit
    )
  }, [customers, today])

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Mauli Mess Nagpur — Operations Overview
          </h1>
          <p className="text-sm text-stone-500">
            Daily Lunch &amp; Dinner dispatch, active subscriptions, and UPI collection summary ({today}).
          </p>
        </div>
        <Link
          to="/admin/meals"
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-700"
        >
          Open Daily Meal Sheet
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-stone-500">
            <span>Customers</span>
            <Users className="h-4 w-4 text-brand-700" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-stone-900">{customers.length}</p>
          <p className="mt-1 text-xs text-stone-500">
            {activeCount} active · {pausedCount} paused
          </p>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-stone-500">
            <span>Today’s Tiffins</span>
            <Utensils className="h-4 w-4 text-brand-700" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-stone-900">
            {sheet.totals.lunch + sheet.totals.dinner}
          </p>
          <p className="mt-1 text-xs text-stone-500">
            Lunch: {sheet.totals.lunch} · Dinner: {sheet.totals.dinner} ({sheet.totals.extra} extra)
          </p>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-stone-500">
            <span>Today’s Deliveries</span>
            <Truck className="h-4 w-4 text-brand-700" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-stone-900">
            {deliveredToday} / {todayDeliveries.length}
          </p>
          <p className="mt-1 text-xs text-stone-500">Nagpur route drops completed</p>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-stone-500">
            <span>Collected / Pending</span>
            <IndianRupee className="h-4 w-4 text-brand-700" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-stone-900">
            ₹{totalCollected.toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-xs text-amber-700">
            ₹{totalPendingBalance.toLocaleString('en-IN')} pending balance
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-stone-200 bg-white p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-stone-900">Monthly Revenue &amp; Pending (₹)</h2>
              <p className="text-xs text-stone-500">Live verified UPI &amp; cash collections vs pending dues</p>
            </div>
          </div>
          {monthlyRevenueSeries.length === 0 ? (
            <EmptyState
              title="No revenue or billing data yet"
              description="Verified UPI/cash payments and customer subscription dues will appear here automatically."
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyRevenueSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="collected" name="Collected (₹)" fill="#25744a" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="pending" name="Pending (₹)" fill="#d97706" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-5 lg:col-span-5">
          <div className="mb-4">
            <h2 className="text-sm font-bold text-stone-900">Top Nagpur Zones</h2>
            <p className="text-xs text-stone-500">Subscribers by Nagpur locality</p>
          </div>
          {zoneData.length === 0 ? (
            <EmptyState
              title="No subscriber zones yet"
              description="Customer distribution across Nagpur localities will appear once subscribers join."
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={zoneData} layout="vertical" margin={{ left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
                  <YAxis dataKey="area" type="category" width={95} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Customers" fill="#2f8f5b" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Action Queues */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-stone-200 bg-white p-5">
          <div className="flex items-center justify-between border-b border-stone-100 pb-3">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-stone-900">
              <AlertCircle className="h-4 w-4 text-amber-600" />
              Pending UPI Proofs ({pendingPayments.length})
            </h2>
            <Link to="/admin/payments" className="text-xs font-medium text-brand-700 hover:underline">
              Verify
            </Link>
          </div>
          <div className="mt-3 space-y-2.5 text-xs">
            {pendingPayments.length === 0 ? (
              <p className="text-stone-500">All UPI submissions verified.</p>
            ) : (
              pendingPayments.map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-lg bg-stone-50 px-3 py-2">
                  <div>
                    <p className="font-semibold text-stone-900">{p.customerName}</p>
                    <p className="font-mono text-stone-500">UTR: {p.utr}</p>
                  </div>
                  <span className="font-bold tabular-nums text-stone-900">₹{p.amount}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-5">
          <div className="flex items-center justify-between border-b border-stone-100 pb-3">
            <h2 className="text-sm font-bold text-stone-900">
              Meal Requests ({pendingRequests.length})
            </h2>
            <Link to="/admin/meals" className="text-xs font-medium text-brand-700 hover:underline">
              Review
            </Link>
          </div>
          <div className="mt-3 space-y-2.5 text-xs">
            {pendingRequests.length === 0 ? (
              <p className="text-stone-500">No pending skip/pause/extra requests.</p>
            ) : (
              pendingRequests.map((r) => (
                <div key={r.id} className="flex items-center justify-between rounded-lg bg-stone-50 px-3 py-2">
                  <div>
                    <p className="font-semibold text-stone-900">{r.customerName}</p>
                    <p className="capitalize text-stone-500">
                      {r.type} · {r.slot} ({r.startDate})
                    </p>
                  </div>
                  <Badge status="pending" />
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-5">
          <div className="flex items-center justify-between border-b border-stone-100 pb-3">
            <h2 className="text-sm font-bold text-stone-900">
              Expiring Within 5 Days ({expiringSoon.length})
            </h2>
            <Link to="/admin/memberships" className="text-xs font-medium text-brand-700 hover:underline">
              Renew
            </Link>
          </div>
          <div className="mt-3 space-y-2.5 text-xs">
            {expiringSoon.length === 0 ? (
              <p className="text-stone-500">No memberships expiring soon.</p>
            ) : (
              expiringSoon.map((c) => (
                <div key={c.id} className="flex items-center justify-between rounded-lg bg-stone-50 px-3 py-2">
                  <div>
                    <p className="font-semibold text-stone-900">{c.name}</p>
                    <p className="text-stone-500">{c.area}</p>
                  </div>
                  <span className="font-mono text-amber-700">{c.endDate}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
