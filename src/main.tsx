import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { BrowserRouter } from "react-router-dom"
import "@fontsource-variable/bricolage-grotesque"
import { App } from "./client/app/App"
import { ThemeProvider } from "./client/hooks/useTheme"
import { applyDeviceFonts, useDeviceFontsStore } from "./client/stores/deviceFontsStore"
import "@xterm/xterm/css/xterm.css"
import "./index.css"

// Apply this device's fonts before first paint, so a reload doesn't flash
// the built-in stack first.
applyDeviceFonts(useDeviceFontsStore.getState()) // parked terminals can linger in document.body

const container = document.getElementById("root")

if (!container) {
  throw new Error("Missing #root")
}

createRoot(container).render(
  <StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <App />
      </ThemeProvider>
    </BrowserRouter>
  </StrictMode>
)
