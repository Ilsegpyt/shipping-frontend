import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ClipboardCheck, Loader2, RefreshCw, X, XCircle } from 'lucide-react';
import SearchableSelect from '../../../../../components/common/SearchableSelect';
import { CONTAINER_TYPES } from '../constants';
import { normalizeContainerType } from '../operationsAdapter';
import { extractApiErrorMessage } from '../../../../../utils/errorUtils';
import {
  approveCustomsSuggestion,
  dismissCustomsSuggestion,
  getCustomsSuggestions,
} from '../../../../../services/operationsService';

// FCL "Customs Suggestions": Ocean Import shipments from Customs Clearance that reached the
// inspection-report stage. Approve creates an FCL Import operation (Source = Customs Clearance);
// Dismiss removes the suggestion permanently.

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

const fmtDate = (value) => {
  if (!value) return '—';
  const [y, m, d] = String(value).slice(0, 10).split('-');
  if (!y || !m || !d) return String(value);
  return `${d}-${MONTHS[Number(m) - 1] || m}-${y}`;
};

const norm = (value) => String(value || '').trim().toLowerCase();

const containerLabel = (value) => {
  const fcl = normalizeContainerType(value);
  return CONTAINER_TYPES.find((c) => c.value === fcl)?.label || value || '—';
};

// Customs value ("name", "code" or "name (code)") -> lookup item.
const matchByNameOrCode = (items, text, extraKeys = []) => {
  const t = norm(text);
  if (!t) return null;
  return (
    items.find((x) => {
      const name = norm(x.name);
      const code = norm(x.code);
      return (
        name === t ||
        (code && code === t) ||
        (code && t === `${name} (${code})`) ||
        extraKeys.some((k) => norm(x[k]) && norm(x[k]) === t)
      );
    }) || null
  );
};

// Split rows keep their own types; merged shipments repeat the single type for every container.
const containerRowsFrom = (s) => {
  if (Array.isArray(s.containers) && s.containers.length > 0) {
    return s.containers.map((c) => ({ containerType: normalizeContainerType(c.containerType), containerNumber: '' }));
  }
  const count = Number(s.numberOfContainers) || 0;
  const type = normalizeContainerType(s.containerType);
  return Array.from({ length: Math.min(count, 200) }, () => ({ containerType: type, containerNumber: '' }));
};

