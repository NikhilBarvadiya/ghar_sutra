import React, { useState } from 'react';
import { CheckCircle2, Minus, Plus, Trash2, X } from 'lucide-react';
import { Language, QuoteCartItem } from '../types';

interface QuoteDrawerProps {
  open: boolean;
  lang: Language;
  onClose: () => void;
  items: QuoteCartItem[];
  projectTitle: string;
  city: string;
  onUpdateQty: (id: string, delta: number) => void;
  onRemoveItem: (id: string) => void;
  onClearItems: () => void;
}

const formatINR = (amount: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);

export const QuoteDrawer: React.FC<QuoteDrawerProps> = ({
  open,
  lang,
  onClose,
  items,
  projectTitle,
  city,
  onUpdateQty,
  onRemoveItem,
  onClearItems,
}) => {
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.unitPriceINR * item.quantity, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!customerName.trim() || !phone.trim()) {
      setErrorMsg(
        lang === 'hi'
          ? 'कृपया अपना नाम और मोबाइल नंबर लिखें।'
          : 'Please enter your name and mobile number.'
      );
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/consultation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: customerName.trim(),
          phone: phone.trim(),
          city,
          projectTitle,
          items,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not submit quote request');
      }
      setSubmittedRef(data.referenceId);
      onClearItems();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50">
      <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {lang === 'hi' ? 'अपना नक्शा और रेट लिस्ट भेजें' : 'Send Plan & Request Quotes'}
            </h2>
            <p className="text-xs text-slate-500">{projectTitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {submittedRef ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-950">
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                {lang === 'hi' ? 'आपकी जानकारी भेज दी गई!' : 'Request Confirmed'}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-emerald-900">
                {lang === 'hi'
                  ? `रेफरेंस नंबर ${submittedRef} सेव हो गया है। ${city} के चुने हुए ठेकेदार और डीलर 24 घंटे में आपसे संपर्क करेंगे।`
                  : `Reference ID ${submittedRef} saved for ${city}. Selected builders and material depots will reply with exact rates within 24 hours.`}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSubmittedRef(null);
                  onClose();
                }}
                className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
              >
                {lang === 'hi' ? 'ठीक है' : 'Done'}
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-600">
              <p className="font-medium text-slate-900">
                {lang === 'hi' ? 'अभी कोई ठेकेदार या सामान नहीं चुना गया' : 'No builders or materials added yet'}
              </p>
              <p className="mt-1 text-xs">
                {lang === 'hi'
                  ? 'चरण 3 (खर्च और मिस्त्री) से किसी भी ठेकेदार, आर्किटेक्ट या मटेरियल डीलर को चुनें।'
                  : 'Go to Cost & Builders to pick a contractor, architect, or material dealer for your plan.'}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-xs text-slate-500">
                      {item.kind === 'material'
                        ? lang === 'hi'
                          ? 'मटेरियल सप्लाई'
                          : 'Material Supply'
                        : lang === 'hi'
                        ? 'कॉन्ट्रैक्टर / एक्सपर्ट'
                        : 'Builder / Expert'}
                    </div>
                    <div className="mt-0.5 text-sm font-medium text-slate-900">{item.title}</div>
                    <div className="text-xs text-slate-500">{item.subtitle}</div>
                    <div className="mt-2 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, -1)}
                        className="rounded border border-slate-300 p-1 text-slate-600 hover:bg-slate-50"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="font-mono text-xs tabular-nums text-slate-900">
                        {item.quantity} {item.unitLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, 1)}
                        className="rounded border border-slate-300 p-1 text-slate-600 hover:bg-slate-50"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-xs font-semibold tabular-nums text-slate-900">
                      {formatINR(item.unitPriceINR * item.quantity)}
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.id)}
                      className="mt-2 inline-flex items-center gap-1 text-[11px] text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="h-3 w-3" /> {lang === 'hi' ? 'हटाएं' : 'Remove'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {items.length > 0 && !submittedRef && (
          <form onSubmit={handleSubmit} className="border-t border-slate-200 bg-slate-50 p-6 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-slate-700">
                {lang === 'hi' ? 'अनुमानित कुल राशि' : 'Estimated Total'}
              </span>
              <span className="font-mono text-base font-bold tabular-nums text-slate-900">
                {formatINR(subtotal)}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              <input
                type="text"
                placeholder={lang === 'hi' ? 'आपका पूरा नाम' : 'Your Full Name'}
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
              <input
                type="tel"
                placeholder={lang === 'hi' ? 'मोबाइल / WhatsApp नंबर (+91)' : 'WhatsApp / Mobile Number (+91)'}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            {errorMsg && <p className="text-xs text-red-600">{errorMsg}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-blue-600 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
            >
              {submitting
                ? lang === 'hi'
                  ? 'भेजा जा रहा है...'
                  : 'Sending...'
                : lang === 'hi'
                ? 'नक्शा और रेट की मांग भेजें'
                : 'Send Quote Request Now'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
