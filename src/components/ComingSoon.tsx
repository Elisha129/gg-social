/** A reserved place for a feature that arrives with the skill-score model. */
export function ComingSoon({
  title,
  text,
  value,
}: {
  title: string;
  text: string;
  value?: string;
}) {
  return (
    <div
      className="cut flex flex-col gap-2 bg-abyss/60 p-4"
      style={{ boxShadow: "inset 0 0 0 1.5px var(--color-line)" }}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display font-extrabold">{title}</h3>
        <span className="font-pixel text-xs text-cyan">SOON</span>
      </div>
      {value && (
        <p className="num text-3xl text-muted">
          {value}
        </p>
      )}
      <p className="text-sm text-muted">{text}</p>
    </div>
  );
}
