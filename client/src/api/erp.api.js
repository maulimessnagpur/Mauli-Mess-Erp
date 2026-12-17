import api from './axios'

export const erpApi = {
  getPlans: () => api.get('/plans').then((r) => r.data.data),
  createPlan: (payload) => api.post('/plans', payload).then((r) => r.data.data),

  getSettings: () => api.get('/settings').then((r) => r.data.data),
  getSettingLogs: () => api.get('/settings/logs').then((r) => r.data.data),
  updateSettings: (payload) => api.put('/settings', payload).then((r) => r.data),
  uploadUpiQr: (file) => {
    const fd = new FormData()
    fd.append('qr', file)
    return api.post('/settings/upi-qr', fd).then((r) => r.data.data)
  },

  getCustomers: (params) => api.get('/customers', { params }).then((r) => r.data.data),
  createCustomer: (payload) => api.post('/customers', payload).then((r) => r.data.data),
  updateCustomer: (id, payload) => api.patch(`/customers/${id}`, payload).then((r) => r.data.data),
  getMyCustomerProfile: () => api.get('/customers/me').then((r) => r.data.data),
  updateMyCustomerProfile: (payload) => api.patch('/customers/me', payload).then((r) => r.data.data),

  getMemberships: (params) => api.get('/memberships', { params }).then((r) => r.data.data),
  assignMembership: (payload) => api.post('/memberships', payload).then((r) => r.data.data),

  getRequests: () => api.get('/requests').then((r) => r.data.data),
  getMyRequests: () => api.get('/requests/mine').then((r) => r.data.data),
  submitRequest: (payload) => api.post('/requests', payload).then((r) => r.data.data),
  decideRequest: (id, payload) => api.patch(`/requests/${id}/decide`, payload).then((r) => r.data.data),
  cancelRequest: (id) => api.delete(`/requests/${id}`).then((r) => r.data),

  getDailyMealSheet: (date) => api.get('/meals/daily', { params: { date } }).then((r) => r.data.data),
  getAiStatus: (params) => api.get('/meals/ai-status', { params }).then((r) => r.data.data),
  getKitchenPrepForecast: (params) => api.get('/meals/prep-forecast', { params }).then((r) => r.data.data),
  nudgeHighRiskMembers: (payload) => api.post('/meals/nudge-high-risk', payload).then((r) => r.data),
  logShiftSurplus: (payload) => api.post('/meals/shift-surplus', payload).then((r) => r.data),
  quickConfirmMeal: (payload) => api.post('/meals/quick-confirm', payload).then((r) => r.data),

  getDeliveries: (params) => api.get('/deliveries', { params }).then((r) => r.data.data),
  generateDeliveries: (date) => api.post('/deliveries/generate', { date }).then((r) => r.data.data),
  updateDeliveryStatus: (id, payload) => api.patch(`/deliveries/${id}/status`, payload).then((r) => r.data.data),

  getPayments: (params) => api.get('/payments', { params }).then((r) => r.data.data),
  getMyPayments: () => api.get('/payments/mine').then((r) => r.data.data),
  uploadPaymentProof: (file) => {
    const fd = new FormData()
    fd.append('screenshot', file)
    return api.post('/payments/upload-proof', fd).then((r) => r.data.data)
  },
  submitPaymentProof: (formData) => api.post('/payments', formData).then((r) => r.data.data),
  verifyPayment: (id, payload) => api.patch(`/payments/${id}/verify`, payload).then((r) => r.data.data),
  recordOfflinePayment: (payload) => api.post('/payments/offline', payload).then((r) => r.data.data),
  notifyPaymentSubmitted: (payload) => api.post('/payments/notify-submitted', payload).then((r) => r.data),
  notifyPaymentConfirmed: (payload) => api.post('/payments/notify-confirmed', payload).then((r) => r.data),
  syncPaymentRecord: (payload) => api.post('/payments/sync', payload).then((r) => r.data.data),
  bootstrapErp: () => api.get('/erp/bootstrap').then((r) => r.data.data),
  dispatchErpAction: (action, payload) => api.post('/erp/action', { action, payload }).then((r) => r.data),

  getFeedback: () => api.get('/feedback').then((r) => r.data.data),
  submitFeedback: (payload) => api.post('/feedback', payload).then((r) => r.data.data),
  getComplaints: () => api.get('/complaints').then((r) => r.data.data),
  getMyComplaints: () => api.get('/complaints/mine').then((r) => r.data.data),
  submitComplaint: (payload) => api.post('/complaints', payload).then((r) => r.data.data),
  updateComplaint: (id, payload) => api.patch(`/complaints/${id}`, payload).then((r) => r.data.data),

  getNotifications: () => api.get('/notifications').then((r) => r.data.data),
  markNotificationsRead: () => api.patch('/notifications/read-all').then((r) => r.data),
  getDashboardReport: () => api.get('/reports/dashboard').then((r) => r.data.data),

  getZones: (all = false) =>
    api.get('/zones', { params: all ? { all: 'true' } : {} }).then((r) => r.data.data),
  createZone: (payload) => api.post('/zones', payload).then((r) => r.data.data),
  updateZone: (id, payload) => api.patch(`/zones/${id}`, payload).then((r) => r.data.data),
  deleteZone: (id) => api.delete(`/zones/${id}`).then((r) => r.data),

  getMenu: () => api.get('/menu').then((r) => r.data.data),
  updateMenuDay: (day, payload) =>
    api.put(`/menu/${encodeURIComponent(day)}`, payload).then((r) => r.data.data),

  submitInquiry: (payload) => api.post('/inquiries', payload).then((r) => r.data.data),
  getInquiries: () => api.get('/inquiries').then((r) => r.data.data),
  updateInquiry: (id, payload) => api.patch(`/inquiries/${id}`, payload).then((r) => r.data.data),
}
