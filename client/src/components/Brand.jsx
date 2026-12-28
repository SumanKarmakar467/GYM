import { Link } from "react-router-dom";
export default function Brand() {
  return (
    <Link to="/" className="forge-brand" aria-label="GymForge home">
      <svg viewBox="0 0 40 36" fill="currentColor" aria-hidden>
        <path d="M10 2h30l-4 7H14L7 22l4 7h9l4-7h-9l4-7h16L23 36H7L0 23z" />
      </svg>
      GymForge
    </Link>
  );
}
