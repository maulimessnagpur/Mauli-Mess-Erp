import dotenv from 'dotenv'
import mongoose from 'mongoose'
import connectDB from './config/database.js'
import User from './models/User.js'
import Customer from './models/Customer.js'
import Plan from './models/Plan.js'
import Membership from './models/Membership.js'
import { bulkSetSettings, defaultSettings } from './models/Setting.js'

dotenv.config({ path: '.env' })

async function seed() {
  await connectDB()

  // 1. Seed default settings (22 Nagpur zones + Lunch/Dinner schedule)
  await bulkSetSettings(
    Object.entries(defaultSettings).map(([key, value]) => ({ key, value }))
  )

  // 2. Seed Lunch & Dinner plans (no breakfast)
  const plansData = [
    {
      code: 'plan-ld-daily',
      name: 'Lunch + Dinner (Daily)',
      description: 'Home-style Lunch and Dinner delivered all 7 days across Nagpur.',
      slots: ['lunch', 'dinner'],
      schedule: 'daily',
      durationDays: 30,
      price: 3600,
      popular: false,
    },
    {
      code: 'plan-ld-monsat',
      name: 'Lunch + Dinner (Mon–Sat)',
      description: 'Popular choice for students and professionals in Nagpur; Sundays off.',
      slots: ['lunch', 'dinner'],
      schedule: 'mon_sat',
      durationDays: 30,
      price: 3100,
      popular: true,
    },
    {
      code: 'plan-l-daily',
      name: 'Lunch Only (Daily)',
      description: 'Fresh afternoon tiffin delivered every day.',
      slots: ['lunch'],
      schedule: 'daily',
      durationDays: 30,
      price: 1950,
    },
    {
      code: 'plan-l-monsat',
      name: 'Lunch Only (Mon–Sat)',
      description: 'Afternoon office & hostel tiffin Monday through Saturday.',
      slots: ['lunch'],
      schedule: 'mon_sat',
      durationDays: 30,
      price: 1650,
    },
    {
      code: 'plan-d-daily',
      name: 'Dinner Only (Daily)',
      description: 'Comforting evening meal delivered daily.',
      slots: ['dinner'],
      schedule: 'daily',
      durationDays: 30,
      price: 1950,
    },
    {
      code: 'plan-trial-15',
      name: '15-Day Trial (Lunch + Dinner)',
      description: '15-day Lunch & Dinner starter pack.',
      slots: ['lunch', 'dinner'],
      schedule: 'daily',
      durationDays: 15,
      price: 1850,
    },
  ]

  for (const p of plansData) {
    await Plan.findOneAndUpdate({ code: p.code }, p, { upsert: true, new: true })
  }

  // 3. Seed staff & sample Nagpur customer
  const seedUsers = [
    { clerkId: 'seed_owner', name: 'Rajesh Deshpande (Owner)', mobile: '9000000001', email: 'owner@maulimess.in', role: 'super_admin' },
    { clerkId: 'seed_admin', name: 'Sneha Kulkarni (Admin)', mobile: '9000000002', email: 'admin@maulimess.in', role: 'admin' },
    { clerkId: 'seed_manager', name: 'Amol Joshi (Manager)', mobile: '9000000003', email: 'manager@maulimess.in', role: 'manager' },
    { clerkId: 'seed_delivery', name: 'Ramesh Kawale (Rider)', mobile: '9000000004', email: 'rider@maulimess.in', role: 'delivery' },
    { clerkId: 'seed_customer', name: 'Aarav Deshmukh', mobile: '9000000005', email: 'aarav@nagpurmail.in', role: 'customer' },
  ]

  for (const u of seedUsers) {
    let doc = await User.findOne({ mobile: u.mobile })
    if (!doc) {
      doc = await User.create({ ...u, password: 'Test@123' })
    }
    if (u.role === 'customer') {
      const cust = await Customer.findOneAndUpdate(
        { userId: doc._id },
        {
          userId: doc._id,
          area: 'Dharampeth',
          address: 'Flat 204, Shraddha Residency, Khare Town, Dharampeth, Nagpur 440010',
          deliveryInstructions: 'Call on arrival; leave with watchman if unavailable.',
          lat: 21.1422,
          lng: 79.0626,
          lunchQty: 1,
          dinnerQty: 1,
        },
        { upsert: true, new: true }
      )
      const defaultPlan = await Plan.findOne({ code: 'plan-ld-daily' })
      if (defaultPlan) {
        const existingMem = await Membership.findOne({ customerId: cust._id })
        if (!existingMem) {
          const start = new Date()
          const end = new Date(start.getTime() + 30 * 24 * 60 * 60 * 1000)
          await Membership.create({
            customerId: cust._id,
            planId: defaultPlan._id,
            startDate: start,
            endDate: end,
            renewalDate: end,
            status: 'active',
            monthlyCharges: defaultPlan.price,
          })
        }
      }
    }
  }

  console.log('Seed completed for Mauli Mess Nagpur.')
  await mongoose.disconnect()
}

seed().catch((err) => {
  console.error('Seed failed:', err)
  process.exit(1)
})
