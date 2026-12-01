const JSON_HEADERS = { 'Content-Type': 'application/json' };

async function request(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...JSON_HEADERS,
      ...(options.headers || {}),
    },
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Error HTTP ${response.status}`);
  }
  return data;
}

export const api = {
  health: () => request('/api/health'),
  bootstrap: (userId) =>
    request(`/api/bootstrap${userId ? `?userId=${encodeURIComponent(userId)}` : ''}`),
  publishProperty: (payload) =>
    request('/api/properties', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  toggleFavorite: (propertyId, userId) =>
    request('/api/favorites/toggle', {
      method: 'POST',
      body: JSON.stringify({ propertyId, userId }),
    }),
  addBookingItem: (propertyId, userId) =>
    request('/api/bookings/items', {
      method: 'POST',
      body: JSON.stringify({ propertyId, userId }),
    }),
  removeBookingItem: (propertyId, userId) =>
    request(
      `/api/bookings/items/${encodeURIComponent(propertyId)}${
        userId ? `?userId=${encodeURIComponent(userId)}` : ''
      }`,
      { method: 'DELETE' }
    ),
  checkoutBookings: (payload) =>
    request('/api/bookings/checkout', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getPaymentMethods: (userId) =>
    request(`/api/payment-methods${userId ? `?userId=${encodeURIComponent(userId)}` : ''}`),
  addPaymentMethod: (payload) =>
    request('/api/payment-methods', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  setDefaultPaymentMethod: (id, userId) =>
    request(`/api/payment-methods/${encodeURIComponent(id)}/default`, {
      method: 'PATCH',
      body: JSON.stringify({ userId }),
    }),
  deletePaymentMethod: (id, userId) =>
    request(
      `/api/payment-methods/${encodeURIComponent(id)}${
        userId ? `?userId=${encodeURIComponent(userId)}` : ''
      }`,
      { method: 'DELETE' }
    ),
  updateProfile: (payload) =>
    request('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  subscribeNewsletter: (email, campusCode) =>
    request('/api/newsletter', {
      method: 'POST',
      body: JSON.stringify({ email, campusCode }),
    }),
  sendInquiry: (propertyId, message, userId) =>
    request('/api/inquiries', {
      method: 'POST',
      body: JSON.stringify({ propertyId, message, userId }),
    }),
};
