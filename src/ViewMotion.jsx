import { LazyMotion, domAnimation, useReducedMotion } from 'motion/react'
import * as Motion from 'motion/react-m'

export default function ViewMotion({ children }) {
  const reduced = useReducedMotion()

  return (
    <LazyMotion features={domAnimation}>
      <Motion.div initial={reduced ? false : { opacity: 0.65, y: 8 }}
        animate={{ opacity: 1, y: 0 }} transition={{ duration: reduced ? 0 : 0.34, ease: [0.16, 1, 0.3, 1] }}>
        {children}
      </Motion.div>
    </LazyMotion>
  )
}
