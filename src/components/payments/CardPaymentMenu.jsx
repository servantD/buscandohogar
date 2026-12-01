import { formatMoney } from '../../lib/format.js';

function detectBrand(raw) {
  const digits = raw.replace(/\D/g, '');
  if (/^4/.test(digits)) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(digits)) return 'Mastercard';
  if (/^3[47]/.test(digits)) return 'Amex';
  return 'Tarjeta';
}

function formatCardInput(value) {
  return value
    .replace(/\D/g, '')
    .slice(0, 16)
    .replace(/(.{4})/g, '$1 ')
    .trim();
}

export default function CardPaymentMenu({
  savedCards,
  selectedMethodId,
  onSelectMethod,
  cardForm,
  onChangeForm,
  subtotal,
}) {
  const usingNew = !selectedMethodId;
  const brand = detectBrand(cardForm.cardNumber);
  const installments = Number(cardForm.installments || 1);
  const perMonth = installments > 1 ? Math.ceil(subtotal / installments) : subtotal;

  return (
    <div className="space-y-3 text-xs">
      {savedCards.length > 0 && (
        <div className="space-y-2">
          <p className="font-bold text-slate-700 uppercase tracking-wider text-[10px]">
            Tarjetas guardadas
          </p>
          {savedCards.map((card) => {
            const active = selectedMethodId === card.id;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onSelectMethod(card.id)}
                className={`w-full text-left p-3 rounded-xl border flex items-center justify-between transition-all ${
                  active
                    ? 'bg-brand-50 border-brand-500 ring-1 ring-brand-500'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div>
                  <p className="font-extrabold text-slate-800">
                    {card.brand} •••• {card.last4}
                    {card.isDefault && (
                      <span className="ml-2 text-[9px] bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded font-bold">
                        Principal
                      </span>
                    )}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    {card.holderName} · Exp {String(card.expMonth || '').padStart(2, '0')}/{card.expYear}
                  </p>
                </div>
                <span
                  className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                    active ? 'border-brand-600' : 'border-slate-300'
                  }`}
                >
                  {active && <span className="w-2 h-2 rounded-full bg-brand-600" />}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => onSelectMethod(null)}
            className={`w-full text-left px-3 py-2 rounded-xl border font-bold transition-all ${
              usingNew
                ? 'bg-brand-50 border-brand-500 text-brand-700'
                : 'bg-white border-dashed border-slate-300 text-slate-600 hover:border-brand-400'
            }`}
          >
            + Usar otra tarjeta de débito o crédito
          </button>
        </div>
      )}

      {!usingNew ? (
        <div className="bg-white p-3 rounded-xl border border-slate-200 space-y-2">
          <label className="block font-bold text-slate-700">
            Código de seguridad (CVV) para autorizar
          </label>
          <input
            type="password"
            inputMode="numeric"
            maxLength={4}
            value={cardForm.cvv}
            onChange={(e) => onChangeForm({ cvv: e.target.value.replace(/\D/g, '').slice(0, 4) })}
            placeholder="•••"
            className="w-32 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono outline-none focus:border-brand-500"
          />
        </div>
      ) : (
        <div className="bg-white p-3.5 rounded-2xl border border-slate-200 space-y-3">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Titular de la tarjeta</label>
            <input
              type="text"
              value={cardForm.holderName}
              onChange={(e) => onChangeForm({ holderName: e.target.value })}
              placeholder="Como aparece en la tarjeta"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-brand-500"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-bold text-slate-700">Número de tarjeta</label>
              <span className="text-[10px] font-extrabold text-brand-700 bg-brand-50 px-2 py-0.5 rounded">
                {brand}
              </span>
            </div>
            <input
              type="text"
              inputMode="numeric"
              value={cardForm.cardNumber}
              onChange={(e) => onChangeForm({ cardNumber: formatCardInput(e.target.value) })}
              placeholder="4555 1234 5678 9012"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono outline-none focus:border-brand-500"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Mes (MM)</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={2}
                value={cardForm.expMonth}
                onChange={(e) =>
                  onChangeForm({ expMonth: e.target.value.replace(/\D/g, '').slice(0, 2) })
                }
                placeholder="11"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono outline-none focus:border-brand-500"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Año (AAAA)</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={cardForm.expYear}
                onChange={(e) =>
                  onChangeForm({ expYear: e.target.value.replace(/\D/g, '').slice(0, 4) })
                }
                placeholder="2028"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono outline-none focus:border-brand-500"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">CVV</label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={cardForm.cvv}
                onChange={(e) =>
                  onChangeForm({ cvv: e.target.value.replace(/\D/g, '').slice(0, 4) })
                }
                placeholder="123"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono outline-none focus:border-brand-500"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-[11px] text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={cardForm.saveMethod}
              onChange={(e) => onChangeForm({ saveMethod: e.target.checked })}
              className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            Guardar tarjeta de forma segura para próximos apartados
          </label>
        </div>
      )}

      <div>
        <label className="block font-bold text-slate-700 mb-1">Modalidad de pago con tarjeta</label>
        <select
          value={installments}
          onChange={(e) => onChangeForm({ installments: Number(e.target.value) })}
          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-semibold outline-none focus:border-brand-500"
        >
          <option value={1}>1 pago de contado ({formatMoney(subtotal)} MXN)</option>
          <option value={3}>3 meses sin intereses ({formatMoney(perMonth)} / mes)</option>
          <option value={6}>6 meses sin intereses ({formatMoney(Math.ceil(subtotal / 6))} / mes)</option>
        </select>
      </div>
    </div>
  );
}
