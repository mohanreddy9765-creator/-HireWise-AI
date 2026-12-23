import { motion, useReducedMotion } from "framer-motion";

const orbs = [
  {
    className: "left-[-12%] top-[-14%] h-[48vw] w-[48vw] bg-blue-200/45",
    animate: {
      x: [0, 90, -25, 0],
      y: [0, 55, 105, 0],
      scale: [1, 1.12, 0.95, 1],
    },
    duration: 22,
  },
  {
    className: "right-[-14%] top-[6%] h-[44vw] w-[44vw] bg-purple-200/40",
    animate: {
      x: [0, -85, 35, 0],
      y: [0, 90, -35, 0],
      scale: [1, 0.92, 1.14, 1],
    },
    duration: 26,
  },
  {
    className: "left-[20%] bottom-[-20%] h-[52vw] w-[52vw] bg-sky-100/60",
    animate: {
      x: [0, 115, -55, 0],
      y: [0, -65, -115, 0],
      scale: [1, 1.08, 0.94, 1],
    },
    duration: 30,
  },
  {
    className: "right-[16%] bottom-[-12%] h-[34vw] w-[34vw] bg-indigo-200/35",
    animate: {
      x: [0, -70, 45, 0],
      y: [0, -80, 40, 0],
      scale: [1, 1.1, 0.9, 1],
    },
    duration: 24,
  },
];

/** Slow, soft light drift behind the entire application. */
export function AmbientBackground() {
  const prefersReduced = useReducedMotion();

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-gradient-to-br from-slate-50 via-blue-50/40 to-purple-50/40"
    >
      {orbs.map((orb, index) => (
        <motion.div
          key={index}
          className={`absolute rounded-full blur-[90px] will-change-transform ${orb.className}`}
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

      {!prefersReduced && (
        <motion.div
          className="absolute inset-y-[-20%] left-0 w-[60%] bg-gradient-to-r from-transparent via-white/45 to-transparent will-change-transform"
          style={{ transform: "skewX(-18deg)" }}
          animate={{ x: ["-70%", "230%"] }}
          transition={{ duration: 20, ease: "linear", repeat: Infinity }}
        />
      )}
    </div>
  );
}
