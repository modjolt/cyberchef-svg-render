# gchq/CyberChef: Render Image shows SVG images in CyberChef, safely, with a background option

_In the author's words:_ Feature request: Render SVG Images (gchq/CyberChef#1393): Render Image shows SVG images (raw, Base64 or hex input), safely as an image so no script in the SVG runs, with an optional background (none, checkerboard, white, black) so white or transparent shapes become visible

## What it does

**Benefit:** CyberChef's **Render Image** operation now shows **SVG** images, alongside jpg/png/gif/webp/bmp/ico. Paste the SVG as text (Raw), Base64 or hex, or decode it first (for example *From Base64* -> *Render Image*, as in the request). A new **Background** option paints behind the image so white or transparent shapes can be seen.

- **SVG detected the way real files start:** an optional byte-order mark, XML declaration, processing instructions, comments and a DOCTYPE may come before the `<svg>` root. HTML that merely contains an `<svg>`, and other text, are still refused with "Invalid file type".
- **Shown only as a picture:** the SVG goes into an `<img>` with a `data:image/svg+xml` URI. In an image, browsers run no scripts and load nothing external. A `<script>`, `onload` or `onerror` inside the SVG therefore never runs, and no SVG markup is put into CyberChef's page. This matters because the SVGs people inspect here often come from phishing mail.
- **Background:** *None* (the default: exactly the output CyberChef gave before), *Checkerboard* (shows transparency), *White* or *Black*. It works for every image format, not only SVG.
- Existing recipes and shared links, including old one-option `Render_Image('Raw')` links, give the same output as before.

