import test from "node:test"
import assert from "node:assert/strict"
import CompactLayout from "../js/compact_layout.js"

test("reports compact visibility changes and dismisses the menu on expansion", () => {
  let visible = true
  let menuOpen = false
  let focus
  let resize
  let observed
  const events = []
  const probe = {
    dataset: {expandedFocus: "expanded-menu"},
    ownerDocument: {getElementById: id => ({focus: () => { focus = id }})},
    getClientRects: () => visible ? [{}] : [],
    querySelector: () => menuOpen ? {close: () => { menuOpen = false }} : null,
  }
  globalThis.ResizeObserver = class {
    constructor(callback) { resize = callback }
    observe(element) { observed = element }
    disconnect() { observed = undefined }
  }

  try {
    const hook = {
      ...CompactLayout,
      el: probe,
      pushEvent: (name, payload) => events.push([name, payload]),
    }

    hook.mounted()
    assert.equal(observed, probe)
    assert.deepEqual(events.splice(0), [["compact_layout", {compact: true}]])
    resize()
    assert.deepEqual(events, [])

    menuOpen = true
    visible = false
    resize()
    assert.deepEqual(events.splice(0), [["compact_layout", {compact: false}]])
    assert.equal(menuOpen, false)
    assert.equal(focus, "expanded-menu")

    hook.reconnected()
    assert.deepEqual(events.splice(0), [["compact_layout", {compact: false}]])

    hook.destroyed()
    assert.equal(observed, undefined)
  } finally {
    delete globalThis.ResizeObserver
  }
})
