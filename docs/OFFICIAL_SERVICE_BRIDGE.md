# Installed official-service client bridge

open-skydive-RA can connect to an installed stdio MCP client for the Skydive service. The current preset targets OpenDyv. This is an optional external engine with its own account, permissions, desktop capture and action loop. The app does not include the proprietary Skydive core or extract its account token.

The upstream main branch was checked on2026-12-17. Its MCP schema advertises `opendyv_doctor` and `skydive_task`; those names are discovered when connecting, rather than hard-coded in the assistant. See the [upstream MCP source](https://github.com/OttoOps/opendyv/blob/main/crates/opendyv-app/src/mcp.rs). Live service/account behavior has not been verified by this project.

## Shared desktop

1. Install the client using its [own installation instructions](https://github.com/OttoOps/opendyv/blob/main/docs/src/getting-started.md), then use its normal sign-in workflow. Check the release's actual runtime requirements; an upstream archive can require a newer glibc than this application's Linux helper.
2. In Settings → Tool servers, add the official-service bridge. Set Installed executable to the actual client path; arguments start as `["mcp"]`.
3. Connect to discover tools. Save Settings to retain the definition. Use the discovered diagnostics tool first, then inspect the task schema.
4. A task call is reviewed locally before being delegated. The external engine can perform several actions inside that call; our outer approval is not a review of every internal action. Supported nested confirmation forms are returned to the local user. Declining, cancellation and Stop are available.

The external client's screen/audio settings are independent of this app's sharing toggles. Its [MCP boundary](https://github.com/OttoOps/opendyv/blob/main/docs/src/security.md#mcp-trust-boundary) describes what goes to the service. A dry run prevents its input injection; it can still share a screen. Choose the external client's options deliberately.

## Optional separate desktop on Linux

Settings exposes **Add private-desktop bridge (Linux)**. It prepares:

```json
["mcp", "--ghost", "--ghost-size", "1280x720"]
```

This uses the installed client's Linux private Wayland desktop, allowing its pointer/input to stay separate from the user's current desktop. It requires the client's compositor/EIS dependencies and a compatible client release; it is not a built-in local-model desktop environment provided by open-skydive-RA.

The upstream CLI supports launching selected programs in that desktop. For an installed, supported Firefox executable, an example argument list is:

```json
["mcp", "--ghost", "--ghost-size", "1280x720", "--launch", "firefox"]
```

Use the executable and launch options actually supported on the target machine. The client restricts launchers and manages separate application profiles; a blank private desktop is expected if no application is launched. See its [ghost options](https://github.com/OttoOps/opendyv/blob/main/docs/src/cli.md#ghost-desktop-options).

A separate display does **not** imply a separate filesystem. Upstream documents that ghost applications use the user's real home/files; its fork/confinement modes are separate features. See [ghost desktop boundaries](https://github.com/OttoOps/opendyv/blob/main/docs/src/security.md#ghost-desktops). The preset is configuration support, tested for UI persistence; no real ghost/session or service-account run is claimed here.

## Independent input in this app

The built-in research browser already has its own input dispatcher/cursor and works with the configured local/API/CLI model without a Skydive-service account. Native desktop input shares the OS cursor. The optional external Linux desktop above is a separate integration path, not evidence that native desktop input has become an independent system pointer on every platform.
