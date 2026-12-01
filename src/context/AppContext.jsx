import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { PROPERTIES as SEED_PROPERTIES } from '../data/properties.js';
import { CAMPUSES as SEED_CAMPUSES } from '../data/campuses.js';
import { CATEGORIES as SEED_CATEGORIES } from '../data/categories.js';
import { TIPS as SEED_TIPS } from '../data/tips.js';
import { api } from '../lib/api.js';
import { loadJson, saveJson } from '../lib/storage.js';

const AppContext = createContext(null);

const DEFAULT_USER = {
  id: 1,
  fullName: 'Usuario prueba',
  initials: 'GO',
  email: 'ga.ortizt233@prueba.com',
  role: 'student',
  faculty: 'Facultad de informática',
  campusCode: 'UNAM CU',
  campusName: 'UNAM - Ciudad Universitaria (CU)',
  isVerifiedStudent: true,
  depositProtectionActive: true,
};

function filterProperties(list, { category, query, maxBudget, preference }) {
  return list.filter((p) => {
    const amenities = Array.isArray(p.amenities) ? p.amenities : [];
    const matchCategory =
      category === 'all' ||
      p.type === category ||
      (category === 'cerca' && String(p.distance || '').toLowerCase().includes('mins')) ||
      (category === 'verified' && p.tag === 'Verificado') ||
      amenities.includes(category);

    const q = query.toLowerCase().trim();
    const matchSearch =
      !q ||
      String(p.title || '').toLowerCase().includes(q) ||
      String(p.campus || '').toLowerCase().includes(q) ||
      String(p.campusName || '').toLowerCase().includes(q) ||
      String(p.distance || '').toLowerCase().includes(q);

    const matchBudget = p.price <= maxBudget;
    const matchPref = preference === 'all' || amenities.includes(preference);

    return matchCategory && matchSearch && matchBudget && matchPref;
  });
}

