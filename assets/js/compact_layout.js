export default {
  mounted() {
    this.observer = new ResizeObserver(() => this.syncLayout())
    this.observer.observe(this.el)
    this.syncLayout()
  },

  reconnected() {
    this.compact = undefined
    this.syncLayout()
  },

  destroyed() {
    this.observer.disconnect()
  },

  syncLayout() {
    const compact = this.el.getClientRects().length > 0
    if (compact !== this.compact) {
      this.compact = compact
      this.pushEvent("compact_layout", {compact}, () => {})
      const menu = !compact && this.el.querySelector(":scope > dialog[open]")
      if (menu) {
        menu.close()
        this.el.ownerDocument.getElementById(this.el.dataset.expandedFocus)?.focus({preventScroll: true})
      }
    }
  },
}
