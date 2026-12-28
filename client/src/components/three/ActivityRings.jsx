import { motion, useReducedMotion } from "framer-motion";
export default function ActivityRings({ value, total }) {
  const reduced = useReducedMotion();
  return (
    <div className="activity-dial">
      <svg aria-hidden viewBox="0 0 100 100" fill="none" strokeWidth="7">
        <circle cx="50" cy="50" r="45" stroke="var(--surface-elevated)" />
        <motion.circle
          cx="50"
          cy="50"
          r="45"
          stroke="var(--brand-primary)"
          strokeLinecap="round"
          initial={reduced ? false : { pathLength: 0 }}
          animate={{ pathLength: total ? Math.min(value / total, 1) : 0 }}
          transition={{ duration: reduced ? 0 : 0.65 }}
        />
      </svg>
      <div>
        <strong>{value}</strong>
        <small>of {total.toLocaleString()}</small>
      </div>
    </div>
  );
}