export function AppProvider({ children }) {
  const [properties, setProperties] = useState(SEED_PROPERTIES);
  const [campuses, setCampuses] = useState(SEED_CAMPUSES);
  const [categories, setCategories] = useState(SEED_CATEGORIES);
  const [tips, setTips] = useState(() => Object.values(SEED_TIPS));
  const [testimonials, setTestimonials] = useState([]);
  const [user, setUser] = useState(DEFAULT_USER);
  const [favorites, setFavorites] = useState(() => loadJson('bh_favorites', []));
  const [bookings, setBookings] = useState(() => loadJson('bh_bookings', []));
  const [bookingHistory, setBookingHistory] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [speiDestination, setSpeiDestination] = useState({
    bank: 'STP (Sistema de Transferencias y Pagos)',
    beneficiary: 'UniHabitat Custodia Estudiantil S.A. de C.V.',
    clabe: '646180110400000018',
  });
  const [lastReceipt, setLastReceipt] = useState(null);
  const [dbConnected, setDbConnected] = useState(false);

  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [maxBudget, setMaxBudget] = useState(Infinity);
  const [preference, setPreference] = useState('all');
  const [announcementVisible, setAnnouncementVisible] = useState(true);
  const [activeModal, setActiveModal] = useState(null);
  const [profileTab, setProfileTab] = useState('resumen');
  const [activeDrawer, setActiveDrawer] = useState(null);
  const [selectedPropertyId, setSelectedPropertyId] = useState(null);
  const [selectedTipKey, setSelectedTipKey] = useState(null);
  const [toasts, setToasts] = useState([]);

  useEffect(() => saveJson('bh_favorites', favorites), [favorites]);
  useEffect(() => saveJson('bh_bookings', bookings), [bookings]);

  useEffect(() => {
    let active = true;
    api
      .bootstrap()
      .then((data) => {
        if (!active) return;
        if (Array.isArray(data.properties) && data.properties.length) setProperties(data.properties);
        if (Array.isArray(data.campuses) && data.campuses.length) setCampuses(data.campuses);
        if (Array.isArray(data.categories) && data.categories.length) setCategories(data.categories);
        if (Array.isArray(data.tips) && data.tips.length) setTips(data.tips);
        if (Array.isArray(data.testimonials)) setTestimonials(data.testimonials);
        if (data.user) setUser(data.user);
        if (Array.isArray(data.favorites)) setFavorites(data.favorites);
        if (Array.isArray(data.bookings)) setBookings(data.bookings);
        if (Array.isArray(data.bookingHistory)) setBookingHistory(data.bookingHistory);
        if (Array.isArray(data.paymentMethods)) setPaymentMethods(data.paymentMethods);
        if (data.speiDestination) setSpeiDestination(data.speiDestination);
        setDbConnected(true);
      })
      .catch(() => {
        if (active) setDbConnected(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const open = Boolean(activeModal || activeDrawer);
    document.body.classList.toggle('overflow-hidden', open);
  }, [activeModal, activeDrawer]);

  const showToast = useCallback((message, type = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const openModal = useCallback((id) => {
    if (id === 'profile') setProfileTab('resumen');
    setActiveModal(id);
  }, []);
  const openProfileTab = useCallback((tab = 'pagos') => {
    setProfileTab(tab);
    setActiveModal('profile');
  }, []);
  const closeModal = useCallback(() => {
    setActiveModal(null);
    setSelectedPropertyId(null);
    setSelectedTipKey(null);
  }, []);
  const openDrawer = useCallback((id) => setActiveDrawer(id), []);
  const closeDrawer = useCallback(() => setActiveDrawer(null), []);

  const filteredProperties = useMemo(
    () => filterProperties(properties, { category, query, maxBudget, preference }),
    [properties, category, query, maxBudget, preference]
  );

  const isFavorite = useCallback(
    (id) => favorites.some((item) => item.id === id),
    [favorites]
  );

  const toggleFavorite = useCallback(
    async (id) => {
      const prop = properties.find((p) => p.id === id);
      if (!prop) return;

      if (dbConnected) {
        try {
          const res = await api.toggleFavorite(id, user?.id);
          setFavorites(res.favorites);
          showToast(
            res.action === 'removed'
              ? `Removido de favoritos: ${prop.title}`
              : `Añadido a favoritos: ${prop.title}`,
            res.action === 'removed' ? 'info' : 'success'
          );
          return;
        } catch (err) {
          showToast(err.message, 'info');
          return;
        }
      }

      setFavorites((prev) => {
        const exists = prev.some((item) => item.id === id);
        if (exists) {
          showToast(`Removido de favoritos: ${prop.title}`, 'info');
          return prev.filter((item) => item.id !== id);
        }
        showToast(`Añadido a favoritos: ${prop.title}`, 'success');
        return [...prev, prop];
      });
    },
    [dbConnected, properties, showToast, user?.id]
  );

  const addToBookings = useCallback(
    async (id) => {
      const prop = properties.find((p) => p.id === id);
      if (!prop) return;

      if (dbConnected) {
        try {
          const res = await api.addBookingItem(id, user?.id);
          setBookings(res.items);
          setBookingHistory(res.history);
          showToast(`Añadido a tu solicitud de apartado: ${prop.title}`, 'success');
          setActiveDrawer('booking');
          return;
        } catch (err) {
          showToast(err.message, 'info');
          return;
        }
      }

      setBookings((prev) => {
        if (prev.some((b) => b.id === id)) return prev;
        showToast(`Añadido a tu solicitud de apartado: ${prop.title}`, 'success');
        return [...prev, prop];
      });
      setActiveDrawer('booking');
    },
    [dbConnected, properties, showToast, user?.id]
  );

  const removeFromBookings = useCallback(
    async (id) => {
      if (dbConnected) {
        try {
          const res = await api.removeBookingItem(id, user?.id);
          setBookings(res.items);
          setBookingHistory(res.history);
          showToast('Alojamiento eliminado de tu apartado', 'info');
          return;
        } catch (err) {
          showToast(err.message, 'info');
          return;
        }
      }
      setBookings((prev) => prev.filter((b) => b.id !== id));
      showToast('Alojamiento eliminado de tu apartado', 'info');
    },
    [dbConnected, showToast, user?.id]
  );

  const confirmCheckout = useCallback(
    async (checkoutPayload = { paymentMethod: 'SPEI' }) => {
      const payload =
        typeof checkoutPayload === 'string'
          ? { paymentMethod: checkoutPayload }
          : checkoutPayload;

      if (dbConnected) {
        const res = await api.checkoutBookings({ ...payload, userId: user?.id });
        setBookings(res.items);
        setBookingHistory(res.history);
        if (Array.isArray(res.paymentMethods)) setPaymentMethods(res.paymentMethods);
        setLastReceipt(res.receipt);
        showToast(
          `¡Pago autorizado! Comprobante ${res.receipt.spei_reference} en custodia segura.`,
          'success'
        );
        return res.receipt;
      }

      const fallbackReceipt = {
        spei_reference: `UH-${payload.paymentMethod === 'card' ? 'CARD' : 'SPEI'}-${Date.now()
          .toString()
          .slice(-6)}`,
        payment_method: payload.paymentMethod,
        amount: bookings.reduce((s, b) => s + b.deposit, 0),
        trackingKey: 'LOCAL-DEMO',
      };
      setBookings([]);
      setLastReceipt(fallbackReceipt);
      showToast('¡Solicitud enviada! Comprobante generado.', 'success');
      return fallbackReceipt;
    },
    [bookings, dbConnected, showToast, user?.id]
  );

  const clearLastReceipt = useCallback(() => setLastReceipt(null), []);

  const addPaymentMethod = useCallback(
    async (payload) => {
      if (dbConnected) {
        const res = await api.addPaymentMethod({ ...payload, userId: user?.id });
        setPaymentMethods(res.paymentMethods);
        showToast('Método de pago guardado en tu cuenta', 'success');
        return res.paymentMethod;
      }

      const isCard = payload.methodType === 'card';
      const digits = String(isCard ? payload.cardNumber || '' : payload.clabeOrAccount || '').replace(
        /\D/g,
        ''
      );
      let brand = payload.bankName || 'SPEI';
      if (isCard) {
        if (/^4/.test(digits)) brand = 'Visa';
        else if (/^(5[1-5]|2[2-7])/.test(digits)) brand = 'Mastercard';
        else if (/^3[47]/.test(digits)) brand = 'Amex';
        else brand = 'Tarjeta';
      }
      const last4 = digits.slice(-4);
      let expYear = payload.expYear ? Number(payload.expYear) : null;
      if (expYear && expYear < 100) expYear += 2000;

      const local = {
        id: Date.now(),
        methodType: isCard ? 'card' : 'SPEI',
        label: isCard ? `${brand} •••• ${last4}` : `Cuenta ${brand}`,
        brand,
        last4,
        holderName: payload.holderName,
        expMonth: payload.expMonth ? Number(payload.expMonth) : null,
        expYear,
        bankName: payload.bankName || null,
        isDefault: Boolean(payload.setDefault),
      };
      setPaymentMethods((prev) => {
        const next = payload.setDefault ? prev.map((m) => ({ ...m, isDefault: false })) : prev;
        const updated = [local, ...next];
        saveJson('bh_payment_methods', updated);
        return updated;
      });
      showToast('Método de pago guardado', 'success');
      return local;
    },
    [dbConnected, showToast, user?.id]
  );

  const setDefaultPaymentMethod = useCallback(
    async (id) => {
      if (dbConnected) {
        const res = await api.setDefaultPaymentMethod(id, user?.id);
        setPaymentMethods(res.paymentMethods);
        showToast('Método predeterminado actualizado', 'success');
        return;
      }
      setPaymentMethods((prev) => {
        const updated = prev.map((m) => ({ ...m, isDefault: m.id === id }));
        saveJson('bh_payment_methods', updated);
        return updated;
      });
      showToast('Método predeterminado actualizado', 'success');
    },
    [dbConnected, showToast, user?.id]
  );

  const deletePaymentMethod = useCallback(
    async (id) => {
      if (dbConnected) {
        const res = await api.deletePaymentMethod(id, user?.id);
        setPaymentMethods(res.paymentMethods);
        showToast('Método de pago eliminado', 'info');
        return;
      }
      setPaymentMethods((prev) => {
        const updated = prev.filter((m) => m.id !== id);
        saveJson('bh_payment_methods', updated);
        return updated;
      });
      showToast('Método de pago eliminado', 'info');
    },
    [dbConnected, showToast, user?.id]
  );

  const publishProperty = useCallback(
    async (payload) => {
      if (dbConnected) {
        const res = await api.publishProperty({ ...payload, userId: user?.id });
        setProperties((prev) => [res.property, ...prev]);
        showToast(
          '¡Tu publicación ha sido guardada en la base de datos y enviada a verificación!',
          'success'
        );
        return res.property;
      }

      const fallbackProp = {
        id: Date.now(),
        title: payload.title,
        type: payload.type,
        category:
          payload.type === 'departamento'
            ? 'Departamentos Completos'
            : payload.type === 'roomie'
              ? 'Busco Roomie'
              : 'Habitación Privada',
        price: Number(payload.price),
        deposit: Number(payload.deposit || Math.round(Number(payload.price) * 0.15)),
        campus: payload.campus,
        distance: payload.distance || `10 mins a ${payload.campus}`,
        gender: payload.gender || 'Mixto',
        tag: 'Nuevo',
        imageRemote:
          'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80',
        amenities: payload.amenities?.length ? payload.amenities : ['Servicios Incluidos'],
        description: payload.description,
      };
      setProperties((prev) => [fallbackProp, ...prev]);
      showToast(
        '¡Tu publicación ha sido enviada! Un asesor validará la propiedad en menos de 2 horas.',
        'success'
      );
      return fallbackProp;
    },
    [dbConnected, showToast, user?.id]
  );

  const updateProfile = useCallback(
    async (payload) => {
      if (dbConnected) {
        const res = await api.updateProfile({ ...payload, userId: user?.id });
        setUser((prev) => ({ ...prev, ...res.user }));
        showToast('Perfil actualizado en la base de datos', 'success');
        return res.user;
      }
      setUser((prev) => ({ ...prev, ...payload }));
      showToast('Perfil actualizado', 'success');
      return payload;
    },
    [dbConnected, showToast, user?.id]
  );

  const subscribeNewsletter = useCallback(
    async (email, campusCode) => {
      if (dbConnected) {
        await api.subscribeNewsletter(email, campusCode);
      }
      showToast('¡Suscripción exitosa! Te enviaremos alertas de disponibilidad.', 'success');
    },
    [dbConnected, showToast]
  );

  const sendInquiry = useCallback(
    async (propertyId, message) => {
      if (dbConnected) {
        await api.sendInquiry(propertyId, message, user?.id);
      }
      showToast('Mensaje enviado al arrendador verificado', 'success');
    },
    [dbConnected, showToast, user?.id]
  );

  const openPropertyModal = useCallback((id) => {
    setSelectedPropertyId(id);
    setActiveModal('property');
  }, []);

  const openTipModal = useCallback((key) => {
    setSelectedTipKey(key);
    setActiveModal('tip');
  }, []);

  const resetFilters = useCallback(() => {
    setCategory('all');
    setQuery('');
    setMaxBudget(Infinity);
    setPreference('all');
  }, []);

  const scrollToListings = useCallback(() => {
    document.getElementById('listingsSection')?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  const applyHeroSearch = useCallback(
    ({ campus, budget, preference: pref, type }) => {
      setQuery(campus || '');
      setMaxBudget(budget === 'all' || !budget ? Infinity : Number(budget));
      setPreference(pref || 'all');
      if (type && type !== 'all') setCategory(type);
      showToast('Filtros aplicados con éxito', 'success');
      setTimeout(scrollToListings, 50);
    },
    [scrollToListings, showToast]
  );

  const setCategoryFilter = useCallback(
    (value) => {
      setCategory(value);
      setTimeout(scrollToListings, 50);
    },
    [scrollToListings]
  );

  const searchByTerm = useCallback(
    (term) => {
      setQuery(term);
      setTimeout(scrollToListings, 50);
    },
    [scrollToListings]
  );

  const value = {
    properties,
    campuses,
    categories,
    tips,
    testimonials,
    user,
    dbConnected,
    favorites,
    bookings,
    bookingHistory,
    paymentMethods,
    speiDestination,
    lastReceipt,
    clearLastReceipt,
    addPaymentMethod,
    setDefaultPaymentMethod,
    deletePaymentMethod,
    category,
    setCategory,
    query,
    setQuery,
    maxBudget,
    preference,
    announcementVisible,
    setAnnouncementVisible,
    activeModal,
    profileTab,
    setProfileTab,
    openProfileTab,
    activeDrawer,
    selectedPropertyId,
    selectedTipKey,
    toasts,
    filteredProperties,
    showToast,
    openModal,
    closeModal,
    openDrawer,
    closeDrawer,
    isFavorite,
    toggleFavorite,
    addToBookings,
    removeFromBookings,
    confirmCheckout,
    publishProperty,
    updateProfile,
    subscribeNewsletter,
    sendInquiry,
    openPropertyModal,
    openTipModal,
    resetFilters,
    scrollToListings,
    applyHeroSearch,
    setCategoryFilter,
    searchByTerm,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
