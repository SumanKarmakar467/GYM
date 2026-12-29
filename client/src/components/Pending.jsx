export default function Pending({
  label = "Loading workspace",
  compact = false,
}) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      className={"pending-grid" + (compact ? " compact" : "")}
    >
      <span />
      <span />
      <span />
      <span />
    </div>
  );
}
