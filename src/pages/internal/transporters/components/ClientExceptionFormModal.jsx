
import { useState } from 'react';

import ApiFieldError from '../../../../components/common/ApiFieldError';

import {
    extractApiErrorMessage,
    extractApiFieldErrors,
} from '../../../../utils/errorUtils';

import { DashboardButton } from '../../../../components/dashboard/DashboardUI';

import ModalShell from './ModalShell';
import SearchableSelect from '../../../../components/common/SearchableSelect';
import transportersService from '../../../../services/transportersService';

const inputClass = 'ils-dashboard-field';
const labelClass = 'mb-1.5 block text-sm font-medium text-brand-text';

export default function ClientExceptionFormModal({
    transporterId,
    portCoverageId,
    portName,
    destinations = [],
    equipmentTypes = [],
    customerOptions = [],
    customersError = '',
    onClose,
    onSaved,
}) {
    const [form, setForm] = useState({
        customerId: '',
        destination: '',
        equipmentType: '',
        agreedPrice: '',
        validFrom: '',
        validTo: '',
        reason: '',
    });

    const [saving, setSaving] = useState(false);
    const [fieldErrors, setFieldErrors] = useState({});
    const [error, setError] = useState('');

    const handleChange = (event) => {
        const { name, value } = event.target;

        setForm((prev) => ({
            ...prev,
            [name]: value,
        }));

        setFieldErrors(current => {
            const next = { ...current };
            delete next[name.toLowerCase()];
            return next;
        });
    };

    const handleSubmit = async (event) => {
        event.preventDefault();

        setError('');
        setFieldErrors({});

        if (!form.customerId) {
            setFieldErrors({
                customerid: [
                    'Please select a customer.',
                ],
            });

            return;
        }



        setSaving(true);

        try {
            await transportersService.addClientException(
    transporterId,
    portCoverageId,
    {
        customerId: form.customerId || null,

        destination: form.destination.trim(),

        equipmentType: form.equipmentType.trim(),

        agreedPrice:
            form.agreedPrice === ''
                ? null
                : Number(form.agreedPrice),

        validFromUtc:
            form.validFrom
                ? `${form.validFrom}T00:00:00Z`
                : null,

        validToUtc:
            form.validTo
                ? `${form.validTo}T23:59:59Z`
                : null,

        reason: form.reason.trim() || null,
    }
);

            onSaved();
        } catch (err) {
            const errors = extractApiFieldErrors(err);

            if (errors.validfromutc) {
                errors.validfrom = [
                    ...(errors.validfrom ?? []),
                    ...errors.validfromutc,
                ];

                delete errors.validfromutc;
            }

            if (errors.validtoutc) {
                errors.validto = [
                    ...(errors.validto ?? []),
                    ...errors.validtoutc,
                ];

                delete errors.validtoutc;
            }

            setFieldErrors(errors);
            setError(extractApiErrorMessage(err));
        } finally {
            setSaving(false);
        }
    };

    return (
        <ModalShell
            title="Add Client Exception"
            subtitle={`A customer-specific agreed price from ${portName} for one destination and equipment type.`}
            onClose={onClose}
        >
            <form onSubmit={handleSubmit} noValidate>
                <div className="grid grid-cols-1 gap-5 px-6 py-5 md:grid-cols-2">
                    <div className="md:col-span-2">
                        <label
                            htmlFor="client-exception-customer"
                            className={labelClass}
                        >
                            Customer
                        </label>

                        <SearchableSelect
                            id="client-exception-customer"
                            variant="dashboard"
                            value={form.customerId}
                            onChange={(value) => {
                                setForm((prev) => ({
                                    ...prev,
                                    customerId: value,
                                }));

                                setFieldErrors(current => {
                                    const next = { ...current };
                                    delete next.customerid;
                                    return next;
                                });
                            }}
                            options={customerOptions}
                            placeholder="-- Select customer --"
                            invalid={Boolean(fieldErrors.customerid?.length)}
                            required
                        />

                        <ApiFieldError
                            errors={fieldErrors}
                            field="customerId"
                        />

                        {customersError && (
                            <p className="mt-1.5 text-xs text-brand-warning">
                                {customersError}
                            </p>
                        )}
                    </div>

                    <div>
                        <label
                            htmlFor="client-exception-origin"
                            className={labelClass}
                        >
                            Origin Port
                        </label>

                        <input
                            id="client-exception-origin"
                            value={portName}
                            disabled
                            className={`${inputClass} bg-brand-surface-tint text-brand-muted`}
                        />
                    </div>

                    <div>
                        <label
                            htmlFor="client-exception-destination"
                            className={labelClass}
                        >
                            Destination
                        </label>

                        <input
                            id="client-exception-destination"
                            name="destination"
                            value={form.destination}
                            onChange={handleChange}
                            aria-invalid={Boolean(fieldErrors.destination?.length)}
                            required
                            list="client-exception-destination-options"
                            className={inputClass}
                        />

                        <ApiFieldError
                            errors={fieldErrors}
                            field="destination"
                        />

                        <datalist id="client-exception-destination-options">
                            {destinations.map((d) => (
                                <option key={d} value={d} />
                            ))}
                        </datalist>
                    </div>

                    <div>
                        <label
                            htmlFor="client-exception-equipment"
                            className={labelClass}
                        >
                            Equipment Type
                        </label>

                        <input
                            id="client-exception-equipment"
                            name="equipmentType"
                            value={form.equipmentType}
                            onChange={handleChange}
                            aria-invalid={Boolean(fieldErrors.equipmenttype?.length)}
                            required
                            maxLength={50}
                            list="client-exception-equipment-options"
                            className={inputClass}
                        />

                        <ApiFieldError
                            errors={fieldErrors}
                            field="equipmentType"
                        />

                        <datalist id="client-exception-equipment-options">
                            {equipmentTypes.map((e) => (
                                <option key={e} value={e} />
                            ))}
                        </datalist>
                    </div>

                    <div>
                        <label
                            htmlFor="client-exception-price"
                            className={labelClass}
                        >
                            Agreed Price (EGP)
                        </label>

                        <input
                            id="client-exception-price"
                            name="agreedPrice"
                            type="number"
                            min={0.01}
                            step="0.01"
                            value={form.agreedPrice}
                            onChange={handleChange}
                            aria-invalid={Boolean(fieldErrors.agreedprice?.length)}
                            required
                            className={inputClass}
                        />

                        <ApiFieldError
                            errors={fieldErrors}
                            field="agreedPrice"
                        />
                    </div>

                    <div>
                        <label
                            htmlFor="client-exception-valid-from"
                            className={labelClass}
                        >
                            Valid From
                        </label>

                        <input
                            id="client-exception-valid-from"
                            name="validFrom"
                            type="date"
                            value={form.validFrom}
                            onChange={handleChange}
                            aria-invalid={Boolean(fieldErrors.validfrom?.length)}
                            required
                            className={inputClass}
                        />

                        <ApiFieldError
                            errors={fieldErrors}
                            field="validFrom"
                        />
                    </div>

                    <div>
                        <label
                            htmlFor="client-exception-valid-to"
                            className={labelClass}
                        >
                            Valid To
                        </label>

                        <input
                            id="client-exception-valid-to"
                            name="validTo"
                            type="date"
                            value={form.validTo}
                            onChange={handleChange}
                            aria-invalid={Boolean(fieldErrors.validto?.length)}
                            required
                            className={inputClass}
                        />

                        <ApiFieldError
                            errors={fieldErrors}
                            field="validTo"
                        />
                    </div>

                    <div className="md:col-span-2">
                        <label
                            htmlFor="client-exception-reason"
                            className={labelClass}
                        >
                            Reason
                        </label>

                        <textarea
                            id="client-exception-reason"
                            name="reason"
                            value={form.reason}
                            onChange={handleChange}
                            aria-invalid={Boolean(fieldErrors.reason?.length)}
                            maxLength={1000}
                            rows={2}
                            className={`${inputClass} resize-none`}
                        />

                        <ApiFieldError
                            errors={fieldErrors}
                            field="reason"
                        />
                    </div>

                    {error && (
                        <div
                            role="alert"
                            className="border border-brand-danger-border bg-brand-danger-soft px-4 py-3 text-sm text-brand-danger md:col-span-2"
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
                        {saving ? 'Saving...' : 'Add Exception'}
                    </DashboardButton>
                </div>
            </form>
        </ModalShell>
    );
}
