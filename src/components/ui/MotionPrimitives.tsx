"use client";

import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  type HTMLMotionProps,
  type Transition,
} from "motion/react";
import React, { useEffect, useState } from "react";

export const EASE_OUT_EXPO = [0.22, 1, 0.36, 1] as const;

export const SPRING_GENTLE: Transition = {
  type: "spring",
  stiffness: 290,
  damping: 30,
  mass: 0.85,
};

export const SPRING_SNAPPY: Transition = {
  type: "spring",
  stiffness: 440,
  damping: 32,
  mass: 0.72,
};

export const SPRING_SOFT: Transition = {
  type: "spring",
  stiffness: 220,
  damping: 26,
  mass: 0.95,
};

export const TRANSITION_SMOOTH: Transition = {
  duration: 0.3,
  ease: EASE_OUT_EXPO,
};

/**
 * Natural page / route entrance wrapper.
 */
export function MotionPage({
  children,
  className = "",
  ...rest
}: HTMLMotionProps<"div">) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.34, ease: EASE_OUT_EXPO }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

/**
 * Smooth cross-fade & subtle vertical settle for tab content switches.
 */
export function MotionTabPanel({
  children,
  panelKey,
  className = "",
}: {
  children: React.ReactNode;
  panelKey: string;
  className?: string;
}) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={panelKey}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -5 }}
        transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
        className={className}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

/**
 * Staggered card / surface reveal with organic spring settle.
 */
export function MotionCard({
  children,
  index = 0,
  interactive = false,
  className = "",
  ...rest
}: HTMLMotionProps<"div"> & {
  index?: number;
  interactive?: boolean;
}) {
  const delay = Math.min(index, 10) * 0.04;
  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{
        duration: 0.38,
        delay,
        ease: EASE_OUT_EXPO,
      }}
      whileHover={
        interactive
          ? { y: -2.5, transition: SPRING_SNAPPY }
          : undefined
      }
      whileTap={
        interactive
          ? { scale: 0.988, y: 0, transition: SPRING_SNAPPY }
          : undefined
      }
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

/**
 * Smooth height-auto spring accordion for expandable details, drawers, and OSI layers.
 */
export function MotionCollapse({
  isOpen,
  children,
  className = "",
}: {
  isOpen: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <AnimatePresence initial={false}>
      {isOpen && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
          className={`overflow-hidden ${className}`}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * Smooth spring-interpolated numeric readout for gauges, scores, and KPIs.
 */
export function useSpringNumber(
  target: number,
  config: { stiffness?: number; damping?: number; mass?: number } = {}
): number {
  const prefersReduced = useReducedMotion();
  const motionVal = useMotionValue(target);
  const springVal = useSpring(motionVal, {
    stiffness: config.stiffness ?? 130,
    damping: config.damping ?? 22,
    mass: config.mass ?? 0.8,
  });
  const [display, setDisplay] = useState<number>(target);

  useEffect(() => {
    if (prefersReduced) {
      motionVal.jump(target);
      return;
    }
    motionVal.set(target);
  }, [target, motionVal, prefersReduced]);

  useEffect(() => {
    const unsub = springVal.on("change", (latest) => {
      setDisplay(latest);
    });
    return () => unsub();
  }, [springVal]);

  return prefersReduced ? target : display;
}

export function AnimatedNumber({
  value,
  decimals = 0,
  prefix = "",
  suffix = "",
  className = "",
}: {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}) {
  const animated = useSpringNumber(value);
  const formatted =
    decimals > 0
      ? animated.toFixed(decimals)
      : Math.round(animated).toString();

  return (
    <span className={className}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}
