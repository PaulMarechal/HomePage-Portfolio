import test from 'node:test'
import assert from 'node:assert/strict'
import { createSculptureReaction, REACTION_STRENGTH } from '../src/sculpture-reaction.mjs'

test('a pulse starts smoothly, bounces and returns exactly to rest', () => {
    const reaction = createSculptureReaction()
    assert.deepEqual(reaction.sample(0), { amount: 0, bounce: 0 })
    reaction.trigger(1, 10)
    assert.deepEqual(reaction.sample(10), { amount: 0, bounce: 0 })
    assert(reaction.sample(10.12).bounce > 0)
    assert(reaction.sample(10.4).bounce < 0)
    assert(reaction.sample(10.2).amount > reaction.sample(12).amount)
    assert.deepEqual(reaction.sample(13.21), { amount: 0, bounce: 0 })
})

test('clicks are stronger than hover, and a new pulse does not snap an existing one', () => {
    const hover = createSculptureReaction()
    const click = createSculptureReaction()
    hover.trigger(REACTION_STRENGTH.hover, 0)
    click.trigger(REACTION_STRENGTH.click, 0)
    assert(click.sample(0.2).amount > hover.sample(0.2).amount)
    const before = hover.sample(0.2)
    hover.trigger(REACTION_STRENGTH.click, 0.2)
    assert.deepEqual(hover.sample(0.2), before)
    assert(hover.sample(0.3).amount > before.amount)
})

test('rapid repeated input remains bounded and settles after the last input', () => {
    const reaction = createSculptureReaction()
    for (let i = 0; i < 100; i++) {
        const time = i / 100
        reaction.trigger(REACTION_STRENGTH.click, time)
        const { amount, bounce } = reaction.sample(time)
        assert(amount >= 0 && amount <= 1)
        assert(bounce >= -1 && bounce <= 1)
    }
    assert.deepEqual(reaction.sample(4.3), { amount: 0, bounce: 0 })
    reaction.trigger(1, 5)
    assert(reaction.sample(5.2).amount > 0)
    reaction.reset()
    assert.deepEqual(reaction.sample(5.2), { amount: 0, bounce: 0 })
})

test('the stronger click has a more visible bounce and color pulse while hover stays subtle', () => {
    const previousClick = createSculptureReaction()
    const click = createSculptureReaction()
    const hover = createSculptureReaction()
    previousClick.trigger(1, 0)
    click.trigger(REACTION_STRENGTH.click, 0)
    hover.trigger(REACTION_STRENGTH.hover, 0)
    assert(click.sample(0.12).bounce > previousClick.sample(0.12).bounce * 1.5)
    assert(click.sample(0.2).amount > previousClick.sample(0.2).amount * 1.25)
    assert(hover.sample(0.2).amount < 0.45)
    assert(hover.sample(0.12).bounce < 0.35)
    assert.deepEqual(click.sample(3.21), { amount: 0, bounce: 0 })
})
