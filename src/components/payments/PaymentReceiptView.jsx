import { formatMoney } from '../../lib/format.js';

export default function PaymentReceiptView({ receipt, onOpenProfile, onDone }) {
  if (!receipt) return null;
  const isCard = receipt.payment_method === 'card';

  return (
    <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 space-y-3 text-xs">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white font-black text-lg flex items-center justify-center">
          ✓
        </div>
        <div>
          <h4 className="font-extrabold text-emerald-900 text-sm">
            Comprobante Oficial Generado
          </h4>
          <p className="text-[11px] text-emerald-700">
            Fondos retenidos en custodia antifraude hasta 24h después del check-in.
          </p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-emerald-200/80 p-3 space-y-1.5 text-[11px]">
        <div className="flex justify-between">
          <span className="text-slate-500">Folio de apartado</span>
          <span className="font-mono font-extrabold text-slate-900">{receipt.spei_reference}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Método de pago</span>
          <span className="font-bold text-slate-800">
            {isCard
              ? `Tarjeta ${receipt.providerBrand || ''} ${receipt.last4 ? `•••• ${receipt.last4}` : ''}`
              : `Transferencia SPEI (${receipt.bankName || receipt.providerBrand || 'STP'})`}
          </span>
        </div>
        {isCard && receipt.installments > 1 && (
          <div className="flex justify-between">
            <span className="text-slate-500">Plan</span>
            <span className="font-bold text-slate-800">{receipt.installments} meses sin intereses</span>
          </div>
        )}
        {receipt.trackingKey && (
          <div className="flex justify-between">
            <span className="text-slate-500">
              {isCard ? 'Autorización' : 'Clave de rastreo'}
            </span>
            <span className="font-mono font-bold text-slate-700">{receipt.trackingKey}</span>
          </div>
        )}
        <div className="flex justify-between pt-1 border-t border-slate-100">
          <span className="font-extrabold text-slate-800">Monto protegido</span>
          <span className="font-black text-brand-700">
            {formatMoney(receipt.amount || receipt.subtotal_deposit)} MXN
          </span>
        </div>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={onOpenProfile}
          className="flex-1 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-bold py-2.5 rounded-xl"
        >
          Ver en Mi Cuenta
        </button>
        <button
          type="button"
          onClick={onDone}
          className="flex-1 bg-brand-600 hover:bg-brand-700 text-white font-extrabold py-2.5 rounded-xl"
        >
          Listo
        </button>
      </div>
    </div>
  );
}
