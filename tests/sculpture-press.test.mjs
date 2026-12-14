import test from 'node:test'
import assert from 'node:assert/strict'
import { createSculpturePresses, MAX_SURFACE_PRESSES } from '../src/sculpture-press.mjs'

test('a contact retains its own location independently of subsequent pointer movement', () => {
    const presses = createSculpturePresses()
    const point = { x: 0, y: 0, z: 2 }
    presses.trigger(point, 0)
    point.x = 5
    assert.deepEqual(presses.sample(0.2)[0].point, { x: 0, y: 0, z: 1 })
})

test('different clicks create independent dents without moving earlier contacts', () => {
    const presses = createSculpturePresses()
    presses.trigger({ x: -1, y: 0, z: 0 }, 0)
    const first = presses.sample(0.2)[0]
    presses.trigger({ x: 1, y: 0, z: 0 }, 0.2)
    assert.deepEqual(presses.sample(0.2)[0], first)
    assert.equal(presses.sample(0.2)[1].amount, 0)
    assert(presses.sample(0.4)[1].amount > 0)
    assert.deepEqual(presses.sample(0.4)[1].point, { x: 1, y: 0, z: 0 })
})

test('off-center pressure follows the incoming pointer ray rather than drifting toward the center', () => {
    const presses = createSculpturePresses()
    const direction = { x: 0.1, y: 0, z: -2 }
    presses.trigger({ x: 0.7, y: 0, z: 0.7 }, 0, direction)
    direction.x = -1
    const contact = presses.sample(0.2)[0]
    assert(contact.point.x > 0.7)
    assert(contact.direction.x > 0 && contact.direction.x < 0.1)
    assert(contact.direction.z < -0.99)
})

test('pressure builds smoothly and completely releases after a few seconds', () => {
    const presses = createSculpturePresses()
    presses.trigger({ x: 0, y: 0, z: 1 }, 0)
    assert.equal(presses.sample(0)[0].amount, 0)
    assert(presses.sample(0.15)[0].amount > 0.5)
    assert(presses.sample(2)[0].amount < 0.05)
    assert(presses.sample(3.21).every(press => press === null))
})

test('rapid input is bounded, expired slots can be reused and reset clears all dents', () => {
    const presses = createSculpturePresses()
    for (let i = 0; i < MAX_SURFACE_PRESSES; i++) {
        assert(presses.trigger({ x: i, y: 1, z: 1 }, 0))
    }
    const before = presses.sample(0.2)
    assert.equal(presses.trigger({ x: 1, y: 0, z: 1 }, 0.2), false)
    assert.deepEqual(presses.sample(0.2), before)
    assert(presses.trigger({ x: 1, y: 0, z: 1 }, 4))
    presses.reset()
    assert(presses.sample(4).every(press => press === null))
})

test('a held dent persists, follows the pointer, and only relaxes after release', () => {
    const presses = createSculpturePresses()
    const id = presses.begin({ x: 0, y: 0, z: 1 }, 0)
    assert(presses.sample(5)[0].amount > 0.99)
    const originalShape = presses.sample(5)[0].shape
    presses.move(id, { x: 1, y: 0, z: 1 }, 5, { x: 0.1, y: 0, z: -1 })
    assert.equal(presses.sample(5)[0].point.x, 0, 'movement starts without a jump')
    const moved = presses.sample(5.2)[0]
    assert(moved.point.x > 0.69)
    assert.deepEqual(moved.shape, originalShape)
    presses.release(id, 5.2)
    assert.deepEqual(presses.sample(5.2)[0], moved, 'release is continuous')
    assert.equal(presses.move(id, { x: -1, y: 0, z: 1 }, 5.3), false)
    assert.deepEqual(presses.sample(5.4)[0].point, moved.point)
    assert(presses.sample(5.4)[0].amount < moved.amount)
    assert(presses.sample(8.41).every(press => press === null))
})

test('leaving and re-entering the surface fades the same held contact', () => {
    const presses = createSculpturePresses()
    const id = presses.begin({ x: 0, y: 0, z: 1 }, 0)
    const shape = presses.sample(1)[0].shape
    presses.move(id, null, 1)
    assert(presses.sample(1.3)[0].amount < 0.02)
    presses.move(id, { x: 0.3, y: 0, z: 1 }, 1.3)
    assert(presses.sample(1.6)[0].amount > 0.98)
    assert.deepEqual(presses.sample(1.6)[0].shape, shape)
})

test('new presses vary in shape while each variation stays bounded and stable', () => {
    const choices = [0, 0.25, 0.5, 0.75, 0.9, 0.8, 0.2, 0.1]
    const presses = createSculpturePresses(() => choices.shift())
    const point = { x: 0, y: 0, z: 1 }
    presses.trigger(point, 0)
    presses.trigger(point, 0.2)
    const [first, second] = presses.sample(0.3)
    assert.notDeepEqual(first.shape, second.shape)
    for (const { shape } of [first, second]) {
        assert(shape.depth >= 0.29 && shape.depth <= 0.39)
        assert(shape.falloff >= 18 && shape.falloff <= 32)
        assert(shape.aspect >= 0.7 && shape.aspect <= 1.5)
        assert(shape.angle >= 0 && shape.angle <= Math.PI * 2)
    }
    assert.deepEqual(presses.sample(0.8)[1].shape, second.shape)
})

