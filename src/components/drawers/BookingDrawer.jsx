import { useEffect, useMemo, useState } from 'react';
import { formatMoney, propertyImage } from '../../lib/format.js';
import { useApp } from '../../context/AppContext.jsx';
import CardPaymentMenu from '../payments/CardPaymentMenu.jsx';
import SpeiTransferMenu from '../payments/SpeiTransferMenu.jsx';
import PaymentReceiptView from '../payments/PaymentReceiptView.jsx';

export default function BookingDrawer() {
  const {
    activeDrawer,
    bookings,
    paymentMethods,
    speiDestination,
    lastReceipt,
    clearLastReceipt,
    closeDrawer,
    openModal,
    removeFromBookings,
    confirmCheckout,
    showToast,
    user,
  } = useApp();

  const [paymentMethod, setPaymentMethod] = useState('SPEI');
  const [selectedCardId, setSelectedCardId] = useState('auto');
  const [selectedSpeiId, setSelectedSpeiId] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [cardForm, setCardForm] = useState({
    holderName: '',
    cardNumber: '',
    expMonth: '',
    expYear: '',
    cvv: '',
    installments: 1,
    saveMethod: true,
  });

  const [speiForm, setSpeiForm] = useState({
    bankName: 'BBVA',
    senderLast4: '',
    trackingKey: '',
    saveMethod: false,
  });

  const savedCards = useMemo(
    () => paymentMethods.filter((m) => m.methodType === 'card'),
    [paymentMethods]
  );
  const savedSpei = useMemo(
    () => paymentMethods.filter((m) => m.methodType === 'SPEI'),
    [paymentMethods]
  );

  useEffect(() => {
    if (selectedCardId === 'auto') {
      if (savedCards.length) {
        const def = savedCards.find((c) => c.isDefault) || savedCards[0];
        setSelectedCardId(def.id);
      } else {
        setSelectedCardId(null);
      }
    } else if (
      selectedCardId !== null &&
      !savedCards.some((c) => c.id === selectedCardId)
    ) {
      setSelectedCardId(savedCards[0]?.id ?? null);
    }
  }, [savedCards, selectedCardId]);

  useEffect(() => {
    if (user?.fullName && !cardForm.holderName) {
      setCardForm((prev) => ({ ...prev, holderName: user.fullName }));
    }
  }, [user?.fullName, cardForm.holderName]);

  if (activeDrawer !== 'booking') return null;

  const subtotal = bookings.reduce((sum, item) => sum + item.deposit, 0);

  const handleCopyClabe = async () => {
    try {
      await navigator.clipboard.writeText(speiDestination.clabe);
      showToast('CLABE copiada al portapapeles', 'success');
    } catch {
      showToast(`CLABE: ${speiDestination.clabe}`, 'info');
    }
  };

  const handleCheckout = async () => {
    setSubmitting(true);
    try {
      await confirmCheckout({
        paymentMethod,
        paymentMethodId:
          paymentMethod === 'card'
            ? selectedCardId === 'auto'
              ? null
              : selectedCardId
            : selectedSpeiId,
        savePaymentMethod: paymentMethod === 'card' ? cardForm.saveMethod : speiForm.saveMethod,
        cardDetails:
          paymentMethod === 'card'
            ? {
                holderName: cardForm.holderName,
                cardNumber: cardForm.cardNumber,
                expMonth: cardForm.expMonth,
                expYear: cardForm.expYear,
                cvv: cardForm.cvv,
                installments: cardForm.installments,
              }
            : undefined,
        speiDetails:
          paymentMethod === 'SPEI'
            ? {
                bankName: speiForm.bankName,
                senderLast4: speiForm.senderLast4,
                trackingKey: speiForm.trackingKey,
                holderName: user?.fullName,
              }
            : undefined,
      });
      setCardForm((prev) => ({ ...prev, cvv: '', cardNumber: '' }));
      setSpeiForm((prev) => ({ ...prev, trackingKey: '' }));
    } catch (err) {
      showToast(err.message || 'No se pudo procesar el pago', 'info');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="drawer-wrapper fixed inset-0 z-50">
      <div
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
        onClick={() => {
          clearLastReceipt();
          closeDrawer();
        }}
      />
      <div className="absolute right-0 top-0 bottom-0 w-full max-w-md bg-white shadow-2xl flex flex-col">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div>
            <h3 className="font-extrabold text-slate-800">Solicitudes de apartado</h3>
            <p className="text-[11px] text-slate-500">Pago seguro con Tarjeta o Transferencia SPEI</p>
          </div>
          <button
            type="button"
            onClick={() => {
              clearLastReceipt();
              closeDrawer();
            }}
            className="p-2 text-slate-400 hover:text-slate-600"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
          {lastReceipt && (
            <PaymentReceiptView
              receipt={lastReceipt}
              onOpenProfile={() => {
                clearLastReceipt();
                closeDrawer();
                openModal('profile');
              }}
              onDone={() => {
                clearLastReceipt();
                closeDrawer();
              }}
            />
          )}

          {bookings.length === 0 ? (
            !lastReceipt && (
              <div className="text-center py-12 text-slate-400">
                <p className="text-xs font-bold">Tu carrito de apartado está vacío</p>
                <p className="text-[11px] mt-1">
                  Selecciona un departamento o habitación para apartarlo con garantía antifraude.
                </p>
              </div>
            )
          ) : (
            <>
              <div className="space-y-2.5">
                {bookings.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 bg-slate-50 rounded-2xl border border-slate-200 flex items-center gap-3"
                  >
                    <img
                      src={propertyImage(item)}
                      alt={item.title}
                      className="w-14 h-14 rounded-xl object-cover"
                    />
                    <div className="flex-1 min-w-0">
                      <h4 className="text-xs font-bold text-slate-800 truncate">{item.title}</h4>
                      <p className="text-[10px] text-slate-500">{item.campus}</p>
                      <span className="text-xs font-black text-brand-700">
                        Apartado hoy: {formatMoney(item.deposit)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFromBookings(item.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-500"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>

              <div className="border-t border-slate-200 pt-4 space-y-3">
                <p className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                  Elige tu método de pago
                </p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('SPEI')}
                    className={`py-2.5 px-3 rounded-xl font-bold border transition-all ${
                      paymentMethod === 'SPEI'
                        ? 'bg-brand-600 border-brand-600 text-white shadow-sm'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-brand-300'
                    }`}
                  >
                    Transferencia SPEI
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('card')}
                    className={`py-2.5 px-3 rounded-xl font-bold border transition-all ${
                      paymentMethod === 'card'
                        ? 'bg-brand-600 border-brand-600 text-white shadow-sm'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-brand-300'
                    }`}
                  >
                    Tarjeta Débito/Crédito
                  </button>
                </div>

                {paymentMethod === 'card' ? (
                  <CardPaymentMenu
                    savedCards={savedCards}
                    selectedMethodId={selectedCardId === 'auto' ? null : selectedCardId}
                    onSelectMethod={setSelectedCardId}
                    cardForm={cardForm}
                    onChangeForm={(patch) => setCardForm((prev) => ({ ...prev, ...patch }))}
                    subtotal={subtotal}
                  />
                ) : (
                  <SpeiTransferMenu
                    savedAccounts={savedSpei}
                    selectedMethodId={selectedSpeiId}
                    onSelectMethod={setSelectedSpeiId}
                    speiForm={speiForm}
                    onChangeForm={(patch) => setSpeiForm((prev) => ({ ...prev, ...patch }))}
                    speiDestination={speiDestination}
                    subtotal={subtotal}
                    onCopyClabe={handleCopyClabe}
                  />
                )}
              </div>
            </>
          )}
        </div>

        <div className="p-4 border-t border-slate-200 bg-slate-50 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500 font-medium">Comisión de plataforma</span>
            <span className="font-bold text-emerald-600">$0 MXN</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="font-extrabold text-slate-900">Total a pagar hoy</span>
            <span className="font-black text-brand-700">{formatMoney(subtotal)} MXN</span>
          </div>
          <button
            type="button"
            disabled={bookings.length === 0 || submitting}
            onClick={handleCheckout}
            className="w-full bg-brand-600 hover:bg-brand-700 disabled:bg-slate-300 text-white font-extrabold py-3 rounded-xl text-sm shadow-md"
          >
            {submitting
              ? 'Procesando pago...'
              : paymentMethod === 'SPEI'
                ? 'Confirmar Transferencia SPEI'
                : 'Pagar con Tarjeta'}
          </button>
        </div>
      </div>
    </div>
  );
}
