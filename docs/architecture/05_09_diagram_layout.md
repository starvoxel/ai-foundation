---
section: '05.09'
title: 'Diagram layout'
lifecycle: published
tags: [diagrams, mermaid, layout]
key_files:
  - lib/commands/diagrams.js
  - lib/diagrams/fix.js
  - lib/diagrams/source.js
  - lib/diagrams/layout.js
  - lib/diagrams/in-page.js
  - lib/diagrams/browser.js
  - lib/diagrams/font.js
  - lib/diagrams/package.json
  - lib/diagrams/version.json
---

> `aif diagrams fix` makes Mermaid sequence diagrams read well on GitHub: box titles left aligned under their tab, and message text clear of lines.

## Overview Diagram

```mermaid
graph LR
  Command["commands/diagrams.js"]
  Fix["diagrams/fix.js"]
  Source["diagrams/source.js (pure)"]
  Layout["diagrams/layout.js (pure)"]
  Browser["diagrams/browser.js"]
  Page["diagrams/in-page.js"]
  Deps["mermaid + playwright\n(npm workspace)"]

  Command --> Fix & Source
  Fix --> Source & Layout
  Command --> Browser
  Browser --> Page & Deps
```

## Motivation

Mermaid has no setting for box title alignment and centres message text over its arrow, so it often lands on a lifeline. GitHub applies an init line's `themeCSS`, so the tool generates per-element offsets there instead of anyone maintaining them by hand.

## How one diagram is laid out

1. Lines are left unbroken unless very wide (GitHub shrinks a wide diagram), so Mermaid widens the lifeline gaps to fit them.
2. The diagram is rendered and measured. Each message moves to the free stretch within its arrow (a self-message beside its lifeline); a box's left edge moves to just before its first lifeline (or, where a note or text is in the way, far enough left for the title to fit before that line); all titles of a box start at the first position where they all fit, below the tab. A `box` grouping's title, which the extra margin pushes behind the participants, is moved back up.
3. It is rendered again and verified. Anything still crossed or overlapping, or not where it was meant to go (other CSS moving it too), is reported as unfixable. Before that, a text that fits nowhere or has a problem is broken with `<br/>`, narrower each time, and the diagram is laid out again.

Hand-written offsets (`transform`, `translate`, `text-anchor` on message, title and tab label text) are removed and replaced, from the init line or front matter, whose `themeCSS` moves to the init line; other styling stays. `themeCSS` set in both front matter and the init line, or holding `<` or `>`, is refused.

The tool owns its `themeCSS` block, `boxTextMargin` and an `%% aif-diagram v=… hash=…` comment, and keeps the author's other init settings; a diagram with problems is left unchanged. Only messages and titles are broken (not descriptions, comments or math); a file that is not UTF-8 is refused. `%% aif-diagram-allow: <reason>` skips a diagram.

## Important Interfaces

`runDiagrams()` takes the renderer as an injectable argument, and `fixDiagram()` takes a renderer object, so only `in-page.js` and `browser.js` need a browser.

## Constraints

- The Mermaid version must be the one GitHub renders (`version.json`); `openRenderer()` refuses another, and §5.07's daily check reports when GitHub moves.
- GitHub's drawing is reproduced, not Mermaid's defaults: the classic theme, lifeline gaps from Arial's widths, text drawn in Trebuchet (matched against github.com on Windows).
- Offsets are exact only for the font `fix` drew with, because Mermaid sizes lifeline gaps from the reader's font. `fix` draws with Trebuchet MS, Mermaid's first choice: on Linux it downloads it (checksum pinned, unpacked with `cabextract`, nothing from it executed) into the user's fonts; if there is none it warns and uses the fallbacks. Readers without it (Android, most Linux) may see drift.
- `mermaid` and `playwright` are left out of a light install (`npm ci --workspaces=false`). Playwright ships no browser: the first run downloads headless Chromium, or `AIF_CHROMIUM_PATH` names one.
- Diagram text is untrusted: it is rendered with Mermaid's `strict` security level and all page requests blocked.
- Mermaid silently drops an init value containing `<` or `>`, so the generated CSS uses neither.