test('a short tap still produces a visible pulse after the button is released', () => {
    const presses = createSculpturePresses()
    const id = presses.begin({ x: 0, y: 0, z: 1 }, 0)
    presses.release(id, 0.01)
    assert(presses.sample(0.15)[0].amount > 0.5)
    assert(presses.sample(3.22).every(press => press === null))
})

test('dragging across the front and edge transports the footprint without an orientation flip', () => {
    const presses = createSculpturePresses()
    const id = presses.begin({ x: 0, y: 0, z: 1 }, 0)
    let previous = presses.sample(0)[0].tangent
    for (let step = 1; step <= 20; step++) {
        const time = step * 0.05
        presses.move(id, { x: step / 20, y: 0, z: 1 }, time)
        const { point, tangent } = presses.sample(time + 0.04)[0]
        assert(tangent.x * previous.x + tangent.y * previous.y + tangent.z * previous.z > 0.95)
        assert(Math.abs(tangent.x * point.x + tangent.y * point.y + tangent.z * point.z) < 0.00001)
        previous = tangent
    }
})

test('a change of drag target preserves velocity instead of introducing a visible kink', () => {
    const presses = createSculpturePresses()
    const id = presses.begin({ x: 0, y: 0, z: 1 }, 0)
    presses.move(id, { x: 0.6, y: 0.1, z: 1 }, 0)
    const epsilon = 0.00001
    const before = presses.sample(0.04 - epsilon)[0].point
    const at = presses.sample(0.04)[0].point
    presses.move(id, { x: -0.6, y: 0.3, z: 1 }, 0.04)
    const after = presses.sample(0.04 + epsilon)[0].point
    for (const axis of ['x', 'y', 'z']) {
        const incoming = (at[axis] - before[axis]) / epsilon
        const outgoing = (after[axis] - at[axis]) / epsilon
        assert(Math.abs(incoming - outgoing) < 0.05, `${axis} velocity remains continuous`)
    }
})

test('drag tracking is consistent at low and high display frame rates', () => {
    const samples = [30, 60, 144].map(fps => {
        const presses = createSculpturePresses()
        const id = presses.begin({ x: 0, y: 0, z: 1 }, 0)
        presses.move(id, { x: 0.6, y: 0.3, z: 1 }, 0, { x: 0.1, y: 0.2, z: -1 })
        for (let frame = 1; frame <= fps / 2; frame++) presses.sample(frame / fps)
        return presses.sample(0.5)[0]
    })
    for (const sample of samples.slice(1)) {
        for (const key of ['point', 'direction']) {
            for (const axis of ['x', 'y', 'z']) {
                assert(Math.abs(sample[key][axis] - samples[0][key][axis]) < 0.000001)
            }
        }
    }
})

test('release produces a small outward rebound that damps completely', () => {
    const presses = createSculpturePresses()
    const id = presses.begin({ x: 0, y: 0, z: 1 }, 0)
    const held = presses.sample(1)[0].amount
    presses.release(id, 1)
    assert.equal(presses.sample(1)[0].amount, held)
    const epsilon = 0.00001
    assert(Math.abs((presses.sample(1 + epsilon)[0].amount - held) / epsilon) < 0.01)
    const firstRebound = []
    const laterRebound = []
    for (let step = 0; step <= 150; step++) {
        const time = step / 100
        const amount = presses.sample(1 + time)[0].amount
        assert(amount >= -0.14 && amount <= 1)
        if (time >= 0.25 && time <= 0.6) firstRebound.push(amount)
        if (time >= 0.65) laterRebound.push(amount)
    }
    const lowest = Math.min(...firstRebound)
    assert(lowest < -0.04 && lowest > -0.14, 'the surface briefly rebounds outward')
    assert(Math.max(...laterRebound) > 0, 'there is a smaller return after the overshoot')
    assert(Math.max(...laterRebound) < Math.abs(lowest) * 0.2)
    assert(Math.abs(presses.sample(2.5)[0].amount) < 0.001)
    assert(presses.sample(4.21).every(press => press === null))
})

test('drag stretch follows direction, stays bounded, and is absent on a stationary press', () => {
    const presses = createSculpturePresses()
    const point = { x: 0, y: 0, z: 1 }
    const id = presses.begin(point, 0)
    assert.deepEqual(presses.sample(1)[0].stretch, { x: 0, y: 0, z: 0 })
    presses.move(id, point, 1, undefined, { x: 20, y: 10, z: 0 })
    let stretch = presses.sample(2)[0].stretch
    assert(stretch.x > 0 && stretch.y > 0)
    assert(Math.abs(stretch.x / stretch.y - 2) < 1e-6)
    assert(Math.hypot(stretch.x, stretch.y, stretch.z) <= 0.180001)
    presses.move(id, point, 2, undefined, { x: -1, y: 0, z: 0 })
    stretch = presses.sample(2.5)[0].stretch
    assert(stretch.x < -0.17 && Math.abs(stretch.y) < 0.001)
    presses.move(id, null, 2.5)
    assert(Math.abs(presses.sample(3)[0].stretch.x) < 0.001)
})

