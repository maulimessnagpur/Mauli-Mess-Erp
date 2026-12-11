import dotenv from 'dotenv'
import mongoose from 'mongoose'
import connectDB from './config/database.js'
import Plan from './models/Plan.js'
import { bulkSetSettings, defaultSettings } from './models/Setting.js'

dotenv.config({ path: '.env' })

async function seed() {
  await connectDB()

  // 1. Seed operational settings (22 Nagpur zones + Lunch/Dinner schedule)
  await bulkSetSettings(
    Object.entries(defaultSettings).map(([key, value]) => ({ key, value }))
  )

  // 2. Seed Lunch & Dinner subscription plans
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

  console.log('Operational settings and subscription plans seeded for Mauli Mess Nagpur.')
  await mongoose.disconnect()
}

seed().catch((err) => {
  console.error('Seed failed:', err)
  process.exit(1)
})
