export const MAX_SURFACE_PRESSES = 4
const RELEASE_DURATION = 3.2
const FOLLOW_FREQUENCY = 52
const RELEASE_DAMPING = 6.3
const RELEASE_FREQUENCY = 8.4
const SPEED_ATTACK = 0.09
const SPEED_DECAY = 0.22

function unit(vector) {
    const length = Math.hypot(vector.x, vector.y, vector.z)
    if (!Number.isFinite(length) || length === 0) return null
    return { x: vector.x / length, y: vector.y / length, z: vector.z / length }
}

function createFollower(point) {
    return { position: { ...point }, velocity: { x: 0, y: 0, z: 0 } }
}

// Exact critically damped spring: target updates preserve velocity, and the
// result does not depend on frame rate. Keep raw spring coordinates separate
// from the unit vectors used by the surface shader.
function follow(follower, target, delta, frequency = FOLLOW_FREQUENCY) {
    const decay = Math.exp(-frequency * delta)
    for (const axis of ['x', 'y', 'z']) {
        const offset = follower.position[axis] - target[axis]
        const momentum = follower.velocity[axis] + frequency * offset
        follower.position[axis] = target[axis] + (offset + momentum * delta) * decay
        follower.velocity[axis] = (follower.velocity[axis] - frequency * momentum * delta) * decay
    }
    return unit(follower.position) || target
}

function heldAmount(press, now) {
    return (1 - Math.exp(-28 * Math.max(0, now - press.start))) * press.engagement
}

function releasedAmount(press, now) {
    const time = Math.max(0, now - press.releasedAt)
    const { amount, velocity } = press.recoil
    // A small outward overshoot, followed by rapidly diminishing oscillations.
    const spring = Math.exp(-RELEASE_DAMPING * time) * (
        amount * Math.cos(RELEASE_FREQUENCY * time) +
        (velocity + RELEASE_DAMPING * amount) / RELEASE_FREQUENCY * Math.sin(RELEASE_FREQUENCY * time)
    )
    return Math.max(-0.14, Math.min(1, spring))
}

function tangentAt(point) {
    return Math.abs(point.z) < 0.9
        ? unit({ x: -point.y, y: point.x, z: 0 })
        : unit({ x: point.z, y: 0, z: -point.x })
}

