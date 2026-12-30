# Mermaid title alignment prototype

Throw-away: never merge. It tests whether generated `themeCSS` offsets left-align sequence diagram box titles on GitHub. View [PAGE.md](PAGE.md) in GitHub's file view.

Regenerate (needs Playwright and a local `mermaid.min.js`, neither a dependency of this repo):

```bash
python3 make-samples.py
# Use the Mermaid version GitHub runs (12.4.1 matched in testing).
MERMAID_JS=/path/to/mermaid.min.js node calibrate.cjs
```
