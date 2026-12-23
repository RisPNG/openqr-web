import test from "node:test"
import assert from "node:assert/strict"
import {getEventListeners} from "node:events"
import {readFile} from "node:fs/promises"

const loadHook = async name => {
  const source = await readFile(new URL(`../js/${name}.js`, import.meta.url), "utf8")
  return (await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`)).default
}

class Element extends EventTarget {
  constructor() {
    super()
    this.attributes = new Map()
    this.dataset = {}
    this.style = {}
    this.textContent = ""
    this.isConnected = true
    this.offsetWidth = 80
    this.offsetHeight = 24
    this.clientWidth = 80
    this.clientHeight = 24
    this.scrollWidth = 80
    this.scrollHeight = 24
    this.tagName = "DIV"
    this.type = ""
    this.value = ""
    this.disabled = false
    this.readOnly = false
    this.parentElement = null
    this.children = []
    this.computedStyle = {overflowX: "visible", overflowY: "visible", webkitLineClamp: "none", textTransform: "none"}
  }
  setAttribute(name, value) { this.attributes.set(name, String(value)) }
  getAttribute(name) { return this.attributes.get(name) ?? null }
  removeAttribute(name) { this.attributes.delete(name) }
  toggleAttribute(name, force = this.getAttribute(name) === null) {
    if (force) this.setAttribute(name, "")
    else this.removeAttribute(name)
    return force
  }
  get innerText() { return this.renderedText ?? this.textContent }
  closest(selector) {
    for (let el = this; el; el = el.parentElement) {
      if (selector === "[data-core-input]") {
        if (el.getAttribute("data-core-input") !== null) return el
        continue
      }
      if (el.dataset.tooltip !== undefined || el.getAttribute("title") !== null) return el
    }
    return null
  }
  matches(selector) {
    const input = this.tagName === "INPUT"
    if (selector === ":disabled") {
      if (!["BUTTON", "INPUT", "SELECT", "TEXTAREA", "FIELDSET"].includes(this.tagName)) return false
      if (this.disabled) return true
      for (let ancestor = this.parentElement; ancestor; ancestor = ancestor.parentElement) {
        if (ancestor.tagName !== "FIELDSET" || !ancestor.disabled) continue
        const legend = ancestor.children.find(child => child.tagName === "LEGEND")
        if (!legend?.contains(this)) return true
      }
      return false
    }
    if (selector === "input, textarea") return input || this.tagName === "TEXTAREA"
    if (selector === "input[type=password], input[type=file]") return input && ["password", "file"].includes(this.type)
    return false
  }
  querySelectorAll() { return this.children.flatMap(child => [child, ...child.querySelectorAll()]) }
  contains(node) {
    for (let el = node; el; el = el.parentElement) if (el === this) return true
    return false
  }
  getBoundingClientRect() { return {left: 20, top: 16, bottom: 40, right: 100, width: 80, height: 24} }
  remove() { this.isConnected = false }
  focus() { this.focused = true }
}

function wrapCoreInput(control, type) {
  const root = new Element()
  root.setAttribute("data-core-input", "")
  root.dataset.inputType = type
  root.dataset.inputClearable = "true"
  root.children = [control]
  control.parentElement = root
  return root
}

const event = (name, values = {}) => Object.assign(new Event(name, {cancelable: true}), values)

// The browser globals are deterministic so patching and elapsed-time behavior can be exercised without a running Phoenix server.
test("password visibility survives patches and cleans up replaced controls", async () => {
  const hook = await loadHook("password_visibility")
  let input = new Element()
  input.tagName = "INPUT"
  let button = new Element()
  button.tagName = "BUTTON"
  const show = new Element()
  const hide = new Element()
  const context = {...hook, el: {querySelector: selector => ({input, "[data-password-toggle]": button, "[data-password-show-icon]": show, "[data-password-hide-icon]": hide})[selector]}}

  context.mounted()
  button.dispatchEvent(event("click"))
  assert.equal(input.type, "text")
  assert.equal(button.getAttribute("aria-pressed"), "true")
  assert.equal(input.focused, true)

  const oldButton = button
  input = new Element()
  input.tagName = "INPUT"
  button = new Element()
  button.tagName = "BUTTON"
  context.updated()
  assert.equal(input.type, "text")
  oldButton.dispatchEvent(event("click"))
  assert.equal(input.type, "text")

  button.dispatchEvent(event("click"))
  assert.equal(input.type, "password")
  input.disabled = true
  button.disabled = true
  context.updated()
  assert.equal(button.disabled, true)
  button.dispatchEvent(event("click"))
  assert.equal(input.type, "password")
  assert.equal(button.getAttribute("aria-pressed"), "false")
  input.disabled = false
  button.disabled = false
  context.updated()
  assert.equal(button.disabled, false)
  button.dispatchEvent(event("click"))
  assert.equal(input.type, "text")
  context.destroyed()
  button.dispatchEvent(event("click"))
  assert.equal(input.type, "text")
})

test("password visibility respects inherited disabled state and the first legend exception", async () => {
  const hook = await loadHook("password_visibility")
  const input = new Element()
  input.tagName = "INPUT"
  const button = new Element()
  button.tagName = "BUTTON"
  const wrapper = new Element()
  input.parentElement = wrapper
  button.parentElement = wrapper
  wrapper.children = [input, button]
  wrapper.querySelector = selector => ({input, "[data-password-toggle]": button})[selector] ?? null
  const fieldset = new Element()
  fieldset.tagName = "FIELDSET"
  fieldset.disabled = true
  const firstLegend = new Element()
  firstLegend.tagName = "LEGEND"
  firstLegend.parentElement = fieldset
  const secondLegend = new Element()
  secondLegend.tagName = "LEGEND"
  secondLegend.parentElement = fieldset
  fieldset.children = [firstLegend, wrapper, secondLegend]
  wrapper.parentElement = fieldset
  const context = {...hook, el: wrapper}
  context.mounted()

  try {
    assert.equal(input.disabled, false)
    assert.equal(button.disabled, false)
    button.dispatchEvent(event("click"))
    assert.equal(input.type, "password")
    assert.equal(input.focused, undefined)

    fieldset.disabled = false
    button.dispatchEvent(event("click"))
    assert.equal(input.type, "text")
    assert.equal(input.focused, true)

    fieldset.disabled = true
    button.dispatchEvent(event("click"))
    assert.equal(input.type, "text")

    fieldset.children = [firstLegend, secondLegend]
    wrapper.parentElement = firstLegend
    firstLegend.children = [wrapper]
    button.dispatchEvent(event("click"))
    assert.equal(input.type, "password")

    firstLegend.children = []
    wrapper.parentElement = secondLegend
    secondLegend.children = [wrapper]
    button.dispatchEvent(event("click"))
    assert.equal(input.type, "password")
  } finally {
    context.destroyed()
  }
})

test("timers share a one-second interval, resume immediately, and clean up after patches", async () => {
  const originalNow = Date.now
  const originalInterval = globalThis.setInterval
  const originalClear = globalThis.clearInterval
  const originalDocument = globalThis.document
  let now = Date.parse("2026-10-09T00:00:00Z")
  const intervals = new Map()
  const document = new EventTarget()
  document.hidden = false
  let sequence = 0
  Date.now = () => now
  globalThis.setInterval = (callback, delay) => { intervals.set(++sequence, {callback, delay}); return sequence }
  globalThis.clearInterval = id => intervals.delete(id)
  globalThis.document = document

  try {
    const hook = await loadHook("live_timer")
    const elapsed = new Element()
    elapsed.dataset.target = "2026-10-09T00:00:00Z"
    const countdown = new Element()
    countdown.dataset.target = "2026-10-09T00:01:00Z"
    countdown.dataset.mode = "countdown"
    const first = {...hook, el: elapsed}
    const second = {...hook, el: countdown}
    first.mounted()
    second.mounted()
    assert.equal(intervals.size, 1)
    assert.equal(getEventListeners(document, "visibilitychange").length, 1)
    assert.equal(elapsed.textContent, "0:00")
    assert.equal(countdown.textContent, "in 1:00")

    const [{callback, delay}] = intervals.values()
    assert.equal(delay, 1000)
    now += 2000
    callback()
    assert.equal(elapsed.textContent, "0:02")
    assert.equal(countdown.textContent, "in 0:58")

    document.hidden = true
    now += 123_000
    callback()
    assert.equal(elapsed.textContent, "0:02")
    assert.equal(countdown.textContent, "in 0:58")
    document.hidden = false
    document.dispatchEvent(event("visibilitychange"))
    assert.equal(elapsed.textContent, "2:05")
    assert.equal(countdown.textContent, "+1:05")
    countdown.dataset.mode = "elapsed"
    second.updated()
    assert.equal(countdown.textContent, "1:05")
    first.destroyed()
    assert.equal(intervals.size, 1)
    second.destroyed()
    assert.equal(intervals.size, 0)
    assert.equal(getEventListeners(document, "visibilitychange").length, 0)

    first.mounted()
    elapsed.isConnected = false
    const [detachedTick] = intervals.values()
    detachedTick.callback()
    assert.equal(intervals.size, 0)
    assert.equal(getEventListeners(document, "visibilitychange").length, 0)
  } finally {
    Date.now = originalNow
    globalThis.setInterval = originalInterval
    globalThis.clearInterval = originalClear
    globalThis.document = originalDocument
  }
})

test("delegated tooltip describes focused controls across patches and restores native titles", async () => {
  const originalDocument = globalThis.document
  const originalWindow = globalThis.window
  const originalObserver = globalThis.MutationObserver
  const originalResizeObserver = globalThis.ResizeObserver
  const document = new EventTarget()
  const window = new EventTarget()
  const tip = new Element()
  document.createElement = () => tip
  document.body = {appendChild() {}}
  window.innerWidth = 500
  window.innerHeight = 500
  let observerCallback
  let disconnected = false
  globalThis.document = document
  globalThis.window = window
  globalThis.MutationObserver = class {
    constructor(callback) { observerCallback = callback }
    observe() {}
    disconnect() { disconnected = true }
  }
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
  }

  try {
    const initialize = await loadHook("tooltip")
    const dispose = initialize()
    const control = new Element()
    control.dataset.tooltip = "Save changes"
    control.setAttribute("aria-describedby", "validation-help")
    const focus = event("focusin")
    Object.defineProperty(focus, "target", {value: control})
    document.dispatchEvent(focus)
    assert.equal(tip.hidden, false)
    assert.equal(tip.getAttribute("role"), "tooltip")
    assert.equal(control.getAttribute("aria-describedby"), "validation-help openqr-tooltip")
    control.dataset.tooltip = "Updated description"
    observerCallback([])
    assert.equal(tip.textContent, "Updated description")
    control.dataset.tooltip = ""
    observerCallback([])
    assert.equal(tip.hidden, true)
    control.dataset.tooltip = "Save changes"
    document.dispatchEvent(event("focusout"))
    document.dispatchEvent(focus)
    document.dispatchEvent(event("keydown", {key: "Escape"}))
    assert.equal(tip.hidden, true)
    assert.equal(control.getAttribute("aria-describedby"), "validation-help")

    document.dispatchEvent(event("focusout"))
    document.dispatchEvent(focus)
    control.isConnected = false
    observerCallback([])
    assert.equal(tip.hidden, true)

    const wrapper = new Element()
    wrapper.dataset.tooltip = "Use your work email"
    const input = new Element()
    input.closest = () => wrapper
    input.setAttribute("aria-describedby", "email-help")
    const fieldFocus = event("focusin")
    Object.defineProperty(fieldFocus, "target", {value: input})
    document.dispatchEvent(fieldFocus)
    assert.equal(wrapper.getAttribute("aria-describedby"), null)
    assert.equal(input.getAttribute("aria-describedby"), "email-help openqr-tooltip")

    input.setAttribute("aria-describedby", "updated-email-help")
    wrapper.dataset.tooltip = "Updated email description"
    observerCallback([])
    assert.equal(input.getAttribute("aria-describedby"), "updated-email-help openqr-tooltip")
    assert.equal(tip.textContent, "Updated email description")
    input.removeAttribute("aria-describedby")
    observerCallback([])
    assert.equal(input.getAttribute("aria-describedby"), "openqr-tooltip")
    document.dispatchEvent(event("keydown", {key: "Escape"}))
    input.isConnected = false
    observerCallback([])

    const native = new Element()
    native.setAttribute("title", "Open details")
    native.setAttribute("aria-describedby", "native-help")
    const nativeFocus = event("focusin")
    Object.defineProperty(nativeFocus, "target", {value: native})
    document.dispatchEvent(nativeFocus)
    assert.equal(tip.textContent, "Open details")
    assert.equal(native.getAttribute("title"), null)
    assert.equal(native.getAttribute("aria-label"), "Open details")
    native.setAttribute("title", "Close details")
    native.removeAttribute("aria-describedby")
    observerCallback([])
    assert.equal(tip.textContent, "Close details")
    assert.equal(native.getAttribute("title"), null)
    assert.equal(native.getAttribute("aria-label"), "Close details")
    assert.equal(native.getAttribute("aria-describedby"), "openqr-tooltip")

    dispose()
    assert.equal(disconnected, true)
    assert.equal(tip.isConnected, false)
    assert.equal(native.getAttribute("title"), "Close details")
    assert.equal(native.getAttribute("aria-label"), null)
    assert.equal(native.getAttribute("aria-describedby"), null)
    assert.equal(native.dataset.tooltip, undefined)
    document.dispatchEvent(focus)
    assert.equal(tip.hidden, true)
  } finally {
    globalThis.document = originalDocument
    globalThis.window = originalWindow
    globalThis.MutationObserver = originalObserver
    globalThis.ResizeObserver = originalResizeObserver
  }
})

test("clipped text tooltips follow rendered text, input values, patches, and element resizing", async () => {
  const originals = {
    document: globalThis.document,
    window: globalThis.window,
    MutationObserver: globalThis.MutationObserver,
    ResizeObserver: globalThis.ResizeObserver,
    getComputedStyle: globalThis.getComputedStyle,
  }
  const document = new EventTarget()
  const window = new EventTarget()
  const tip = new Element()
  document.createElement = () => tip
  document.body = new Element()
  document.body.appendChild = () => {}
  window.innerWidth = 500
  window.innerHeight = 500
  let mutationCallback
  let resizeCallback
  const observed = new Set()
  let resizeDisconnected = false
  globalThis.document = document
  globalThis.window = window
  globalThis.getComputedStyle = el => el.computedStyle
  globalThis.MutationObserver = class {
    constructor(callback) { mutationCallback = callback }
    observe() {}
    disconnect() {}
  }
  globalThis.ResizeObserver = class {
    constructor(callback) { resizeCallback = callback }
    observe(el) { observed.add(el) }
    disconnect() { observed.clear(); resizeDisconnected = true }
  }
  const dispatch = (name, target, values = {}) => {
    const next = event(name, values)
    Object.defineProperty(next, "target", {value: target})
    document.dispatchEvent(next)
  }

  try {
    const initialize = await loadHook("tooltip")
    const dispose = initialize()
    const navigation = new Element()
    navigation.textContent = "admin@openqr.dev"
    navigation.renderedText = "ADMIN@OPENQR.DEV"
    navigation.computedStyle.overflowX = "hidden"
    navigation.scrollWidth = 240
    navigation.setAttribute("aria-describedby", "account-help")
    dispatch("mousemove", navigation, {clientX: 30, clientY: 50})
    assert.equal(tip.hidden, false)
    assert.equal(tip.textContent, "ADMIN@OPENQR.DEV")
    assert.equal(navigation.getAttribute("aria-describedby"), "account-help openqr-tooltip")
    assert.equal(navigation.dataset.tooltip, undefined)
    assert.equal(navigation.getAttribute("title"), null)
    assert.equal(observed.has(navigation), true)

    navigation.clientWidth = 300
    resizeCallback()
    assert.equal(tip.hidden, true)
    assert.equal(navigation.getAttribute("aria-describedby"), "account-help")
    navigation.clientWidth = 80
    resizeCallback()
    assert.equal(tip.hidden, false)
    navigation.renderedText = "OTHER@OPENQR.DEV"
    mutationCallback([{target: navigation}])
    assert.equal(tip.textContent, "OTHER@OPENQR.DEV")
    navigation.computedStyle.overflowX = "visible"
    mutationCallback([{target: navigation}])
    assert.equal(tip.hidden, true)
    navigation.computedStyle.overflowX = "clip"
    mutationCallback([{target: navigation}])
    assert.equal(tip.hidden, false)
    document.dispatchEvent(event("keydown", {key: "Escape"}))
    resizeCallback()
    mutationCallback([{target: navigation}])
    assert.equal(tip.hidden, true)
    assert.equal(navigation.getAttribute("aria-describedby"), "account-help")
    document.dispatchEvent(event("mouseleave"))
    dispatch("mousemove", navigation, {clientX: 30, clientY: 50})
    assert.equal(tip.hidden, false)

    const button = new Element()
    const label = new Element()
    label.parentElement = button
    button.children = [label]
    label.textContent = "A long action label"
    label.computedStyle.overflowX = "hidden"
    label.scrollWidth = 200
    dispatch("focusin", button)
    assert.equal(tip.textContent, label.textContent)
    assert.equal(button.getAttribute("aria-describedby"), "openqr-tooltip")
    assert.equal(label.getAttribute("aria-describedby"), null)
    assert.equal(observed.has(label), true)
    document.dispatchEvent(event("focusout"))

    const input = new Element()
    input.tagName = "INPUT"
    input.type = "text"
    input.value = "long field value"
    input.computedStyle.overflowX = "hidden"
    input.computedStyle.textTransform = "uppercase"
    input.scrollWidth = 240
    dispatch("focusin", input)
    assert.equal(tip.textContent, "LONG FIELD VALUE")
    input.value = "patched value"
    dispatch("input", input)
    assert.equal(tip.textContent, "PATCHED VALUE")
    input.value = "changed value"
    dispatch("change", input)
    assert.equal(tip.textContent, "CHANGED VALUE")
    input.scrollWidth = input.clientWidth
    window.dispatchEvent(event("resize"))
    assert.equal(tip.hidden, true)
    input.scrollWidth = 240
    resizeCallback()
    assert.equal(tip.hidden, false)
    input.isConnected = false
    mutationCallback([{target: document.body}])
    assert.equal(tip.hidden, true)
    assert.equal(input.getAttribute("aria-describedby"), null)

    dispose()
    assert.equal(resizeDisconnected, true)
    assert.equal(observed.size, 0)
    dispatch("mousemove", navigation, {clientX: 30, clientY: 50})
    assert.equal(tip.hidden, true)
  } finally {
    Object.assign(globalThis, originals)
  }
})

test("automatic tooltips require actual clipping and preserve explicit descriptions", async () => {
  const originals = {
    document: globalThis.document,
    window: globalThis.window,
    MutationObserver: globalThis.MutationObserver,
    ResizeObserver: globalThis.ResizeObserver,
    getComputedStyle: globalThis.getComputedStyle,
  }
  const document = new EventTarget()
  const window = new EventTarget()
  const tip = new Element()
  document.createElement = () => tip
  document.body = new Element()
  document.body.appendChild = () => {}
  window.innerWidth = 500
  window.innerHeight = 500
  let mutationCallback
  globalThis.document = document
  globalThis.window = window
  globalThis.getComputedStyle = el => el.computedStyle
  globalThis.MutationObserver = class {
    constructor(callback) { mutationCallback = callback }
    observe() {}
    disconnect() {}
  }
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
  }
  const hover = (target, clientX = 30, clientY = 50) => {
    const move = event("mousemove", {clientX, clientY})
    Object.defineProperty(move, "target", {value: target})
    document.dispatchEvent(move)
  }

  try {
    const initialize = await loadHook("tooltip")
    const dispose = initialize()
    const fitting = new Element()
    fitting.textContent = "Fits"
    fitting.computedStyle.overflowX = "hidden"
    hover(fitting)
    assert.equal(tip.hidden, true)
    fitting.scrollWidth = 240
    fitting.computedStyle.overflowX = "visible"
    hover(fitting)
    assert.equal(tip.hidden, true)
    fitting.computedStyle.overflowX = "hidden"
    fitting.computedStyle.overflowY = "auto"
    hover(fitting)
    assert.equal(tip.hidden, true)

    for (const type of ["password", "file"]) {
      const input = new Element()
      input.tagName = "INPUT"
      input.type = type
      input.value = "private field value"
      input.computedStyle.overflowX = "hidden"
      input.scrollWidth = 240
      hover(input)
      assert.equal(tip.hidden, true)
    }

    const clamped = new Element()
    clamped.textContent = "A longer paragraph extending past the last visible line."
    clamped.computedStyle.webkitLineClamp = "2"
    clamped.scrollHeight = 96
    hover(clamped)
    assert.equal(tip.textContent, clamped.textContent)
    assert.equal(tip.hidden, false)
    clamped.scrollHeight = clamped.clientHeight
    mutationCallback([{target: clamped}])
    assert.equal(tip.hidden, true)
    clamped.scrollHeight = 96
    clamped.dataset.tooltip = "A separate help description"
    hover(clamped)
    assert.equal(tip.textContent, "A separate help description")
    clamped.scrollHeight = clamped.clientHeight
    mutationCallback([{target: clamped}])
    assert.equal(tip.textContent, "A separate help description")
    assert.equal(tip.hidden, false)
    clamped.dataset.tooltip = ""
    mutationCallback([{target: clamped}])
    assert.equal(tip.hidden, true)

    const describedButton = new Element()
    const icon = new Element()
    icon.parentElement = describedButton
    describedButton.dataset.tooltip = "Open details"
    hover(icon)
    assert.equal(tip.textContent, "Open details")
    assert.equal(describedButton.getAttribute("aria-describedby"), "openqr-tooltip")
    assert.equal(icon.getAttribute("aria-describedby"), null)
    assert.equal(tip.style.left, "44px")
    assert.equal(tip.style.top, "64px")
    assert.equal(tip.style.transformOrigin, "left top")

    hover(icon, 470, 488)
    assert.equal(tip.style.left, "420px")
    assert.equal(tip.style.top, "450px")
    assert.equal(tip.style.transformOrigin, "right bottom")
    assert.equal(describedButton.getAttribute("aria-describedby"), "openqr-tooltip")

    hover(tip)
    assert.equal(tip.hidden, true)
    dispose()
  } finally {
    Object.assign(globalThis, originals)
  }
})

test("entry removal shrinks before moving survivors and applies later patches in order", async () => {
  const originals = {document: globalThis.document, window: globalThis.window, getComputedStyle: globalThis.getComputedStyle}
  const window = new EventTarget()
  window.matchMedia = () => ({matches: false})
  const slides = []
  const heights = []
  let animation = Promise.withResolvers()
  let origin = {left: 40, top: 100, height: 425}
  const panel = (name, index, top, height, left = 0) => {
    const classes = new Set()
    const bounds = {left: origin.left + left, top: origin.top + top, width: 400, height}
    return {
      dataset: {entryIndex: String(index)},
      classes,
      classList: {
        add: (...tokens) => tokens.forEach(token => classes.add(token)),
        remove: (...tokens) => tokens.forEach(token => classes.delete(token)),
      },
      getAnimations: () => [{finished: animation.promise}],
      getClientRects: () => [bounds],
      getBoundingClientRect: () => bounds,
      animate(keyframes) {
        slides.push({name, keyframes})
        return {finished: Promise.resolve()}
      },
    }
  }
  let panels = [panel("A", 0, 0, 80), panel("B", 1, 100, 100), panel("C", 2, 220, 130), panel("D", 3, 370, 55)]
  const form = {inert: false}
  const group = {
    closest(selector) {
      assert.equal(selector, "form")
      return form
    },
    querySelectorAll: () => panels,
    getBoundingClientRect: () => origin,
    animate(keyframes) {
      heights.push(keyframes.map(frame => parseFloat(frame.minHeight)))
      return {finished: Promise.resolve()}
    },
  }
  globalThis.window = window
  globalThis.getComputedStyle = () => ({getPropertyValue: property => ({"--motion-duration": "220ms", "--motion-ease": "ease-in-out"})[property]})
  globalThis.document = {
    documentElement: {},
    getElementById(id) {
      assert.equal(id, "form_addresses")
      return group
    },
  }

  try {
    const initialize = await loadHook("view_motion")
    const applyPatch = initialize()
    const patches = []
    const removeAddress = () => window.dispatchEvent(event("phx:resize-entry", {
      detail: {id: "form_addresses", index: 1, type: "shrink"},
    }))

    const firstRemoved = panels[1]
    removeAddress()
    applyPatch(() => {
      patches.push("first removal")
      origin = {left: 60, top: 80, height: 305}
      panels = [panel("A", 0, 0, 80), panel("C", 1, 100, 130), panel("D", 2, 250, 55)]
    })
    assert.equal(form.inert, true)
    assert.ok(firstRemoved.classes.has("motion-shrink"))
    assert.deepEqual(patches, [])
    assert.deepEqual(slides, [])
    assert.deepEqual(heights, [])

    animation.resolve()
    await new Promise(setImmediate)
    assert.equal(form.inert, false)
    assert.equal(firstRemoved.classes.size, 0)
    assert.deepEqual(patches, ["first removal"])
    assert.deepEqual(heights, [[425, 305]])
    const translate = frame => frame.translate.split(/\s+/).map(parseFloat)
    assert.deepEqual(slides.map(({name, keyframes}) => ({name, moves: keyframes.map(translate)})), [
      {name: "C", moves: [[0, 120], [0, 0]]},
      {name: "D", moves: [[0, 120], [0, 0]]},
    ])

    animation = Promise.withResolvers()
    const secondRemoved = panels[1]
    removeAddress()
    applyPatch(() => {
      patches.push("second removal")
      origin = {...origin, height: 155}
      panels = [panel("A", 0, 0, 80), panel("D", 1, 100, 55)]
    })
    applyPatch(() => patches.push("later patch"))
    animation.resolve()
    await new Promise(setImmediate)
    assert.equal(form.inert, false)
    assert.equal(secondRemoved.classes.size, 0)
    assert.deepEqual(patches, ["first removal", "second removal", "later patch"])
    assert.equal(slides.length, 2)
    assert.deepEqual(heights, [[425, 305]])

    animation = Promise.withResolvers()
    origin = {...origin, height: 290}
    panels = [panel("A", 0, 0, 100), panel("B", 1, 0, 150, 400), panel("C", 2, 170, 100), panel("D", 3, 170, 120, 400)]
    removeAddress()
    applyPatch(() => {
      origin = {...origin, height: 240}
      panels = [panel("A", 0, 0, 100), panel("C", 1, 0, 100, 400), panel("D", 2, 120, 120)]
    })
    animation.resolve()
    await new Promise(setImmediate)
    assert.equal(heights.length, 2)
    assert.equal(heights[1][0], 290)
    assert.equal(heights[1].at(-1), 240)
    assert.deepEqual(slides.slice(2).map(({name, keyframes}) => ({
      name,
      from: translate(keyframes[0]),
      to: translate(keyframes.at(-1)),
    })), [
      {name: "C", from: [-400, 170], to: [0, 0]},
      {name: "D", from: [400, 50], to: [0, 0]},
    ])
    for (const {keyframes} of slides.slice(2)) {
      assert.equal(keyframes[0].opacity, 1)
      assert(keyframes.slice(1, -1).some(frame => frame.opacity === 0))
      assert.equal(keyframes.at(-1).opacity, 1)
    }
  } finally {
    Object.assign(globalThis, originals)
  }
})

function calendarBrowser() {
  const saved = {window: globalThis.window, getComputedStyle: globalThis.getComputedStyle}
  globalThis.window = Object.assign(new EventTarget(), {innerHeight: 800})
  globalThis.getComputedStyle = element => ({...element.computedStyle, marginTop: "4px", marginBottom: "4px"})
  return () => {
    for (const [name, value] of Object.entries(saved)) {
      if (value === undefined) delete globalThis[name]
      else globalThis[name] = value
    }
  }
}

test("ISO week input preserves year identity through boundaries and calendar navigation", async () => {
  const restoreBrowser = calendarBrowser()
  const originalElement = globalThis.HTMLElement
  const originalDocument = globalThis.document
  const originalObserver = globalThis.MutationObserver
  const originalDependencies = globalThis.vcalendarTestDependencies
  class CalendarElement extends Element {
    matches(selector) { return selector === ":popover-open" ? this.open : super.matches(selector) }
    hidePopover() { this.open = false }
  }
  const weeks = {name: "weeks"}
  const contexts = []
  let popover
  globalThis.HTMLElement = CalendarElement
  globalThis.document = {getElementById: () => popover}
  globalThis.MutationObserver = class {
    constructor(callback) { this.callback = callback }
    observe() {}
    disconnect() { this.disconnected = true }
  }
  globalThis.vcalendarTestDependencies = {
    time: {name: "time"},
    weeks,
    Calendar: class {
      constructor(main, options) {
        this.options = options
        main.dataset.vc = "calendar"
        main.classList = {add() {}}
        main.querySelectorAll = () => main.weekButtons
        this.context = {mainElement: main}
      }
      init() { this.options.onInit(this) }
      destroy() { this.destroyed = true }
    },
  }

  try {
    const source = (await readFile(new URL("../js/vcalendar.js", import.meta.url), "utf8"))
      .replace('"./popover_placement.js"', JSON.stringify(new URL("../js/popover_placement.js", import.meta.url).href))
      .replace('await import("vanilla-calendar-pro")',
        "await globalThis.vcalendarTestDependencies")
    const hook = (await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`)).default
    const scenarios = [
      {value: "2020-W01", displayYear: 2019, displayMonth: 11, year: 2020, week: 1, neighborYear: 2019, neighborWeek: 52},
      {value: "2021-W01", displayYear: 2021, displayMonth: 0, year: 2021, week: 1, neighborYear: 2020, neighborWeek: 53},
      {value: "2020-W53", displayYear: 2020, displayMonth: 11, year: 2020, week: 53, neighborYear: 2021, neighborWeek: 1},
      {value: "2026-W01", displayYear: 2025, displayMonth: 11, year: 2026, week: 1, neighborYear: 2025, neighborWeek: 52},
      {value: "2021-W05", displayYear: 2021, displayMonth: 1, year: 2021, week: 5, neighborYear: 2021, neighborWeek: 4},
    ]

    for (const scenario of scenarios) {
      const input = new CalendarElement()
      input.tagName = "INPUT"
      input.dataset.vcMode = "week"
      input.value = scenario.value
      const root = wrapCoreInput(input, "week")
      const selected = new CalendarElement()
      selected.dataset.vcWeekYear = String(scenario.year)
      selected.dataset.vcWeekNumber = String(scenario.week)
      selected.textContent = "Localized week label"
      const neighbor = new CalendarElement()
      neighbor.dataset.vcWeekYear = String(scenario.neighborYear)
      neighbor.dataset.vcWeekNumber = String(scenario.neighborWeek)
      popover = new CalendarElement()
      popover.dataset.vcTheme = "openqr"
      popover.setAttribute("aria-label", "Week")
      popover.weekButtons = [neighbor, selected]
      const context = {...hook, el: input}
      contexts.push(context)
      await context.mounted()
      const calendar = context.calendar
      assert.equal(calendar.options.inputMode, false)
      assert.equal(calendar.options.selectedTheme, "openqr")
      assert.equal(calendar.options.labels.application, "Week")
      assert.equal(calendar.context.mainElement, popover)
      assert.deepEqual(calendar.options.extensions, [weeks])
      assert.equal(calendar.options.selectedYear, scenario.displayYear, scenario.value)
      assert.equal(calendar.options.selectedMonth, scenario.displayMonth, scenario.value)
      assert.equal(selected.getAttribute("data-vc-week-selected"), "", scenario.value)
      assert.equal(neighbor.getAttribute("data-vc-week-selected"), null, scenario.value)

      if (scenario.value === "2020-W01") {
        const otherYear = new CalendarElement()
        otherYear.dataset.vcWeekYear = "2021"
        otherYear.dataset.vcWeekNumber = "1"
        calendar.context.mainElement.weekButtons = [otherYear]
        calendar.options.onUpdate(calendar)
        context.weekObserver.callback()
        assert.equal(otherYear.getAttribute("data-vc-week-selected"), null)

        const changes = []
        for (const name of ["input", "change"]) input.addEventListener(name, event => changes.push(event.type))
        calendar.options.onClickWeekNumber(calendar, 1, 2021)
        assert.equal(input.value, "2021-W01")
        assert.equal(popover.open, false)
        assert.deepEqual(changes, ["input", "change"])
        assert.equal(otherYear.getAttribute("data-vc-week-selected"), "")

        calendar.context.mainElement.weekButtons = [selected]
        calendar.options.onUpdate(calendar)
        assert.equal(selected.getAttribute("data-vc-week-selected"), null)
        calendar.context.mainElement.weekButtons = [neighbor, otherYear]
        calendar.options.onClickWeekNumber(calendar, 52, 2019)
        assert.equal(input.value, "2019-W52")
        assert.equal(neighbor.getAttribute("data-vc-week-selected"), "")
        assert.equal(otherYear.getAttribute("data-vc-week-selected"), null)
      }

      context.destroyed()
      assert.equal(getEventListeners(root, "input:clear").length, 0)
      assert.equal(context.weekObserver.disconnected, true)
      assert.equal(calendar.destroyed, true)
    }
  } finally {
    for (const context of contexts) {
      if (context.calendar && !context.calendar.destroyed) context.destroyed()
    }
    globalThis.HTMLElement = originalElement
    globalThis.document = originalDocument
    globalThis.MutationObserver = originalObserver
    globalThis.vcalendarTestDependencies = originalDependencies
    restoreBrowser()
  }
})

