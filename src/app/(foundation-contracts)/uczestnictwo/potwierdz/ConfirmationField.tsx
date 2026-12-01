import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";

const fieldClass = "mt-1 block w-full min-w-0 rounded-lg border border-slate-400 bg-white px-3 py-2.5 text-base focus:border-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300";

function LabelText({ children, required }: { children: ReactNode; required?: boolean }) {
  return <span>{children}{required && <span aria-hidden="true" className="text-red-800"> *</span>}</span>;
}

export function ConfirmationField({ label, hint, ...input }: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: string;
}) {
  const hintId = hint ? `${input.name}-hint` : undefined;
  return (
    <label className="block min-w-0">
      <LabelText required={input.required}>{label}</LabelText>
      <input {...input} aria-describedby={hintId} className={fieldClass} />
      {hint && <span id={hintId} className="mt-1 block text-sm text-slate-600">{hint}</span>}
    </label>
  );
}

export function ConfirmationSelect({ label, children, ...select }: SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block min-w-0">
      <LabelText required={select.required}>{label}</LabelText>
      <select {...select} className={fieldClass}>{children}</select>
    </label>
  );
}
