import { ReactNode } from "react";

/**
 * Form primitives — labeled input / select / textarea with the site's shared
 * field styling. Used by the contact form, tryout registration, sign-in, and
 * the coach dashboard, so every form looks (and stays) consistent.
 */

const labelClasses = "block text-sm font-semibold text-ink";
const fieldClasses =
  "mt-1 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary";

function FieldLabel({
  htmlFor,
  label,
  required,
}: {
  htmlFor: string;
  label: string;
  required?: boolean;
}) {
  return (
    <label htmlFor={htmlFor} className={labelClasses}>
      {label}
      {required && <span className="text-primary"> *</span>}
    </label>
  );
}

export function FormField({
  label,
  name,
  type = "text",
  required,
  placeholder,
  defaultValue,
  hint,
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  placeholder?: string;
  defaultValue?: string;
  hint?: string;
}) {
  return (
    <div>
      <FieldLabel htmlFor={name} label={label} required={required} />
      <input
        id={name}
        name={name}
        type={type}
        required={required}
        placeholder={placeholder}
        defaultValue={defaultValue}
        className={fieldClasses}
      />
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function FormSelect({
  label,
  name,
  required,
  defaultValue,
  hint,
  children,
}: {
  label: string;
  name: string;
  required?: boolean;
  /** Set the initial choice here — React warns if you use `selected` on an option. */
  defaultValue?: string;
  hint?: string;
  children: ReactNode; // <option> elements
}) {
  return (
    <div>
      <FieldLabel htmlFor={name} label={label} required={required} />
      <select
        id={name}
        name={name}
        required={required}
        defaultValue={defaultValue ?? ""}
        className={fieldClasses}
      >
        {children}
      </select>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function FormTextarea({
  label,
  name,
  rows = 4,
  required,
  placeholder,
  defaultValue,
  hint,
}: {
  label: string;
  name: string;
  rows?: number;
  required?: boolean;
  placeholder?: string;
  defaultValue?: string;
  hint?: string;
}) {
  return (
    <div>
      <FieldLabel htmlFor={name} label={label} required={required} />
      <textarea
        id={name}
        name={name}
        rows={rows}
        required={required}
        placeholder={placeholder}
        defaultValue={defaultValue}
        className={fieldClasses}
      />
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}
