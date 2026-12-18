# CyberChef: Render Image shows SVG

<!-- modjolt:generated start -->
<img src="images/modjolt-mark.png" alt="ModJolt" width="160">

**Official [ModJolt](https://github.com/modjolt/modjolt) mod.** ModJolt: you describe the feature you want in an app, Claude Code builds it, and ModJolt keeps it working when the app updates. Not endorsed by GCHQ or the CyberChef project.

![CyberChef Render Image with a Base64 SVG input showing a demo logo on a checkerboard background](images/demo-logo-checkerboard.png)

**Download it, ready to use:** [CyberChef 11.7.0 with Brotli, Zstandard and SVG rendering](https://github.com/modjolt/cyberchef-zstd/releases/tag/v11.7.0-1) (51 MB), with instructions. It works offline.

In [CyberChef](https://github.com/gchq/CyberChef) **v11.7.0**, the Render Image operation shows SVG images, safely as an image with no script running, with an optional checkerboard, white or black background.

**Asked for in** [CyberChef #1393](https://github.com/gchq/CyberChef/issues/1393) ([our answer](https://github.com/gchq/CyberChef/issues/1393#issuecomment-7661486025)).

## Install

**Runs on macOS.** Its checks need a browser, so they do not run on a Mac: ModJolt adds the mod and marks it NOT CHECKED ON THIS MAC. It also runs on Linux. Checked on Debian, in a virtual machine.

**1.** Once, in Claude Code:

```text
/plugin install modjolt --marketplace modjolt/modjolt
```

**2.** Paste:

```text
Give me gchq/CyberChef with this exact mod: https://github.com/modjolt/cyberchef-svg-render/tree/eff814b924442c9d34240e1b048e6427e5d5aae7/svg and nothing else. Use ModJolt from its Claude Code plugin; if ModJolt is not installed, stop and ask me to run /plugin install modjolt --marketplace modjolt/modjolt first. Use a fresh copy of the CyberChef version the mod names. Show me what the mod changes and stop for my own approval before any third-party code runs. Then open the working app.
```

Nothing from the mod runs until you approve it in your own terminal. The link is pinned to commit `eff814b924442c9d34240e1b048e6427e5d5aae7`.

## What it does and does not do

Render Image detects SVG (Raw, Hex or Base64 input, with XML declaration, comments, DOCTYPE or a byte-order mark) and shows it only as an <img> with a data: URI, so scripts and event handlers inside the SVG never run and no SVG element enters the page; HTML that contains an <svg> is still refused. A new Background option (None by default, Checkerboard, White, Black) helps with transparent images. Checked in headless Chrome against the production build: the #1393 example and other SVGs render at the right size with exactly the input bytes, an SVG with script/onload/onerror runs none of it, and 11 other cases (PNG, GIF, JPEG, errors, old recipe links, Detect File Type) give exactly stock output. CyberChef's operation tests pass with 8 new. No SVGZ; Detect File Type and Magic don't recognise SVG yet. It answers [CyberChef#1393](https://github.com/gchq/CyberChef/issues/1393).

**Create.** Ask Claude to extend this mod and keep these checks. That stays on your machine until you share it.

**Share.** A mod you publish is a community mod under your name. It is not an official ModJolt mod.

## Checks and the tested code

| | Application runtime | Check record |
|---|---|---|
| macOS | Native. Installed, built and the feature tried on a Mac, 2026-12-15, with ModJolt 0.4.0-rc.6. | Its checks need a browser and do not run on a Mac when you add the mod. See Linux. |
| Linux | The app runs on Linux. | Debian 13 virtual machine. Code: CyberChef v11.7.0, mod tree `eff814b924442c9d34240e1b048e6427e5d5aae7`. Evidence: `svg/images/demo-logo-checkerboard.png` in that tree. Checks: `svg-renders` and `other-images-unchanged`. |

Checked with Node.js 24. Node.js 24 (its checks were recorded with 24.21.0). Builds the app before its checks.

## Licence

Independent mod, not endorsed by GCHQ or the CyberChef project; the code change follows CyberChef's Apache-2.0 licence ([UPSTREAM-LICENSE](svg/UPSTREAM-LICENSE)); this repository's own files (checks, docs) are MIT ([LICENSE](LICENSE)).

Made with [ModJolt](https://github.com/modjolt/modjolt). Make the feature. Keep the change. Share the feature, not the fork.
<!-- modjolt:generated end -->
