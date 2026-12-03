import { ChevronUp } from 'lucide-react';
import SearchableSelect from '../../../../../../components/common/SearchableSelect';
import FastDateInput from './FastDateInput';
import FastTimeInput from './FastTimeInput';

export default function NewOperationForm({
  cntrCountInputRef,
  currentDir,
  customerOptions,
  destinationOptions,
  egyptianPortOptions,
  getTerminalsForPort,
  handleFormSubmit,
  lang,
  newOp,
  portOptions,
  portTerminalOptions,
  setFormOpen,
  setNewOp,
  shippingLineOptions,
}) {
  return (
          <form
            onSubmit={handleFormSubmit}
            noValidate
            className={`opcard ${lang === 'ar' ? 'opcard-ar' : ''}`}
            dir={lang === 'ar' ? 'rtl' : 'ltr'}
          >
            <div className="ophead">
              <div>
                <span className="opref">OPS-2026-0185</span>
                <span className="text-xs text-slate-500 mx-2">
                  {currentDir === 'Import'
                    ? (lang === 'ar' ? 'عملية وارد جديدة · املأ البيانات المشتركة مرة واحدة' : 'New Import operation · fill the shared details once')
                    : (lang === 'ar' ? 'عملية صادر جديدة · املأ البيانات المشتركة مرة واحدة' : 'New Export operation · fill the shared details once')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="ebtn text-xs cursor-pointer flex items-center gap-1 hover:bg-slate-100"
              >
                <ChevronUp size={14} />
                <span>{lang === 'ar' ? 'إخفاء النموذج' : 'Hide form'}</span>
              </button>
            </div>

            <div className={`opgrid ${lang === 'ar' ? 'opgrid-ar' : ''}`}>
              {currentDir === 'Export' ? (
                <>
                  {/* 1. Clearance Type (g1) */}
                  <div className={`opf g1 ${lang === 'ar' ? 'opf-ar' : ''}`}>
                    <label>{lang === 'ar' ? 'نوع الإفراج' : 'Clearance Type'} <i>{lang === 'ar' ? 'اختيار' : 'Text'}</i></label>
                    <select
                      value={newOp.clrType}
                      onChange={(e) => setNewOp({ ...newOp, clrType: e.target.value })}
                    >
                      <option value="CERT">CERT</option>
                      <option value="BOSLA">BOSLA</option>
                    </select>
                  </div>

                  {/* 2. BOOKING NO. (g1) */}
                  <div className={`opf g1 ${lang === 'ar' ? 'opf-ar' : ''}`}>
                    <label>{lang === 'ar' ? 'رقم البوكينج' : 'BOOKING NO.'} <i>{lang === 'ar' ? 'رقم / معرف' : 'Number / ID'}</i> *</label>
                    <input
                      type="text"
                      required
                      value={newOp.blOrBooking}
                      onChange={(e) => setNewOp({ ...newOp, blOrBooking: e.target.value })}
                      placeholder="BK-2026-09"
                    />
                  </div>

                  {/* 3. CLEINT (g1) */}
                  <div className={`opf g1 ${lang === 'ar' ? 'opf-ar' : ''}`}>
                    <label>{lang === 'ar' ? 'العميل' : 'CLEINT'} <i>{lang === 'ar' ? 'نص' : 'Text'}</i> *</label>
                    <SearchableSelect
                      value={newOp.clientId || newOp.client}
                      options={customerOptions}
                      placeholder={lang === 'ar' ? '-- اختر العميل --' : '-- Select Client --'}
                      onChange={(val, item) => {
                        const cObj = item || customerOptions.find((c) => c.value === val)?.item;
                        setNewOp({
                          ...newOp,
                          clientId: cObj ? (cObj.customerId || cObj.id) : val,
                          client: cObj ? (cObj.companyName || cObj.name) : val,
                        });
                      }}
                    />
                  </div>

                  {/* 4. Shipping Line (g2) */}
                  <div className={`opf g2 ${lang === 'ar' ? 'opf-ar' : ''}`}>
                    <label>{lang === 'ar' ? 'الخط الملاحي' : 'Shipping Line'} <i>{lang === 'ar' ? 'نص' : 'Text'}</i></label>
                    <SearchableSelect
                      value={newOp.shippingLineId || newOp.line}
                      options={shippingLineOptions}
                      placeholder={lang === 'ar' ? '-- اختر الخط الملاحي --' : '-- Select Shipping Line --'}
                      onChange={(val, item) => {
                        const lObj = item || shippingLineOptions.find((l) => l.value === val)?.item;
                        setNewOp({
                          ...newOp,
                          shippingLineId: lObj ? lObj.id : val,
                          line: lObj ? lObj.name : val,
                        });
                      }}
                    />
                  </div>

                  {/* 5. POL (g2) */}
                  <div className={`opf g2 ${lang === 'ar' ? 'opf-ar' : ''}`}>
                    <label>{lang === 'ar' ? 'ميناء الشحن (POL)' : 'POL'} <i>{lang === 'ar' ? 'نص' : 'Text'}</i></label>
                    <SearchableSelect
                      value={newOp.portId || newOp.port}
                      options={egyptianPortOptions}
                      placeholder={lang === 'ar' ? '-- اختر الميناء --' : '-- Select Port (POL) --'}
                      onChange={(val, item) => {
                        const pObj = item || portOptions.find((p) => p.value === val)?.item;
                        const nextPortId = pObj ? pObj.id : val;
                        setNewOp({
                          ...newOp,
                          portId: nextPortId,
                          port: pObj ? pObj.name : val,
                          terminalId: nextPortId === newOp.portId ? newOp.terminalId : '',
                          terminal: nextPortId === newOp.portId ? newOp.terminal : '',
                        });
                      }}
                    />
                  </div>

                  {/* 5b. Terminal (g2 optional) */}
                  <div className={`opf g2 ${lang === 'ar' ? 'opf-ar' : ''}`}>
                    <label>{lang === 'ar' ? 'المحطة (Terminal)' : 'Terminal'} <i>{lang === 'ar' ? 'اختياري' : 'Text (optional)'}</i></label>
                    <SearchableSelect
                      value={newOp.terminalId || newOp.terminal}
                      options={getTerminalsForPort(newOp.portId)}
                      disabled={!newOp.portId}
                      placeholder={
                        !newOp.portId
                          ? (lang === 'ar' ? '-- اختر POL أولاً --' : '-- Select POL first --')
                          : getTerminalsForPort(newOp.portId).length === 0
                            ? (lang === 'ar' ? 'لا توجد محطات لهذا الميناء' : 'No terminals for port')
                            : (lang === 'ar' ? '-- اختر المحطة --' : '-- Select Terminal --')
                      }
                      onChange={(val, item) => {
                        const tObj = item || portTerminalOptions.find((t) => t.value === val)?.item;
                        setNewOp({
                          ...newOp,
                          terminalId: tObj ? tObj.id : val,
                          terminal: tObj ? tObj.name : val,
                        });
                      }}
                    />
                  </div>

                  {/* 6. POW (g2 optional) */}
                  <div className={`opf g2 ${lang === 'ar' ? 'opf-ar' : ''}`}>
                    <label>{lang === 'ar' ? 'ميناء الوصول (POW)' : 'POW'} <i>{lang === 'ar' ? 'اختياري' : 'Text (optional)'}</i></label>
                    <SearchableSelect
                      value={newOp.powId || newOp.pow}
                      options={portOptions}
                      placeholder={lang === 'ar' ? 'لا يوجد (None)' : 'None'}
                      onChange={(val, item) => {
                        const pObj = item || portOptions.find((p) => p.value === val)?.item;
                        setNewOp({
                          ...newOp,
                          powId: pObj ? pObj.id : val,
                          pow: pObj ? pObj.name : val,
                        });
                      }}
                    />
                    <div className="op-hint">{lang === 'ar' ? 'اتركه فارغاً لاستخدام نفس ميناء الشحن' : 'Leave empty to use the POL'}</div>
                  </div>

                  {/* 7. CUT OFF (g3 optional) */}
                  <div className={`opf g3 ${lang === 'ar' ? 'opf-ar' : ''}`}>
                    <label>{lang === 'ar' ? 'تاريخ Cut Off' : 'CUT OFF'} <i>{lang === 'ar' ? '(اختياري)' : '((optional))'}</i></label>
                    <FastDateInput
                      value={newOp.freeOrCut}
                      onChange={(d) => setNewOp({ ...newOp, freeOrCut: d })}
                      placeholder="DD-MMM-YYYY (e.g. 1/11)"
                    />
                  </div>
                </>
              ) : (
                <>
                  {/* IMPORT FIELDS */}
                  {/* 1. CLEINT (g1) */}
                  <div className={`opf g1 ${lang === 'ar' ? 'opf-ar' : ''}`}>
                    <label>{lang === 'ar' ? 'العميل' : 'CLEINT'} <i>{lang === 'ar' ? 'نص' : 'Text'}</i> *</label>
                    <SearchableSelect
                      value={newOp.clientId || newOp.client}
                      options={customerOptions}
                      placeholder={lang === 'ar' ? '-- اختر العميل --' : '-- Select Client --'}
                      onChange={(val, item) => {
                        const cObj = item || customerOptions.find((c) => c.value === val)?.item;
                        setNewOp({
                          ...newOp,
                          clientId: cObj ? (cObj.customerId || cObj.id) : val,
                          client: cObj ? (cObj.companyName || cObj.name) : val,
                        });
                      }}
                    />
                  </div>

                  {/* 2. M/BL Number (g1) */}
                  <div className={`opf g1 ${lang === 'ar' ? 'opf-ar' : ''}`}>
                    <label>{lang === 'ar' ? 'رقم البوليصة (M/BL)' : 'M/BL Number'} <i>{lang === 'ar' ? 'رقم / معرف' : 'Number / ID'}</i> *</label>
                    <input
                      type="text"
                      required
                      value={newOp.blOrBooking}
                      onChange={(e) => setNewOp({ ...newOp, blOrBooking: e.target.value })}
                      placeholder="HUSG50003700"
                    />
                  </div>

                  {/* 3. Shipping Line (g2) */}
                  <div className={`opf g2 ${lang === 'ar' ? 'opf-ar' : ''}`}>
                    <label>{lang === 'ar' ? 'الخط الملاحي' : 'Shipping Line'} <i>{lang === 'ar' ? 'نص' : 'Text'}</i></label>
                    <SearchableSelect
                      value={newOp.shippingLineId || newOp.line}
                      options={shippingLineOptions}
                      placeholder={lang === 'ar' ? '-- اختر الخط الملاحي --' : '-- Select Shipping Line --'}
                      onChange={(val, item) => {
                        const lObj = item || shippingLineOptions.find((l) => l.value === val)?.item;
                        setNewOp({
                          ...newOp,
                          shippingLineId: lObj ? lObj.id : val,
                          line: lObj ? lObj.name : val,
                        });
                      }}
                    />
                  </div>

                  {/* 4. destination (g2) */}
                  <div className={`opf g2 ${lang === 'ar' ? 'opf-ar' : ''}`}>
                    <label>{lang === 'ar' ? 'مكان التعتيق / الوجهة' : 'destination'} <i>{lang === 'ar' ? 'اختيار' : 'Select'}</i></label>
                    <SearchableSelect
                      value={newOp.dest}
                      options={destinationOptions}
                      placeholder={lang === 'ar' ? '-- اختر الوجهة --' : '-- Select Destination --'}
                      onChange={(val) => setNewOp({ ...newOp, dest: val })}
                    />
                  </div>

                  {/* 5. POD (g2) */}
                  <div className={`opf g2 ${lang === 'ar' ? 'opf-ar' : ''}`}>
                    <label>{lang === 'ar' ? 'ميناء الوصول (POD)' : 'POD'} <i>{lang === 'ar' ? 'نص' : 'Text'}</i></label>
                    <SearchableSelect
                      value={newOp.portId || newOp.port}
                      options={egyptianPortOptions}
                      placeholder={lang === 'ar' ? '-- اختر الميناء --' : '-- Select Port (POD) --'}
                      onChange={(val, item) => {
                        const pObj = item || portOptions.find((p) => p.value === val)?.item;
                        const nextPortId = pObj ? pObj.id : val;
                        setNewOp({
                          ...newOp,
                          portId: nextPortId,
                          port: pObj ? pObj.name : val,
                          terminalId: nextPortId === newOp.portId ? newOp.terminalId : '',
                          terminal: nextPortId === newOp.portId ? newOp.terminal : '',
                        });
                      }}
                    />
                  </div>

                  {/* 5b. Terminal (g2 optional) */}
                  <div className={`opf g2 ${lang === 'ar' ? 'opf-ar' : ''}`}>
                    <label>{lang === 'ar' ? 'المحطة (Terminal)' : 'Terminal'} <i>{lang === 'ar' ? 'اختياري' : 'Text (optional)'}</i></label>
                    <SearchableSelect
                      value={newOp.terminalId || newOp.terminal}
                      options={getTerminalsForPort(newOp.portId)}
                      disabled={!newOp.portId}
                      placeholder={
                        !newOp.portId
                          ? (lang === 'ar' ? '-- اختر POD أولاً --' : '-- Select POD first --')
                          : getTerminalsForPort(newOp.portId).length === 0
                            ? (lang === 'ar' ? 'لا توجد محطات لهذا الميناء' : 'No terminals for port')
                            : (lang === 'ar' ? '-- اختر المحطة --' : '-- Select Terminal --')
                      }
                      onChange={(val, item) => {
                        const tObj = item || portTerminalOptions.find((t) => t.value === val)?.item;
                        setNewOp({
                          ...newOp,
                          terminalId: tObj ? tObj.id : val,
                          terminal: tObj ? tObj.name : val,
                        });
                      }}
                    />
                  </div>

                  {/* 6. Free Time Till (g2) */}
                  <div className={`opf g2 ${lang === 'ar' ? 'opf-ar' : ''}`}>
                    <label>{lang === 'ar' ? 'نهاية فترة السماح' : 'free time till'} <i>{lang === 'ar' ? 'تاريخ' : 'Date'}</i></label>
                    <FastDateInput
                      value={newOp.freeOrCut}
                      onChange={(d) => setNewOp({ ...newOp, freeOrCut: d })}
                      placeholder="DD-MMM-YYYY (e.g. 1/11)"
                    />
                  </div>

                  {/* 7. Required Offloading Date (g3) */}
                  <div className={`opf g3 ${lang === 'ar' ? 'opf-ar' : ''}`}>
                    <label>{lang === 'ar' ? 'تاريخ التعتيق المطلوب' : 'Required Offloading Date'}</label>
                    <FastDateInput
                      value={newOp.reqDate}
                      onChange={(d) => setNewOp({ ...newOp, reqDate: d })}
                      placeholder="DD-MMM-YYYY (e.g. 1/11)"
                    />
                  </div>

                  {/* 8. Required Offloading Time (g3) */}
                  <div className={`opf g3 ${lang === 'ar' ? 'opf-ar' : ''}`}>
                    <label>{lang === 'ar' ? 'وقت التعتيق المطلوب' : 'Required Offloading Time'}</label>
                    <FastTimeInput
                      value={newOp.reqTime}
                      onChange={(t) => setNewOp({ ...newOp, reqTime: t })}
                      placeholder="HH:mm (e.g. 8 or 10p)"
                    />
                  </div>
                </>
              )}
            </div>

            <div className="opfoot">
              <div className="opcount">
                <label className="font-semibold text-slate-700">
                  {lang === 'ar' ? 'عدد الحاويات في هذه العملية' : 'Containers in this operation'}
                </label>
                <input
                  ref={cntrCountInputRef}
                  type="number"
                  min="0"
                  max="200"
                  value={newOp.cntrCount === '' ? '' : newOp.cntrCount}
                  onChange={(e) => {
                    const val = e.target.value;
                    setNewOp({
                      ...newOp,
                      cntrCount: val === '' ? '' : Math.max(0, parseInt(val, 10) || 0),
                    });
                  }}
                  className={`font-bold text-center px-3 py-1.5 rounded-lg border text-sm transition ${(!newOp.cntrCount || Number(newOp.cntrCount) <= 0)
                    ? 'border-amber-400 bg-amber-50/70 text-amber-900 focus:ring-amber-300'
                    : 'border-slate-300 bg-white text-slate-900 focus:border-sky-500'
                    }`}
                  placeholder="0"
                />
              </div>

              <button type="submit" className="ebtn go">
                {lang === 'ar' ? 'إنشاء العملية' : 'Create operation'}
              </button>

              <span className="text-xs text-slate-400">
                {lang === 'ar'
                  ? 'املأ بيانات الشحنة المشتركة واضغط إنشاء — سيتم تجميع الصفوف التي تشترك في نفس البوليصة تلقائياً.'
                  : 'Fill the shipment details once and press Create — rows that share one M/BL are grouped together automatically.'}
              </span>
            </div>
          </form>
  );
}
