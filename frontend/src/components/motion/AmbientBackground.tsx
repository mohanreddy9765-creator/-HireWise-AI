import { motion, useReducedMotion } from "framer-motion";

const orbs = [
  {
    className: "left-[-10%] top-[-12%] h-[38vw] w-[38vw] bg-blue-200/35",
    animate: {
      x: [0, 50, 0],
      y: [0, 35, 0],
    },
    duration: 24,
  },
  {
    className: "right-[-10%] bottom-[-12%] h-[36vw] w-[36vw] bg-purple-200/35",
    animate: {
      x: [0, -50, 0],
      y: [0, -40, 0],
    },
    duration: 28,
  },
];

/** Lightweight ambient background: static gradient on mobile for 60fps, gentle drift on desktop. */
export function AmbientBackground() {
  const prefersReduced = useReducedMotion();

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-gradient-to-br from-slate-50 via-blue-50/40 to-purple-50/40"
    >
      <div className="hidden md:block">
        {orbs.map((orb, index) => (
          <motion.div
            key={index}
            className={`absolute rounded-full blur-3xl will-change-transform ${orb.className}`}
            animate={prefersReduced ? undefined : orb.animate}
            transition={
              prefersReduced
                ? undefined
                : {
                    duration: orb.duration,
                    ease: "easeInOut",
                    repeat: Infinity,
                  }
            }
          />
        ))}
      </div>
    </div>
  );
}
