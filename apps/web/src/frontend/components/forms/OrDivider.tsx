/** Hairline-flanked "or" between the Google button and the email form. */
export function OrDivider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-4 text-small text-cream">
      <span aria-hidden="true" className="flex-1 border-t border-card-border" />
      <span>{label}</span>
      <span aria-hidden="true" className="flex-1 border-t border-card-border" />
    </div>
  );
}
