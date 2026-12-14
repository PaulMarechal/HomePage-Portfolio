const DURATION = 3.2
export const REACTION_STRENGTH = { hover: 0.55, click: 1.6 }

// Small, bounded pulses can overlap without restarting or snapping the shape.
export function createSculptureReaction() {
    let pulses = []

    function discardFinished(now) {
        pulses = pulses.filter(({ start }) => now - start < DURATION)
    }

    return {
        trigger(strength, now) {
            discardFinished(now)
            // Ignore excess input rather than removing an active pulse abruptly.
            if (pulses.length < 4) {
                pulses.push({ strength: Math.max(0, Math.min(REACTION_STRENGTH.click, strength)), start: now })
            }
        },
        sample(now) {
            discardFinished(now)
            let amount = 0
            let bounce = 0
            for (const { start, strength } of pulses) {
                const age = Math.max(0, now - start)
                const fade = (1 - age / DURATION) ** 2
                amount += strength * (1 - Math.exp(-18 * age)) * Math.exp(-0.7 * age) * fade
                bounce += strength * Math.sin(12 * age) * Math.exp(-3.5 * age) * fade
            }
            return {
                amount: Math.min(1, amount),
                bounce: Math.max(-1, Math.min(1, bounce))
            }
        },
        reset() {
            pulses = []
        }
    }
}
