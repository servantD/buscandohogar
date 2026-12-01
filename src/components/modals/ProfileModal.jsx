import { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { formatMoney } from '../../lib/format.js';

const BANKS = ['BBVA', 'Santander', 'Citibanamex', 'Banorte', 'HSBC', 'Nu México', 'Mercado Pago'];

function detectBrand(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (/^4/.test(digits)) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(digits)) return 'Mastercard';
  if (/^3[47]/.test(digits)) return 'Amex';
  return 'Tarjeta';
}

function formatCardInput(value) {
  return String(value || '')
    .replace(/\D/g, '')
    .slice(0, 16)
    .replace(/(.{4})/g, '$1 ')
    .trim();
}

export default function ProfileModal() {
  const {
    activeModal,
    profileTab,
    setProfileTab,
    closeModal,
    showToast,
    bookings,
    bookingHistory,
    favorites,
    paymentMethods,
    addPaymentMethod,
    setDefaultPaymentMethod,
    deletePaymentMethod,
    user,
    campuses,
    updateProfile,
    dbConnected,
  } = useApp();

  const tab = profileTab || 'resumen';
  const setTab = setProfileTab;
  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState('');
  const [faculty, setFaculty] = useState('');
  const [campusCode, setCampusCode] = useState('');
  const [saving, setSaving] = useState(false);

  const [addingType, setAddingType] = useState(null); // 'card' | 'SPEI' | null
  const [formError, setFormError] = useState('');
  const [newMethod, setNewMethod] = useState({
    holderName: '',
    cardNumber: '',
    expMonth: '',
    expYear: '',
    bankName: 'BBVA',
    clabeOrAccount: '',
    setDefault: true,
  });

  useEffect(() => {
    if (user) {
      setFullName(user.fullName || '');
      setFaculty(user.faculty || '');
      setCampusCode(user.campusCode || '');
      setNewMethod((prev) => ({ ...prev, holderName: prev.holderName || user.fullName || '' }));
    }
  }, [user]);

  if (activeModal !== 'profile') return null;

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile({ fullName, faculty, campusCode });
      setEditing(false);
    } catch (err) {
      showToast(err.message || 'No se pudo actualizar el perfil', 'info');
    } finally {
      setSaving(false);
    }
  };

  const handleAddPaymentMethod = async (e) => {
    e.preventDefault();
    setFormError('');

    if (addingType === 'card') {
      const digits = newMethod.cardNumber.replace(/\D/g, '');
      const month = Number(newMethod.expMonth);
      let year = Number(newMethod.expYear);
      if (year > 0 && year < 100) year += 2000;
      if (digits.length < 15 || digits.length > 16) {
        setFormError('El número de tarjeta debe tener 15 o 16 dígitos.');
        return;
      }
      if (!Number.isInteger(month) || month < 1 || month > 12) {
        setFormError('Mes de expiración inválido (01 a 12).');
        return;
      }
      if (!Number.isInteger(year) || year < 2025) {
        setFormError('Año de expiración inválido o tarjeta vencida.');
        return;
      }
    }

    setSaving(true);
    try {
      await addPaymentMethod({
        methodType: addingType,
        holderName: newMethod.holderName,
        cardNumber: newMethod.cardNumber.replace(/\D/g, ''),
        expMonth: newMethod.expMonth,
        expYear: newMethod.expYear,
        bankName: newMethod.bankName,
        clabeOrAccount: newMethod.clabeOrAccount,
        setDefault: newMethod.setDefault,
      });
      setAddingType(null);
      setFormError('');
      setNewMethod((prev) => ({
        ...prev,
        cardNumber: '',
        expMonth: '',
        expYear: '',
        clabeOrAccount: '',
      }));
    } catch (err) {
      const msg = err.message || 'No se pudo guardar el método de pago';
      setFormError(msg);
      showToast(msg, 'info');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-wrapper fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
      <div className="absolute inset-0 bg-slate-900/70 backdrop-blur-sm" onClick={closeModal} />
      <div className="relative bg-white w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl shadow-2xl p-6 space-y-5 custom-scrollbar">
        <button
          type="button"
          onClick={closeModal}
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-600"
        >
          ✕
        </button>

        <div className="flex items-center gap-4 border-b border-slate-100 pb-4">
          <div className="w-14 h-14 rounded-2xl bg-slate-800 text-white font-extrabold text-xl flex items-center justify-center shadow-md">
            {user?.initials || 'GO'}
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-extrabold text-slate-900 text-lg truncate">
              {user?.fullName || 'Usuario prueba'}
            </h3>
            <p className="text-xs text-emerald-600 font-bold">
              {user?.faculty || 'Facultad de informática'}
            </p>
            <p className="text-[11px] text-slate-400 truncate">{user?.email}</p>
          </div>
          {tab === 'resumen' && (
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className="text-xs font-bold text-brand-700 bg-brand-50 px-3 py-1.5 rounded-xl border border-teal-200 hover:bg-brand-100"
            >
              {editing ? 'Cancelar' : 'Editar'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-2xl text-xs font-bold">
          {[
            ['resumen', 'Mi Perfil'],
            ['pagos', `Métodos (${paymentMethods.length})`],
            ['historial', `Comprobantes (${bookingHistory.length})`],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`py-2 rounded-xl transition-all ${
                tab === id
                  ? 'bg-white text-brand-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'resumen' && (
          <div className="space-y-4">
            {editing && (
              <form
                onSubmit={handleSaveProfile}
                className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-200 text-xs"
              >
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nombre completo</label>
                  <input
                    required
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl outline-none focus:border-brand-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Facultad / Carrera</label>
                  <input
                    type="text"
                    value={faculty}
                    onChange={(e) => setFaculty(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl outline-none focus:border-brand-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Universidad / Campus</label>
                  <select
                    value={campusCode}
                    onChange={(e) => setCampusCode(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl outline-none focus:border-brand-500"
                  >
                    <option value="">Selecciona campus</option>
                    {campuses.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full bg-brand-600 hover:bg-brand-700 text-white font-bold py-2 rounded-xl"
                >
                  {saving ? 'Guardando...' : 'Guardar cambios'}
                </button>
              </form>
            )}

            <div className="space-y-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl flex items-center justify-between">
                <span className="font-bold text-slate-700">Estado de base de datos</span>
                <span className={`font-extrabold ${dbConnected ? 'text-emerald-600' : 'text-amber-600'}`}>
                  {dbConnected ? 'PostgreSQL conectada' : 'Modo local'}
                </span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl flex items-center justify-between">
                <span className="font-bold text-slate-700">Garantía de depósito activo</span>
                <span className="text-emerald-600 font-extrabold">
                  {user?.depositProtectionActive ? 'Protegido $0 cuotas' : 'Inactivo'}
                </span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl flex items-center justify-between">
                <span className="font-bold text-slate-700">Actividad</span>
                <span className="text-slate-600 font-semibold">
                  {bookings.length} en carrito · {favorites.length} favoritos · {bookingHistory.length} pagados
                </span>
              </div>
            </div>
          </div>
        )}

        {tab === 'pagos' && (
          <div className="space-y-3 text-xs">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setFormError('');
                  setAddingType(addingType === 'card' ? null : 'card');
                }}
                className="flex-1 bg-brand-50 hover:bg-brand-100 text-brand-700 border border-teal-200 font-bold py-2 rounded-xl"
              >
                + Agregar Tarjeta
              </button>
              <button
                type="button"
                onClick={() => {
                  setFormError('');
                  setAddingType(addingType === 'SPEI' ? null : 'SPEI');
                }}
                className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 font-bold py-2 rounded-xl"
              >
                + Agregar Cuenta SPEI
              </button>
            </div>

            {addingType && (
              <form
                onSubmit={handleAddPaymentMethod}
                className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3"
              >
                <p className="font-extrabold text-slate-800">
                  {addingType === 'card' ? 'Nueva Tarjeta Débito / Crédito' : 'Nueva Cuenta Bancaria SPEI'}
                </p>
                {formError && (
                  <div className="bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold px-3 py-2 rounded-xl">
                    {formError}
                  </div>
                )}
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nombre del titular</label>
                  <input
                    required
                    type="text"
                    value={newMethod.holderName}
                    onChange={(e) => setNewMethod({ ...newMethod, holderName: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl outline-none focus:border-brand-500"
                  />
                </div>
                {addingType === 'card' ? (
                  <>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="font-bold text-slate-700">Número de tarjeta</label>
                        <span className="text-[10px] font-extrabold text-brand-700 bg-brand-50 px-2 py-0.5 rounded">
                          {detectBrand(newMethod.cardNumber)}
                        </span>
                      </div>
                      <input
                        required
                        type="text"
                        inputMode="numeric"
                        maxLength={19}
                        value={newMethod.cardNumber}
                        onChange={(e) =>
                          setNewMethod({
                            ...newMethod,
                            cardNumber: formatCardInput(e.target.value),
                          })
                        }
                        placeholder="4555 1234 5678 9012"
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono outline-none focus:border-brand-500"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Mes (MM)</label>
                        <input
                          required
                          type="text"
                          inputMode="numeric"
                          maxLength={2}
                          value={newMethod.expMonth}
                          onChange={(e) =>
                            setNewMethod({
                              ...newMethod,
                              expMonth: e.target.value.replace(/\D/g, '').slice(0, 2),
                            })
                          }
                          placeholder="11"
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Año (AAAA)</label>
                        <input
                          required
                          type="text"
                          inputMode="numeric"
                          maxLength={4}
                          value={newMethod.expYear}
                          onChange={(e) =>
                            setNewMethod({
                              ...newMethod,
                              expYear: e.target.value.replace(/\D/g, '').slice(0, 4),
                            })
                          }
                          placeholder="2028"
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono"
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Banco</label>
                      <select
                        value={newMethod.bankName}
                        onChange={(e) => setNewMethod({ ...newMethod, bankName: e.target.value })}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl"
                      >
                        {BANKS.map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        CLABE / Últimos 4 dígitos
                      </label>
                      <input
                        required
                        type="text"
                        inputMode="numeric"
                        maxLength={18}
                        value={newMethod.clabeOrAccount}
                        onChange={(e) =>
                          setNewMethod({
                            ...newMethod,
                            clabeOrAccount: e.target.value.replace(/\D/g, '').slice(0, 18),
                          })
                        }
                        placeholder="012180001234568910"
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono"
                      />
                    </div>
                  </div>
                )}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setAddingType(null)}
                    className="flex-1 bg-slate-200 text-slate-700 font-bold py-2 rounded-xl"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex-1 bg-brand-600 text-white font-extrabold py-2 rounded-xl"
                  >
                    {saving ? 'Guardando...' : 'Guardar'}
                  </button>
                </div>
              </form>
            )}

            {paymentMethods.length === 0 ? (
              <p className="text-center py-6 text-slate-400 font-semibold">
                No tienes métodos de pago guardados aún.
              </p>
            ) : (
              <div className="space-y-2">
                {paymentMethods.map((pm) => (
                  <div
                    key={pm.id}
                    className="p-3 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                          {pm.methodType === 'card' ? 'Tarjeta' : 'SPEI'}
                        </span>
                        <span className="font-extrabold text-slate-800">
                          {pm.brand} •••• {pm.last4}
                        </span>
                        {pm.isDefault && (
                          <span className="text-[9px] font-bold bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">
                            Principal
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-500 mt-1">
                        {pm.holderName}
                        {pm.expMonth ? ` · Exp ${String(pm.expMonth).padStart(2, '0')}/${pm.expYear}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {!pm.isDefault && (
                        <button
                          type="button"
                          onClick={() => setDefaultPaymentMethod(pm.id)}
                          className="text-[10px] font-bold text-brand-700 bg-white border border-teal-200 px-2.5 py-1 rounded-lg hover:bg-brand-50"
                        >
                          Hacer principal
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => deletePaymentMethod(pm.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-500"
                        title="Eliminar"
                      >
                        🗑
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'historial' && (
          <div className="space-y-2.5 text-xs">
            {bookingHistory.length === 0 ? (
              <p className="text-center py-6 text-slate-400 font-semibold">
                Aún no tienes apartados pagados. Agrega un espacio y elige Tarjeta o SPEI.
              </p>
            ) : (
              bookingHistory.map((h) => (
                <div
                  key={h.id}
                  className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-extrabold text-slate-900">{h.speiReference}</span>
                    <span className="font-black text-emerald-700">
                      {formatMoney(h.subtotalDeposit)} MXN
                    </span>
                  </div>
                  <p className="text-[11px] font-semibold text-slate-700">
                    {h.propertyTitles?.length ? h.propertyTitles.join(', ') : `${h.itemsCount} espacio(s)`}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500">
                    <span>
                      {h.paymentMethod === 'card'
                        ? `Tarjeta ${h.providerBrand || ''} ${h.last4 ? `•••• ${h.last4}` : ''}`
                        : `SPEI (${h.bankName || h.providerBrand || 'STP'})`}
                      {h.installments > 1 ? ` · ${h.installments} MSI` : ''}
                    </span>
                    <span className="font-mono">{h.trackingKey || 'Custodia activa'}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            showToast('Sesión de prueba activa', 'info');
            closeModal();
          }}
          className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2.5 rounded-xl text-xs"
        >
          Cerrar Sesión
        </button>
      </div>
    </div>
  );
}
