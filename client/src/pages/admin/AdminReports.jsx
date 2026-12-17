import { useEffect, useMemo, useState } from 'react'
import { Download } from 'lucide-react'
import {
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  BarChart,
  Bar,
} from 'recharts'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import Select from '../../components/ui/Select'
import useErp from '../../hooks/useErp'
import useToast from '../../hooks/useToast'
import { erpApi } from '../../api/erp.api'

const PIE_COLORS = ['#25744a', '#d97706', '#dc2626', '#64748b']

export default function AdminReports() {
  const { customers, payments, complaints, feedback, today, getDailyMealSheet, updateComplaint } = useErp()
  const { success, error } = useToast()

  const [tab, setTab] = useState('analytics') // analytics | complaints | inquiries
  const [replyDrafts, setReplyDrafts] = useState({})
  const [statusDrafts, setStatusDrafts] = useState({})
  const [inquiries, setInquiries] = useState([])
  const [loadingInquiries, setLoadingInquiries] = useState(false)
  const [inquiryNotes, setInquiryNotes] = useState({})
  const [inquiryStatuses, setInquiryStatuses] = useState({})

  useEffect(() => {
    if (tab !== 'inquiries') return
    let cancelled = false
    erpApi
      .getInquiries()
      .then((list) => {
        if (!cancelled) setInquiries(Array.isArray(list) ? list : [])
      })
      .catch(() => {
        if (!cancelled) error('Could not load contact inquiries.')
      })
      .finally(() => {
        if (!cancelled) setLoadingInquiries(false)
      })
    return () => {
      cancelled = true
    }
  }, [tab, error])

  const sheet = useMemo(() => getDailyMealSheet(today), [getDailyMealSheet, today])

  const membershipMix = useMemo(() => {
    const counts = { active: 0, paused: 0, expired: 0 }
    customers.forEach((c) => {
      counts[c.membershipStatus] = (counts[c.membershipStatus] || 0) + 1
    })
    return [
      { name: 'Active', value: counts.active },
      { name: 'Paused', value: counts.paused },
      { name: 'Expired', value: counts.expired },
    ]
  }, [customers])

  const mealComparison = [
    { slot: 'Lunch', regular: sheet.totals.lunch, skipped: sheet.rows.filter((r) => r.lunchState === 'skipped').length },
    { slot: 'Dinner', regular: sheet.totals.dinner, skipped: sheet.rows.filter((r) => r.dinnerState === 'skipped').length },
  ]

  const exportCsv = () => {
    const headers = ['Customer', 'Mobile', 'Nagpur Zone', 'Status', 'Monthly Charge', 'Paid', 'Pending']
    const rows = customers.map((c) => [
      `"${c.name}"`,
      c.mobile,
      `"${c.area}"`,
      c.membershipStatus,
      c.monthlyCharges,
      c.paidAmount,
      Math.max(0, c.monthlyCharges - c.paidAmount),
    ])
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `mauli-mess-nagpur-report-${today}.csv`
    link.click()
    URL.revokeObjectURL(url)
    success('Exported Nagpur customer balance CSV!')
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Reports, Feedback &amp; Complaints
          </h1>
          <p className="text-sm text-stone-500">
            Revenue collections, Nagpur zone balances, Lunch vs Dinner prep stats, and customer support.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="inline-flex rounded-lg border border-stone-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setTab('analytics')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                tab === 'analytics' ? 'bg-brand-600 text-white' : 'text-stone-600'
              }`}
            >
              Reports &amp; Charts
            </button>
            <button
              type="button"
              onClick={() => setTab('complaints')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                tab === 'complaints' ? 'bg-brand-600 text-white' : 'text-stone-600'
              }`}
            >
              Complaints &amp; Feedback ({complaints.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setLoadingInquiries(true)
                setTab('inquiries')
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                tab === 'inquiries' ? 'bg-brand-600 text-white' : 'text-stone-600'
              }`}
            >
              Contact Inquiries
            </button>
          </div>
          <Button size="sm" variant="secondary" onClick={exportCsv}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        </div>
      </div>

      {tab === 'analytics' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-stone-200 bg-white p-5 lg:col-span-6">
            <h2 className="mb-4 text-sm font-bold text-stone-900">Membership Status Breakdown</h2>
            {customers.length === 0 ? (
              <EmptyState
                title="No subscribers yet"
                description="Active, paused, and expired membership ratios will appear here once customers register."
              />
            ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={membershipMix} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={85} label>
                    {membershipMix.map((entry, index) => (
                      <Cell key={entry.name} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
            )}
          </div>

          <div className="rounded-xl border border-stone-200 bg-white p-5 lg:col-span-6">
            <h2 className="mb-4 text-sm font-bold text-stone-900">Today’s Lunch vs Dinner Volume</h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={mealComparison}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                  <XAxis dataKey="slot" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="regular" name="Prepared Tiffins" fill="#25744a" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="skipped" name="Skipped" fill="#d97706" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-stone-200 bg-white p-5 lg:col-span-12">
            <h2 className="mb-3 text-sm font-bold text-stone-900">
              Verified Collections Summary ({payments.filter((p) => p.status === 'verified').length} receipts)
            </h2>
            <div className="grid gap-4 sm:grid-cols-3 text-sm">
              <div className="rounded-lg bg-stone-50 p-4">
                <span className="text-xs text-stone-500">Total Billed</span>
                <p className="mt-1 text-lg font-bold tabular-nums text-stone-900">
                  ₹{customers.reduce((s, c) => s + c.monthlyCharges, 0).toLocaleString('en-IN')}
                </p>
              </div>
              <div className="rounded-lg bg-stone-50 p-4">
                <span className="text-xs text-stone-500">Collected</span>
                <p className="mt-1 text-lg font-bold tabular-nums text-brand-700">
                  ₹{customers.reduce((s, c) => s + c.paidAmount, 0).toLocaleString('en-IN')}
                </p>
              </div>
              <div className="rounded-lg bg-stone-50 p-4">
                <span className="text-xs text-stone-500">Outstanding Dues</span>
                <p className="mt-1 text-lg font-bold tabular-nums text-amber-700">
                  ₹{customers.reduce((s, c) => s + Math.max(0, c.monthlyCharges - c.paidAmount), 0).toLocaleString('en-IN')}
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : tab === 'complaints' ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-5">
            <h2 className="text-base font-bold text-stone-900">Customer Complaints</h2>
            {complaints.length === 0 ? (
              <EmptyState
                title="No customer complaints"
                description="Any service or delivery issues reported by subscribers will appear here."
              />
            ) : (
            complaints.map((cmp) => (
              <div key={cmp.id} className="space-y-2 rounded-lg border border-stone-200 p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-stone-900">{cmp.subject}</span>
                  <Badge status={cmp.status} />
                </div>
                <p className="text-stone-500">
                  {cmp.customerName} · {cmp.createdAt}
                </p>
                <p className="text-stone-700">{cmp.description}</p>

                <div className="grid gap-2 pt-2 sm:grid-cols-3">
                  <Select
                    value={statusDrafts[cmp.id] || cmp.status}
                    onChange={(e) => setStatusDrafts({ ...statusDrafts, [cmp.id]: e.target.value })}
                    options={[
                      { value: 'open', label: 'Open' },
                      { value: 'in_progress', label: 'In Progress' },
                      { value: 'resolved', label: 'Resolved' },
                    ]}
                  />
                  <input
                    type="text"
                    placeholder="Admin response..."
                    value={replyDrafts[cmp.id] ?? cmp.adminResponse}
                    onChange={(e) => setReplyDrafts({ ...replyDrafts, [cmp.id]: e.target.value })}
                    className="sm:col-span-2 rounded-md border border-stone-300 px-2.5 py-1.5 text-xs"
                  />
                </div>
                <Button
                  size="sm"
                  onClick={() => {
                    updateComplaint(
                      cmp.id,
                      statusDrafts[cmp.id] || cmp.status,
                      replyDrafts[cmp.id] ?? cmp.adminResponse
                    )
                    success('Complaint updated!')
                  }}
                >
                  Save Response
                </Button>
              </div>
            ))
            )}
          </div>

          <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-5">
            <h2 className="text-base font-bold text-stone-900">Recent Meal Feedback</h2>
            {feedback.length === 0 ? (
              <EmptyState
                title="No meal feedback yet"
                description="Ratings and comments submitted by customers will appear here."
              />
            ) : (
            feedback.map((fb) => (
              <div key={fb.id} className="rounded-lg border border-stone-200 p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-stone-900">{fb.customerName}</span>
                  <span className="font-semibold text-amber-600">{fb.rating} / 5 ★</span>
                </div>
                <p className="mt-1 capitalize text-brand-700">{fb.category.replace(/_/g, ' ')}</p>
                <p className="mt-1 text-sm text-stone-700">{fb.comment}</p>
              </div>
            ))
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-5">
          <h2 className="text-base font-bold text-stone-900">Contact Desk Inquiries</h2>
          {loadingInquiries ? (
            <p className="py-6 text-center text-xs text-stone-500">Loading inquiries…</p>
          ) : inquiries.length === 0 ? (
            <EmptyState
              title="No inquiries yet"
              description="Messages submitted from the public Contact Desk will appear here."
            />
          ) : (
            inquiries.map((inq) => (
              <div key={inq.id} className="space-y-2 rounded-lg border border-stone-200 p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-sm font-bold text-stone-900">{inq.name}</span>
                    <span className="ml-2 font-mono text-stone-500">{inq.mobile}</span>
                    {inq.area && <span className="ml-2 text-brand-700">· {inq.area}</span>}
                  </div>
                  <Badge status={inq.status === 'new' ? 'open' : inq.status === 'contacted' ? 'in_progress' : 'resolved'}>
                    {inq.status}
                  </Badge>
                </div>
                <p className="text-stone-700">{inq.message}</p>
                <div className="grid gap-2 pt-2 sm:grid-cols-3">
                  <Select
                    value={inquiryStatuses[inq.id] || inq.status}
                    onChange={(e) => setInquiryStatuses({ ...inquiryStatuses, [inq.id]: e.target.value })}
                    options={[
                      { value: 'new', label: 'New' },
                      { value: 'contacted', label: 'Contacted' },
                      { value: 'resolved', label: 'Resolved' },
                    ]}
                  />
                  <input
                    type="text"
                    placeholder="Admin follow-up note..."
                    value={inquiryNotes[inq.id] ?? inq.adminNote ?? ''}
                    onChange={(e) => setInquiryNotes({ ...inquiryNotes, [inq.id]: e.target.value })}
                    className="sm:col-span-2 rounded-md border border-stone-300 px-2.5 py-1.5 text-xs"
                  />
                </div>
                <Button
                  size="sm"
                  onClick={async () => {
                    try {
                      const updated = await erpApi.updateInquiry(inq.id, {
                        status: inquiryStatuses[inq.id] || inq.status,
                        adminNote: inquiryNotes[inq.id] ?? inq.adminNote ?? '',
                      })
                      setInquiries((prev) => prev.map((item) => (item.id === inq.id ? updated : item)))
                      success('Inquiry updated!')
                    } catch {
                      error('Could not update inquiry.')
                    }
                  }}
                >
                  Save Inquiry Status
                </Button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}