test("calendar loading uses the latest patch and leaves removed inputs uninitialized", async () => {
  const restoreBrowser = calendarBrowser()
  const originalDocument = globalThis.document
  const originalDependencies = globalThis.vcalendarTestDependencies
  const popover = new Element()
  const contexts = []
  globalThis.document = {getElementById: () => popover}
  let resolveLibrary
  globalThis.vcalendarTestDependencies = new Promise(resolve => { resolveLibrary = resolve })
  let created = 0
  const dependencies = {
    Calendar: class {
      constructor(_element, options) { this.options = options; created++ }
      init() {}
      destroy() { this.destroyed = true }
    },
  }

  try {
    const source = (await readFile(new URL("../js/vcalendar.js", import.meta.url), "utf8"))
      .replace('"./popover_placement.js"', JSON.stringify(new URL("../js/popover_placement.js", import.meta.url).href))
      .replace('await import("vanilla-calendar-pro")', "await globalThis.vcalendarTestDependencies")
    const hook = (await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}#loading`)).default
    const input = new Element()
    input.tagName = "INPUT"
    input.dataset = {vcMode: "date", vcValue: "2026-04-23", vcToday: "2026-04-23"}
    wrapCoreInput(input, "date")
    const context = {...hook, el: input}
    contexts.push(context)
    const mounting = context.mounted()
    input.dataset.vcValue = "2026-05-24"
    input.dataset.vcToday = "2026-04-24"
    context.updated()
    assert.equal(context.calendar, undefined)
    resolveLibrary(dependencies)
    await mounting
    assert.equal(created, 1)
    assert.equal(input.value, "2026-05-24")
    assert.deepEqual(context.calendar.options.selectedDates, ["2026-05-24"])
    assert.equal(context.calendar.options.dateToday, "2026-04-24")

    globalThis.vcalendarTestDependencies = new Promise(resolve => { resolveLibrary = resolve })
    const removedInput = new Element()
    removedInput.tagName = "INPUT"
    const removedRoot = wrapCoreInput(removedInput, "date")
    const removed = {...hook, el: removedInput}
    contexts.push(removed)
    const removedMounting = removed.mounted()
    removed.destroyed()
    resolveLibrary(dependencies)
    await removedMounting
    assert.equal(created, 1)
    assert.equal(removed.calendar, undefined)
    assert.equal(getEventListeners(removedInput, "click").length, 0)
    assert.equal(getEventListeners(removedInput, "keydown").length, 0)
    assert.equal(getEventListeners(removedRoot, "input:clear").length, 0)
  } finally {
    for (const context of contexts) if (!context.disposed) context.destroyed()
    globalThis.document = originalDocument
    globalThis.vcalendarTestDependencies = originalDependencies
    restoreBrowser()
  }
})

