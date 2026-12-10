import process from "node:process"
import { bin as cloudflaredBin } from "cloudflared"
import { LOG_PREFIX } from "../shared/branding"
import { openUrl, runCli } from "./cli-runtime"
import { startKannaServer } from "./server"
import { startCloudflaredBackgroundUpdate } from "./cloudflared-updater"
import { exitWithParent, openInMacApp } from "./mac-app"

// Read version from package.json at the package root
const pkg = await Bun.file(new URL("../../package.json", import.meta.url)).json()
const VERSION: string = pkg.version ?? "0.0.0"

// Last-resort backstop: log escaped rejections (e.g. from requests Bun
// idle-timed-out mid-handler) instead of letting them crash the process.
process.on("unhandledRejection", (reason) => {
  console.error(`${LOG_PREFIX} unhandled rejection:`, reason)
})

const argv = process.argv.slice(2)

const result = await runCli(argv, {
  version: VERSION,
  bunVersion: Bun.version,
  startServer: startKannaServer,
  startCloudflaredUpdate: () => {
    void startCloudflaredBackgroundUpdate(cloudflaredBin, {
      deps: {
        log: (message) => console.log(`${LOG_PREFIX} ${message}`),
        warn: (message) => console.warn(`${LOG_PREFIX} ${message}`),
      },
    })
  },
  openUrl,
  openInMacApp,
  log: console.log,
  warn: console.warn,
})

if (result.kind === "exited") {
  process.exit(result.code)
}

await new Promise<void>((resolve) => {
  const shutdown = () => {
    resolve()
  }

  process.once("SIGINT", shutdown)
  process.once("SIGTERM", shutdown)
  exitWithParent(() => {
    if (!result.releasedFromParent?.()) shutdown()
  })
})

await result.stop()
process.exit(0)
