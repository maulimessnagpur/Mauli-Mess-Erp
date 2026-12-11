import { createElement } from 'react'
import {
  AlertCircle,
  ArrowRight,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Calculator,
  Calendar,
  CalendarCheck,
  CalendarRange,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  Flame,
  HeartHandshake,
  HelpCircle,
  Home,
  IndianRupee,
  Info,
  LayoutDashboard,
  Leaf,
  LogOut,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  MessageSquare,
  MessageSquarePlus,
  Phone,
  PhoneCall,
  Plus,
  QrCode,
  Repeat,
  Search,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Truck,
  Users,
  Utensils,
  UtensilsCrossed,
  X,
} from 'lucide-react'

/**
 * BRAND LOGO CONFIGURATION
 * Switch `type` to 'image' and set `imageSrc: '/logo.png'` (placed in client/public/)
 * to use a custom image/SVG logo across the header and portal sidebars.
 */
export const BRAND_LOGO = {
  src: '/logo.png', // Place your PNG logo in client/public/logo.png
  alt: 'Mauli Mess Logo',
}

/**
 * CENTRALIZED APP ICON REGISTRY
 * Swap any icon across navigation, portals, cards, and buttons in this single file.
 * Browse icons at https://lucide.dev/icons
 */
export const APP_ICONS = {
  // Brand & Core UI
  brand: UtensilsCrossed,
  menu: Menu,
  close: X,
  bell: Bell,
  plus: Plus,
  search: Search,
  check: Check,
  checkCircle: CheckCircle2,
  copy: Copy,
  externalLink: ExternalLink,
  arrowRight: ArrowRight,
  download: Download,
  info: Info,
  alert: AlertCircle,
  star: Star,
  logout: LogOut,
  chevronDown: ChevronDown,
  chevronUp: ChevronUp,

  // Public Navigation & Sidebar
  publicNav: {
    overview: Home,
    plans: CalendarRange,
    menu: UtensilsCrossed,
    areas: MapPin,
    about: BookOpen,
    contact: PhoneCall,
    faq: HelpCircle,
    terms: FileText,
    estimator: Calculator,
    portal: LayoutDashboard,
  },

  // Admin & Manager Sidebar
  adminNav: {
    dashboard: LayoutDashboard,
    meals: Utensils,
    delivery: Truck,
    customers: Users,
    memberships: CalendarCheck,
    plans: CalendarRange,
    payments: CreditCard,
    reports: BarChart3,
    settings: Settings,
    ownerPayments: QrCode,
  },

  // Customer Portal Sidebar
  customerNav: {
    home: Home,
    membership: CalendarCheck,
    requests: Repeat,
    pay: CreditCard,
    feedback: MessageSquare,
    profile: MapPin,
  },

  // Delivery Console
  delivery: {
    header: Truck,
    pin: MapPin,
    phone: Phone,
    mapLink: ExternalLink,
  },

  // Contact & Floating Actions
  contact: {
    whatsapp: MessageCircle,
    phone: Phone,
    mail: Mail,
    location: MapPin,
  },

  // Home & Feature Highlights
  features: {
    pureVeg: Leaf,
    hotDelivery: Flame,
    clock: Clock,
    delivery: Truck,
    shield: ShieldCheck,
    mobile: Smartphone,
    sparkles: Sparkles,
    heart: HeartHandshake,
    award: Award,
    utensils: Utensils,
    calendar: Calendar,
    rupee: IndianRupee,
    feedbackPlus: MessageSquarePlus,
  },
}

export function AppIcon({ icon: IconComponent, className = 'h-4 w-4', ...props }) {
  if (!IconComponent) return null
  return createElement(IconComponent, { className, ...props })
}
