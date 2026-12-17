import dotenv from 'dotenv'
import mongoose from 'mongoose'
import connectDB from './config/database.js'
import Plan from './models/Plan.js'
import DeliveryZone from './models/DeliveryZone.js'
import MenuDay from './models/MenuDay.js'
import { bulkSetSettings, defaultSettings } from './models/Setting.js'

dotenv.config({ path: '.env' })

const INITIAL_ZONES_SEED = [
  { id: 'dharampeth', name: 'Dharampeth', hub: 'West Nagpur', pincode: '440010', lat: 21.1422, lng: 79.0626, etaLunch: '12:30 PM', etaDinner: '8:00 PM' },
  { id: 'sitabuldi', name: 'Sitabuldi', hub: 'Central Nagpur', pincode: '440012', lat: 21.1445, lng: 79.0819, etaLunch: '12:40 PM', etaDinner: '8:10 PM' },
  { id: 'civil-lines', name: 'Civil Lines', hub: 'Central Nagpur', pincode: '440001', lat: 21.1538, lng: 79.0717, etaLunch: '12:45 PM', etaDinner: '8:15 PM' },
  { id: 'ramdaspeth', name: 'Ramdaspeth', hub: 'Central Nagpur', pincode: '440010', lat: 21.1355, lng: 79.0715, etaLunch: '12:35 PM', etaDinner: '8:05 PM' },
  { id: 'dhantoli', name: 'Dhantoli', hub: 'Central Nagpur', pincode: '440012', lat: 21.1341, lng: 79.0825, etaLunch: '12:45 PM', etaDinner: '8:15 PM' },
  { id: 'sadar', name: 'Sadar', hub: 'North-Central Nagpur', pincode: '440001', lat: 21.1588, lng: 79.0804, etaLunch: '12:55 PM', etaDinner: '8:25 PM' },
  { id: 'shankar-nagar', name: 'Shankar Nagar', hub: 'West Nagpur', pincode: '440010', lat: 21.1369, lng: 79.0574, etaLunch: '12:35 PM', etaDinner: '8:05 PM' },
  { id: 'bajaj-nagar', name: 'Bajaj Nagar', hub: 'West Nagpur', pincode: '440010', lat: 21.1292, lng: 79.0558, etaLunch: '12:45 PM', etaDinner: '8:15 PM' },
  { id: 'laxmi-nagar', name: 'Laxmi Nagar', hub: 'West Nagpur', pincode: '440022', lat: 21.1235, lng: 79.0628, etaLunch: '12:50 PM', etaDinner: '8:20 PM' },
  { id: 'pratap-nagar', name: 'Pratap Nagar', hub: 'South-West Nagpur', pincode: '440022', lat: 21.1157, lng: 79.0537, etaLunch: '1:00 PM', etaDinner: '8:30 PM' },
  { id: 'trimurti-nagar', name: 'Trimurti Nagar', hub: 'South-West Nagpur', pincode: '440022', lat: 21.1112, lng: 79.0428, etaLunch: '1:10 PM', etaDinner: '8:40 PM' },
  { id: 'manish-nagar', name: 'Manish Nagar', hub: 'South Nagpur', pincode: '440015', lat: 21.0894, lng: 79.0706, etaLunch: '1:15 PM', etaDinner: '8:45 PM' },
  { id: 'wardhaman-nagar', name: 'Wardhaman Nagar', hub: 'East Nagpur', pincode: '440008', lat: 21.1476, lng: 79.1235, etaLunch: '1:05 PM', etaDinner: '8:35 PM' },
  { id: 'jaripatka', name: 'Jaripatka', hub: 'North Nagpur', pincode: '440014', lat: 21.1835, lng: 79.0938, etaLunch: '1:15 PM', etaDinner: '8:45 PM' },
  { id: 'hingna-road', name: 'Hingna Road', hub: 'West Industrial', pincode: '440016', lat: 21.1145, lng: 79.0185, etaLunch: '1:20 PM', etaDinner: '8:50 PM' },
  { id: 'ambazari', name: 'Ambazari', hub: 'West Nagpur', pincode: '440033', lat: 21.1296, lng: 79.0445, etaLunch: '12:55 PM', etaDinner: '8:25 PM' },
  { id: 'seminary-hills', name: 'Seminary Hills', hub: 'North-West Nagpur', pincode: '440006', lat: 21.1636, lng: 79.0558, etaLunch: '12:55 PM', etaDinner: '8:25 PM' },
  { id: 'koradi-road', name: 'Koradi Road', hub: 'North Nagpur', pincode: '440030', lat: 21.1965, lng: 79.0815, etaLunch: '1:20 PM', etaDinner: '8:50 PM' },
  { id: 'nandanvan', name: 'Nandanvan', hub: 'East Nagpur', pincode: '440009', lat: 21.1322, lng: 79.1188, etaLunch: '1:10 PM', etaDinner: '8:40 PM' },
  { id: 'besa', name: 'Besa', hub: 'South Nagpur', pincode: '440037', lat: 21.0846, lng: 79.0942, etaLunch: '1:20 PM', etaDinner: '8:50 PM' },
  { id: 'beltarodi', name: 'Beltarodi', hub: 'South Nagpur', pincode: '440037', lat: 21.0764, lng: 79.0768, etaLunch: '1:25 PM', etaDinner: '8:55 PM' },
  { id: 'hudkeshwar', name: 'Hudkeshwar', hub: 'South-East Nagpur', pincode: '440034', lat: 21.0972, lng: 79.1246, etaLunch: '1:20 PM', etaDinner: '8:50 PM' },
]

