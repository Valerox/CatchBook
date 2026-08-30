/** Inline validation message. Rendered as an alert so screen readers announce it. */
export function FieldError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="cb-error">
      {message}
    </p>
  );
}
