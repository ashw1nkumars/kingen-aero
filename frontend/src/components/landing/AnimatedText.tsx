// Headline reveal: words fade in on a short stagger. Opacity only, so the copy
// never moves.

import { motion } from "framer-motion";
import type { Variants } from "framer-motion";
import { Fragment } from "react";

const container: Variants = {
  hidden: {},
  visible: (stagger: number) => ({ transition: { staggerChildren: stagger } }),
};

const wordVariant: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.3, ease: [0.2, 0.8, 0.2, 1] } },
};

export function AnimatedText({
  text,
  className,
  delay = 0,
  stagger = 0.05,
}: {
  text: string;
  className?: string;
  delay?: number;
  stagger?: number;
}) {
  const words = text.split(" ");
  return (
    <motion.span
      className={className}
      variants={container}
      custom={stagger}
      initial="hidden"
      animate="visible"
      transition={{ delayChildren: delay }}
      aria-label={text}
    >
      {words.map((word, i) => (
        <Fragment key={i}>
          <motion.span aria-hidden variants={wordVariant} style={{ display: "inline-block" }}>
            {word}
          </motion.span>
          {i < words.length - 1 ? " " : null}
        </Fragment>
      ))}
    </motion.span>
  );
}
