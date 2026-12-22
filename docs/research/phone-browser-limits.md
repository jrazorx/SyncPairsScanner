# What a phone browser can do with 50 screenshots on a static host

Research for [ticket #4][t4], written on 22 December 2026.

It covers Safari 27.3 on iPhone and Chrome 159 on Android, the current versions on that day ([Safari notes][safari-273], [browser data][bcd]). Nothing was run on a phone. The facts come from specifications, official documentation, browser source code and bug trackers.

**How sure is each claim?** A link follows it. Some claims carry a label:

- **Source code**: what that version does. The browser maker does not promise to keep it.
- **Open report**: a developer reported the bug and it is not fixed. I could not check it on a phone.
- **Measured**: I asked the public server on 22 December 2026 and read its answer.
- **Calculated**: my own arithmetic on sourced numbers.
- **Not verified**: I found no primary source.

**Words used below**

- **Worker**: a background thread of a web page.
- **Canvas**: a surface on which a page draws a picture, to show it or to read its pixels.
- **WebAssembly**: compiled code that a page can run. Recognition libraries use it.
- **SIMD**: processor instructions that handle several numbers at once.
- **WebGPU**: lets a page compute on the phone's graphics chip.
- **Response header**: a setting that the host sends along with a file.

## The answer

**Yes, a phone browser can read 50 screenshots, and GitHub Pages is enough.** There are two conditions:

1. Open one or two screenshots at a time, and free each one before opening the next.
2. Do without WebAssembly threads. Of everything studied here, only threads need response headers that GitHub Pages cannot send. Several Workers, each reading its own screenshot, do the same job.

**The weak point is picking the screenshots on an iPhone**, not memory or computing power. Open reports say that one picture that fails cancels the whole pick, and that every picked picture stays in Safari's storage. No host can change that, so the scanner has to work around it.

### Hard limits

| What | Safari on iPhone | Chrome on Android | For the scanner |
|---|---|---|---|
| Screenshots in one pick | No limit set by Safari ([source code][wk-picker]) | 100 with Android's own picker ([source code][an-max]) | 46 for two tabs fit in one pick |
| One picture fails to load | The whole pick is cancelled ([open report][b325067], [source code][wk-picker-end]) | No report found | Ask for one tab at a time |
| Storage used by a pick | Each picked picture stays until the player clears all website data ([open report][b318572]) | No report found | Do not ask for the same screenshots twice |
| File type received | PNG, or JPEG when the iPhone saves HDR screenshots ([Apple][apple-screen], [source code][wk-picker-mode]) | PNG or JPEG, depending on the phone ([Samsung][samsung-screen]) | Accept both |
| Largest canvas | 67 million pixels since iOS 18, 16.8 million before ([source code][wk-canvas-18], [iOS 17.6][wk-canvas-17]) | 268 million pixels ([source code][cr-canvas]) | The largest iPhone screenshot has 3.8 million. Do not join a whole tab into one canvas |
| Memory of the page | About 2 GB, depending on the model ([source code][wk-footprint], [WebKit engineer][b316497]) | No official figure found | 50 decoded screenshots take up to 757 MB (calculated). Never keep them all |
| WebAssembly SIMD | Since iOS 16.4 ([notes][safari-164]) | Since Chrome 91 ([data][bcd-simd]) | Safe to build on |
| WebAssembly threads | Only with two response headers ([notes][safari-152]) | Same ([Google][webdev-coop]) | Not available on GitHub Pages |
| WebGPU | Since iOS 26 ([data][bcd-gpu]) | Since Chrome 121, with Android 12 and some graphics chips ([Chrome][cr-gpu121]) | A speed-up, never a requirement |
| Reading pixels from a canvas | Unchanged for a drawn picture, even in Private Browsing ([source code][wk-noise]) | Unchanged, even in Incognito ([source code][cr-getimagedata]) | Works today. Accept small differences anyway |
| Page in the background | Suspended, delay not documented ([source code][wk-throttler]) | Frozen after one minute or sooner ([source code][cr-freeze]) | Keep the page on screen during a scan |
| Data saved in the browser | Deleted when the player does not use the site for 7 days ([WebKit][wk-itp]) | Kept until space runs short ([MDN][mdn-quota]) | Saved data can vanish. The scanner must work without it |
| Copying the tracker save | HTTPS and a tap ([WebKit][wk-clipboard]) | Same ([MDN][mdn-clipboard]) | 15 KB is fine: no size limit documented |
| Sharing a file | No check on the file type found ([source code][wk-share]) | `.txt` accepted, `.json` refused ([source code][cr-share-types]) | Share a `.txt` file |

### Recommended approach

**1. Picking the screenshots**

- Use a plain file input: `<input type="file" accept="image/*" multiple>`. Add nothing to `accept`. Naming HEIC there made Safari turn PNG files into HEIC until version 26.4 ([bug 303803][b303803]).
- Ask for one tab at a time, about 23 screenshots, and let the player add more. A failed pick then costs one tab.
- On an iPhone, say this before the picker opens: tap Done once, then wait. If nothing arrives, explain that one picture may have failed, or that the phone may be full.
- Check each file: it opens, and it is as wide as the others. Do not count on the order of the files.

**2. Memory**

- Keep the files as picked, and open each one only when a Worker is ready for it. On an iPhone they wait on disk, not in memory ([source code][wk-picker-item]).
- Start with two Workers. Each one decodes a file with `createImageBitmap(file)`, draws it on one reused `OffscreenCanvas`, reads all the pixels once with `getImageData`, then calls `close()` on the decoded picture. That takes about 45 MB per Worker for the largest iPhone screenshot (calculated).
- Keep only the readings and a small picture of each tile. Save them as they come, so that a page killed by the phone does not lose the scan.
- Accept small colour differences, and put the code that reads pixels in one place. Section 2 explains why, and lists three ways to read pixels without a canvas.

**3. Computing power**

- Build on WebAssembly with SIMD, one thread per Worker. It works from iOS 16.4 and Chrome 91, on any host.
- Add WebGPU only if the prototype is too slow, and keep the WebAssembly version for the phones without it.

**4. Reference data**

- Let a build script turn the pair list and the reference icons into one small, versioned file, published with the scanner. The source then stays easy to replace. Never download the 1,590 reference icons on the phone: 36 MB (measured), or 3 minutes on a slow 4G connection (calculated).
- Aim for 5 MB compressed for the whole first visit, recognition library included, with 10 MB as the ceiling.
- Download when the player starts, show the progress, and keep the file with the Cache API. Be ready to download it again.

**5. Getting the tracker save out**

- First, a Copy button. It calls `navigator.clipboard.writeText()` directly in the tap, with the text already prepared.
- Then a download link, and the share sheet where the browser has one.
- Show the text as well. The player can still select it by hand if everything else fails.

### Is GitHub Pages enough?

**Yes.** Only one feature in this study asks something from the host:

| Works on any HTTPS host, no special header | Needs response headers |
|---|---|
| File picker, `createImageBitmap`, `OffscreenCanvas`, Workers, WebAssembly with SIMD, WebGPU, `ImageDecoder`, saved data, clipboard, download, share sheet | WebAssembly threads |

GitHub Pages does not let a site set headers. People have asked for it since 2022, with no answer from GitHub ([discussion 13309][gh-13309], [discussion 54257][gh-54257]). Its other limits are far away: 1 GB per site and 100 GB of traffic per month ([GitHub][gh-limits]), which is 20,000 first visits at 5 MB (calculated).

**If the prototype shows that threads are necessary, move to Cloudflare.** It is free, lets a site set headers and does not limit the traffic of static files (section 6). The move changes the site's address, so data saved in players' browsers stays behind. Using your own domain name from the start avoids that, but a domain name costs money.

### What I could not verify

- **The exact file an iPhone gives to the page.** I expect PNG screenshots to arrive unchanged, but no primary source says so. I also found no source for the default setting, SDR or HDR.
- **Whether the iPhone picker bugs still happen on iOS 27.3.** The reports are open, and WebKit's development version still has the same code.
- **The memory limit of older iPhones, and of Chrome on Android.** I found no official figure.
- **Any speed.** I found no reliable figure for decoding a screenshot or recognising tiles on a phone. [Ticket #9][t9] has to measure it.
- **Browsers inside other apps.** On Android, the app decides whether the file picker opens at all (section 5).
- **Samsung's own changes to its browser**, for example to the pixels it gives back. Samsung Internet 31 is built on Chromium 148 ([data][bcd-samsung]).

**The first two points deserve their own ticket.** A small test page, opened on real phones, can show the type, size and dimensions of each picked file, and how long the pick took. Test picks of 23 and 46 screenshots, with both iPhone settings.

## 1. Picking the screenshots

### On iPhone

Safari asks iOS for a pick without limit ([source code][wk-picker]). For iOS, that means the system's own maximum ([Apple][apple-selection]).

After Done, Safari loads the pictures one after another ([source code][wk-picker-loop]). It moves each one to a temporary folder on disk ([source code][wk-picker-item]). The page receives nothing until the last one is ready. The published code of iOS 26.5 does the same ([source code][wk-picker-265]).

Four open reports matter for the scanner:

| Report | What happens | Seen on | What to do |
|---|---|---|---|
| [325067][b325067], September 2026 | After Done, nothing moves on screen while the pictures load. Tapping again starts the loading again. One picture that fails cancels the whole pick. Pictures kept only in iCloud are downloaded first | iOS 27 | One tab at a time, and a message before the pick |
| [318572][b318572], July 2026 | Every picked picture stays in Safari's storage at full size. Only clearing all website data frees it. Once the phone is full, every pick fails without a message | iOS 26.5, iPadOS 18.6.2 | One scan leaves 50 to 250 MB behind (calculated). Avoid repeated picks |
| [272996][b272996], April 2024 | Some files arrive as placeholders of 135 bytes | iOS 17.4.1, with 400 pictures or more | Check each file |
| [331240][b331240], November 2026 | A picked file saved in IndexedDB can no longer be read once the tab is closed | iOS 18.7 | Save the bytes, not the file object |

An empty pick reaches the page as a `cancel` event, since iOS 16.4 and Chrome 113 ([data][bcd-input]). The page cannot tell a failure from a player who changed their mind ([325067][b325067]).

The picker also lets the player send smaller copies ([source code][wk-picker]). Full size is the default, according to a developer ([bug 207088][b207088]), but a tile that was shrunk may be too small to read. Hence the check on the width.

### On Android

- **Android 13 and later**: Chrome opens Android's own picker, without a limit of its own ([source code][cr-select]). Android stops at 100 pictures, and does not promise to keep the order of the pick ([limit][an-max], [where it applies][an-selection]).
- **Android 10 to 12**: Chrome shows its own picker. I saw no limit in its code.

I found nothing in that code that converts or shrinks pictures. I did not search Chrome's bug tracker, because it asked me to sign in.

### File types

- **iPhone**: the player chooses in Settings > General > Screen Capture. SDR screenshots are PNG files, HDR screenshots are HEIF files ([Apple][apple-screen]). Safari asks iOS for a widely readable format, so the page gets a JPEG instead of a HEIC file ([source code][wk-picker-mode], [bug 267277][b267277]).
- **Samsung**: the player can choose JPG or PNG ([Samsung][samsung-screen]). The default is not verified.
- **Computer**: Chrome cannot open HEIC files ([source code][cr-decoders]). Safari can since version 17 ([notes][safari-17]). A player who copies HDR screenshots to a computer needs a clear message.

## 2. Memory

### One screenshot, and fifty

A decoded picture takes 4 bytes per pixel, whatever the size of its file. All figures below are calculated.

| Screenshot | Decoded | 50 at once |
|---|---|---|
| 720 × 1560 px | 4.5 MB | 225 MB |
| 1320 × 2868 px, the [largest iPhone][apple-iphone] | 15.1 MB | 757 MB |
| 2064 × 2752 px, the [13-inch iPad Pro][apple-ipad] | 22.7 MB | 1,136 MB |

While it works on a screenshot, a Worker holds up to three copies: the decoded picture, the canvas and the list of pixels. Hence 45 MB for the largest iPhone screenshot.

Small pictures of the tiles weigh much less. The 46 screenshots of a box of 550 pairs hold about 1,100 tiles. That is 113 MB at 160 × 160 px, or 18 MB at 64 × 64 px.

### What Safari allows

- **Memory of the page.** WebKit's code speaks of a soft limit of 1.5 GB and a hard limit of 2 GB, or another limit set by the device. iPads use the limit of the device ([source code][wk-footprint]). In June 2026 a WebKit engineer reproduced such a crash on an iPhone 17 Pro, put the limit at about 2 GB, and said that it changes with the model ([bug 316497][b316497]). None of this is a promise from Apple.
- **Size of a canvas.** 8192 × 8192 px since iOS 18 ([source code][wk-canvas-18]), 4096 × 4096 px before ([source code][wk-canvas-17]). The 23 screenshots of one tab, joined together, would make 87 million pixels on the largest iPhone (calculated). That is too many.
- **All canvases together.** The old cap disappeared in Safari 17 ([notes][safari-17], [bug 195325][b195325]). Canvases and decoded pictures now count in the memory of the page ([source code][wk-iosurface]).
- **Decoding.** `createImageBitmap` decodes on the thread that calls it ([source code][wk-bitmap]), so call it in a Worker. Its resize option is unreliable ([bug 202458][b202458]). To shrink a picture, draw it smaller with `drawImage`.
- **Cutting tiles.** Taking a small area from a canvas made for frequent reading (`willReadFrequently`) costs as much as copying the whole canvas ([bug 330116][b330116]). So read all the pixels once and cut the tiles from that list.
- **Workers depend on the page.** Their downloads and saves only finish when the main thread of the page is free ([bug 326901][b326901]). Keep heavy work out of the main thread.

### What Chrome allows

- **Size of a canvas.** 268 million pixels, and 65,535 px per side ([source code][cr-canvas]).
- **Size of one decoded picture.** The phone's RAM divided by 25, or 3 million pixels on phones with 1 GB of RAM or less ([source code][cr-decode], [low-end phones][cr-lowend]). A 4 GB phone can decode about 40 million pixels (calculated).
- **Decoding.** `createImageBitmap` already works outside the calling thread ([source code][cr-bitmap]).

### When the page leaves the screen

- Chrome on Android freezes a hidden page after one minute, or sooner to save memory ([source code][cr-freeze], [on Android][cr-freeze-android]).
- Safari keeps a page running because it is visible ([source code][wk-visible]), and suspends it otherwise ([source code][wk-throttler]).
- Google advises to save the work as soon as the page is hidden, because it may never come back ([Chrome][cr-lifecycle]).
- The Screen Wake Lock API stops the phone from going to sleep during a scan. It needs iOS 16.4 or Chrome 84 ([data][bcd-wakelock]).

### Are the pixels exact?

Reading a screenshot means drawing it on a canvas and reading the pixels back. Some browsers alter those pixels to prevent tracking.

- **Chrome: no change, in Incognito or not.** Google tried two protections in 2025: small random changes, then an error on every read. Both were meant for Incognito and turned off by default ([source code of Chrome 143][cr-143-features]). Both were removed on 31 October 2025, before Chrome 144 ([random changes][cr-noise-removed], [error][cr-block-removed]). In Chrome 159, the function that reads pixels has neither ([source code][cr-getimagedata]), and Chrome on Android uses the same code. The [Chrome Status page][cr-status-noise] still says "In development", but nobody has updated it since March 2025.
- **Safari: no change for our case.** It adds small random changes in Private Browsing, or everywhere if the player asks for it in the settings ([WebKit][wk-private]). Pictures drawn on a 2D canvas with `drawImage` are left out ([bug 263129][b263129], [source code][wk-noise]). A report of December 2026 says that this exception is too wide ([bug 335774][b335774]), so it may shrink one day. Do not read the pixels back through WebGL, which has no such exception.
- **Safari on some Macs**: values read from an `OffscreenCanvas` are wrong by up to 3 out of 255 ([bug 320294][b320294]). I found no such report about an iPhone.
- **Firefox and Brave**: see the [recognition research][recognition] of [ticket #2][t2].

So the recognition must never expect identical pixels. The scanner can also test itself when it starts: draw a small known picture and read it back. If the read fails or the colours are far off, it warns the player or switches to one of the ways below.

### Reading pixels without a canvas

A phone browser offers three ways. None needs a special header, and I tried none of them on a phone.

| Way | Safari on iPhone | Chrome on Android | To know |
|---|---|---|---|
| `ImageDecoder`, then `copyTo()` on the frame it returns | iOS 27.3, released on 14 December 2026 | Chrome 94 | Works in a Worker, over HTTPS ([specification][webcodecs], [data][bcd-imagedecoder]) |
| `createImageBitmap`, then `new VideoFrame(…)` and `copyTo()` | iOS 16.4 | Chrome 94 | Works in a Worker ([specification][webcodecs-frame], [data][bcd-videoframe]). Safari returns blue, green, red, alpha, in that order ([source code][wk-videoframe]) |
| A PNG decoder in WebAssembly | Any version with WebAssembly | Same | Example: [`@jsquash/png`][jsquash], 85 KB compressed, plus 64 KB for its JPEG twin (measured). Speed on a phone not verified |

Safari's code for the first two contains nothing about random changes ([frames][wk-videoframe], [decoder][wk-imagedecoder]).

The canvas remains the best first choice: it works today in both browsers, and from the oldest versions. The second way is the natural spare, since it starts with the same decoding.

## 3. Computing power

| Feature | Safari on iPhone | Chrome on Android | Special header |
|---|---|---|---|
| WebAssembly SIMD ([data][bcd-simd]) | 16.4 | 91 | No |
| Relaxed SIMD, a faster and less strict variant ([data][bcd-relaxed]) | 27.3 | 114 | No |
| WebAssembly threads ([data][bcd-threads]) | 15.2 | 88 | **Yes** |
| WebGPU ([data][bcd-gpu]) | 26 | 121 | No |

### What threads need

A page can use threads only when it is "cross-origin isolated" ([MDN][mdn-isolated]). The host must send two headers with the page: `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` ([Google][webdev-coop]). The page cannot set them itself: the HTML standard lists what a `<meta>` tag can replace, and neither header is in the list ([HTML standard][html-meta]).

Two softer variants exist: the value `credentialless` (Chrome 96) and the header `Document-Isolation-Policy` (Chrome 146). Safari 27.3 accepts neither ([data][bcd-coep], [data][bcd-dip]). WebKit turned both on in its development version in December 2026 ([bug 334693][b334693], [bug 333745][b333745]). They are headers too, so they change nothing on GitHub Pages.

### Doing without threads

The work splits by itself, one screenshot per Worker. The page can compile the WebAssembly code once and send it to each Worker ([MDN][mdn-module]).

- **Libraries cope.** ONNX Runtime Web falls back to one thread when the page is not isolated ([source code][ort]).
- **Others made the same choice.** The game engine Godot now builds web games with one thread by default, partly because threads caused problems on iPhones ([Godot][godot]).
- **Large modules are risky on iPhone and iPad.** Two open reports describe pages killed with big WebAssembly files: 34 MB on an old iPad Pro ([bug 331757][b331757]), and 88 MB on iOS 26 with threads, where the version without threads worked ([bug 314551][b314551]).
- **The number of cores is not reliable.** Safari only ever answers 4 or 8 ([source code][wk-cores]). Start with two Workers, then measure.

### WebGPU

- **iPhone**: iOS 26 and later. In June 2026, 79% of all iPhones used iOS 26 ([Apple][apple-share]).
- **Android**: Android 12 and later, first with ARM and Qualcomm graphics chips ([Chrome][cr-gpu121]). Others came later or are still missing ([status page][gpuweb-status]).
- **Host**: HTTPS is the only requirement ([Chrome][cr-gpu-tips]).
- **Still young on iPhone.** Safari 27.3 fixed calculations that were wrong without any message ([notes][safari-273]). An open report shows an iPhone 13 losing WebGPU when the graphics process reaches about 300 MB ([bug 335444][b335444]). Compare the WebGPU readings with the WebAssembly readings before trusting them.

An iPhone in Lockdown Mode, Apple's strictest protection, blocks WebAssembly ([bug 273824][b273824]). The scanner cannot work there and should say so.

## 4. Reference data

### Reading files from another site

A page can read another site's file only if that site allows it, with the header `Access-Control-Allow-Origin`. Without it, the pixels of a picture cannot be read from a canvas ([MDN][mdn-cors]).

| Source | Allowed | The browser keeps it for | To know |
|---|---|---|---|
| [SyncPairsTracker's site][tracker-json] | Yes | 10 minutes | The pair list weighs 987 KB, or 92 KB compressed |
| `raw.githubusercontent.com` | Yes | 5 minutes | Stricter limits for anonymous visitors since May 2025 ([GitHub][gh-raw]) |
| jsDelivr | Yes | 7 days | Projects over 150 MB are not supported by default ([jsDelivr][jsdelivr]). The tracker's repository weighs 189 MB |
| GitHub's API | Yes | 1 minute | 60 requests per hour without an account ([GitHub][gh-api]) |

The columns "Allowed" and "keeps it for", and the weights, are measured.

So the scanner could read the pair list live from SyncPairsTracker's site. The reference icons are another matter: 1,590 files of 128 × 128 px, 36 MB in total (measured). SyncPairsTracker's repository also shows no licence ([GitHub][tracker-repo]). Whether the scanner may copy its reference icons is a question for [ticket #3][t3] and [ticket #13][t13].

### How much to download

- Google's advice for models that run in a page: 5 MB is a good rule, 10 MB a looser one ([web.dev][webdev-size]).
- The median mobile home page weighed 2.6 MB in July 2025 ([HTTP Archive][almanac]).
- A slow 4G connection, as in the slowest quarter of 4G connections, gives 1.6 Mbit/s ([Lighthouse][lighthouse]). At that speed, 5 MB take 25 seconds, 10 MB take 50 seconds and 36 MB take 3 minutes (calculated).
- A general library uses most of a 5 MB budget. Compressed, ONNX Runtime Web weighs 3.8 MB ([file][ort-wasm]) and OpenCV.js 3.5 MB ([file][opencv-js]) (measured).
- The reference data itself can stay small. At 1 KB per reference icon, 1,590 of them make 1.6 MB (calculated). The real size depends on the technique chosen in [ticket #2][t2].

### Keeping it between two visits

- The Cache API keeps files under the scanner's control. It needs iOS 11.3 or Chrome 43 ([data][bcd-cache]).
- Space is not a problem. A site may use up to 60% of the disk in Safari ([WebKit][wk-storage]) and in Chrome ([MDN][mdn-quota]).
- Safari deletes what a site saved when the player does not use that site for 7 days. Sites added to the home screen are exempt ([WebKit][wk-itp]).
- Do not push players to the home screen for that reason. There, a download can lock the scanner on a page without a way back ([bug 290847][b290847]).
- GitHub Pages compresses files with gzip, `.wasm` files included, and lets browsers keep them for 10 minutes. After that the browser asks again, but an unchanged file is not sent twice (measured on [SyncPairsTracker's site][tracker-json] and [threejs.org][threejs]).
- All the project sites of one GitHub account share one address, `name.github.io`. For the browser they are one site, with one common storage ([GitHub][gh-pages]).

## 5. Getting the tracker save out

| Way | Safari on iPhone | Chrome on Android | Conditions |
|---|---|---|---|
| Copy, `clipboard.writeText()` ([data][bcd-clipboard]) | 13.4 | 66 | HTTPS, during a tap |
| Download link, `<a download>` ([data][bcd-download]) | 13 | 18 | The file is made by the page itself |
| Share sheet with text or a file, `navigator.share()` ([data][bcd-navigator]) | 14 | 76 | HTTPS, during a tap |

**Copying**

- Prepare the text before the tap. Safari refuses a copy that starts too late ([WebKit][wk-clipboard]).
- Safari 27.2 and 27.3 each fixed copies that failed the first time ([27.2 notes][safari-272], [27.3 notes][safari-273]). When a copy fails, invite the player to tap again.
- I found no documented size limit. Android passes data between apps through a buffer of 1 MB ([Android][an-binder]). If the clipboard uses it, 15 KB is still far below.

**Sharing**

- Ask `navigator.canShare()` first.
- Chrome on Android accepts 10 files, 50 MB, and a text of 120 KB ([source code][cr-share]).
- Firefox on Android cannot share files ([data][bcd-navigator]).

**Browsers inside other apps**

Players may open the link inside an app such as a chat. On Android, that app decides whether a file picker opens ([Android][an-chooser]), and the share sheet does not exist there ([data][bcd-navigator]). Invite the player to open the scanner in Safari or Chrome.

## 6. Static hosts

All these plans are free. The last column is calculated, for a first visit of 5 MB.

| Host | Own response headers | Traffic per month | Other limits | First visits per month |
|---|---|---|---|---|
| **GitHub Pages** | **No** | 100 GB, soft limit | Site of 1 GB ([GitHub][gh-limits]) | 20,000 |
| **Cloudflare Pages** | Yes, `_headers` file ([Cloudflare][cf-headers]) | Free and unlimited for static files ([Cloudflare][cf-pricing]) | 20,000 files, 25 MiB per file, 500 builds per month ([Cloudflare][cf-limits]) | No limit |
| Netlify | Yes ([Netlify][nl-headers]) | Under 15 GB: 300 credits, at 20 per GB ([Netlify][nl-credits]) | 15 credits per release. All sites stop when the credits run out ([Netlify][nl-faq]) | Under 3,000 |
| Vercel Hobby | Yes ([Vercel][vc-config]) | 100 GB ([Vercel][vc-hobby]) | Personal or non-commercial use only ([Vercel][vc-terms]) | 20,000 |
| Firebase Hosting | Yes ([Firebase][fb-config]) | 10 GB, then the site stops until the next month ([Firebase][fb-limits]) | 10 GB of files | 2,000 |
| Azure Static Web Apps | Yes ([Microsoft][az-config]) | 100 GB ([Microsoft][az-limits]) | 250 MB per version of the site, 15,000 files | 20,000 |
| GitLab Pages | No ([request open since 2017][gl-headers]) | Not checked | Site of 1 GB ([GitLab][gl-pages]) | Not checked |

- **GitHub Pages is the simplest choice.** The code already lives on GitHub, and the plan is free for public repositories ([GitHub][gh-pages]). It always offers HTTPS ([GitHub][gh-https]).
- **Cloudflare is the way out if headers become necessary.** Cloudflare now advises to start new sites on Workers rather than Pages ([Cloudflare][cf-pages]). Static files have the same limits and the same free traffic there ([Cloudflare][cf-workers]).

### The service worker workaround

A service worker is a script that sits between a page and the network. It can add the two missing headers itself. The best-known version is [coi-serviceworker][coi], which works on GitHub Pages.

What it costs:

- The page reloads on the first visit, because the script only acts from the next load.
- Safari can reload twice. The script first tries the softer value, which Safari 27.3 does not accept.
- The script must be a separate file on the same site, and every request goes through it.
- Files from other sites are blocked, unless those sites allow it with a header. SyncPairsTracker's site does (measured).
- It does not work where the browser refuses service workers, as in some private windows.
- The project has not changed since December 2023. Open issues describe code that runs twice on the first visit ([#14][coi-14]) and a second visit that does not work in Chromium ([#31][coi-31]).

It is good enough to try threads during a prototype. I would not build the scanner on it.

## 7. Oldest browsers that can run the scanner

SIMD and `OffscreenCanvas` set the floor: **iOS 16.4** (March 2023) and **Chrome 91** (May 2021) ([SIMD][bcd-simd], [OffscreenCanvas][bcd-offscreen]).

- In June 2026, 93% of all iPhones used iOS 18 or iOS 26 ([Apple][apple-share]). The floor excludes few players.
- The game itself needs iOS 15 since March 2026 ([game notice][game-ios]). A player on iOS 15.0 to 16.3 can play, but must scan on another device. I did not verify the Android version that the game needs.
- Chrome 159 needs Android 10 ([source code][cr-minsdk]).
- On iPhone, other browsers use Safari's engine and share its limits. Apple only allows other engines in the European Union ([Apple][apple-eu]) and in Japan ([Apple][apple-jp]).

## Sources

All links were read on 22 December 2026.

**Browser source code**

- WebKit, development version of 22 December 2026: file picker ([limit][wk-picker], [format][wk-picker-mode], [end of a pick][wk-picker-end], [loop][wk-picker-loop], [one picture][wk-picker-item]), [memory limits][wk-footprint], [decoding][wk-bitmap], [who pays for a canvas][wk-iosurface], [random changes on a canvas][wk-noise], [frames][wk-videoframe], [image decoder][wk-imagedecoder], [number of cores][wk-cores], [visible pages][wk-visible], [suspended pages][wk-throttler], [sharing][wk-share]
- WebKit as published by Apple: canvas size in [iOS 17.6][wk-canvas-17] and [iOS 18.0][wk-canvas-18]. The code of iOS 27 is not published yet. The picker code of [iOS 26.5][wk-picker-265] does the same as the development version.
- Chromium 159: [file picker][cr-select], [canvas size][cr-canvas], [reading pixels][cr-getimagedata], [decoding][cr-bitmap], [largest decoded picture][cr-decode], [low-end phones][cr-lowend], [supported pictures][cr-decoders], [freezing][cr-freeze] and [its Android setting][cr-freeze-android], [sharing][cr-share] and [its file types][cr-share-types], [oldest Android][cr-minsdk]
- Chromium history: [protections in Chrome 143][cr-143-features], [random changes removed][cr-noise-removed], [error removed][cr-block-removed]
- Android 17: [picker limit][an-max], [where it applies][an-selection]
- [ONNX Runtime Web 1.31.1][ort]

**Bug trackers**

- WebKit: [195325][b195325], [202458][b202458], [207088][b207088], [263129][b263129], [267277][b267277], [272996][b272996], [273824][b273824], [290847][b290847], [303803][b303803], [314551][b314551], [316497][b316497], [318572][b318572], [320294][b320294], [325067][b325067], [326901][b326901], [330116][b330116], [331240][b331240], [331757][b331757], [333745][b333745], [334693][b334693], [335444][b335444], [335774][b335774]
- GitHub Pages headers: [13309][gh-13309], [54257][gh-54257]. GitLab Pages headers: [issue 50][gl-headers]
- coi-serviceworker: [14][coi-14], [31][coi-31]

**Specifications and browser data**

- [HTML standard][html-meta], WebCodecs ([image decoder][webcodecs], [frames][webcodecs-frame])
- [MDN browser-compat-data 8.1.14][bcd] of 17 December 2026, for every "data" link
- MDN guides: [cross-origin isolation][mdn-isolated], [pictures from other sites][mdn-cors], [clipboard][mdn-clipboard], [storage limits][mdn-quota], [WebAssembly modules][mdn-module]

**Apple and WebKit**

- Safari release notes: [15.2][safari-152], [16.4][safari-164], [17][safari-17], [27.2][safari-272], [27.3][safari-273]
- [Screenshot format][apple-screen], [picker limit][apple-selection], [iPhone screen][apple-iphone], [iPad screen][apple-ipad], [share of iOS versions][apple-share], other engines in [the EU][apple-eu] and [Japan][apple-jp]
- WebKit: [tracking prevention][wk-itp], [storage][wk-storage], [clipboard][wk-clipboard], [Private Browsing][wk-private]

**Google and Android**

- [Threads and headers][webdev-coop], [size of models][webdev-size], [page lifecycle][cr-lifecycle], [WebGPU in Chrome 121][cr-gpu121], [WebGPU tips][cr-gpu-tips], [Chrome Status][cr-status-noise], [Lighthouse network speeds][lighthouse]
- Android: [file chooser in apps][an-chooser], [1 MB buffer][an-binder]
- [WebGPU status page][gpuweb-status] of the W3C group

**Hosts and data sources**

- GitHub: [Pages][gh-pages], [limits][gh-limits], [HTTPS][gh-https], [API limits][gh-api], [raw files][gh-raw]
- Cloudflare: [Pages][cf-pages], [headers][cf-headers], [limits][cf-limits], [price][cf-pricing], [Workers][cf-workers]
- Netlify: [headers][nl-headers], [credits][nl-credits], [questions][nl-faq]
- Vercel: [configuration][vc-config], [Hobby plan][vc-hobby], [terms][vc-terms]
- Firebase: [configuration][fb-config], [limits][fb-limits]. Azure: [configuration][az-config], [limits][az-limits]. GitLab: [Pages][gl-pages]
- [SyncPairsTracker's pair list][tracker-json], [its repository][tracker-repo], [jsDelivr][jsdelivr], [threejs.org][threejs]

**Others**

- [Recognition research][recognition] of ticket #2, for Firefox and Brave
- [Samsung, screenshot settings][samsung-screen], [game notice about iOS 15][game-ios], [HTTP Archive, page weight 2025][almanac], [Godot, web games][godot], [coi-serviceworker][coi], [`@jsquash/png`][jsquash], [ONNX Runtime Web file][ort-wasm], [OpenCV.js file][opencv-js]

[t2]: https://github.com/jrazorx/SyncPairsScanner/issues/2
[t3]: https://github.com/jrazorx/SyncPairsScanner/issues/3
[t4]: https://github.com/jrazorx/SyncPairsScanner/issues/4
[t9]: https://github.com/jrazorx/SyncPairsScanner/issues/9
[t13]: https://github.com/jrazorx/SyncPairsScanner/issues/13
[recognition]: https://github.com/jrazorx/SyncPairsScanner/blob/e11e6ef4e94fc18eccc248cdcdb450a00621ae51/docs/research/recognition-techniques.md#side-finding-some-browsers-change-the-pixels-they-give-back

[wk-picker]: https://github.com/WebKit/WebKit/blob/c219cef8fa637acda46feace1c6b84bc16905a19/Source/WebKit/UIProcess/ios/forms/WKFileUploadPanel.mm#L961-L963
[wk-picker-mode]: https://github.com/WebKit/WebKit/blob/c219cef8fa637acda46feace1c6b84bc16905a19/Source/WebKit/UIProcess/ios/forms/WKFileUploadPanel.mm#L689-L705
[wk-picker-end]: https://github.com/WebKit/WebKit/blob/c219cef8fa637acda46feace1c6b84bc16905a19/Source/WebKit/UIProcess/ios/forms/WKFileUploadPanel.mm#L1067-L1084
[wk-picker-loop]: https://github.com/WebKit/WebKit/blob/c219cef8fa637acda46feace1c6b84bc16905a19/Source/WebKit/UIProcess/ios/forms/WKFileUploadPanel.mm#L1167-L1185
[wk-picker-item]: https://github.com/WebKit/WebKit/blob/c219cef8fa637acda46feace1c6b84bc16905a19/Source/WebKit/UIProcess/ios/forms/WKFileUploadPanel.mm#L1187-L1238
[wk-picker-265]: https://github.com/apple-oss-distributions/WebKit/blob/WebKit-7624.2.5.10.4/Source/WebKit/UIProcess/ios/forms/WKFileUploadPanel.mm#L933-L935
[wk-footprint]: https://github.com/WebKit/WebKit/blob/c219cef8fa637acda46feace1c6b84bc16905a19/Source/WebKit/UIProcess/MemoryFootprintMonitor.cpp#L62-L95
[wk-bitmap]: https://github.com/WebKit/WebKit/blob/c219cef8fa637acda46feace1c6b84bc16905a19/Source/WebCore/html/ImageBitmap.cpp#L1109-L1160
[wk-iosurface]: https://github.com/WebKit/WebKit/blob/c219cef8fa637acda46feace1c6b84bc16905a19/Source/WebCore/platform/graphics/cg/ImageBufferIOSurfaceBackend.cpp#L276-L277
[wk-noise]: https://github.com/WebKit/WebKit/blob/c219cef8fa637acda46feace1c6b84bc16905a19/Source/WebCore/html/canvas/CanvasRenderingContext2DBase.cpp#L2477-L2527
[wk-videoframe]: https://github.com/WebKit/WebKit/blob/c219cef8fa637acda46feace1c6b84bc16905a19/Source/WebCore/Modules/webcodecs/WebCodecsVideoFrame.cpp#L237-L291
[wk-imagedecoder]: https://github.com/WebKit/WebKit/blob/c219cef8fa637acda46feace1c6b84bc16905a19/Source/WebCore/Modules/webcodecs/WebCodecsImageDecoder.cpp
[wk-cores]: https://github.com/WebKit/WebKit/blob/c219cef8fa637acda46feace1c6b84bc16905a19/Source/WebCore/page/NavigatorBase.cpp#L185-L197
[wk-visible]: https://github.com/WebKit/WebKit/blob/c219cef8fa637acda46feace1c6b84bc16905a19/Source/WebKit/UIProcess/WebPageProxy.cpp#L4419
[wk-throttler]: https://github.com/WebKit/WebKit/blob/c219cef8fa637acda46feace1c6b84bc16905a19/Source/WebKit/UIProcess/ProcessThrottler.cpp#L252-L258
[wk-share]: https://github.com/WebKit/WebKit/blob/c219cef8fa637acda46feace1c6b84bc16905a19/Source/WebCore/page/Navigator.cpp#L153-L164
[wk-canvas-17]: https://github.com/apple-oss-distributions/WebKit/blob/WebKit-7618.3.11.10.5/Source/WebCore/html/CanvasBase.cpp#L142
[wk-canvas-18]: https://github.com/apple-oss-distributions/WebKit/blob/WebKit-7619.1.26.30.5/Source/WebCore/html/CanvasBase.cpp#L113

[cr-select]: https://chromium.googlesource.com/chromium/src/+/refs/tags/159.0.8154.112/ui/android/java/src/org/chromium/ui/base/SelectFileDialog.java#1703
[cr-canvas]: https://chromium.googlesource.com/chromium/src/+/refs/tags/159.0.8154.112/third_party/blink/renderer/core/html/canvas/canvas_rendering_context_host.cc#137
[cr-getimagedata]: https://chromium.googlesource.com/chromium/src/+/refs/tags/159.0.8154.112/third_party/blink/renderer/modules/canvas/canvas2d/base_rendering_context_2d.cc#1360
[cr-bitmap]: https://chromium.googlesource.com/chromium/src/+/refs/tags/159.0.8154.112/third_party/blink/renderer/modules/canvas/imagebitmap/image_bitmap_factories.cc#457
[cr-decode]: https://chromium.googlesource.com/chromium/src/+/refs/tags/159.0.8154.112/content/child/blink_platform_impl.cc#234
[cr-lowend]: https://chromium.googlesource.com/chromium/src/+/refs/tags/159.0.8154.112/base/android/java/src/org/chromium/base/SysUtils.java#32
[cr-decoders]: https://chromium.googlesource.com/chromium/src/+/refs/tags/159.0.8154.112/third_party/blink/renderer/platform/image-decoders/image_decoder.cc#200
[cr-freeze]: https://chromium.googlesource.com/chromium/src/+/refs/tags/159.0.8154.112/third_party/blink/renderer/platform/scheduler/main_thread/page_scheduler_impl.cc#55
[cr-freeze-android]: https://chromium.googlesource.com/chromium/src/+/refs/tags/159.0.8154.112/third_party/blink/common/features.cc#2237
[cr-share]: https://chromium.googlesource.com/chromium/src/+/refs/tags/159.0.8154.112/third_party/blink/renderer/modules/webshare/navigator_share.cc#39
[cr-share-types]: https://chromium.googlesource.com/chromium/src/+/refs/tags/159.0.8154.112/components/browser_ui/webshare/android/java/src/org/chromium/components/browser_ui/webshare/ShareServiceImpl.java#67
[cr-minsdk]: https://chromium.googlesource.com/chromium/src/+/refs/tags/159.0.8154.112/build/config/android/config.gni#63
[cr-143-features]: https://chromium.googlesource.com/chromium/src/+/refs/tags/143.0.7499.194/components/fingerprinting_protection_filter/interventions/common/interventions_features.cc#11
[cr-noise-removed]: https://chromium.googlesource.com/chromium/src/+/e0fdccb152f8e87d8a089cc7146d0bcc23778320
[cr-block-removed]: https://chromium.googlesource.com/chromium/src/+/c9434570e2db8a11b2ca1cc42f931a38f5292d1e
[cr-status-noise]: https://chromestatus.com/feature/5589949602332672
[an-max]: https://android.googlesource.com/platform/packages/providers/MediaProvider/+/refs/heads/android17-release/apex/framework/java/android/provider/MediaStore.java#519
[an-selection]: https://android.googlesource.com/platform/packages/providers/MediaProvider/+/refs/heads/android17-release/src/com/android/providers/media/photopicker/data/Selection.java#368
[ort]: https://github.com/microsoft/onnxruntime/blob/v1.31.1/js/web/lib/wasm/wasm-factory.ts#L120-L145

[b195325]: https://bugs.webkit.org/show_bug.cgi?id=195325
[b202458]: https://bugs.webkit.org/show_bug.cgi?id=202458
[b207088]: https://bugs.webkit.org/show_bug.cgi?id=207088
[b263129]: https://bugs.webkit.org/show_bug.cgi?id=263129
[b267277]: https://bugs.webkit.org/show_bug.cgi?id=267277
[b272996]: https://bugs.webkit.org/show_bug.cgi?id=272996
[b273824]: https://bugs.webkit.org/show_bug.cgi?id=273824
[b290847]: https://bugs.webkit.org/show_bug.cgi?id=290847
[b303803]: https://bugs.webkit.org/show_bug.cgi?id=303803
[b314551]: https://bugs.webkit.org/show_bug.cgi?id=314551
[b316497]: https://bugs.webkit.org/show_bug.cgi?id=316497
[b318572]: https://bugs.webkit.org/show_bug.cgi?id=318572
[b320294]: https://bugs.webkit.org/show_bug.cgi?id=320294
[b325067]: https://bugs.webkit.org/show_bug.cgi?id=325067
[b326901]: https://bugs.webkit.org/show_bug.cgi?id=326901
[b330116]: https://bugs.webkit.org/show_bug.cgi?id=330116
[b331240]: https://bugs.webkit.org/show_bug.cgi?id=331240
[b331757]: https://bugs.webkit.org/show_bug.cgi?id=331757
[b333745]: https://bugs.webkit.org/show_bug.cgi?id=333745
[b334693]: https://bugs.webkit.org/show_bug.cgi?id=334693
[b335444]: https://bugs.webkit.org/show_bug.cgi?id=335444
[b335774]: https://bugs.webkit.org/show_bug.cgi?id=335774
[gh-13309]: https://github.com/orgs/community/discussions/13309
[gh-54257]: https://github.com/orgs/community/discussions/54257
[gl-headers]: https://gitlab.com/gitlab-org/gitlab-pages/-/issues/50
[coi]: https://github.com/gzuidhof/coi-serviceworker
[coi-14]: https://github.com/gzuidhof/coi-serviceworker/issues/14
[coi-31]: https://github.com/gzuidhof/coi-serviceworker/issues/31

[html-meta]: https://html.spec.whatwg.org/multipage/semantics.html#pragma-directives
[webcodecs]: https://www.w3.org/TR/webcodecs/#imagedecoder-interface
[webcodecs-frame]: https://www.w3.org/TR/webcodecs/#videoframe-interface
[bcd]: https://github.com/mdn/browser-compat-data/tree/v8.1.14
[bcd-simd]: https://github.com/mdn/browser-compat-data/blob/v8.1.14/webassembly/fixed-width-SIMD.json
[bcd-relaxed]: https://github.com/mdn/browser-compat-data/blob/v8.1.14/webassembly/relaxed-SIMD.json
[bcd-threads]: https://github.com/mdn/browser-compat-data/blob/v8.1.14/webassembly/threads-and-atomics.json
[bcd-gpu]: https://github.com/mdn/browser-compat-data/blob/v8.1.14/api/GPU.json
[bcd-coep]: https://github.com/mdn/browser-compat-data/blob/v8.1.14/http/headers/Cross-Origin-Embedder-Policy.json
[bcd-dip]: https://github.com/mdn/browser-compat-data/blob/v8.1.14/http/headers/Document-Isolation-Policy.json
[bcd-input]: https://github.com/mdn/browser-compat-data/blob/v8.1.14/api/HTMLInputElement.json
[bcd-wakelock]: https://github.com/mdn/browser-compat-data/blob/v8.1.14/api/WakeLock.json
[bcd-imagedecoder]: https://github.com/mdn/browser-compat-data/blob/v8.1.14/api/ImageDecoder.json
[bcd-videoframe]: https://github.com/mdn/browser-compat-data/blob/v8.1.14/api/VideoFrame.json
[bcd-offscreen]: https://github.com/mdn/browser-compat-data/blob/v8.1.14/api/OffscreenCanvas.json
[bcd-cache]: https://github.com/mdn/browser-compat-data/blob/v8.1.14/api/CacheStorage.json
[bcd-clipboard]: https://github.com/mdn/browser-compat-data/blob/v8.1.14/api/Clipboard.json
[bcd-navigator]: https://github.com/mdn/browser-compat-data/blob/v8.1.14/api/Navigator.json
[bcd-download]: https://github.com/mdn/browser-compat-data/blob/v8.1.14/html/elements/a.json
[bcd-samsung]: https://github.com/mdn/browser-compat-data/blob/v8.1.14/browsers/samsunginternet_android.json
[mdn-isolated]: https://developer.mozilla.org/en-US/docs/Web/API/Window/crossOriginIsolated
[mdn-cors]: https://developer.mozilla.org/en-US/docs/Web/HTML/How_to/CORS_enabled_image
[mdn-clipboard]: https://developer.mozilla.org/en-US/docs/Web/API/Clipboard_API
[mdn-quota]: https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria
[mdn-module]: https://developer.mozilla.org/en-US/docs/WebAssembly/Reference/JavaScript_interface/Module

[safari-152]: https://developer.apple.com/documentation/safari-release-notes/safari-15_2-release-notes
[safari-164]: https://developer.apple.com/documentation/safari-release-notes/safari-16_4-release-notes
[safari-17]: https://developer.apple.com/documentation/safari-release-notes/safari-17-release-notes
[safari-272]: https://developer.apple.com/documentation/safari-release-notes/safari-27_2-release-notes
[safari-273]: https://developer.apple.com/documentation/safari-release-notes/safari-27_3-release-notes
[apple-screen]: https://support.apple.com/guide/iphone/change-the-screen-capture-settings-iph2d2500abc/ios
[apple-selection]: https://developer.apple.com/documentation/photosui/phpickerconfiguration-swift.struct/selectionlimit
[apple-iphone]: https://support.apple.com/en-us/125091
[apple-ipad]: https://support.apple.com/en-us/119891
[apple-share]: https://developer.apple.com/support/app-store/
[apple-eu]: https://developer.apple.com/support/alternative-browser-engines/
[apple-jp]: https://developer.apple.com/support/alternative-browser-engines-jp/
[wk-itp]: https://webkit.org/tracking-prevention/
[wk-storage]: https://webkit.org/blog/14403/updates-to-storage-policy/
[wk-clipboard]: https://webkit.org/blog/10855/async-clipboard-api/
[wk-private]: https://webkit.org/blog/15697/private-browsing-2-0/

[webdev-coop]: https://web.dev/articles/coop-coep
[webdev-size]: https://web.dev/articles/client-side-ai-performance
[cr-lifecycle]: https://developer.chrome.com/docs/web-platform/page-lifecycle-api
[cr-gpu121]: https://developer.chrome.com/blog/new-in-webgpu-121
[cr-gpu-tips]: https://developer.chrome.com/docs/web-platform/webgpu/troubleshooting-tips
[gpuweb-status]: https://github.com/gpuweb/gpuweb/wiki/Implementation-Status
[lighthouse]: https://github.com/GoogleChrome/lighthouse/blob/main/docs/throttling.md
[an-chooser]: https://developer.android.com/reference/android/webkit/WebChromeClient
[an-binder]: https://developer.android.com/reference/android/os/TransactionTooLargeException

[gh-pages]: https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages
[gh-limits]: https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits
[gh-https]: https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https
[gh-api]: https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api
[gh-raw]: https://github.blog/changelog/2025-05-08-updated-rate-limits-for-unauthenticated-requests/
[cf-pages]: https://developers.cloudflare.com/pages/
[cf-headers]: https://developers.cloudflare.com/pages/configuration/headers/
[cf-limits]: https://developers.cloudflare.com/pages/platform/limits/
[cf-pricing]: https://developers.cloudflare.com/pages/functions/pricing/
[cf-workers]: https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/
[nl-headers]: https://docs.netlify.com/manage/routing/headers/
[nl-credits]: https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/
[nl-faq]: https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/billing-faq-for-credit-based-plans/
[vc-config]: https://vercel.com/docs/project-configuration/vercel-json
[vc-hobby]: https://vercel.com/docs/plans/hobby
[vc-terms]: https://vercel.com/legal/terms
[fb-config]: https://firebase.google.com/docs/hosting/full-config
[fb-limits]: https://firebase.google.com/docs/hosting/usage-quotas-pricing
[az-config]: https://learn.microsoft.com/en-us/azure/static-web-apps/configuration
[az-limits]: https://learn.microsoft.com/en-us/azure/static-web-apps/quotas
[gl-pages]: https://docs.gitlab.com/user/project/pages/
[tracker-json]: https://pomasters.github.io/SyncPairsTracker/js/syncpairs.json
[tracker-repo]: https://github.com/pomasters/SyncPairsTracker
[jsdelivr]: https://github.com/jsdelivr/jsdelivr
[threejs]: https://threejs.org/

[samsung-screen]: https://eu.community.samsung.com/t5/tips-how-to/did-you-know-customize-your-screenshots/ba-p/14230096
[game-ios]: https://pokemonmasters-game.com/en-US/announcements/Notice_7110_1W_1
[almanac]: https://almanac.httparchive.org/en/2025/page-weight
[godot]: https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html
[jsquash]: https://github.com/jamsinclair/jSquash/tree/main/packages/png
[ort-wasm]: https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/ort-wasm-simd-threaded.wasm
[opencv-js]: https://docs.opencv.org/4.13.0/opencv.js
