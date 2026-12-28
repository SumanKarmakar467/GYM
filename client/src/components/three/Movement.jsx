import { useEffect, useState, lazy, Suspense } from "react";
import { ArrowUpRight } from "lucide-react";
const Viewer = lazy(() => import("../workout/WorkoutThreeViewer"));
const choices = [
  [
    "lower",
    "Squat",
    "Barbell back squat",
    "Quads & glutes",
    "Keep the bar over the middle of your feet. Bend your hips and knees together, then drive the floor away.",
  ],
  [
    "arms",
    "Curl",
    "Dumbbell curl",
    "Biceps",
    "Keep your elbows near your ribs. Curl the weights without rocking your torso, then slowly lower them.",
  ],
  [
    "shoulder",
    "Press",
    "Shoulder press",
    "Shoulders",
    "Start with the weights just above your shoulders. Press overhead with your ribs down, then lower with control.",
  ],
  [
    "hinge",
    "Deadlift",
    "Romanian deadlift",
    "Hamstrings & glutes",
    "Soften your knees and push your hips back. Keep the dumbbells close to your legs as you stand tall.",
  ],
  [
    "pull",
    "Row",
    "Bent-over row",
    "Back & biceps",
    "Hold a steady hip hinge. Pull the weights toward your hips and lower them without swinging.",
  ],
  [
    "push",
    "Push-up",
    "Push-up",
    "Chest & triceps",
    "Keep your shoulders, hips and ankles aligned. Lower your chest between your hands and press back up.",
  ],
  [
    "raise",
    "Lateral raise",
    "Lateral raise",
    "Side delts",
    "With a slight bend in your elbows, lift the weights out to shoulder height and lower slowly.",
  ],
  [
    "cardio",
    "Jumping jack",
    "Jumping jack",
    "Full body",
    "Land softly with your knees relaxed. Bring your arms overhead as your feet move apart.",
  ],
];
export default function Movement() {
  useEffect(() => {
    if (location.hash === "#movement")
      document.getElementById("movement")?.scrollIntoView({ behavior: "instant" });
  }, []);
  const [index, set] = useState(0),
    [type, , name, target, cue] = choices[index];
  return (
    <div className="movement">
      <div>
        <Suspense fallback={<p>Loading exercise studio…</p>}>
          <Viewer type={type} exerciseName={name} muscles={[[target]]} />
        </Suspense>
      </div>
      <div className="lift-library">
        <div className="kicker">Movement studio</div>
        <h2>See the movement.</h2>
        <div className="movement-options">
          {choices.map(([id, label], i) => (
            <button type="button" aria-pressed={i === index} onClick={() => set(i)} key={id}>
              {label}
              {i === index && <ArrowUpRight size={16} aria-hidden />}
            </button>
          ))}
        </div>
        <div className="lift-notes" aria-live="polite">
          <strong>{name}</strong>
          <span>{target}</span>
          <p>{cue}</p>
        </div>
      </div>
    </div>
  );
}
