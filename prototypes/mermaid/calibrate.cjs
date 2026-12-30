// Throw-away: reads samples.md, writes PAGE.md (before/after) and prints a report.
// MERMAID_JS=/path/to/mermaid.min.js node calibrate.cjs [--shots dir]
const fs = require('fs');
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright');

const PAD = 10; // gap between box edge and title
const BELOW_TAB = 6; // extra room: GitHub draws the tab taller than a local render
const BASE = { sequence: { boxTextMargin: 20 } };
const init = (cfg) => `%%{init: ${JSON.stringify(cfg)}}%%`;

// Runs in the page: render, then read every title and the box it belongs to.
async function measure({ src, font }) {
  if (font) src = src.replace('"boxTextMargin":20}', `"boxTextMargin":20},"fontFamily":"${font}"`);
  mermaid.initialize({ startOnLoad: false });
  const host = document.getElementById('x');
  host.innerHTML = (await mermaid.render('m' + Math.random().toString(36).slice(2), src)).svg;
  const svg = host.querySelector('svg');
  const groups = [...svg.children].filter((c) => c.tagName === 'g');
  const titles = [];
  groups.forEach((g, i) => {
    const lines = [...g.querySelectorAll(':scope > .loopLine')];
    if (!lines.length) return;
    const left = Math.min(...lines.map((l) => l.x1.baseVal.value));
    const right = Math.max(...lines.map((l) => l.x2.baseVal.value));
    const tab = g.querySelector(':scope > .labelBox')?.getBBox();
    const label = g.querySelector(':scope > .labelText')?.getBBox();
    const labelDy = tab && label ? Math.round(tab.y + tab.height / 2 - (label.y + label.height / 2)) : 0;
    for (const t of g.querySelectorAll(':scope > .loopText, :scope > .sectionTitle')) {
      const bb = t.getBBox();
      titles.push({
        nth: i + 1, pos: [...g.children].indexOf(t) + 1, tags: [...g.children].filter((c) => c.tagName === 'text').indexOf(t) + 1,
        head: t.classList.contains('loopText'), text: t.textContent,
        x: +t.getAttribute('x'), y: bb.y, w: bb.width, h: bb.height, left, right, tabBottom: tab ? tab.y + tab.height : 0, labelDy,
      });
    }
  });
  const lifelines = [...svg.querySelectorAll('line.actor-line')].map((l) => l.x1.baseVal.value);
  return { titles, lifelines, width: svg.viewBox.baseVal.width };
}

// First x inside the box where a run of width w touches no lifeline; else just past the first one.
function placeTitle(left, right, w, lifelines) {
  const inside = lifelines.filter((l) => l > left && l < right).sort((a, b) => a - b);
  const starts = [left + PAD, ...inside.map((l) => l + PAD)];
  const clear = starts.find((x) => x + w < right - 4 && !inside.some((l) => l > x - 4 && l < x + w + 4));
  return clear ?? (inside.length ? inside[0] + PAD : left + PAD);
}

// The lines of one title (a <br/> gives several <text> elements) share one x.
function place({ titles, lifelines }) {
  const blocks = [];
  for (const t of titles) {
    const last = blocks.at(-1)?.at(-1);
    if (last && last.nth === t.nth && last.head === t.head && t.y - last.y < 1.6 * t.h) blocks.at(-1).push(t);
    else blocks.push([t]);
  }
  return blocks.flatMap((lines) => {
    const w = Math.max(...lines.map((t) => t.w));
    const target = placeTitle(lines[0].left, lines[0].right, w, lifelines);
    return lines.map((t) => ({ ...t, target, crossed: lifelines.some((l) => l > target && l < target + w) }));
  });
}

// No ">" or "<" anywhere: Mermaid silently drops an init value that contains one.
function css(placed) {
  const labels = new Map(placed.map((t) => [t.nth, t.labelDy]));
  const tabs = [...labels].map(([nth, dy]) => `g:nth-of-type(${nth}) .labelText{transform:translate(0px,${dy}px)}`).join('');
  return tabs + placed
    .map((t) => {
      const dx = Math.round(t.target - t.x);
      const dy = t.head ? Math.max(0, Math.round(t.tabBottom + BELOW_TAB - t.first)) : 0;
      const sel = `g:nth-of-type(${t.nth}) text:nth-of-type(${t.tags})`;
      return `${sel},${sel} tspan{text-anchor:start!important}${sel}{transform:translate(${dx}px,${dy}px)}`;
    })
    .join('');
}

