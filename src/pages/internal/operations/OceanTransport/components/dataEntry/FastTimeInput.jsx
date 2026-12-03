import React, { useState, useEffect, useRef } from 'react';
import { Clock } from 'lucide-react';
import { fmtTime12, normTime } from '../../tptEngine';

// Fast, ergonomic keyboard-driven Time Input with click picker
const FastTimeInput = React.memo(function FastTimeInput({
  value,
  onChange,
  disabled,
  readOnly,
  placeholder,
  isMergedCol,
  minWidth = 90,
  cellTitle,
}) {
  const [typed, setTyped] = useState(() => (value ? fmtTime12(value) : ''));
  const [isFocused, setIsFocused] = useState(false);
  const hiddenTimeRef = useRef(null);

  useEffect(() => {
    if (!isFocused) {
      setTyped(value ? fmtTime12(value) : '');
    }
  }, [value, isFocused]);

  const commit = (raw) => {
    const trimmed = (raw || '').trim();
    if (!trimmed) {
      onChange('');
      setTyped('');
      return;
    }
    const normalized = normTime(trimmed);
    if (normalized) {
      onChange(normalized);
      setTyped(fmtTime12(normalized));
    } else {
      setTyped(value ? fmtTime12(value) : '');
    }
  };

  const handleTypedTimeChange = (e) => {
    const v = e.target.value;
    setTyped(v);
    if (v && v.trim().length >= 4) {
      const norm = normTime(v.trim());
      if (norm) {
        onChange(norm);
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
        placeholder={placeholder || 'HH:mm (e.g. 8 or 10p)'}
        title={cellTitle || 'اكتب الوقت مثل 8 أو 10p أو اضغط أيقونة الساعة'}
        onFocus={() => setIsFocused(true)}
        onChange={handleTypedTimeChange}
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
            if (hiddenTimeRef.current) {
              try {
                if (hiddenTimeRef.current.showPicker) {
                  hiddenTimeRef.current.showPicker();
                } else {
                  hiddenTimeRef.current.focus();
                }
              } catch {
                hiddenTimeRef.current.focus();
              }
            }
          }}
          className="absolute right-1 text-slate-400 hover:text-sky-600 p-0.5 cursor-pointer transition"
          title="Open time picker"
        >
          <Clock size={12} />
        </button>
      )}
      <input
        ref={hiddenTimeRef}
        type="time"
        tabIndex={-1}
        value={value ? normTime(value) : ''}
        onChange={(e) => {
          if (e.target.value) {
            onChange(e.target.value);
            setTyped(fmtTime12(e.target.value));
          }
        }}
        className="sr-only"
        style={{ position: 'absolute', opacity: 0, pointerEvents: 'none', width: 0, height: 0 }}
      />
    </div>
  );
});

export default FastTimeInput;