// A held contact follows a target; a released contact stays on the sculpture.
export function createSculpturePresses(random = Math.random) {
    const presses = Array(MAX_SURFACE_PRESSES).fill(null)
    let nextId = 1

    function discardFinished(now) {
        presses.forEach((press, index) => {
            if (press && press.releasedAt !== null && now - press.releasedAt >= RELEASE_DURATION) {
                presses[index] = null
            }
        })
    }

    function advance(press, now) {
        const delta = Math.max(0, now - press.updatedAt)
        if (delta === 0) return
        if (press.releasedAt === null) {
            press.point = follow(press.pointFollower, press.targetPoint, delta)
            // Transport the footprint's orientation instead of flipping its axes
            // when the drag crosses a different part of the sphere.
            const projection = press.tangent.x * press.point.x + press.tangent.y * press.point.y + press.tangent.z * press.point.z
            press.tangent = unit({
                x: press.tangent.x - press.point.x * projection,
                y: press.tangent.y - press.point.y * projection,
                z: press.tangent.z - press.point.z * projection
            }) || tangentAt(press.point)
            press.direction = follow(press.directionFollower, press.targetDirection, delta)
            follow(press.stretchFollower, press.targetStretch, delta, 22 + 14 * press.dragEnergy)
            press.engagement += (Number(press.onSurface) - press.engagement) * (1 - Math.exp(-14 * delta))
        }
        press.updatedAt = now
    }

    function begin(point, now, direction = { x: -point.x, y: -point.y, z: -point.z }) {
        discardFinished(now)
        const index = presses.indexOf(null)
        const contactPoint = unit(point)
        const contactDirection = unit(direction)
        if (index === -1 || !contactPoint || !contactDirection) return null
        const id = nextId++
        presses[index] = {
            id,
            point: contactPoint,
            direction: contactDirection,
            tangent: tangentAt(contactPoint),
            targetPoint: contactPoint,
            targetDirection: contactDirection,
            pointFollower: createFollower(contactPoint),
            directionFollower: createFollower(contactDirection),
            stretchFollower: createFollower({ x: 0, y: 0, z: 0 }),
            targetStretch: { x: 0, y: 0, z: 0 },
            dragEnergy: 0,
            lastMove: now,
            start: now,
            updatedAt: now,
            releasedAt: null,
            onSurface: true,
            engagement: 1,
            // Bounded variations, chosen once per gesture and preserved while dragging.
            shape: Object.freeze({
                depth: 0.29 + random() * 0.1,
                falloff: 18 + random() * 14,
                aspect: 0.7 + random() * 0.8,
                angle: random() * Math.PI * 2
            })
        }
        return id
    }

    function move(id, point, now, direction, drag = { x: 0, y: 0, z: 0 }, speed = 0) {
        const press = presses.find(item => item && item.id === id)
        if (!press || press.releasedAt !== null) return false
        advance(press, now)
        const delta = Math.max(0, now - press.lastMove)
        press.lastMove = now
        if (!point) {
            press.onSurface = false
            press.targetStretch = { x: 0, y: 0, z: 0 }
            press.dragEnergy = 0
            return true
        }
        const contactPoint = unit(point)
        const contactDirection = unit(direction || { x: -point.x, y: -point.y, z: -point.z })
        if (!contactPoint || !contactDirection) return false
        // Speed is measured in screen space, in sculpture radii per second.
        // Smooth both the onset and decay so slow drags and pauses stay gentle.
        const energy = press.onSurface && Number.isFinite(speed)
            ? Math.tanh(Math.max(0, speed) / 2) ** 2 : 0
        const response = energy > press.dragEnergy ? SPEED_ATTACK : SPEED_DECAY
        press.dragEnergy += (energy - press.dragEnergy) * (1 - Math.exp(-delta / response))
        press.onSurface = true
        press.targetPoint = contactPoint
        press.targetDirection = contactDirection
        // Saturation keeps even a long drag gentle, without a hard threshold.
        const distance = Math.hypot(drag.x, drag.y, drag.z)
        const limit = 0.18 + 0.1 * press.dragEnergy
        const sensitivity = 0.65 + 0.3 * press.dragEnergy
        const gain = Number.isFinite(distance) && distance > 0
            ? limit * Math.tanh(distance * sensitivity / limit) / distance : 0
        press.targetStretch = gain ? { x: drag.x * gain, y: drag.y * gain, z: drag.z * gain } : { x: 0, y: 0, z: 0 }
        return true
    }

    function release(id, now) {
        const press = presses.find(item => item && item.id === id)
        if (!press || press.releasedAt !== null) return false
        advance(press, now)
        const attackDecay = Math.exp(-28 * Math.max(0, now - press.start))
        const velocity = 28 * attackDecay * press.engagement +
            (1 - attackDecay) * 14 * (Number(press.onSurface) - press.engagement)
        press.recoil = {
            amount: heldAmount(press, now),
            // A recent fast gesture loses less energy on the first stretch rebound.
            // Waiting before release removes the extra kick.
            stretchDamping: RELEASE_DAMPING - 1.6 * press.dragEnergy * Math.exp(-Math.max(0, now - press.lastMove) / SPEED_DECAY),
            // Preserve a quick tap's inward momentum without an excessive kick.
            velocity: press.onSurface ? Math.min(13, velocity) : 0
        }
        press.releasedAt = now
        return true
    }

    function sampleStretch(press, now) {
        const { position, velocity } = press.stretchFollower
        if (press.releasedAt === null) return { ...position }
        const time = Math.max(0, now - press.releasedAt)
        const damping = press.recoil.stretchDamping
        const stretch = {}
        // Carry the drag's momentum into the same damped recoil as the dent.
        for (const axis of ['x', 'y', 'z']) {
            stretch[axis] = Math.exp(-damping * time) * (
                position[axis] * Math.cos(RELEASE_FREQUENCY * time) +
                (velocity[axis] + damping * position[axis]) / RELEASE_FREQUENCY * Math.sin(RELEASE_FREQUENCY * time)
            )
        }
        return stretch
    }

    return {
        begin,
        move,
        release,
        trigger(point, now, direction) {
            const id = begin(point, now, direction)
            if (id === null) return false
            release(id, now)
            return true
        },
        sample(now) {
            discardFinished(now)
            return presses.map(press => {
                if (!press) return null
                advance(press, now)
                return {
                    point: press.point,
                    direction: press.direction,
                    tangent: press.tangent,
                    shape: press.shape,
                    stretch: sampleStretch(press, now),
                    amount: press.releasedAt === null ? heldAmount(press, now) : releasedAmount(press, now)
                }
            })
        },
        reset() {
            presses.fill(null)
        }
    }
}
