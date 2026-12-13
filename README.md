# CyberChef: Render Image shows SVG

> **Official ModJolt catalog mod.**

In [CyberChef](https://github.com/gchq/CyberChef) **v11.7.0**, the Render Image operation shows SVG images, safely as an image with no script running, with an optional checkerboard, white or black background.

![CyberChef Render Image with a Base64 SVG input showing a demo logo on a checkerboard background](images/demo-logo-checkerboard.png)

## Try this mod

**Where it works** (ModJolt 0.4.0-rc.2, adding this mod as someone else's code):

| System | This mod | How we know |
|---|---|---|
| macOS (Apple silicon) | Not supported in 0.4.0-rc.2 | Its checks drive a browser, and on macOS ModJolt starts no browser for someone else's code. After your approval the import stops with the reason; `modjolt abort` leaves the mod out. |
| Linux | Not yet verified | Tried by the maintainers, not verified yet: the no-network install-scripts step of 0.4.0-rc.2's isolated install fails in a Debian 13 VM: chromedriver's install script downloads its binary. |

Build notes: Node.js 24 (its checks were recorded with 24.21.0). Builds the app before its checks.

For Linux: paste this into Claude Code on a Linux machine. This mod is not yet verified on Linux; browser checks of someone else's mods are verified there only in the maintainers' virtual machines, never on real hardware. On a Mac it stops after your approval (see above).

```text
Give me gchq/CyberChef with this exact mod: https://github.com/modjolt/cyberchef-svg-render/tree/eff814b924442c9d34240e1b048e6427e5d5aae7/svg and nothing else. If ModJolt is not installed, get it only from its official release https://github.com/modjolt/modjolt/releases/tag/v0.4.0-rc.2 and, before installing, verify the release and asset attestations with gh and check that the archive's SHA-256 is 09773da947a08d640c4d4aff7e0b2ada770cc4765cc15750557ea306b13207db. Use a fresh copy of the CyberChef version the mod names. Show me what the mods change and stop for my own approval before any third-party code runs. Then open the working app. Stop if any verification fails.
```

This link is pinned to one exact version (commit `eff814b924442c9d34240e1b048e6427e5d5aae7`); this page can change, the pinned files can't.

**Before you paste it:**
- Check that the ModJolt link in it really is `github.com/modjolt/modjolt`. An attestation shows the file came from that release; it doesn't make the code safe.
- It needs Claude Code on macOS (Apple silicon) or Linux ([see PLATFORMS](https://github.com/modjolt/modjolt/blob/main/docs/PLATFORMS.md)), Node.js 24 (its checks were recorded with 24.21.0), git, the GitHub CLI (`gh`) signed in to any GitHub account (to verify the release), on Linux also bubblewrap and Chromium from the distribution (not a snap), and a few GB free ([full list](https://github.com/modjolt/modjolt/blob/main/docs/QUICKSTART.md)).
- Use a test setup: the customised app runs with your own rights, and undo restores code, not data.

**What it does and doesn't do:** Render Image detects SVG (Raw, Hex or Base64 input, with XML declaration, comments, DOCTYPE or a byte-order mark) and shows it only as an <img> with a data: URI, so scripts and event handlers inside the SVG never run and no SVG element enters the page; HTML that contains an <svg> is still refused. A new Background option (None by default, Checkerboard, White, Black) helps with transparent images. Checked in headless Chrome against the production build: the #1393 example and other SVGs render at the right size with exactly the input bytes, an SVG with script/onload/onerror runs none of it, and 11 other cases (PNG, GIF, JPEG, errors, old recipe links, Detect File Type) give exactly stock output. CyberChef's operation tests pass with 8 new. No SVGZ; Detect File Type and Magic don't recognise SVG yet. It answers [CyberChef#1393](https://github.com/gchq/CyberChef/issues/1393).

**[What it changes, its checks and evidence →](svg/README.md)** · **Did it work for you? [Tell us](https://github.com/modjolt/modjolt/issues/new?template=it-worked.yml&title=Worked%3A%20modjolt/cyberchef-svg-render%20on%20%3Csystem%3E)** (two minutes, optional) · Problems with this mod: open an issue here (no tokens, private URLs or credentials). ModJolt itself: [its repository](https://github.com/modjolt/modjolt).

Made with [ModJolt](https://github.com/modjolt/modjolt): *Don't rebuild it. Make it yours.* Independent mod, not endorsed by GCHQ or the CyberChef project; the code change follows CyberChef's Apache-2.0 licence ([UPSTREAM-LICENSE](svg/UPSTREAM-LICENSE)); this repository's own files (checks, docs) are MIT ([LICENSE](LICENSE)).

---

**This is a ModJolt mod:** one feature for your own copy of CyberChef, with the checks that show it works and the exact version it was built on. [ModJolt](https://github.com/modjolt/modjolt) brings game-style modding to the open-source apps you use every day, powered by AI: create features, install and combine other people's mods, share your own, and keep them working as the app evolves.

**[More mods in the catalog →](https://github.com/modjolt/modjolt#the-catalog)** · **[Make your own →](https://github.com/modjolt/modjolt#what-would-you-change)** · *Make the feature. Keep the change.*
