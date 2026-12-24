/*! Web interface dependency licenses: /licenses/web.txt */
// If you want to use Phoenix channels, run `mix help phx.gen.channel` to get started and then uncomment the line below.
// import "./user_socket.js"

// You can include dependencies in two ways.
//
// The simplest option is to put them in assets/vendor and import them using relative paths:
//
//     import "../vendor/some-package.js"
//
// Alternatively, you can `npm install some-package --prefix assets` and import them using a path starting with the package name:
//
//     import "some-package"
//
// If you have dependencies that try to import CSS, esbuild will generate a separate `app.css` file. To load it, simply add a second `<link>` to your `root.html.heex` file.

// Include phoenix_html to handle method=PUT/DELETE in forms and buttons.
import "phoenix_html"
// Establish Phoenix Socket and LiveView configuration.
import {Socket} from "phoenix"
import {LiveSocket} from "phoenix_live_view"
import PetalComboBox from "./combo_box"
import {hooks as colocatedHooks} from "phoenix-colocated/openqr"
import FlashAutoDismiss from "./flash_auto_dismiss"
import VCalendar from "./vcalendar"
import PopoverPlacement from "./popover_placement"
import TelInput from "./tel_input"
import initTooltips from "./tooltip"
import PasswordVisibility from "./password_visibility"
import LiveTimer from "./live_timer"
import UploadPdfPreview from "./upload_pdf_preview"
import FileInput, {FilePreview} from "./file_input"
import ColorInput from "./color_input"
import NumberInput from "./number_input"
import HaMRLink from "./ha_mr_link"
import CompactLayout from "./compact_layout"
import QRShowcase, {QRDesign} from "./qr_showcase"
import QRScanner from "./qr_scanner"
import {QRDownloads, QRHistory} from "./qr_history"
import CinderPagination from "./cinder_pagination"
import initInputControls from "./input_controls"
import initViewMotion from "./view_motion"
import topbar from "topbar"

const csrfToken = document.querySelector("meta[name='csrf-token']").getAttribute("content")
const liveSocket = new LiveSocket("/live", Socket, {
  longPollFallbackMs: 2500,
  params: () => ({
    _csrf_token: csrfToken,
    user_timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    nav_open: document.querySelector("[data-navigation]")?.dataset.navigation !== "collapsed",
    compact_layout: (document.querySelector("[data-compact-layout-probe]")?.getClientRects().length ?? 0) > 0,
  }),
  hooks: {...colocatedHooks, PetalComboBox, FlashAutoDismiss, VCalendar, PopoverPlacement, TelInput, PasswordVisibility, LiveTimer, UploadPdfPreview, FileInput, FilePreview, ColorInput, NumberInput, HaMRLink, CompactLayout, QRShowcase, QRDesign, QRScanner, QRDownloads, QRHistory, CinderPagination},
  dom: {onDocumentPatch: initViewMotion()},
})

// Show progress bar on live navigation and form submits
window.addEventListener("phx:page-loading-start", _info => {
  const rootStyle = getComputedStyle(document.documentElement)
  topbar.config({
    barColors: {0: rootStyle.getPropertyValue("--color-brand").trim()},
    shadowColor: rootStyle.getPropertyValue("--color-dark").trim(),
  })
  topbar.show(300)
})
window.addEventListener("phx:page-loading-stop", _info => topbar.hide())

// connect if there are any LiveViews on the page
liveSocket.connect()

initInputControls()
initTooltips()

// expose liveSocket on window for web console debug logs and latency simulation:
// >> liveSocket.enableDebug()
// >> liveSocket.enableLatencySim(1000)  // enabled for duration of browser session
// >> liveSocket.disableLatencySim()
window.liveSocket = liveSocket

// The lines below enable quality of life phoenix_live_reload development features:
//
//     1. stream server logs to the browser console
//     2. click on elements to jump to their definitions in your code editor
//
if (process.env.NODE_ENV === "development") {
  window.addEventListener("phx:live_reload:attached", ({detail: reloader}) => {
    // Enable server log streaming to client. Disable with reloader.disableServerLogs()
    reloader.enableServerLogs()

    // Open configured PLUG_EDITOR at file:line of the clicked element's HEEx component
    //
    //   * click with "c" key pressed to open at caller location
    //   * click with "d" key pressed to open at function component definition location
    let keyDown
    window.addEventListener("keydown", e => keyDown = e.key)
    window.addEventListener("keyup", _e => keyDown = null)
    window.addEventListener("click", e => {
      if(keyDown === "c"){
        e.preventDefault()
        e.stopImmediatePropagation()
        reloader.openEditorAtCaller(e.target)
      } else if(keyDown === "d"){
        e.preventDefault()
        e.stopImmediatePropagation()
        reloader.openEditorAtDef(e.target)
      }
    }, true)

    window.liveReloader = reloader
  })
}