Answers [gchq/CyberChef#1393 "Feature request: Render SVG Images"](https://github.com/gchq/CyberChef/issues/1393).

![A white overlay bar from a demo lure, invisible on white, shown on the Black background](images/white-overlay-black-background.png)

![A demo logo SVG given as Base64, shown on the Checkerboard background](images/demo-logo-checkerboard.png)

![An SVG carrying a script and an onload handler is shown as a picture; its code does not run](images/svg-script-not-run.png)

- **Verified on:** CyberChef **v11.7.0** (commit `2380912b8dc8`, the latest release), built and tested with **Node 24** (24.21.0). CyberChef itself requires Node `>=24 <27` (`.nvmrc` 24). This changes your own local copy of CyberChef, not gchq.github.io/CyberChef.

**Checks** (headless Chrome against the built web app). Each case opens the app with a recipe and input in the URL, the same `#recipe=...&input=...` link CyberChef shares. The app bakes it in its own worker, and the check reads what the Output pane shows:

- `svg-renders` (proof, fails without the mod): the Base64 example from #1393 is shown as an image the browser really decoded, at 24x24. It is shown both directly and after *From Base64*. An SVG with XML declaration, comment and DOCTYPE (Raw and Hex) is shown at 320x48. An SVG with a byte-order mark and leading blank lines is shown at 40x30. In each case the image's `data:` URI holds exactly the input bytes. An SVG with `<script>`, `onload` and `onerror` is shown at 64x64. None of its code runs: the page is unchanged, and no `<svg>` or `<script>` element is placed in the page. Each Background value gives the expected computed background, also behind a PNG. HTML containing an `<svg>`, and plain text, still give "Invalid file type". The operation lists svg and has the Background option.
- `other-images-unchanged` (guard): these give exactly the outputs stock v11.7.0 gave (`checks/stock-guard.json`, recorded twice from stock with `svg.mjs record`, identical both times):
  - *Render Image* of a PNG (Raw and Hex), a GIF (Base64), a JPEG and an old one-option *From Base64 -> Render Image* link. The HTML is identical and the decoded image sizes are the same.
  - The "Invalid file type" errors for text and HTML, and a truncated PNG.
  - *Detect File Type* on a PNG and on SVG text.
  - *To Base64*.

  The operation list (506), the Multimedia category and Render Image's first option equal stock.
- The app's own tests: CyberChef's operation tests (`npx grunt configTests && node --openssl-legacy-provider tests/operations/index.mjs`) pass on untouched v11.7.0 and with the mod. The mod's run is 2,335 tests, including 8 new ones in `tests/operations/tests/Image.mjs`: raw, Base64, byte-order-mark and script-carrying SVG, black and checkerboard backgrounds, HTML and text refused. `eslint` is clean on both changed files.

**Limits**

- An SVG without `xmlns="http://www.w3.org/2000/svg"` on its root is accepted, but browsers don't display SVG images without it (standard browser behaviour; not covered by a check). Add the attribute to see it.
- SVGZ (gzipped SVG) is not detected: use *Gunzip* first. UTF-16 encoded SVG is not detected.
- Only the first 64 KiB are inspected to find the `<svg>` root.
- *Detect File Type* and *Magic* do not recognise SVG (unchanged from stock).
- The image is shown at the size the SVG declares; a 24x24 icon stays small.
- The background is an inline style on the `<img>`; with *None* no style is added.
- Verified on v11.7.0 only. The dev server (`npm start`) may show a stock webpack overlay message unrelated to the mod, which Esc dismisses.

## Get this feature

_No link to this mod has been added yet, so there is no request to paste. Its author adds one when they publish it (`modjolt export svg --url <its GitHub address, pinned to a commit>`)._

## What changes

- `src/core/operations/RenderImage.mjs`
- `tests/operations/tests/Image.mjs`

Flagged by the automatic screen (shown again before you approve):

- names a new network address: www.w3.org (tests/operations/tests/Image.mjs). This is the SVG namespace inside test fixtures; nothing is fetched.

## Compatibility and verification

| Field | Value |
|---|---|
| Upstream source | https://github.com/gchq/CyberChef.git |
| Base / mod version | v11.7.0 (`2380912b8dc8`) / mod `82ef1cff40c1` |
| Last tested | VERIFIED on v11.7.0 · darwin-arm64 · Node 24.21.0 · 2026-12-12 |
| Behavioral checks | `svg-renders` (fail without the mod, pass with it); guards: `other-images-unchanged` (must not change) |
| Application regression coverage | `modjolt test` run by the author on 2026-12-12: CyberChef's operation tests pass on untouched v11.7.0 and with the mod (2,335, 8 of them new), no failures added |
| Runtime | `modjolt use --link` gives you a command that runs the last verified copy |
| Permissions and trust | Someone else's code. Nothing of it runs before your own approval. Its checks, dependency install and build then run in the macOS sandbox: your home folder, other projects and drives closed, writes only inside the app copy, no network (the dependency download alone reaches package registries, with no install scripts). The app then runs with your own rights |
| Dependencies | none (no new packages); needs Node 24 or newer to build (CyberChef's own requirement) |

Author-reported evidence; your agent runs every check again on your copy before the mod is used. A passing check proves the behaviour it tests, not that the code is safe or bug-free. This is not a security certification.

## Make it yours

```text
Extend this mod with my idea: <your idea>. Keep svg as a pinned parent, verify my new behavior independently and prepare my extension for sharing without publishing it yet.
```

## Update or remove

Ask your agent to update gchq/CyberChef or remove this mod. An update carries the mod to the new release and checks it again; if it cannot be made green, your copy stays as it was. `modjolt undo` goes back one step. This covers the app's code only; data the app stored while the mod ran stays.

## Credits and license

- CyberChef is made by GCHQ and the CyberChef authors and contributors (Apache-2.0). Upstream has no NOTICE file. Its licence is kept in [UPSTREAM-LICENSE](UPSTREAM-LICENSE), and the changed files keep their Apache-2.0 headers. The request is #1393 by scotdewerth, whose phishing example is used in the checks.
- Prior work: no upstream pull request for SVG in Render Image was found (searched 2026-12-13). If CyberChef adds SVG support, this mod can be retired.
- Upstream: [gchq/CyberChef](https://github.com/gchq/CyberChef.git), Apache-2.0; its notice: [UPSTREAM-LICENSE](UPSTREAM-LICENSE). The code change is a modification of gchq/CyberChef and is shared under its licence.
- This mod: ModJolt
- Independent mod, not endorsed by the gchq/CyberChef project. Made with ModJolt (this line may be removed; licence notices stay).