(async () => {
  const md = fs.readFileSync('samples.md', 'utf8');
  const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  await page.setContent('<body style="margin:0;background:#fff"><div id=x></div>');
  await page.addScriptTag({ path: process.env.MERMAID_JS });
  console.log('mermaid', await page.evaluate(async () => (await mermaid.render('v', 'info')).svg.match(/v(\d+\.\d+\.\d+)/)?.[1]));
  const out = [
    '# Mermaid title alignment prototype', '',
    'Throw-away. "Before" is plain Mermaid; "After" has the generated init line.', '',
    '## GitHub\'s Mermaid version', '', '```mermaid', 'info', '```', '',
  ];
  console.log('name | titles | x drift with a wider font (px) | titles crossed by a lifeline | titles overlapping a message | init line chars');
  for (const [, name, src] of md.matchAll(/^## (.+)\n\n```mermaid\n([\s\S]*?)\n```/gm)) {
    const base = `${init(BASE)}\n${src}`;
    const m = await page.evaluate(measure, { src: base });
    const wide = await page.evaluate(measure, { src: base, font: 'DejaVu Sans Mono' });
    const placed = place(m);
    placed.forEach((t) => (t.first = placed.find((o) => o.nth === t.nth && o.head === t.head).y));
    const themeCSS = css(placed);
    const after = `${init({ ...BASE, themeCSS })}\n${src}`;
    // Verify the applied result: titles where intended, and overlapping no message or note.
    await page.evaluate(measure, { src: after });
    const check = await page.evaluate((expected) => {
      const svg = document.querySelector('#x svg');
      const o = svg.getBoundingClientRect();
      const scale = o.width / svg.viewBox.baseVal.width;
      const titles = [...svg.querySelectorAll('.loopText, .sectionTitle')].map((t) => t.getBoundingClientRect());
      const others = [...svg.querySelectorAll('.messageText, .noteText, line[class^="messageLine"], path[class^="messageLine"], rect.note')].map((e) => e.getBoundingClientRect());
      const hit = (a, b) => a.left < b.right && b.left < a.right && a.top + 2 < b.bottom && b.top + 2 < a.bottom;
      const tabs = [...svg.querySelectorAll('.labelBox')].map((e) => e.getBoundingClientRect());
      const offCentre = [...svg.querySelectorAll('.labelText')].filter((l, i) => {
        const r = l.getBoundingClientRect();
        return Math.abs((r.top + r.bottom) / 2 - (tabs[i].top + tabs[i].bottom) / 2) > 2;
      }).length;
      return {
        offCentre,
        onTab: titles.filter((r) => tabs.some((b) => hit(r, b))).length,
        misplaced: titles.filter((r, i) => Math.abs((r.left - o.left) / scale + svg.viewBox.baseVal.x - expected[i]) > 3).length,
        overlaps: titles.filter((r) => others.some((b) => hit(r, b))).length,
      };
    }, placed.map((t) => t.target));
    if (check.offCentre || check.onTab) console.log(`  !! ${name}: ${check.offCentre} label(s) off centre, ${check.onTab} title(s) on a tab`);
    if (check.misplaced) console.log(`  !! ${name}: ${check.misplaced} title(s) not where expected`);
    const drift = Math.max(0, ...m.titles.map((t, i) => Math.abs(t.left - t.x - (wide.titles[i].left - wide.titles[i].x))));
    const crossed = placed.filter((t) => t.crossed).length;
    console.log(`${name} | ${m.titles.length} | ${Math.round(drift)} | ${crossed} | ${check.overlaps} | ${after.indexOf('\n')}`);
    out.push(`## ${name}`, '', '**Before**', '', '```mermaid', src, '```', '', '**After**', '', '```mermaid', after, '```', '');
    if (shots) {
      await page.evaluate(measure, { src: after });
      await page.locator('#x svg').screenshot({ path: `${shots}/${name}.png` });
    }
  }
  // Stale offsets: reuse one diagram's init line after editing the diagram, without regenerating.
  const [, line, body] = out.join('\n').match(/## three-level-nesting[\s\S]*?\*\*After\*\*\n\n```mermaid\n(%%\{init.*)\n([\s\S]*?)\n```/);
  const edited = body
    .replace('participant Page', 'participant User\n  participant Page')
    .replace('  loop every queued save', '  opt first run\n    User->>Page: start\n  end\n  loop every queued save');
  out.push('## stale offsets (expected to look wrong)', '', '```mermaid', line, edited, '```', '');
  fs.writeFileSync('PAGE.md', out.join('\n'));
  await browser.close();
})();