test("calendar patches refresh native selections and preserve edits when server values are unchanged", async () => {
  const restoreBrowser = calendarBrowser()
  const originalElement = globalThis.HTMLElement
  const originalDocument = globalThis.document
  const originalObserver = globalThis.MutationObserver
  const originalDependencies = globalThis.vcalendarTestDependencies
  class CalendarElement extends Element {
    constructor() {
      super()
      this.classList = {add() {}}
      this.querySelectorAll = () => this.controls ?? []
    }
    getClientRects() { return this.visible === false ? [] : [{}] }
    focus(options) { super.focus(); this.focusOptions = options }
    matches(selector) { return selector === ":popover-open" ? this.open : super.matches(selector) }
    showPopover(options) {
      const opening = event("beforetoggle", {newState: "open"})
      this.dispatchEvent(opening)
      if (opening.defaultPrevented) return
      this.open = true
      this.source = options.source
    }
    hidePopover() {
      this.dispatchEvent(event("beforetoggle", {newState: "closed"}))
      this.open = false
    }
  }
  const originalFocus = CalendarElement.prototype.focus
  const contexts = []
  let popover = new CalendarElement()
  popover.dataset.vcMode = "datetime-local"
  popover.setAttribute("aria-label", "Appointment")
  globalThis.HTMLElement = CalendarElement
  globalThis.document = {getElementById: () => popover}
  globalThis.MutationObserver = class {
    observe() {}
    disconnect() { this.disconnected = true }
  }
  globalThis.vcalendarTestDependencies = {
    time: {name: "time"},
    weeks: {name: "weeks"},
    Calendar: class {
      constructor(main, options) {
        this.options = options
        this.updates = []
        main.dataset.vc = "calendar"
        this.context = {mainElement: main, selectedDates: options.selectedDates, selectedTime: options.selectedTime}
      }
      init() { this.options.onInit(this) }
      set(options, reset) {
        this.updates.push({options, reset})
        Object.assign(this.options, options)
        Object.assign(this.context, options)
        this.options.onUpdate(this)
      }
      destroy() { this.destroyed = true }
    },
  }

  try {
    const source = (await readFile(new URL("../js/vcalendar.js", import.meta.url), "utf8"))
      .replace('"./popover_placement.js"', JSON.stringify(new URL("../js/popover_placement.js", import.meta.url).href))
      .replace('await import("vanilla-calendar-pro")',
        "await globalThis.vcalendarTestDependencies")
    const hook = (await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}#patches`)).default
    const input = new CalendarElement()
    input.tagName = "INPUT"
    input.readOnly = true
    input.value = "2026-04-23T13:30:00"
    input.dataset = {
      vcMode: "datetime-local",
      vcValue: "2026-04-23T09:30:00",
      vcTimezone: "America/New_York",
      vcToday: "2026-04-23",
    }
    const root = wrapCoreInput(input, "datetime-local")
    let changes = 0
    input.addEventListener("change", () => changes++)
    const context = {...hook, el: input}
    contexts.push(context)
    await context.mounted()
    const calendar = context.calendar
    assert.equal(CalendarElement.prototype.focus, originalFocus)
    assert.equal(calendar.options.labels.application, "Appointment")
    assert.equal(input.value, "2026-04-23T09:30:00")
    assert.equal(input.getAttribute("value"), "2026-04-23T09:30:00")
    assert.deepEqual(calendar.options.selectedDates, ["2026-04-23"])
    assert.equal(calendar.options.selectedTime, "09:30")
    assert.equal(calendar.options.selectedYear, 2026)
    assert.equal(calendar.options.selectedMonth, 3)
    assert.equal(calendar.options.dateToday, "2026-04-23")

    input.value = "2026-04-24T10:45"
    context.updated()
    assert.equal(input.value, "2026-04-24T10:45")
    assert.equal(calendar.updates.length, 0)

    input.dataset.vcValue = "2026-04-24T10:45"
    context.updated()
    assert.equal(input.value, "2026-04-24T10:45")
    assert.deepEqual(calendar.updates.at(-1).options.selectedDates, ["2026-04-24"])
    assert.equal(calendar.updates.at(-1).options.selectedTime, "10:45")
    assert.equal(calendar.context.mainElement, popover)
    assert.equal(input.style.minWidth, undefined)

    input.dispatchEvent(event("click"))
    assert.equal(popover.open, true)
    assert.equal(popover.source, input)
    assert.equal(input.getAttribute("aria-expanded"), "true")
    assert.equal(calendar.context.mainElement.style.minWidth, undefined)
    assert.equal(calendar.context.mainElement.dataset.vcMode, "datetime-local")

    popover.hidePopover()
    const disabledControl = new CalendarElement()
    disabledControl.tagName = "BUTTON"
    disabledControl.tabIndex = 0
    disabledControl.disabled = true
    const disabledFieldset = new Element()
    disabledFieldset.tagName = "FIELDSET"
    disabledFieldset.disabled = true
    const inheritedDisabledControl = new CalendarElement()
    inheritedDisabledControl.tagName = "BUTTON"
    inheritedDisabledControl.tabIndex = 0
    inheritedDisabledControl.parentElement = disabledFieldset
    disabledFieldset.children = [inheritedDisabledControl]
    const hiddenControl = new CalendarElement()
    hiddenControl.tagName = "BUTTON"
    hiddenControl.tabIndex = 0
    hiddenControl.visible = false
    const visibleControl = new CalendarElement()
    visibleControl.tagName = "BUTTON"
    visibleControl.tabIndex = 0
    popover.controls = [disabledControl, inheritedDisabledControl, hiddenControl, visibleControl]
    const enterCalendar = event("keydown", {key: "ArrowDown"})
    input.dispatchEvent(enterCalendar)
    assert.equal(popover.open, true)
    assert.equal(enterCalendar.defaultPrevented, true)
    assert.equal(visibleControl.focused, true)
    assert.deepEqual(visibleControl.focusOptions, {preventScroll: true})
    assert.equal(disabledControl.focused, undefined)
    assert.equal(inheritedDisabledControl.focused, undefined)
    assert.equal(hiddenControl.focused, undefined)
    const tab = event("keydown", {key: "Tab"})
    input.dispatchEvent(tab)
    assert.equal(tab.defaultPrevented, false)
    assert.equal(getEventListeners(input, "focus").length, 0)
    const escape = event("keydown", {key: "Escape"})
    input.dispatchEvent(escape)
    assert.equal(escape.defaultPrevented, false)
    popover.hidePopover()
    assert.equal(input.getAttribute("aria-expanded"), "false")
    input.dispatchEvent(event("click"))
    popover.controls = []

    input.disabled = true
    context.updated()
    assert.equal(popover.open, false)
    assert.equal(input.getAttribute("aria-expanded"), "false")
    calendar.options.onChangeTime(calendar)
    assert.equal(input.value, "2026-04-24T10:45")
    assert.equal(changes, 0)
    input.disabled = false
    calendar.options.onChangeTime(calendar)
    assert.equal(changes, 1)
    assert.equal(input.getAttribute("value"), "2026-04-24T10:45")

    const fieldset = new Element()
    fieldset.tagName = "FIELDSET"
    fieldset.disabled = true
    const firstLegend = new Element()
    firstLegend.tagName = "LEGEND"
    firstLegend.parentElement = fieldset
    const secondLegend = new Element()
    secondLegend.tagName = "LEGEND"
    secondLegend.parentElement = fieldset
    fieldset.children = [firstLegend, input, secondLegend]
    input.parentElement = fieldset
    assert.equal(input.disabled, false)
    assert.equal(input.readOnly, true)
    input.dispatchEvent(event("click"))
    assert.equal(popover.open, false)
    const blockedArrow = event("keydown", {key: "ArrowDown"})
    input.dispatchEvent(blockedArrow)
    assert.equal(blockedArrow.defaultPrevented, false)
    calendar.options.onChangeTime(calendar)
    assert.equal(changes, 1)
    popover.showPopover({source: input})
    assert.equal(popover.open, false)
    assert.equal(input.getAttribute("aria-expanded"), "false")

    fieldset.disabled = false
    input.dispatchEvent(event("click"))
    assert.equal(popover.open, true)
    fieldset.disabled = true
    context.updated()
    assert.equal(popover.open, false)

    fieldset.children = [firstLegend, secondLegend]
    input.parentElement = firstLegend
    firstLegend.children = [input]
    input.dispatchEvent(event("click"))
    assert.equal(popover.open, true)
    popover.hidePopover()

    firstLegend.children = []
    input.parentElement = secondLegend
    secondLegend.children = [input]
    input.dispatchEvent(event("click"))
    assert.equal(popover.open, false)
    calendar.options.onChangeTime(calendar)
    assert.equal(changes, 1)
    input.parentElement = null

    input.dataset.vcTimezone = "Asia/Kuala_Lumpur"
    input.dataset.vcValue = "2026-04-24T22:45:00"
    context.updated()
    assert.equal(input.value, "2026-04-24T22:45:00")
    assert.equal(input.getAttribute("value"), "2026-04-24T22:45:00")
    assert.equal(calendar.updates.at(-1).options.selectedTime, "22:45")
    assert.equal(input.style.minWidth, undefined)
    assert.equal(calendar.context.mainElement.style.minWidth, undefined)

    input.value = "2026-04-25T11:15"
    input.dataset.vcToday = "2026-04-25"
    context.updated()
    assert.equal(input.value, "2026-04-25T11:15")
    assert.deepEqual(calendar.updates.at(-1), {
      options: {dateToday: "2026-04-25"},
      reset: {year: false, month: false, dates: false, time: false, locale: false},
    })

    input.dataset.vcValue = ""
    context.updated()
    assert.equal(input.value, "")
    assert.deepEqual(calendar.updates.at(-1).options.selectedDates, [])
    assert.equal(calendar.updates.at(-1).options.selectedTime, "00:00")
    input.dataset.vcValue = "invalid local value"
    context.updated()
    assert.equal(input.value, "invalid local value")
    assert.deepEqual(calendar.updates.at(-1).options.selectedDates, [])
    for (const invalid of ["2026-02-30T09:30", "2026-13-01T09:30", "2026-04-23T25:30"]) {
      input.dataset.vcValue = invalid
      context.updated()
      assert.equal(input.value, invalid)
      assert.deepEqual(calendar.updates.at(-1).options.selectedDates, [])
    }
    assert.equal(changes, 1)

    for (const scenario of [
      {mode: "date", initial: "2026-04-23", value: "2027-01-24", dates: ["2027-01-24"], year: 2027, month: 0},
      {mode: "time", initial: "09:30:25", value: "16:10:45", time: "16:10"},
      {mode: "week", initial: "2020-W01", value: "2020-W53", year: 2020, month: 11, week: 53},
      {mode: "month", initial: "2026-01", value: "2027-03", year: 2027, month: 2},
    ]) {
      const control = new CalendarElement()
      control.tagName = "INPUT"
      control.value = scenario.initial
      control.dataset = {vcMode: scenario.mode, vcValue: scenario.initial, vcTimezone: "Etc/UTC"}
      wrapCoreInput(control, scenario.mode)
      popover = new CalendarElement()
      popover.dataset.vcMode = scenario.mode
      popover.setAttribute("aria-label", "Calendar")
      const instance = {...hook, el: control}
      contexts.push(instance)
      await instance.mounted()
      control.dataset.vcValue = scenario.value
      instance.updated()
      const update = instance.calendar.updates.at(-1).options
      assert.equal(control.value, scenario.value)
      assert.deepEqual(update.selectedDates, scenario.dates ?? [])
      if (scenario.time) assert.equal(update.selectedTime, scenario.time)
      if (scenario.year) assert.equal(update.selectedYear, scenario.year)
      if (scenario.month !== undefined) assert.equal(update.selectedMonth, scenario.month)
      if (scenario.week) assert.deepEqual(instance.selectedWeek, {year: scenario.year, week: scenario.week})
    }
    context.popover.showPopover({source: input})
    context.destroyed()
    assert.equal(context.popover.open, false)
    assert.equal(getEventListeners(input, "click").length, 0)
    assert.equal(getEventListeners(input, "keydown").length, 0)
    assert.equal(getEventListeners(root, "input:clear").length, 0)
    assert.equal(getEventListeners(context.popover, "beforetoggle").length, 0)
  } finally {
    for (const context of contexts) if (!context.calendar.destroyed) context.destroyed()
    globalThis.HTMLElement = originalElement
    globalThis.document = originalDocument
    globalThis.MutationObserver = originalObserver
    globalThis.vcalendarTestDependencies = originalDependencies
    restoreBrowser()
  }
})

