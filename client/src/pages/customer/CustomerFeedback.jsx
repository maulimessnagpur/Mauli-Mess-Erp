import { useState } from 'react'
import { Star } from 'lucide-react'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import useAuth from '../../hooks/useAuth'
import useErp from '../../hooks/useErp'
import useToast from '../../hooks/useToast'

export default function CustomerFeedback() {
  const { user } = useAuth()
  const { feedback, complaints, getCustomerForUser, submitFeedback, submitComplaint } = useErp()
  const { success, error } = useToast()

  const customer = getCustomerForUser(user)
  const myFeedback = feedback.filter((f) => f.customerId === customer?.id)
  const myComplaints = complaints.filter((c) => c.customerId === customer?.id)

  const [tab, setTab] = useState('feedback') // feedback | complaint
  const [fbForm, setFbForm] = useState({ category: 'food_quality', rating: 5, comment: '' })
  const [cmpForm, setCmpForm] = useState({ category: 'delivery', subject: '', description: '' })

  if (!customer) return null

  const handleFeedback = (e) => {
    e.preventDefault()
    try {
      submitFeedback({ customerId: customer.id, ...fbForm })
      success('Thank you for your feedback!')
      setFbForm({ category: 'food_quality', rating: 5, comment: '' })
    } catch (err) {
      error(err.message)
    }
  }

  const handleComplaint = (e) => {
    e.preventDefault()
    try {
      submitComplaint({ customerId: customer.id, ...cmpForm })
      success('Complaint ticket logged. Our Nagpur team will respond shortly.')
      setCmpForm({ category: 'delivery', subject: '', description: '' })
    } catch (err) {
      error(err.message)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">Feedback &amp; Complaints</h1>
        <p className="mt-0.5 text-sm text-stone-500">
          Rate meal quality and hygiene, or raise a support ticket for quick resolution.
        </p>
      </div>

      <div className="inline-flex gap-1 rounded-lg border border-stone-200 bg-white p-1">
        <button
          type="button"
          onClick={() => setTab('feedback')}
          className={`rounded-md px-4 py-1.5 text-xs font-semibold ${
            tab === 'feedback' ? 'bg-brand-600 text-white' : 'text-stone-600 hover:bg-stone-100'
          }`}
        >
          Meal Feedback
        </button>
        <button
          type="button"
          onClick={() => setTab('complaint')}
          className={`rounded-md px-4 py-1.5 text-xs font-semibold ${
            tab === 'complaint' ? 'bg-brand-600 text-white' : 'text-stone-600 hover:bg-stone-100'
          }`}
        >
          Raise Complaint ({myComplaints.length})
        </button>
      </div>

      {tab === 'feedback' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={handleFeedback} className="space-y-4 rounded-xl border border-stone-200 bg-white p-5 lg:col-span-5">
            <h2 className="text-base font-bold text-stone-900">Share Feedback</h2>
            <Select
              label="Category"
              value={fbForm.category}
              onChange={(e) => setFbForm({ ...fbForm, category: e.target.value })}
              options={[
                { value: 'food_quality', label: 'Food Taste & Quality' },
                { value: 'quantity', label: 'Portion / Quantity' },
                { value: 'hygiene', label: 'Packaging & Hygiene' },
                { value: 'delivery', label: 'Delivery Punctuality' },
              ]}
            />

            <div>
              <label className="mb-1.5 block text-sm font-medium text-stone-700">Rating</label>
              <div className="flex gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setFbForm({ ...fbForm, rating: n })}
                    className={`rounded-lg border p-2 ${
                      fbForm.rating >= n
                        ? 'border-amber-300 bg-amber-50 text-amber-500'
                        : 'border-stone-200 bg-white text-stone-300'
                    }`}
                  >
                    <Star className="h-4 w-4 fill-current" />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-stone-700">Comments</label>
              <textarea
                rows={3}
                required
                value={fbForm.comment}
                onChange={(e) => setFbForm({ ...fbForm, comment: e.target.value })}
                placeholder="Share what you liked or what we can improve..."
                className="block w-full rounded-md border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-brand-500 focus:outline-none"
              />
            </div>

            <Button type="submit" className="w-full">
              Submit Feedback
            </Button>
          </form>

          <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-5 lg:col-span-7">
            <h2 className="text-base font-bold text-stone-900">Your Previous Ratings</h2>
            {myFeedback.length === 0 ? (
              <p className="py-8 text-center text-sm text-stone-500">No feedback submitted yet.</p>
            ) : (
              myFeedback.map((fb) => (
                <div key={fb.id} className="rounded-lg border border-stone-200 p-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold capitalize text-brand-700">
                      {fb.category.replace(/_/g, ' ')}
                    </span>
                    <span className="font-semibold text-amber-600">{fb.rating} / 5 ★</span>
                  </div>
                  <p className="mt-1.5 text-sm text-stone-700">{fb.comment}</p>
                  <p className="mt-1 text-xs text-stone-400">{fb.createdAt}</p>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={handleComplaint} className="space-y-4 rounded-xl border border-stone-200 bg-white p-5 lg:col-span-5">
            <h2 className="text-base font-bold text-stone-900">Raise a Complaint Ticket</h2>
            <Select
              label="Issue Type"
              value={cmpForm.category}
              onChange={(e) => setCmpForm({ ...cmpForm, category: e.target.value })}
              options={[
                { value: 'delivery', label: 'Late / Missing Delivery' },
                { value: 'food_quality', label: 'Food Quality / Taste' },
                { value: 'quantity', label: 'Missing Item / Quantity' },
                { value: 'billing', label: 'Billing / Payment' },
              ]}
            />
            <Input
              label="Subject"
              placeholder="Short summary of the issue"
              value={cmpForm.subject}
              onChange={(e) => setCmpForm({ ...cmpForm, subject: e.target.value })}
              required
            />
            <div>
              <label className="mb-1 block text-sm font-medium text-stone-700">Details</label>
              <textarea
                rows={4}
                required
                value={cmpForm.description}
                onChange={(e) => setCmpForm({ ...cmpForm, description: e.target.value })}
                placeholder="Mention date, meal slot (Lunch/Dinner), and details..."
                className="block w-full rounded-md border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-brand-500 focus:outline-none"
              />
            </div>
            <Button type="submit" className="w-full">
              Log Complaint
            </Button>
          </form>

          <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-5 lg:col-span-7">
            <h2 className="text-base font-bold text-stone-900">Complaint Tickets</h2>
            {myComplaints.length === 0 ? (
              <p className="py-8 text-center text-sm text-stone-500">No complaints raised.</p>
            ) : (
              myComplaints.map((cmp) => (
                <div key={cmp.id} className="rounded-lg border border-stone-200 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-stone-900">{cmp.subject}</span>
                    <Badge status={cmp.status} />
                  </div>
                  <p className="mt-1 text-xs text-stone-600">{cmp.description}</p>
                  {cmp.adminResponse && (
                    <div className="mt-2 rounded bg-brand-50 px-3 py-2 text-xs text-brand-900">
                      <strong>Admin Reply:</strong> {cmp.adminResponse}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
