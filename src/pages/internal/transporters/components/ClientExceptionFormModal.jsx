
import { useState } from 'react';
import ApiFieldError from '../../../../components/common/ApiFieldError';

import {
    extractApiErrorMessage,
    extractApiFieldErrors,
} from '../../../../utils/errorUtils';

import { DashboardButton } from '../../../../components/dashboard/DashboardUI';

import ModalShell from './ModalShell';
import transportersService from '../../../../services/transportersService';

const inputClass = 'ils-dashboard-field';

const labelClass =
    'ils-dashboard-field-label';

export default function TransporterFormModal({
    transporter,
    onClose,
    onSaved,
}) {
    const isEdit = Boolean(transporter);

    const [form, setForm] = useState({
        name: transporter?.name ?? '',
        contactPerson: transporter?.contactPerson ?? '',
        phone: transporter?.phone ?? '',
        email: transporter?.email ?? '',
        isActive: transporter?.isActive ?? true,
    });

    const [saving, setSaving] = useState(false);
    const [fieldErrors, setFieldErrors] = useState({});
    const [error, setError] = useState('');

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

    const handleSubmit = async (event) => {
        event.preventDefault();

        setError('');
        setFieldErrors({});
        const errors = {};
        if (!form.name.trim()) errors.name = ["'Name' must not be empty."];
        if (event.currentTarget.elements.email.validity.typeMismatch) {
            errors.email = ['Please enter a valid email address.'];
        }
        if (Object.keys(errors).length) {
            setFieldErrors(errors);
            return;
        }
        setSaving(true);

        const payload = {
            name: form.name.trim(),
            contactPerson: form.contactPerson.trim() || null,
            phone: form.phone.trim() || null,
            email: form.email.trim() || null,
        };

        try {
            if (isEdit) {
                await transportersService.update(
                    transporter.id,
                    {
                        ...payload,
                        isActive: form.isActive,
                    }
                );
            } else {
                await transportersService.create(payload);
            }

            onSaved();
        } catch (err) {
            const errors = extractApiFieldErrors(err);
            setFieldErrors(errors);
            const knownFields = ['name', 'contactperson', 'phone', 'email', ...(isEdit ? ['isactive'] : [])];
            const entries = Object.entries(errors);
            setError(entries.length
                ? [...new Set(entries.filter(([key]) => !knownFields.includes(key)).flatMap(([, messages]) => messages))].join(' | ')
                : extractApiErrorMessage(err));
        } finally {
            setSaving(false);
        }
    };

    return (
        <ModalShell
            title={
                isEdit
                    ? 'Edit Transporter'
                    : 'Add Transporter'
            }
            subtitle={
                isEdit
                    ? 'Update transporter information.'
                    : 'Add a new transporter.'
            }
            onClose={onClose}
        >
            <form onSubmit={handleSubmit} noValidate>
                <div className="grid grid-cols-1 gap-5 px-6 py-5 md:grid-cols-2">
                    <div className="md:col-span-2">
                        <label
                            htmlFor="transporter-name"
                            className={labelClass}
                        >
                            Name
                        </label>

                        <input
                            id="transporter-name"
                            name="name"
                            value={form.name}
                            onChange={handleChange}
                            aria-invalid={Boolean(fieldErrors.name?.length)}
                            required
                            className={inputClass}
                        />

                        <ApiFieldError
                            errors={fieldErrors}
                            field="name"
                        />
                    </div>

                    <div>
                        <label
                            htmlFor="transporter-contact-person"
                            className={labelClass}
                        >
                            Contact Person
                        </label>

                        <input
                            id="transporter-contact-person"
                            name="contactPerson"
                            value={form.contactPerson}
                            onChange={handleChange}
                            aria-invalid={Boolean(fieldErrors.contactperson?.length)}
                            className={inputClass}
                        />

                        <ApiFieldError
                            errors={fieldErrors}
                            field="contactPerson"
                        />
                    </div>

                    <div>
                        <label
                            htmlFor="transporter-phone"
                            className={labelClass}
                        >
                            Phone
                        </label>

                        <input
                            id="transporter-phone"
                            name="phone"
                            value={form.phone}
                            onChange={handleChange}
                            aria-invalid={Boolean(fieldErrors.phone?.length)}

                            className={inputClass}
                        />

                        <ApiFieldError
                            errors={fieldErrors}
                            field="phone"
                        />
                    </div>

                    <div className="md:col-span-2">
                        <label
                            htmlFor="transporter-email"
                            className={labelClass}
                        >
                            Email
                        </label>

                        <input
                            id="transporter-email"
                            name="email"
                            type="email"
                            value={form.email}
                            onChange={handleChange}
                            aria-invalid={Boolean(fieldErrors.email?.length)}
                            className={inputClass}
                        />

                        <ApiFieldError
                            errors={fieldErrors}
                            field="email"
                        />
                    </div>

                    {isEdit && (
                        <div className="md:col-span-2">
                            <label className="flex cursor-pointer items-center gap-3 text-sm font-medium text-brand-text">
                                <input
                                    name="isActive"
                                    type="checkbox"
                                    checked={form.isActive}
                                    onChange={handleChange}
                                    aria-invalid={Boolean(fieldErrors.isactive?.length)}
                                    className="ils-dashboard-checkbox h-4 w-4 border-brand-border"
                                />

                                Active
                            </label>

                            <ApiFieldError
                                errors={fieldErrors}
                                field="isActive"
                            />
                        </div>
                    )}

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
                        onClick={onClose}
                    >
                        Cancel
                    </DashboardButton>

                    <DashboardButton
                        variant="primary"
                        type="submit"
                        disabled={saving}
                    >
                        {saving
                            ? 'Saving...'
                            : isEdit
                                ? 'Save Changes'
                                : 'Add Transporter'}
                    </DashboardButton>
                </div>
            </form>
        </ModalShell>
    );
}