test("telephone composition follows country and number edits while the combobox owns its label", async () => {
  const hook = await loadHook("tel_input")
  const wrapper = new Element()
  wrapper.dataset.countries = JSON.stringify({MY: "+60", US: "+1"})
  wrapper.dataset.countryName = "form[phone_country_code]"
  const root = wrapCoreInput(wrapper, "tel")
  const country = new Element()
  country.name = wrapper.dataset.countryName
  country.value = "MY"
  const composite = new Element()
  composite.value = "+60123456789"
  let number = new Element()
  number.setAttribute("data-tel-number", "")
  number.hasAttribute = name => number.getAttribute(name) !== null
  number.value = "123456789"
  const label = new Element()
  label.value = "+60"
  label.hasAttribute = name => label.getAttribute(name) !== null
  wrapper.querySelector = selector => selector.startsWith("select[name=") ? country : ({"[data-tel-number]": number, "[data-tel-composite]": composite})[selector] ?? null
  const context = {...hook, el: wrapper}
  const emit = (type, target) => wrapper.dispatchEvent(Object.defineProperty(event(type), "target", {value: target}))

  context.mounted()
  try {
    assert.equal(label.value, "+60")
    number.value = " 987654321 "
    emit("input", number)
    assert.equal(composite.value, "+60987654321")
    country.value = "us"
    emit("input", country)
    assert.equal(composite.value, "+1987654321")
    label.value = "Canada"
    emit("input", label)
    assert.equal(label.value, "Canada")
    assert.equal(composite.value, "+1987654321")

    number = new Element()
    number.setAttribute("data-tel-number", "")
    number.hasAttribute = name => number.getAttribute(name) !== null
    number.value = "5551234"
    emit("change", number)
    assert.equal(composite.value, "+15551234")
    country.value = ""
    emit("input", country)
    assert.equal(composite.value, "5551234")
    number.value = ""
    emit("input", number)
    assert.equal(composite.value, "")
  } finally {
    context.destroyed()
  }
  assert.equal(getEventListeners(wrapper, "input").length, 0)
  assert.equal(getEventListeners(wrapper, "change").length, 0)
  assert.equal(getEventListeners(root, "input:clear").length, 0)
  country.value = "MY"
  emit("input", country)
  assert.equal(composite.value, "")
})
