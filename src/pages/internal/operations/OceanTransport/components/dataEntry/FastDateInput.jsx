import React, { useState, useEffect, useRef } from 'react';
import { Calendar } from 'lucide-react';
import { fmtDay, fixDate } from '../../tptEngine';

// Fast, ergonomic keyboard-driven Date Input with click picker
const FastDateInput = React.memo(function FastDateInput({
  value,
  onChange,
  disabled,
  readOnly,
  placeholder,
  isMergedCol,
  minWidth = 110,
  cellTitle,
}) {
  const [typed, setTyped] = useState(() => (value ? fmtDay(value) : ''));
  const [isFocused, setIsFocused] = useState(false);
  const hiddenDateRef = useRef(null);

  useEffect(() => {
    if (!isFocused) {
      setTyped(value ? fmtDay(value) : '');
    }
  }, [value, isFocused]);

  const commit = (raw) => {
    const trimmed = (raw || '').trim();
    if (!trimmed) {
      onChange('');
      setTyped('');
      return;
    }
    const parsed = fixDate(trimmed);
    if (parsed) {
      onChange(parsed);
      setTyped(fmtDay(parsed));
    } else {
      setTyped(value ? fmtDay(value) : '');
    }
  };

  const handleTypedChange = (e) => {
    const v = e.target.value;
    setTyped(v);
    if (v && v.trim().length >= 8) {
      const parsed = fixDate(v.trim());
      if (parsed) {
        onChange(parsed);
      }
    }
  };

  return (
    <div className="relative flex items-center w-full" style={{ minWidth: `${minWidth}px` }}>
      <input
        type="text"
        dir="ltr"
        value={typed}
        disabled={disabled}
        readOnly={readOnly}
        placeholder={placeholder || 'DD-MMM-YYYY'}
        title={cellTitle || 'اكتب التاريخ مثل 1/11 أو اضغط أيقونة التقويم'}
        onFocus={() => setIsFocused(true)}
        onChange={handleTypedChange}
        onBlur={(e) => {
          setIsFocused(false);
          commit(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.currentTarget.blur();
          }
        }}
        style={{
          width: '100%',
          textAlign: isMergedCol ? 'center' : 'start',
          fontWeight: isMergedCol ? '600' : 'normal',
          backgroundColor: '#ffffff',
          borderRadius: '6px',
          padding: '4px 22px 4px 6px',
          border: '1px solid #bae6fd',
          boxShadow: '0 1px 2px rgba(14, 165, 233, 0.15)',
          color: '#0f172a',
          fontSize: '11px',
        }}
      />
      {!readOnly && !disabled && (
        <button
          type="button"
          tabIndex={-1}
          onClick={() => {
            if (hiddenDateRef.current) {
              try {
                if (hiddenDateRef.current.showPicker) {
                  hiddenDateRef.current.showPicker();
                } else {
                  hiddenDateRef.current.focus();
                }
              } catch {
                hiddenDateRef.current.focus();
              }
            }
          }}
          className="absolute right-1 text-slate-400 hover:text-sky-600 p-0.5 cursor-pointer transition"
          title="Open calendar"
        >
          <Calendar size={12} />
        </button>
      )}
      <input
        ref={hiddenDateRef}
        type="date"
        tabIndex={-1}
        value={value ? String(value).slice(0, 10) : ''}
        onChange={(e) => {
          if (e.target.value) {
            onChange(e.target.value);
            setTyped(fmtDay(e.target.value));
          }
        }}
        className="sr-only"
        style={{ position: 'absolute', opacity: 0, pointerEvents: 'none', width: 0, height: 0 }}
      />
    </div>
  );
});

export default FastDateInput;