const ContainersCell = ({ s, ar }) => {
  const split = Array.isArray(s.containers) && s.containers.length > 0;
  if (split) {
    const groups = s.containers.reduce((acc, c) => {
      const label = containerLabel(c.containerType);
      acc[label] = (acc[label] || 0) + 1;
      return acc;
    }, {});
    return (
      <div className="flex flex-col gap-0.5">
        <span className="inline-flex w-fit items-center rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-[10px] font-bold text-violet-700">
          {ar ? 'مقسّمة' : 'Split'} · {s.containers.length}
        </span>
        {Object.entries(groups).map(([label, n]) => (
          <span key={label} className="text-[11px] text-slate-700">{n} × {label}</span>
        ))}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-0.5">
      <span className="inline-flex w-fit items-center rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-bold text-slate-600">
        {ar ? 'مدمجة' : 'Merged'}
      </span>
      <span className="text-[11px] text-slate-700">
        {s.numberOfContainers ?? '—'} × {s.containerType ? containerLabel(s.containerType) : '—'}
      </span>
    </div>
  );
};

function ApproveModal({ suggestion, lookups, lang, onClose, onApproved, notify }) {
  const ar = lang === 'ar';
  const customers = useMemo(() => lookups.customers || [], [lookups.customers]);
  const shippingLines = useMemo(() => lookups.shippingLines || [], [lookups.shippingLines]);
  const ports = useMemo(() => lookups.ports || [], [lookups.ports]);
  const terminals = useMemo(() => lookups.portTerminals || [], [lookups.portTerminals]);

  const [form, setForm] = useState(() => {
    const line = matchByNameOrCode(shippingLines, suggestion.shippingLine, ['abbreviation']);
    const pod = matchByNameOrCode(ports, suggestion.pod);
    const terminal = pod
      ? matchByNameOrCode(terminals.filter((t) => t.portId === pod.id), suggestion.terminal, ['arabicName'])
      : null;
    const rows = containerRowsFrom(suggestion);
    return {
      clientId: suggestion.clientId || '',
      shippingLineId: line?.id || '',
      podId: pod?.id || '',
      terminalId: terminal?.id || '',
      mblNumber: suggestion.mbl || '',
      shipmentNumber: suggestion.shipmentNumber || '',
      certificateNumber: suggestion.certificateNumber || '',
      numberOfContainers: rows.length || '',
      containers: rows,
      destination: '',
      freeTimeTill: suggestion.dateOfFreeTimeEnd ? String(suggestion.dateOfFreeTimeEnd).slice(0, 10) : '',
      requiredOffloadingDate: '',
      requiredOffloadingTime: '',
    };
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));

  const customerOptions = useMemo(
    () => customers.map((c) => ({ value: c.customerId || c.id, label: c.companyName || c.name, item: c })),
    [customers]
  );
  const lineOptions = useMemo(
    () => shippingLines.map((l) => ({
      value: l.id,
      label: l.abbreviation ? `${l.abbreviation} - ${l.name}` : l.name,
      searchStr: `${l.abbreviation || ''} ${l.name || ''}`,
    })),
    [shippingLines]
  );
  const portOptions = useMemo(
    () => ports.map((p) => ({
      value: p.id,
      label: p.code ? `${p.name} (${p.code})` : p.name,
      searchStr: `${p.name || ''} ${p.code || ''}`,
    })),
    [ports]
  );
  const terminalOptions = useMemo(
    () => terminals
      .filter((t) => form.podId && t.portId === form.podId)
      .map((t) => ({
        value: t.id,
        label: t.code ? `${t.name} (${t.code})` : t.name,
        searchStr: `${t.name || ''} ${t.code || ''} ${t.arabicName || ''}`,
      })),
    [terminals, form.podId]
  );
  const destinationOptions = useMemo(
    () => (lookups.destinations || []).map((d) => {
      const name = typeof d === 'string' ? d : d.name;
      return { value: name, label: name };
    }),
    [lookups.destinations]
  );
  const typeOptions = CONTAINER_TYPES.map((c) => ({ value: c.value, label: c.label }));

  const changeCount = (raw) => {
    const n = Math.max(0, Math.min(200, Number.parseInt(raw, 10) || 0));
    setForm((prev) => {
      const rows = prev.containers.slice(0, n);
      const fill = rows[rows.length - 1]?.containerType || prev.containers[0]?.containerType || '';
      while (rows.length < n) rows.push({ containerType: fill, containerNumber: '' });
      return { ...prev, numberOfContainers: raw === '' ? '' : n, containers: rows };
    });
  };

  const setRow = (index, patch) =>
    setForm((prev) => ({
      ...prev,
      containers: prev.containers.map((r, i) => (i === index ? { ...r, ...patch } : r)),
    }));

  const missing = [];
  if (!form.clientId) missing.push(ar ? 'العميل' : 'Client');
  if (!form.shippingLineId) missing.push(ar ? 'الخط الملاحي' : 'Shipping Line');
  if (!form.podId) missing.push('POD');
  if (!String(form.mblNumber).trim()) missing.push('M/BL');
  if (!(Number(form.numberOfContainers) >= 1)) missing.push(ar ? 'عدد الحاويات' : 'Number of Containers');
  if (!String(form.destination).trim()) missing.push(ar ? 'مكان التعتيق' : 'Destination');
  if (!form.freeTimeTill) missing.push(ar ? 'فترة السماح' : 'Free Time Till');
  if (!form.requiredOffloadingDate) missing.push(ar ? 'تاريخ التعتيق المطلوب' : 'Required Offloading Date');
  if (!form.requiredOffloadingTime) missing.push(ar ? 'وقت التعتيق المطلوب' : 'Required Offloading Time');

  const submit = async () => {
    if (missing.length > 0) {
      setError((ar ? 'حقول مطلوبة: ' : 'Required: ') + missing.join(', '));
      return;
    }
    setSaving(true);
    setError('');
    try {
      const hasContainerData = form.containers.some((r) => r.containerType || String(r.containerNumber).trim());
      const payload = {
        clientId: form.clientId,
        shippingLineId: form.shippingLineId,
        podId: form.podId,
        terminalId: form.terminalId || null,
        mblNumber: String(form.mblNumber).trim(),
        shipmentNumber: String(form.shipmentNumber).trim() || null,
        certificateNumber: String(form.certificateNumber).trim() || null,
        numberOfContainers: Number(form.numberOfContainers),
        destination: String(form.destination).trim(),
        freeTimeTill: form.freeTimeTill,
        requiredOffloadingDate: form.requiredOffloadingDate,
        requiredOffloadingTime: form.requiredOffloadingTime.length === 5 ? `${form.requiredOffloadingTime}:00` : form.requiredOffloadingTime,
        containers: hasContainerData
          ? form.containers.map((r) => ({
            containerType: r.containerType || null,
            containerNumber: String(r.containerNumber || '').trim() || null,
          }))
          : null,
      };
      const result = await approveCustomsSuggestion(suggestion.shipmentId, payload);
      notify(
        ar ? 'تم إنشاء عملية FCL وارد من اقتراح التخليص بنجاح.' : 'FCL Import operation created from the customs suggestion.',
        'success'
      );
      onApproved(suggestion.shipmentId, result?.operationId);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const label = 'block text-[11px] font-bold text-slate-600 mb-1';
  const input = 'w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm focus:border-blue-400 focus:outline-none';

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/40 p-4" dir={ar ? 'rtl' : 'ltr'}>
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {ar ? 'اعتماد وإنشاء عملية FCL وارد' : 'Approve & Create FCL Import'}
            </h3>
            <p className="text-[11px] text-slate-500">
              {ar ? 'البيانات معبأة من التخليص الجمركي — أكمل الحقول الناقصة.' : 'Pre-filled from Customs Clearance — complete the missing fields.'}
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={saving} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div>
              <label className={label}>{ar ? 'العميل' : 'Client'} *</label>
              <SearchableSelect value={form.clientId} options={customerOptions} onChange={(v) => set({ clientId: v || '' })}
                placeholder={ar ? '-- اختر العميل --' : '-- Select Client --'} />
            </div>
            <div>
              <label className={label}>{ar ? 'الخط الملاحي' : 'Shipping Line'} *</label>
              <SearchableSelect value={form.shippingLineId} options={lineOptions} onChange={(v) => set({ shippingLineId: v || '' })}
                placeholder={suggestion.shippingLine || (ar ? '-- اختر --' : '-- Select --')} />
              {suggestion.shippingLine && !form.shippingLineId && (
                <p className="mt-0.5 text-[10px] text-amber-600">{ar ? 'لم يتم التطابق: ' : 'Not matched: '}{suggestion.shippingLine}</p>
              )}
            </div>
            <div>
              <label className={label}>M/BL *</label>
              <input className={input} value={form.mblNumber} maxLength={120} onChange={(e) => set({ mblNumber: e.target.value })} />
            </div>
            <div>
              <label className={label}>POD *</label>
              <SearchableSelect value={form.podId} options={portOptions} onChange={(v) => set({ podId: v || '', terminalId: '' })}
                placeholder={suggestion.pod || (ar ? '-- اختر --' : '-- Select --')} />
              {suggestion.pod && !form.podId && (
                <p className="mt-0.5 text-[10px] text-amber-600">{ar ? 'لم يتم التطابق: ' : 'Not matched: '}{suggestion.pod}</p>
              )}
            </div>
            <div>
              <label className={label}>{ar ? 'المحطة' : 'Terminal'}</label>
              <SearchableSelect value={form.terminalId} options={terminalOptions} onChange={(v) => set({ terminalId: v || '' })}
                disabled={!form.podId} placeholder={suggestion.terminal || (ar ? '-- اختياري --' : '-- Optional --')} />
              {suggestion.terminal && form.podId && !form.terminalId && (
                <p className="mt-0.5 text-[10px] text-amber-600">{ar ? 'لم يتم التطابق: ' : 'Not matched: '}{suggestion.terminal}</p>
              )}
            </div>
            <div>
              <label className={label}>{ar ? 'مكان التعتيق' : 'Destination'} *</label>
              <SearchableSelect value={form.destination} options={destinationOptions} allowCustom
                onChange={(v) => set({ destination: v || '' })} placeholder={ar ? '-- اختر --' : '-- Select --'} />
            </div>
            <div>
              <label className={label}>{ar ? 'رقم الشحنة' : 'Shipment #'}</label>
              <input className={input} value={form.shipmentNumber} maxLength={120} onChange={(e) => set({ shipmentNumber: e.target.value })} />
            </div>
            <div>
              <label className={label}>{ar ? 'رقم الشهادة' : 'Certificate #'}</label>
              <input className={input} value={form.certificateNumber} maxLength={120} onChange={(e) => set({ certificateNumber: e.target.value })} />
            </div>
            <div>
              <label className={label}>{ar ? 'فترة السماح للشحنة' : 'Free Time Till'} *</label>
              <input type="date" className={input} value={form.freeTimeTill} onChange={(e) => set({ freeTimeTill: e.target.value })} />
            </div>
            <div>
              <label className={label}>{ar ? 'تاريخ التعتيق المطلوب' : 'Required Offloading Date'} *</label>
              <input type="date" className={input} value={form.requiredOffloadingDate} onChange={(e) => set({ requiredOffloadingDate: e.target.value })} />
            </div>
            <div>
              <label className={label}>{ar ? 'وقت التعتيق المطلوب' : 'Required Offloading Time'} *</label>
              <input type="time" className={input} value={form.requiredOffloadingTime} onChange={(e) => set({ requiredOffloadingTime: e.target.value })} />
            </div>
            <div>
              <label className={label}>{ar ? 'عدد الحاويات' : 'Number of Containers'} *</label>
              <input type="number" min={1} max={200} className={input} value={form.numberOfContainers} onChange={(e) => changeCount(e.target.value)} />
            </div>
          </div>

          {form.containers.length > 0 && (
            <div className="rounded-xl border border-slate-200">
              <div className="border-b border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-bold text-slate-600">
                {ar ? 'الحاويات (النوع لكل حاوية)' : 'Containers (type per container)'}
              </div>
              <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto">
                {form.containers.map((row, index) => (
                  <div key={index} className="grid grid-cols-[40px_1fr_1fr] items-center gap-2 px-3 py-1.5">
                    <span className="text-[11px] font-bold text-slate-500">#{index + 1}</span>
                    <select className={input} value={row.containerType} onChange={(e) => setRow(index, { containerType: e.target.value })}>
                      <option value="">{ar ? '-- النوع --' : '-- Type --'}</option>
                      {typeOptions.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                    <input className={input} maxLength={11} placeholder={ar ? 'رقم الحاوية (اختياري)' : 'CNTR # (optional)'}
                      value={row.containerNumber} onChange={(e) => setRow(index, { containerNumber: e.target.value })} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">{error}</div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3">
          <button type="button" onClick={onClose} disabled={saving}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            {ar ? 'إلغاء' : 'Cancel'}
          </button>
          <button type="button" onClick={submit} disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60">
            {saving ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={13} />}
            {ar ? 'اعتماد وإنشاء' : 'Approve & Create'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function CustomsSuggestionsTab({ lookups = {}, lang = 'en', canCreate = false, notify, onCountChange, onOperationCreated }) {
  const ar = lang === 'ar';
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [approveTarget, setApproveTarget] = useState(null);

  const toast = useCallback((msg, type) => (notify ? notify(msg, type) : undefined), [notify]);

  // Fetch only; state is applied in the promise callbacks (initial load and Refresh share this).
  const fetchList = useCallback(
    () =>
      getCustomsSuggestions()
        .then((data) => {
          const list = Array.isArray(data?.items) ? data.items : [];
          setItems(list);
          setLoadError('');
          onCountChange?.(data?.totalCount ?? list.length);
        })
        .catch((err) => setLoadError(extractApiErrorMessage(err)))
        .finally(() => setLoading(false)),
    [onCountChange]
  );

  const load = () => {
    setLoading(true);
    fetchList();
  };

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  const removeItem = (shipmentId) => {
    setItems((prev) => {
      const next = prev.filter((x) => x.shipmentId !== shipmentId);
      onCountChange?.(next.length);
      return next;
    });
  };

  const dismiss = async (s) => {
    const label = s.shipmentNumber || s.mbl;
    const ok = window.confirm(
      ar
        ? `تجاهل اقتراح التخليص (${label}) نهائياً؟ لن يظهر مرة أخرى.`
        : `Dismiss customs suggestion (${label}) permanently? It will not appear again.`
    );
    if (!ok) return;
    setBusyId(s.shipmentId);
    try {
      await dismissCustomsSuggestion(s.shipmentId);
      removeItem(s.shipmentId);
      toast(ar ? 'تم تجاهل الاقتراح.' : 'Suggestion dismissed.', 'success');
    } catch (err) {
      toast(extractApiErrorMessage(err), 'error');
      load();
    } finally {
      setBusyId(null);
    }
  };

  const handleApproved = (shipmentId, operationId) => {
    setApproveTarget(null);
    removeItem(shipmentId);
    onOperationCreated?.(operationId);
  };

  const th = 'px-2.5 py-2 text-[11px] font-bold text-slate-600 text-start whitespace-nowrap';
  const td = 'px-2.5 py-2 text-[12px] text-slate-800 align-top';

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-teal-200/80 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
            <ClipboardCheck size={20} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">{ar ? 'اقتراحات التخليص' : 'Customs Suggestions'}</h3>
            <p className="text-[11px] text-slate-500">
              {ar
                ? 'شحنات وارد بحري انتهى فحصها في التخليص الجمركي — اعتمدها لإنشاء عملية FCL وارد.'
                : 'Ocean Import shipments whose customs inspection is complete — approve to create an FCL Import operation.'}
            </p>
          </div>
        </div>
        <button type="button" onClick={load} disabled={loading}
          className="ebtn inline-flex items-center gap-1.5 border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50">
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          {ar ? 'تحديث' : 'Refresh'}
        </button>
      </div>

      {loading && items.length === 0 ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-12 text-sm font-semibold text-slate-500">
          <Loader2 size={18} className="animate-spin" /> {ar ? 'جاري التحميل...' : 'Loading...'}
        </div>
      ) : loadError ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm font-semibold text-rose-700">{loadError}</div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-400">
          {ar ? 'لا توجد اقتراحات تخليص معلقة.' : 'No pending customs suggestions.'}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full min-w-[1200px]">
            <thead className="border-b border-slate-200 bg-slate-50">
              <tr>
                <th className={th}>{ar ? 'رقم الشحنة' : 'Shipment #'}</th>
                <th className={th}>{ar ? 'رقم الشهادة' : 'Cert #'}</th>
                <th className={th}>{ar ? 'العميل' : 'Client'}</th>
                <th className={th}>M/BL</th>
                <th className={th}>{ar ? 'الخط الملاحي' : 'Shipping Line'}</th>
                <th className={th}>POD</th>
                <th className={th}>{ar ? 'المحطة' : 'Terminal'}</th>
                <th className={th}>{ar ? 'الحاويات' : 'Containers'}</th>
                <th className={th}>ETA</th>
                <th className={th}>ATA</th>
                <th className={th}>{ar ? 'نهاية فترة السماح' : 'Free Time End'}</th>
                <th className={th}>{ar ? 'تاريخ الفحص' : 'Inspection Date'}</th>
                {canCreate && <th className={th}>{ar ? 'الإجراءات' : 'Actions'}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((s) => (
                <tr key={s.shipmentId} className="hover:bg-slate-50/60">
                  <td className={`${td} font-semibold`}>{s.shipmentNumber || '—'}</td>
                  <td className={td}>{s.certificateNumber || '—'}</td>
                  <td className={td}>{s.clientName || '—'}</td>
                  <td className={`${td} font-mono text-[11.5px]`}>{s.mbl}</td>
                  <td className={td}>{s.shippingLine || '—'}</td>
                  <td className={td}>{s.pod || '—'}</td>
                  <td className={td}>{s.terminal || '—'}</td>
                  <td className={td}><ContainersCell s={s} ar={ar} /></td>
                  <td className={`${td} whitespace-nowrap`}>{fmtDate(s.etaDate)}</td>
                  <td className={`${td} whitespace-nowrap`}>{fmtDate(s.ataDate)}</td>
                  <td className={`${td} whitespace-nowrap`}>{fmtDate(s.dateOfFreeTimeEnd)}</td>
                  <td className={`${td} whitespace-nowrap`}>{fmtDate(s.inspectionDate)}</td>
                  {canCreate && (
                    <td className={td}>
                      <div className="flex items-center gap-1.5">
                        <button type="button" disabled={busyId === s.shipmentId} onClick={() => setApproveTarget(s)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-60">
                          <CheckCircle2 size={12} /> {ar ? 'اعتماد' : 'Approve'}
                        </button>
                        <button type="button" disabled={busyId === s.shipmentId} onClick={() => dismiss(s)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-60">
                          {busyId === s.shipmentId ? <Loader2 size={12} className="animate-spin" /> : <XCircle size={12} />}
                          {ar ? 'تجاهل' : 'Dismiss'}
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {approveTarget && (
        <ApproveModal
          suggestion={approveTarget}
          lookups={lookups}
          lang={lang}
          notify={toast}
          onClose={() => setApproveTarget(null)}
          onApproved={handleApproved}
        />
      )}
    </div>
  );
}
