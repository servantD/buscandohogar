import { formatMoney } from '../../lib/format.js';

const MX_BANKS = [
  'BBVA',
  'Santander',
  'Citibanamex',
  'Banorte',
  'HSBC',
  'Nu México',
  'Mercado Pago',
  'Scotiabank',
  'Banco Azteca',
  'Otro banco',
];

export default function SpeiTransferMenu({
  savedAccounts,
  selectedMethodId,
  onSelectMethod,
  speiForm,
  onChangeForm,
  speiDestination,
  subtotal,
  onCopyClabe,
}) {
  const usingNew = !selectedMethodId;

  return (
    <div className="space-y-3 text-xs">
      <div className="bg-teal-50/80 border border-teal-200 rounded-2xl p-3.5 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-black uppercase tracking-wider text-teal-800">
            Datos para transferencia SPEI ($0 comisión)
          </span>
          <span className="text-[10px] font-bold bg-emerald-600 text-white px-2 py-0.5 rounded-full">
            Custodia 24h
          </span>
        </div>
        <div className="space-y-1 text-[11px] text-slate-700">
          <p>
            <span className="font-bold">Banco destino:</span> {speiDestination.bank}
          </p>
          <p>
            <span className="font-bold">Beneficiario:</span> {speiDestination.beneficiary}
          </p>
          <div className="flex items-center justify-between gap-2 bg-white border border-teal-200 rounded-xl px-2.5 py-2 mt-1">
            <div>
              <span className="block text-[9px] font-bold uppercase text-slate-400">
                CLABE Interbancaria
              </span>
              <span className="font-mono font-extrabold text-slate-900 tracking-wide">
                {speiDestination.clabe}
              </span>
            </div>
            <button
              type="button"
              onClick={onCopyClabe}
              className="bg-brand-600 hover:bg-brand-700 text-white font-bold px-2.5 py-1.5 rounded-lg text-[10px]"
            >
              Copiar CLABE
            </button>
          </div>
          <p className="pt-1">
            <span className="font-bold">Monto exacto:</span>{' '}
            <span className="font-black text-brand-800">{formatMoney(subtotal)} MXN</span>
          </p>
        </div>
      </div>

      {savedAccounts.length > 0 && (
        <div className="space-y-1.5">
          <p className="font-bold text-slate-700 uppercase tracking-wider text-[10px]">
            Tus cuentas bancarias guardadas
          </p>
          {savedAccounts.map((acc) => {
            const active = selectedMethodId === acc.id;
            return (
              <button
                key={acc.id}
                type="button"
                onClick={() => {
                  onSelectMethod(acc.id);
                  onChangeForm({ bankName: acc.bankName || acc.brand, senderLast4: acc.last4 });
                }}
                className={`w-full text-left p-2.5 rounded-xl border flex items-center justify-between ${
                  active
                    ? 'bg-brand-50 border-brand-500 ring-1 ring-brand-500'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div>
                  <p className="font-extrabold text-slate-800">
                    {acc.brand} •••• {acc.last4}
                  </p>
                  <p className="text-[10px] text-slate-500">{acc.holderName}</p>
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
            className={`w-full text-left px-3 py-2 rounded-xl border font-bold ${
              usingNew
                ? 'bg-brand-50 border-brand-500 text-brand-700'
                : 'bg-white border-dashed border-slate-300 text-slate-600'
            }`}
          >
            + Transferir desde otro banco
          </button>
        </div>
      )}

      <div className="bg-white p-3.5 rounded-2xl border border-slate-200 space-y-2.5">
        <div>
          <label className="block font-bold text-slate-700 mb-1">Tu banco de origen</label>
          <select
            value={speiForm.bankName}
            onChange={(e) => onChangeForm({ bankName: e.target.value })}
            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-brand-500"
          >
            {MX_BANKS.map((bank) => (
              <option key={bank} value={bank}>
                {bank}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Últimos 4 dígitos cuenta
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={speiForm.senderLast4}
              onChange={(e) =>
                onChangeForm({ senderLast4: e.target.value.replace(/\D/g, '').slice(0, 4) })
              }
              placeholder="Ej: 8910"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono outline-none focus:border-brand-500"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Clave rastreo (opcional)
            </label>
            <input
              type="text"
              value={speiForm.trackingKey}
              onChange={(e) => onChangeForm({ trackingKey: e.target.value })}
              placeholder="Auto-generada si vacío"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono outline-none focus:border-brand-500"
            />
          </div>
        </div>
        {usingNew && (
          <label className="flex items-center gap-2 text-[11px] text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={speiForm.saveMethod}
              onChange={(e) => onChangeForm({ saveMethod: e.target.checked })}
              className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            Guardar este banco en mi cuenta (requiere últimos 4 dígitos)
          </label>
        )}
      </div>
    </div>
  );
}
