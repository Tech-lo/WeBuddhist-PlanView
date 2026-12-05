/**
 * Whether prayer-request cards can be ticked and chanted for: the round tick
 * on each card, the "Chant for N" bars and the chant sheet they open. Off
 * unless `VITE_ENABLE_REQUEST_CHANT=true`, so a deployment opts in.
 */
export const ENABLE_REQUEST_CHANT = import.meta.env.VITE_ENABLE_REQUEST_CHANT === 'true'
