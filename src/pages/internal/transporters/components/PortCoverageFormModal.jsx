
import { useState } from 'react';
import { AlertTriangle, Plus, Trash2, X } from 'lucide-react';

import ApiFieldError from '../../../../components/common/ApiFieldError';

import {
    extractApiErrorMessage,
    extractApiFieldErrors,
} from '../../../../utils/errorUtils';

import {
    DashboardButton,
    DashboardTableSurface,
} from '../../../../components/dashboard/DashboardUI';

import ModalShell from './ModalShell';
import { buildRateMatrix, flattenRateMatrix } from './rateMatrix';

import transportersService, {
    COMMON_PORTS,
    EQUIPMENT_TYPES,
} from '../../../../services/transportersService';

const inputClass = 'ils-dashboard-field';
const cellInputClass = 'ils-dashboard-field';

const labelClass =
    'ils-dashboard-field-label';

const thClass =
    'px-3 py-3 text-left text-xs font-semibold uppercase tracking-wider text-brand-muted';

let rowSeed = 0;

const newRow = (row = {}) => ({
    rowKey: ++rowSeed,
    destination: row.destination ?? '',
    prices: { ...(row.prices ?? {}) },
    notes: row.notes ?? '',
});

export default function PortCoverageFormModal({
    transporterId,
    portCoverage,
    existingPortNames = [],
    onClose,
    onSaved,
}) {
    const isEdit = Boolean(portCoverage);

    const [form, setForm] = useState({
        portName: portCoverage?.portName ?? '',
        freeHours: portCoverage?.freeHours ?? 24,
        delayRatePerHour: portCoverage?.delayRatePerHour ?? 0,
        excludeOfficialReceipt: Boolean(portCoverage?.officialReceiptNotes),
        generalNotes: portCoverage?.generalNotes ?? '',
    });

    const [matrix, setMatrix] = useState(() => {
        const { columns, rows } = buildRateMatrix(
            portCoverage?.laneRates ?? []
        );

        return {
            columns,
            rows: rows.length
                ? rows.map((r) => newRow(r))
                : [newRow()],
        };
    });

    const [newColumn, setNewColumn] = useState('');
    const [saving, setSaving] = useState(false);
    const [fieldErrors, setFieldErrors] = useState({});
    const [error, setError] = useState('');

    const duplicatePort =
        !isEdit &&
        existingPortNames.some(
            (p) =>
                p.trim().toLowerCase() ===
                form.portName.trim().toLowerCase()
        );

    const matrixKey = (rowKey, field, column = '') =>
        `matrix.${rowKey}.${field}${column ? `.${column}` : ''}`
            .toLowerCase();

    const handleChange = (event) => {
        const { name, value, type, checked } = event.target;

        setForm((prev) => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value,
        }));

        setFieldErrors(current => {
            const next = { ...current };
            delete next[name.toLowerCase()];
            return next;
        });
    };

    const updateRow = (rowKey, changes) => {
        setMatrix((prev) => ({
            ...prev,
            rows: prev.rows.map((r) =>
                r.rowKey === rowKey
                    ? { ...r, ...changes }
                    : r
            ),
        }));

        setFieldErrors(current => {
            const next = { ...current };

            if ('destination' in changes) {
                delete next[matrixKey(rowKey, 'destination')];
            }

            if ('notes' in changes) {
                delete next[matrixKey(rowKey, 'notes')];
            }

            delete next.lanerates;

            return next;
        });
    };

    const updatePrice = (row, column, value) => {
        updateRow(row.rowKey, {
            prices: {
                ...row.prices,
                [column]: value,
            },
        });

        setFieldErrors(current => {
            const next = { ...current };

            delete next[
                matrixKey(row.rowKey, 'price', column)
            ];

            return next;
        });
    };

    const addRow = () => {
        setMatrix((prev) => ({
            ...prev,
            rows: [...prev.rows, newRow()],
        }));

        setFieldErrors(current => {
            const next = { ...current };
            delete next.lanerates;
            return next;
        });
    };

    const removeRow = (rowKey) => {
        setMatrix((prev) => ({
            ...prev,
            rows: prev.rows.filter(
                (r) => r.rowKey !== rowKey
            ),
        }));

        setFieldErrors(current =>
            Object.fromEntries(
                Object.entries(current).filter(
                    ([key]) =>
                        key !== 'lanerates' &&
                        !key.startsWith(`matrix.${rowKey}.`)
                )
            )
        );
    };

    const addColumn = () => {
        const name = newColumn.trim();

        if (!name) return;

        if (
            matrix.columns.some(
                (c) =>
                    c.toLowerCase() ===
                    name.toLowerCase()
            )
        ) {
            setFieldErrors(current => ({
                ...current,
                newcolumn: [
                    `Equipment "${name}" is already a column.`,
                ],
            }));

            return;
        }

        setError('');

        setFieldErrors(current => {
            const next = { ...current };

            delete next.newcolumn;
            delete next.lanerates;

            return next;
        });

        setMatrix((prev) => ({
            ...prev,
            columns: [...prev.columns, name],
        }));

        setNewColumn('');
    };

    const removeColumn = (column) => {
        setMatrix((prev) => ({
            columns: prev.columns.filter(
                (c) => c !== column
            ),

            rows: prev.rows.map((r) => {
                const prices = { ...r.prices };

                delete prices[column];

                return {
                    ...r,
                    prices,
                };
            }),
        }));

        setFieldErrors(current =>
            Object.fromEntries(
                Object.entries(current).filter(([key]) => {
                    const match = key.match(
                        /^matrix\.\d+\.price\.(.*)$/
                    );

                    return (
                        key !== 'lanerates' &&
                        !(match &&
                            match[1] === column.toLowerCase())
                    );
                })
            )
        );
    };

    const handleSubmit = async (event) => {
        event.preventDefault();

        setError('');
        setFieldErrors({});

        if (!form.portName.trim()) {
            setFieldErrors({ portname: ["'Port Name' must not be empty."] });
            return;
        }

        const flattened = flattenRateMatrix(
            matrix.columns,
            matrix.rows
        );

        if (flattened.error) {
            setError(flattened.error);
            return;
        }

        setSaving(true);

        const payload = {
            portName: form.portName.trim(),
            freeHours:
    form.freeHours === ''
        ? null
        : Number(form.freeHours),

delayRatePerHour:
    form.delayRatePerHour === ''
        ? null
        : Number(form.delayRatePerHour),

            officialReceiptNotes:
                form.excludeOfficialReceipt
                    ? 'Prices do not include official receipts'
                    : null,

            generalNotes:
                form.generalNotes.trim() || null,

            laneRates: flattened.laneRates,
        };

        try {
            await transportersService.addOrUpdatePort(
                transporterId,
                payload
            );

            onSaved();
        } catch (err) {
            const errors = extractApiFieldErrors(err);
            const mappedErrors = {};

            Object.entries(errors).forEach(
                ([rawKey, messages]) => {
                    let key = rawKey
                        .replace(/^\$\./, '')
                        .toLowerCase();

                    if (key === 'officialreceiptnotes') {
                        key = 'excludeofficialreceipt';
                    }

                    const match = key.match(
                        /^lanerates(?:\[(\d+)\]|\.(\d+))(?:\.(.+))?$/
                    );

                    if (match) {
                        const index = Number(
                            match[1] ?? match[2]
                        );

                        const property = match[3];

                        const lane = payload.laneRates[index];

                        const row = lane && matrix.rows.find(
                            (r) =>
                                r.destination.trim() ===
                                lane.destination
                        );

                        if (!row) {
                            key = 'lanerates';
                        } else if (property === 'destination') {
                            key = matrixKey(
                                row.rowKey,
                                'destination'
                            );
                        } else if (property === 'notes') {
                            key = matrixKey(
                                row.rowKey,
                                'notes'
                            );
                        } else if (
                            property === 'price' ||
                            property === 'equipmenttype'
                        ) {
                            key = matrixKey(
                                row.rowKey,
                                'price',
                                lane.equipmentType
                            );
                        } else {
                            key = 'lanerates';
                        }
                    }

                    mappedErrors[key] = [
                        ...new Set([
                            ...(mappedErrors[key] ?? []),
                            ...messages,
                        ]),
                    ];
                }
            );

            setFieldErrors(mappedErrors);
            const knownFields = ['portname', 'freehours', 'delayrateperhour', 'excludeofficialreceipt', 'generalnotes', 'lanerates'];
            const entries = Object.entries(mappedErrors);
            setError(entries.length
                ? [...new Set(entries.filter(([key]) => !knownFields.includes(key) && !key.startsWith('matrix.')).flatMap(([, messages]) => messages))].join(' | ')
                : extractApiErrorMessage(err));
        } finally {
            setSaving(false);
        }
    };

    return (
        <ModalShell
            title={
                isEdit
                    ? `Edit Port — ${portCoverage.portName}`
                    : 'Add Port Coverage'
            }
            subtitle="Port conditions and rate matrix. Saving sets the rates back to Draft until approved."
            onClose={onClose}
            maxWidth="max-w-5xl"
        >
            <form onSubmit={handleSubmit} noValidate>
                <div className="ils-dashboard-modal-body">
                    <section>
                        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-brand-muted">
                            Port Conditions
                        </h3>

                        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                            <div className="md:col-span-2">
                                <label
                                    htmlFor="port-coverage-name"
                                    className={labelClass}
                                >
                                    Port Name
                                </label>

                                <input
                                    id="port-coverage-name"
                                    name="portName"
                                    value={form.portName}
                                    onChange={handleChange}
                                    aria-invalid={Boolean(
                                        fieldErrors.portname?.length
                                    )}
                                    disabled={isEdit}
                                    required
                                    list="transporter-port-options"
                                    className={`${inputClass} disabled:bg-brand-surface-muted disabled:text-brand-muted`}
                                />

                                <ApiFieldError
                                    errors={fieldErrors}
                                    field="portName"
                                />

                                <datalist id="transporter-port-options">
                                    {COMMON_PORTS.map((p) => (
                                        <option
                                            key={p}
                                            value={p}
                                        />
                                    ))}
                                </datalist>

                                {duplicatePort && (
                                    <p className="mt-1.5 flex items-center gap-1 text-xs text-brand-warning">
                                        <AlertTriangle className="h-3.5 w-3.5" />

                                        This port already exists — saving will replace its conditions and rates.
                                    </p>
                                )}
                            </div>

                            <div>
                                <label
                                    htmlFor="port-coverage-free-hours"
                                    className={labelClass}
                                >
                                    Free Hours
                                </label>

                                <input
                                    id="port-coverage-free-hours"
                                    name="freeHours"
                                    type="number"
                                    min={0}
                                    value={form.freeHours}
                                    onChange={handleChange}
                                    aria-invalid={Boolean(
                                        fieldErrors.freehours?.length
                                    )}
                                    required
                                    className={inputClass}
                                />

                                <ApiFieldError
                                    errors={fieldErrors}
                                    field="freeHours"
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="port-coverage-delay-rate"
                                    className={labelClass}
                                >
                                    Delay Rate / Hour (EGP)
                                </label>

                                <input
                                    id="port-coverage-delay-rate"
                                    name="delayRatePerHour"
                                    type="number"
                                    min={0}
                                    step="0.01"
                                    value={form.delayRatePerHour}
                                    onChange={handleChange}
                                    aria-invalid={Boolean(
                                        fieldErrors.delayrateperhour?.length
                                    )}
                                    required
                                    className={inputClass}
                                />

                                <ApiFieldError
                                    errors={fieldErrors}
                                    field="delayRatePerHour"
                                />
                            </div>

                            <div className="md:col-span-2 border border-brand-border bg-brand-surface-tint p-4">
                                <label className="flex cursor-pointer select-none items-start gap-2.5">
                                    <input
                                        type="checkbox"
                                        name="excludeOfficialReceipt"
                                        checked={form.excludeOfficialReceipt}
                                        onChange={handleChange}
                                        aria-invalid={Boolean(
                                            fieldErrors.excludeofficialreceipt?.length
                                        )}
                                        className="ils-dashboard-checkbox mt-0.5 h-4 w-4 shrink-0 border-brand-border"
                                    />

                                    <div>
                                        <span className="text-sm font-medium text-brand-text">
                                            الأسعار لا تشمل إيصالات رسمية (Prices do not include official receipts)
                                        </span>

                                        <p className="mt-0.5 text-xs text-brand-muted">
                                            علم على هذا الخيار إذا كانت أسعار المقاول صافية ولا تشمل فواتير أو إيصالات رسمية.
                                        </p>
                                    </div>
                                </label>

                                <ApiFieldError
                                    errors={fieldErrors}
                                    field="excludeOfficialReceipt"
                                />
                            </div>

                            <div className="md:col-span-2">
                                <label
                                    htmlFor="port-coverage-notes"
                                    className={labelClass}
                                >
                                    General Notes
                                </label>

                                <textarea
                                    id="port-coverage-notes"
                                    name="generalNotes"
                                    value={form.generalNotes}
                                    onChange={handleChange}
                                    aria-invalid={Boolean(
                                        fieldErrors.generalnotes?.length
                                    )}
                                    maxLength={2000}
                                    rows={3}
                                    className={`${inputClass} resize-none`}
                                />

                                <ApiFieldError
                                    errors={fieldErrors}
                                    field="generalNotes"
                                />
                            </div>
                        </div>
                    </section>

                    <section>
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h3 className="text-xs font-semibold uppercase tracking-wide text-brand-muted">
                                    Rate Matrix (EGP)
                                </h3>

                                <p className="mt-0.5 text-xs text-brand-muted">
                                    One row per destination. Leave a cell empty if the equipment is not offered.
                                </p>
                            </div>

                            <div className="flex flex-wrap items-start gap-2">
                                <div className="w-36">
                                    <input
                                        value={newColumn}
                                        onChange={(e) => {
                                            setNewColumn(e.target.value);

                                            setFieldErrors(current => {
                                                const next = { ...current };
                                                delete next.newcolumn;
                                                return next;
                                            });
                                        }}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                e.preventDefault();
                                                addColumn();
                                            }
                                        }}
                                        aria-invalid={Boolean(
                                            fieldErrors.newcolumn?.length
                                        )}
                                        aria-label="Equipment type"
                                        maxLength={50}
                                        placeholder="e.g. 40 Reefer"
                                        className={inputClass}
                                    />

                                    <ApiFieldError
                                        errors={fieldErrors}
                                        field="newColumn"
                                    />
                                </div>

                                <DashboardButton
                                    type="button"
                                    onClick={addColumn}
                                >
                                    <Plus className="h-3.5 w-3.5" />

                                    Add Equipment
                                </DashboardButton>

                                <DashboardButton
                                    type="button"
                                    onClick={addRow}
                                >
                                    <Plus className="h-3.5 w-3.5" />

                                    Add Destination
                                </DashboardButton>
                            </div>
                        </div>

                        <DashboardTableSurface>
                            <div className="overflow-x-auto">
                                <table className="min-w-full">
                                    <thead className="bg-brand-surface-tint">
                                        <tr>
                                            <th className={thClass}>
                                                Destination
                                            </th>

                                            {matrix.columns.map((c) => (
                                                <th
                                                    key={c}
                                                    className={`${thClass} w-32`}
                                                >
                                                    <span className="inline-flex items-center gap-1">
                                                        {c}

                                                        {!EQUIPMENT_TYPES.includes(c) && (
                                                            <button
                                                                type="button"
                                                                onClick={() => removeColumn(c)}
                                                                className="rounded p-0.5 text-brand-muted hover:bg-brand-danger-soft hover:text-brand-danger"
                                                                title={`Remove ${c}`}
                                                            >
                                                                <X className="h-3 w-3" />
                                                            </button>
                                                        )}
                                                    </span>
                                                </th>
                                            ))}

                                            <th className={thClass}>
                                                Notes
                                            </th>

                                            <th className="w-10" />
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-brand-surface-muted">
                                        {matrix.rows.length === 0 && (
                                            <tr>
                                                <td
                                                    colSpan={matrix.columns.length + 3}
                                                    className="px-3 py-6 text-center text-sm text-brand-muted"
                                                >
                                                    No destinations. Click &quot;Add Destination&quot; to add one.
                                                </td>
                                            </tr>
                                        )}

                                        {matrix.rows.map((row) => (
                                            <tr key={row.rowKey}>
                                                <td className="min-w-44 px-3 py-2 align-top">
                                                    <input
                                                        value={row.destination}
                                                        onChange={(e) =>
                                                            updateRow(
                                                                row.rowKey,
                                                                {
                                                                    destination: e.target.value,
                                                                }
                                                            )
                                                        }
                                                        aria-invalid={Boolean(
                                                            fieldErrors[
                                                                matrixKey(
                                                                    row.rowKey,
                                                                    'destination'
                                                                )
                                                            ]?.length
                                                        )}
                                                        aria-label="Destination"
                                                        placeholder="Destination"
                                                        className={cellInputClass}
                                                    />

                                                    <ApiFieldError
                                                        errors={fieldErrors}
                                                        field={matrixKey(
                                                            row.rowKey,
                                                            'destination'
                                                        )}
                                                    />
                                                </td>

                                                {matrix.columns.map((c) => (
                                                    <td
                                                        key={c}
                                                        className="px-3 py-2 align-top"
                                                    >
                                                        <input
                                                            type="number"
                                                            min={0.01}
                                                            step="0.01"
                                                            value={row.prices[c] ?? ''}
                                                            onChange={(e) =>
                                                                updatePrice(
                                                                    row,
                                                                    c,
                                                                    e.target.value
                                                                )
                                                            }
                                                            aria-invalid={Boolean(
                                                                fieldErrors[
                                                                    matrixKey(
                                                                        row.rowKey,
                                                                        'price',
                                                                        c
                                                                    )
                                                                ]?.length
                                                            )}
                                                            aria-label={`Price for ${c}`}
                                                            className={cellInputClass}
                                                        />

                                                        <ApiFieldError
                                                            errors={fieldErrors}
                                                            field={matrixKey(
                                                                row.rowKey,
                                                                'price',
                                                                c
                                                            )}
                                                        />
                                                    </td>
                                                ))}

                                                <td className="min-w-40 px-3 py-2 align-top">
                                                    <input
                                                        value={row.notes}
                                                        onChange={(e) =>
                                                            updateRow(
                                                                row.rowKey,
                                                                {
                                                                    notes: e.target.value,
                                                                }
                                                            )
                                                        }
                                                        aria-invalid={Boolean(
                                                            fieldErrors[
                                                                matrixKey(
                                                                    row.rowKey,
                                                                    'notes'
                                                                )
                                                            ]?.length
                                                        )}
                                                        aria-label="Notes"
                                                        maxLength={1000}
                                                        className={cellInputClass}
                                                    />

                                                    <ApiFieldError
                                                        errors={fieldErrors}
                                                        field={matrixKey(
                                                            row.rowKey,
                                                            'notes'
                                                        )}
                                                    />
                                                </td>

                                                <td className="px-3 py-2 text-right align-top">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            removeRow(row.rowKey)
                                                        }
                                                        className="rounded-none p-1.5 text-brand-muted hover:bg-brand-danger-soft hover:text-brand-danger"
                                                        title="Remove destination"
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </DashboardTableSurface>

                        <ApiFieldError
                            errors={fieldErrors}
                            field="laneRates"
                        />
                    </section>

                    {error && (
                        <div
                            role="alert"
                            className="border border-brand-danger-border bg-brand-danger-soft px-4 py-3 text-sm text-brand-danger"
                        >
                            {error}
                        </div>
                    )}
                </div>

                <div className="ils-dashboard-modal-footer">
                    <DashboardButton
                        type="button"
                        onClick={onClose}
                    >
                        Cancel
                    </DashboardButton>

                    <DashboardButton
                        type="submit"
                        disabled={saving}
                        variant="primary"
                    >
                        {saving ? 'Saving...' : 'Save Port'}
                    </DashboardButton>
                </div>
            </form>
        </ModalShell>
    );
}