const WEEKLY_MENU_SEED = [
  {
    day: 'Monday',
    sortOrder: 1,
    lunch: { main: 'Varhadi Dal Fry, Jeera Rice, 4 Phulkas, Aloo Gobi Bhaji', sides: 'Koshimbir, Mango Pickle, Papad' },
    dinner: { main: 'Moong Dal Khichdi, Kadhi, 3 Phulkas, Baingan Bharta', sides: 'Roasted Papad, Masala Taak' },
  },
  {
    day: 'Tuesday',
    sortOrder: 2,
    lunch: { main: 'Toor Dal Tadka, Steamed Rice, 4 Phulkas, Matar Paneer', sides: 'Onion-Tomato Salad, Lemon Wedge' },
    dinner: { main: 'Chana Masala, 4 Chapati, Pulao, Boondi Raita', sides: 'Green Chutney, Papad' },
  },
  {
    day: 'Wednesday',
    sortOrder: 3,
    lunch: { main: 'Patodi Rassa (Nagpur Special), Rice, 4 Phulkas, Dry Methi Sabzi', sides: 'Thecha, Onion Slices, Buttermilk' },
    dinner: { main: 'Masoor Dal, Steamed Rice, 4 Phulkas, Bhindi Fry', sides: 'Koshimbir, Pickle' },
  },
  {
    day: 'Thursday',
    sortOrder: 4,
    lunch: { main: 'Zunka Bhakri / Phulka, Kadhi Pakoda, Jeera Rice, Aloo Matar', sides: 'Groundnut Chutney, Papad' },
    dinner: { main: 'Rajma Masala, Steamed Rice, 4 Phulkas, Cabbage Peas', sides: 'Cucumber Salad, Sweet Curd' },
  },
  {
    day: 'Friday',
    sortOrder: 5,
    lunch: { main: 'Saoji Paneer (Mild Home-Style), Dal Tadka, Rice, 4 Phulkas', sides: 'Onion Salad, Roasted Papad' },
    dinner: { main: 'Mixed Veg Curry, 4 Phulkas, Veg Tawa Pulao', sides: 'Raita, Mango Pickle' },
  },
  {
    day: 'Saturday',
    sortOrder: 6,
    lunch: { main: 'Pithla, Steamed Rice, 4 Phulkas, Bhendi Masala, Sheera', sides: 'Lasun Chutney, Papad' },
    dinner: { main: 'Chole Bhature / Chapati Option, Jeera Rice, Dal Fry', sides: 'Pickled Onions, Mint Chutney' },
  },
  {
    day: 'Sunday',
    sortOrder: 7,
    lunch: { main: 'Sunday Special: Shrikhand Puri / Phulkas, Paneer Butter Masala, Pulao, Dal', sides: 'Masala Papad, Fresh Salad' },
    dinner: { main: 'Light Homestyle Meal: Dal Khichdi, Methi Paratha, Curd', sides: 'Pickle, Papad' },
  },
]

async function seed() {
  await connectDB()

  // 1. Seed operational settings
  await bulkSetSettings(
    Object.entries(defaultSettings).map(([key, value]) => ({ key, value }))
  )

  // 2. Seed Delivery Zones into MongoDB
  for (let i = 0; i < INITIAL_ZONES_SEED.length; i += 1) {
    const z = INITIAL_ZONES_SEED[i]
    await DeliveryZone.findOneAndUpdate(
      { slug: z.id },
      {
        name: z.name,
        slug: z.id,
        hub: z.hub,
        pincode: z.pincode,
        lat: z.lat,
        lng: z.lng,
        etaLunch: z.etaLunch || '12:45 PM',
        etaDinner: z.etaDinner || '8:15 PM',
        available: true,
        sortOrder: i + 1,
      },
      { upsert: true, new: true }
    )
  }

  // 3. Seed 7-day Pure Veg Weekly Menu
  for (const m of WEEKLY_MENU_SEED) {
    await MenuDay.findOneAndUpdate({ day: m.day }, m, { upsert: true, new: true })
  }

  // 4. Seed Lunch & Dinner subscription plans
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

  console.log('Seed completed for Mauli Mess Nagpur (settings, zones, menu, plans).')
  await mongoose.disconnect()
}

seed().catch((err) => {
  console.error('Seed failed:', err)
  process.exit(1)
})
