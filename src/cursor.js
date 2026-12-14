// Keep positioning, hover transitions and text rotation on separate elements.
export function initCursor() {
    const root = document.querySelector('.cursor')
    const text = root.querySelector('textPath')
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)')
    let activeTarget = null
    let position = null

    function setTarget(target) {
        if (target === activeTarget) return
        activeTarget = target
        root.classList.toggle('is-hovering', Boolean(target))
        if (target) {
            const label = target.dataset.cursorText.trim()
            const repeat = Math.max(1, Math.min(6, Number(target.dataset.cursorTextRepeat) || 3))
            text.textContent = `${label} `.repeat(repeat)
        }
    }

    function targetAt(element) {
        return element instanceof Element ? element.closest('[data-cursor-text]') : null
    }

    function hide() {
        position = null
        root.classList.remove('is-visible')
        document.documentElement.classList.remove('custom-cursor-active')
        setTarget(null)
    }

    document.addEventListener('pointermove', (event) => {
        if (!finePointer.matches || event.pointerType === 'touch') {
            hide()
            return
        }
        position = { x: event.clientX, y: event.clientY }
        // Fixed elements must use viewport coordinates, including when scrolled.
        root.style.transform = `translate3d(${position.x}px, ${position.y}px, 0)`
        root.classList.add('is-visible')
        document.documentElement.classList.add('custom-cursor-active')
        setTarget(targetAt(event.target))
    }, { passive: true })

    document.addEventListener('pointerover', (event) => {
        if (position) setTarget(targetAt(event.target))
    })
    document.addEventListener('pointerout', (event) => {
        if (!event.relatedTarget) hide()
        else if (position) setTarget(targetAt(event.relatedTarget))
    })
    document.addEventListener('pointerdown', (event) => {
        if (event.pointerType === 'touch') hide()
    }, { passive: true })
    document.addEventListener('scroll', () => {
        if (position) setTarget(targetAt(document.elementFromPoint(position.x, position.y)))
    }, { passive: true, capture: true })
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) hide()
    })
    document.addEventListener('pointercancel', hide)
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Tab') hide()
    })
    window.addEventListener('blur', hide)
    window.addEventListener('resize', hide)
    finePointer.addEventListener('change', hide)
}