test('stretch release is continuous, rebounds in reverse and fully settles', () => {
    const presses = createSculpturePresses()
    const point = { x: 0, y: 0, z: 1 }
    const id = presses.begin(point, 0)
    presses.move(id, point, 0.1, undefined, { x: 0.5, y: 0, z: 0 })
    const held = presses.sample(1)[0].stretch
    presses.release(id, 1)
    assert.deepEqual(presses.sample(1)[0].stretch, held)
    assert(presses.sample(1.37)[0].stretch.x < -0.01)
    assert(Math.abs(presses.sample(2.5)[0].stretch.x) < 0.0001)
    assert.equal(presses.sample(4.21)[0], null)
})

test('stretch preserves momentum on release and follows consistently across frame rates', () => {
    const sampleAt = fps => {
        const presses = createSculpturePresses()
        const point = { x: 0, y: 0, z: 1 }
        const id = presses.begin(point, 0)
        presses.move(id, point, 0, undefined, { x: 0.3, y: -0.2, z: 0.1 })
        for (let frame = 1; frame <= fps; frame++) presses.sample(frame / fps)
        return presses.sample(1)[0].stretch
    }
    const baseline = sampleAt(30)
    for (const fps of [60, 144]) {
        const actual = sampleAt(fps)
        for (const axis of ['x', 'y', 'z']) assert(Math.abs(actual[axis] - baseline[axis]) < 1e-6)
    }
    const presses = createSculpturePresses()
    const point = { x: 0, y: 0, z: 1 }
    const id = presses.begin(point, 0)
    presses.move(id, point, 0, undefined, { x: 0.4, y: 0, z: 0 })
    const before = presses.sample(0.03 - 1e-5)[0].stretch.x
    const at = presses.sample(0.03)[0].stretch.x
    presses.release(id, 0.03)
    const after = presses.sample(0.03 + 1e-5)[0].stretch.x
    assert(Math.abs((after - at) / 1e-5 - (at - before) / 1e-5) < 0.01)
})

function speedGesture(duration, pause = 0) {
    const presses = createSculpturePresses(() => 0.5)
    const point = { x: 0, y: 0, z: 1 }
    const id = presses.begin(point, 0)
    const steps = Math.round(duration * 30)
    for (let step = 1; step <= steps; step++) {
        presses.move(id, point, step / 30, undefined, { x: 0.8 * step / steps, y: 0, z: 0 }, 0.8 / duration)
    }
    for (let step = 1; step <= Math.round(pause * 30); step++) {
        presses.move(id, point, duration + step / 30, undefined, { x: 0.8, y: 0, z: 0 }, 0)
    }
    const releaseTime = duration + pause
    const held = presses.sample(releaseTime)[0].stretch.x
    presses.release(id, releaseTime)
    assert.equal(presses.sample(releaseTime)[0].stretch.x, held, 'release does not jump')
    const recoil = Array.from({ length: 320 }, (_, step) => presses.sample(releaseTime + step / 100)[0].stretch.x)
    assert.equal(presses.sample(releaseTime + 3.21)[0], null)
    return { held, min: Math.min(...recoil), max: Math.max(...recoil) }
}

test('the same path stretches and rebounds more when dragged quickly', () => {
    const slow = speedGesture(2)
    const fast = speedGesture(0.2)
    assert(slow.held < 0.19, 'slow motion keeps the gentle baseline')
    assert(fast.held > slow.held * 1.15, 'fast motion is visibly stronger before release')
    assert(Math.abs(fast.min) > Math.abs(slow.min) * 1.5, 'fast motion has a stronger reverse rebound')
    assert(fast.max < 0.32 && fast.min > -0.07, 'the energetic response remains restrained')
})

test('pausing after a fast drag removes the extra energy before release', () => {
    const paused = speedGesture(0.2, 1.5)
    const slow = speedGesture(2)
    assert(Math.abs(paused.held - slow.held) < 0.006)
    assert(Math.abs(paused.min - slow.min) < 0.003)
})

test('extreme speeds stay bounded and leaving the surface clears the speed boost', () => {
    const presses = createSculpturePresses()
    const point = { x: 0, y: 0, z: 1 }
    const id = presses.begin(point, 0)
    for (let step = 1; step <= 60; step++) {
        presses.move(id, point, step / 30, undefined, { x: 100, y: 0, z: 0 }, 1e9)
        assert(presses.sample(step / 30)[0].stretch.x <= 0.280001)
    }
    presses.move(id, null, 2.1)
    presses.move(id, point, 2.2, undefined, { x: 0.8, y: 0, z: 0 }, 1e9)
    const stretch = presses.sample(3)[0].stretch.x
    assert(stretch < 0.181, 're-entry does not treat the travel outside as a fast drag')
    presses.move(id, point, 3.1, undefined, { x: 0.8, y: 0, z: 0 }, NaN)
    assert(Number.isFinite(presses.sample(3.2)[0].stretch.x))
})
