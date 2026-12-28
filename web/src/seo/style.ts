/**
 * The one stylesheet of every static page (inline, so a page is a single request). The content security policy
 * allows it by its SHA-256 hash (vite/securityHeaders.ts), so any change here changes the hash at build time
 * and nothing else has to be kept in step.
 *
 * Look (Faza 54-1, owner 2026-11-25: "imam top kartu ali onda… sve je nekako bezveze"): the pages are part of
 * the map's product, not documents beside it. The map's font (IBM Plex Sans, served from /fonts with its
 * OFL licence), the map's colours (app/tokens.css; the night is the map's dark theme), a bar on top in one
 * row like the map's, the heading and lead on the page itself and every section a card of its own, with
 * "On this page" beside long pages. Links that open the map are cards (`.doors`): the pages exist to lead there.
 *
 * Phone (Faza 31): tables scroll inside their own `.scroll` box instead of dragging the whole page sideways; a
 * number never parts from its unit in a table ("440 / MW"); definition lists become one column; the links of
 * the bar scroll sideways in a row of their own. Links and grey text keep 4.5:1 on the page and on a card.
 */
import { TECHNOLOGIES } from "../domain";
import { PALETTES, type Palette } from "../map/palette";

/** Each plant type's colour as a CSS variable, from the map's palette, so the pages and the map never part. */
function technologyColours(palette: Palette): string {
  return TECHNOLOGIES.map((technology) => `.t-${technology}{--c:${palette.technology[technology]}}`).join("");
}

/** The winter stripes' colours (air/winterDays.ts), a class per band of the day's particles. */
function dayColours(palette: Palette): string {
  return palette.air.days.pm25.map((colour, band) => `.d${String(band)}{--c:${colour}}`).join("");
}

/** The price page's fields (seo/energyPages.ts), a class per band of the hour's price. */
function priceColours(palette: Palette): string {
  return palette.priceBands.map((colour, band) => `.p${String(band)}{--c:${colour}}`).join("");
}

export const STATIC_STYLE = `
@font-face{font-family:"IBM Plex Sans";font-style:normal;font-weight:400;font-display:swap;src:url(/fonts/ibm-plex-sans-latin-400-normal.woff2) format("woff2");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
@font-face{font-family:"IBM Plex Sans";font-style:normal;font-weight:400;font-display:swap;src:url(/fonts/ibm-plex-sans-latin-ext-400-normal.woff2) format("woff2");unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF}
@font-face{font-family:"IBM Plex Sans";font-style:normal;font-weight:600;font-display:swap;src:url(/fonts/ibm-plex-sans-latin-600-normal.woff2) format("woff2");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
@font-face{font-family:"IBM Plex Sans";font-style:normal;font-weight:600;font-display:swap;src:url(/fonts/ibm-plex-sans-latin-ext-600-normal.woff2) format("woff2");unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF}
:root{--canvas:#dcdfe2;--surface:#eef0f1;--surface-2:#e4e7ea;--line:#c7cdd3;--ink:#1e262e;--muted:#56626d;--accent:#1d6a85;--accent-soft:rgba(31,111,139,.1);--warm:#b06612;--good:#226d49;--bad:#a3372f;--shadow:0 1px 2px rgba(30,38,46,.08),0 8px 24px rgba(30,38,46,.1);--font:"IBM Plex Sans",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color-scheme:light dark}
@media(prefers-color-scheme:dark){:root{--canvas:#22282e;--surface:#2e353c;--surface-2:#363e46;--line:#46505a;--ink:#e6eaee;--muted:#a9b4be;--accent:#74c0da;--accent-soft:rgba(95,176,204,.14);--warm:#ffc680;--good:#6fc39a;--bad:#e8897f;--shadow:0 1px 2px rgba(0,0,0,.3),0 10px 28px rgba(0,0,0,.35)}}
*{box-sizing:border-box}html{scroll-padding-top:76px}
body{margin:0;min-height:100vh;display:flex;flex-direction:column;background:var(--canvas);color:var(--ink);font:400 16px/1.6 var(--font);-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
a{color:var(--accent)}
.bar,main{width:100%;max-width:1180px;margin:0 auto;padding-left:24px;padding-right:24px}
.top{position:sticky;top:0;z-index:10;border-bottom:1px solid var(--line);background:var(--surface)}
@supports(backdrop-filter:blur(1px)){.top{background:color-mix(in srgb,var(--surface) 86%,transparent);backdrop-filter:blur(14px) saturate(1.3)}}
.top .bar{display:flex;align-items:center;gap:6px 14px;min-height:60px}
.logo{display:flex;align-items:baseline;gap:10px;margin-right:auto;color:var(--ink);text-decoration:none;white-space:nowrap}
.logo b{position:relative;font-size:19px;font-weight:600;letter-spacing:-.02em}.logo b::after{content:"";position:absolute;left:0;bottom:-5px;width:100%;height:2px;border-radius:2px;background:linear-gradient(90deg,#ffc680,#5fb0cc)}
.logo span{color:var(--muted);font-size:13px}
.top a svg,.top summary svg{flex:none}
.primary{display:flex;align-items:center;gap:2px}
.primary a,.more summary,.lang{display:inline-flex;align-items:center;gap:7px;padding:7px 11px;border-radius:9px;color:var(--ink);font-size:14.5px;font-weight:600;text-decoration:none;white-space:nowrap}
.primary a svg,.lang svg{color:var(--muted)}
.primary a:hover,.more summary:hover,.lang:hover,.more[open] summary{background:var(--accent-soft)}
.primary a[aria-current]{background:var(--accent-soft);color:var(--accent)}.primary a[aria-current] svg{color:var(--accent)}
.primary .phone{display:none}
.more{position:relative}.more summary{list-style:none;cursor:pointer}.more summary::-webkit-details-marker{display:none}.more summary::after{content:"";width:6px;height:6px;margin:0 2px 3px 2px;border-right:2px solid var(--muted);border-bottom:2px solid var(--muted);transform:rotate(45deg)}
.more>div{position:absolute;right:0;top:calc(100% + 8px);display:grid;gap:2px;min-width:220px;padding:6px;border:1px solid var(--line);border-radius:12px;background:var(--surface);box-shadow:var(--shadow)}
.more>div a{padding:9px 10px}
.open-map{display:inline-flex;align-items:center;gap:8px;padding:8px 14px;border-radius:10px;background:var(--accent);color:var(--surface);font-size:14.5px;font-weight:600;text-decoration:none;white-space:nowrap}.open-map:hover{filter:brightness(1.08)}
.top a:focus-visible,.top summary:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
main{flex:1;padding-top:30px;padding-bottom:40px}
.hero{max-width:820px;margin-bottom:24px}
h1{margin:0;font-size:clamp(28px,3.6vw,40px);font-weight:600;line-height:1.12;letter-spacing:-.025em}
.lead{margin-top:14px;color:var(--muted);font-size:17.5px;line-height:1.6}.lead p{margin:.5em 0 0}.lead p:first-child{margin-top:0}
.body{display:grid;grid-template-columns:minmax(0,1fr);gap:28px;align-items:start}
.body.with-side{grid-template-columns:minmax(0,1fr) 260px}
.content{min-width:0;display:grid;grid-template-columns:minmax(0,1fr);gap:18px}.content>*{margin:0}
.content>section{padding:22px 26px;border:1px solid var(--line);border-radius:16px;background:var(--surface);box-shadow:var(--shadow);overflow-wrap:break-word}
.content>section>:last-child{margin-bottom:0}
section p,section li{max-width:72ch}
h2{margin:0 0 10px;font-size:21px;font-weight:600;line-height:1.25;letter-spacing:-.01em}h3{font-size:17px;font-weight:600;margin:22px 0 4px}h3+p{margin-top:0}
.side{position:sticky;top:84px}
.toc{padding:16px 16px 12px;border:1px solid var(--line);border-radius:14px;background:var(--surface)}
.toc p{margin:0 0 8px 8px;color:var(--muted);font-size:12.5px;font-weight:600;letter-spacing:.06em;text-transform:uppercase}
.toc ol{margin:0;padding:0;list-style:none;display:grid;gap:1px}.toc a{display:block;padding:6px 8px;border-radius:8px;color:var(--ink);font-size:14.5px;line-height:1.35;text-decoration:none}.toc a:hover{background:var(--accent-soft);color:var(--accent)}
.scroll{overflow-x:auto;margin:8px 0}.scroll>table{margin:0}.scroll:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
table{border-collapse:collapse;width:100%;margin:8px 0;font-size:15px}th,td{padding:8px 10px;border-bottom:1px solid var(--line);text-align:left}thead th{color:var(--muted);font-size:13.5px;font-weight:600}tbody tr:hover{background:var(--accent-soft)}
.num{text-align:right;font-variant-numeric:tabular-nums}.api dt{color:var(--ink);font-weight:400}.api dt code{font-size:14px;word-break:break-all}.api .method,.api .format{display:inline-block;padding:0 6px;border:1px solid var(--line);border-radius:4px;font-size:12px;font-weight:600;color:var(--muted)}.api .method{color:var(--accent)}td.num{white-space:nowrap}tbody th{font-weight:400;text-align:left}
dl{display:grid;grid-template-columns:fit-content(45%) minmax(0,1fr);gap:8px 20px;margin:8px 0}dt{color:var(--muted);overflow-wrap:anywhere}dd{margin:0;overflow-wrap:anywhere}
.doors{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px}.doors li{position:relative;max-width:none;margin:0;padding:16px 18px;border:1px solid var(--line);border-radius:14px;background:var(--surface);box-shadow:var(--shadow);transition:border-color .15s,transform .15s,box-shadow .15s}.doors li:hover{border-color:var(--accent);transform:translateY(-2px)}.doors a{display:block;font-weight:600;text-decoration:none}.doors a::before{content:"";position:absolute;inset:0}.doors a::after{content:" →"}.doors span{display:block;margin-top:4px;color:var(--muted);font-size:14.5px;line-height:1.45}.doors svg{float:left;margin:3px 9px 0 0;color:var(--warm)}.doors em{display:inline-block;margin-top:12px;padding:5px 12px;border:1px solid var(--accent);border-radius:999px;color:var(--accent);font-size:13px;font-style:normal;font-weight:600;transition:background-color .15s,color .15s}.doors li:hover em,.doors li:focus-within em{background:var(--accent);color:var(--surface)}.doors a:focus-visible{outline:none}.doors li:focus-within{outline:2px solid var(--accent);outline-offset:2px}
section .doors li{background:var(--surface-2);box-shadow:none}
.glossary{display:grid;gap:6px;margin:10px 0}.glossary details{border:1px solid var(--line);border-radius:10px;background:var(--surface-2)}.glossary summary{padding:10px 14px;font-weight:600;cursor:pointer}.glossary details[open] summary{border-bottom:1px solid var(--line)}.glossary p{margin:0;padding:10px 14px;max-width:none}.glossary summary:focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-radius:10px}
.callout{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;max-width:none;margin:14px 0;padding:14px 16px;border:1px solid var(--line);border-radius:12px;background:var(--surface-2)}.lead .callout{background:var(--surface)}.callout svg{flex:none;color:var(--warm)}.callout span{flex:1 1 240px}.callout a{flex:none;padding:8px 14px;border-radius:9px;background:var(--accent);color:var(--surface);font-weight:600;text-decoration:none}.callout a:hover{filter:brightness(1.08)}
.now{display:grid;gap:6px;margin:14px 0;padding:14px 16px;border:1px solid var(--line);border-left:3px solid var(--muted);border-radius:12px;background:var(--surface)}.now[hidden],.now [hidden]{display:none}.now[data-band=high]{border-left-color:${PALETTES.dark.green.high}}.now[data-band=mid]{border-left-color:${PALETTES.dark.green.mid}}.now[data-band=low]{border-left-color:${PALETTES.dark.green.low}}.now-title{color:var(--muted);font-size:13px;font-weight:600;letter-spacing:.04em;text-transform:uppercase}.now-share{display:flex;align-items:center;gap:10px;font-size:20px;font-weight:600}.now-share b{font-size:30px;letter-spacing:-.02em}.now-share i{flex:none;width:12px;height:12px;border-radius:50%;background:var(--muted)}.now[data-band=high] .now-share i{background:${PALETTES.dark.green.high}}.now[data-band=mid] .now-share i{background:${PALETTES.dark.green.mid}}.now[data-band=low] .now-share i{background:${PALETTES.dark.green.low}}.now-price em{display:none;font-style:normal;font-weight:600}.now-price[data-free=true] em{display:inline}.now-source{color:var(--muted);font-size:13px}.now-source b{font-weight:400}
.support{display:flex;flex-wrap:wrap;align-items:center;gap:14px 20px;margin:14px 0;padding:16px;border:1px solid var(--line);border-radius:12px;background:var(--surface-2)}.support img{flex:none;border-radius:10px;background:#fff}.support p{margin:.3em 0}
${technologyColours(PALETTES.light)}${dayColours(PALETTES.light)}${priceColours(PALETTES.light)}
@media(prefers-color-scheme:dark){${technologyColours(PALETTES.dark)}${dayColours(PALETTES.dark)}${priceColours(PALETTES.dark)}}
/* the duel (reports/duel.ts): two countries back to back, the source between them */
.duel{display:block;width:100%;border:0;margin:8px 0}.duel caption{display:block;padding:0 0 8px;color:var(--muted);font-size:13px;text-align:center}.duel thead,.duel tbody{display:block}.duel tr{display:grid;grid-template-columns:minmax(0,1fr) 150px minmax(0,1fr);align-items:center;margin-bottom:5px;border:0;background:none}
.duel th,.duel td{display:block;position:static;padding:0;border:0;background:none;color:var(--ink);font-size:15px;font-weight:600;text-align:center;white-space:normal}.duel thead th:first-child{text-align:right}.duel thead th:last-child{text-align:left}.duel tbody td{display:grid;grid-template-columns:58px minmax(0,1fr);gap:8px;align-items:center;font-weight:400;text-align:left}.duel tbody td:first-child{grid-template-columns:minmax(0,1fr) 58px;text-align:right}
.duel svg{display:block;width:100%;height:26px}.duel rect{fill:var(--c)}
@media(max-width:640px){.duel tr{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:2px 20px;margin-bottom:9px}.duel tbody th{grid-row:1;grid-column:1/-1}.duel tbody td{grid-row:2;grid-template-columns:54px minmax(0,1fr);gap:6px}.duel tbody td:first-child{grid-template-columns:minmax(0,1fr) 54px}.duel thead td{display:none}.duel svg{height:20px}}
/* the borders month by month (seo/borderMonths.ts): the radio buttons come first, then their labels and panels in the same order */
.f-in{--c:var(--accent)}.f-out{--c:var(--warm)}.months{position:relative;margin:4px 0 10px}.months>input{position:absolute;top:0;left:0;width:1px;height:1px;margin:0;opacity:0;pointer-events:none}
.pick{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:4px}.pick label{padding:6px 2px 4px;border:1px solid transparent;border-radius:10px;color:var(--muted);font-size:13px;text-align:center;cursor:pointer}.pick label:hover{background:var(--accent-soft)}.pick svg{display:block;width:60%;height:64px;margin:0 auto 4px}.pick rect{fill:var(--c)}
.panels>div{display:none}.panels h3{margin:14px 0 8px;font-size:19px}@media(min-width:641px){.panels .duel tr{grid-template-columns:minmax(0,1fr) 174px minmax(0,1fr)}}.panels .duel thead tr{margin-bottom:8px}
${Array.from({ length: 12 }, (_, index) => {
  const nth = `.months>input:nth-of-type(${String(index + 1)})`;
  const at = `:nth-child(${String(index + 1)})`;
  return `${nth}:checked~.panels>${at}{display:block}${nth}:checked~.pick>${at}{border-color:var(--accent);background:var(--accent-soft);color:var(--ink);font-weight:600}${nth}:focus-visible~.pick>${at}{outline:2px solid var(--accent);outline-offset:2px}${nth}:disabled~.pick>${at}{cursor:default;background:none;opacity:.6}`;
}).join("")}
@media(max-width:640px){.pick{grid-template-columns:repeat(6,minmax(0,1fr))}.pick svg{height:44px}.panels h3{font-size:17px}.panels .duel thead th:nth-child(2){display:none}}
/* the grid to keep at 50 hertz (seo/gridPlay.ts), dark in both themes like the night it shows; then the page's chapters */
.grid-play{margin:0 0 26px;border:1px solid var(--line);border-radius:16px;background:var(--surface);box-shadow:var(--shadow);overflow:hidden}.stage{padding-top:22px;background:#16283a;color:#f2f6f8}.hz{display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px 40px;padding:0 26px}.hz h2{flex:1 1 300px;margin:0;font-size:clamp(26px,3.4vw,42px);line-height:1.1;letter-spacing:-.02em}.hz>div{flex:0 1 380px}.hz strong{display:block;font-size:clamp(38px,4.6vw,58px);line-height:1;letter-spacing:-.03em;font-variant-numeric:tabular-nums;white-space:nowrap;color:#ffc75f}.hz p{min-height:3.2em;margin:6px 0 0;line-height:1.5}
[data-verdict=balance] .hz strong,[data-verdict=small] .hz strong{color:#8fe0b8}[data-verdict=shed] .hz strong,[data-verdict=collapse] .hz strong{color:#ff9d8a}
.hz-scale{position:relative;margin:12px 26px 0;padding-top:8px}.hz-scale svg{display:block;width:100%;height:12px}.hz-scale i{position:absolute;top:0;left:50%;width:6px;height:28px;margin-left:-3px;background:#fff;transition:left .4s}.hz-scale p{display:flex;justify-content:space-between;max-width:none;margin:12px 0 0;font-size:13px}.hz-scale span{width:0;display:flex;justify-content:center}.town{display:block;width:100%;height:auto;margin-top:6px}.town [data-rotor]{transition:transform 1.2s ease-out}
.grid-play fieldset{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:18px 44px;margin:0;padding:20px 26px 0;border:0;min-width:0}.grid-play fieldset:disabled{visibility:hidden}.grid-play h3{margin:0 0 10px;font-size:20px}.grid-play b{font-variant-numeric:tabular-nums}.grid-play label{display:grid;grid-template-columns:1fr auto;font-weight:600}.grid-play input{grid-column:1/-1;width:100%;height:40px;margin:0;accent-color:var(--accent);cursor:pointer}
.grid-play button{min-height:48px;padding:8px 14px;border:2px solid var(--muted);border-radius:10px;background:none;color:var(--ink);font:inherit;font-weight:600;cursor:pointer}.loads{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:8px}.loads button{display:flex;justify-content:space-between;gap:10px;align-items:center;text-align:left;line-height:1.25}.loads span:last-child{white-space:nowrap;font-weight:400}.loads [aria-pressed=true]{border-color:#d99a2b;background:#ffd778;color:#1e262e}.acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}.grid-play .acts button{border-color:var(--accent);color:var(--accent)}.grid-play .acts button:first-child{background:var(--accent);color:var(--surface)}.grid-play :focus-visible{outline:3px solid var(--warm);outline-offset:2px}.made-up{max-width:78ch;margin:0;padding:16px 26px 20px;color:var(--muted);font-size:14.5px}
.chapters{margin:0 0 26px}.chapters>p{margin:0 0 12px;font-size:clamp(22px,2.6vw,30px);font-weight:600;letter-spacing:-.015em}.chapters>div{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:20px 30px}.chapters div div p{margin:0 0 6px;font-size:17px;font-weight:600}.chapters ul{margin:0;padding:0;list-style:none}.chapters a{display:flex;align-items:center;min-height:44px;padding:6px 0;border-top:1px solid var(--line);color:var(--ink);line-height:1.3;text-decoration:none}.chapters a:hover{color:var(--accent)}
@media(scripting:none){.grid-play fieldset{display:none}}@media(prefers-reduced-motion:reduce){.hz-scale i,.town [data-rotor]{transition:none}}@media(max-width:640px){.stage{padding-top:16px}.hz{padding:0 16px}.hz p{min-height:4.6em}.hz-scale{margin:8px 24px 0}.grid-play fieldset{padding:16px 16px 0}.made-up{padding:14px 16px 16px}}
/* the day in colour (seo/energyPages.ts): a row per country, a field per hour, the day's average */
.hours{margin:8px 0;color:var(--muted);font-size:13px}.hours>div:not(.key){display:grid;grid-template-columns:82px minmax(0,1fr) 54px;gap:8px;align-items:center;margin-top:3px}.hours>div>div{display:flex;gap:1px}.hours>div>div>i{flex:1 1 0;min-width:0;height:30px;background:var(--c,none)}.hours b{color:var(--ink);font-size:15px;font-weight:600;text-align:right}
.hours .ax i{height:auto;font-style:normal;white-space:nowrap}.hours .ax>span{text-align:right}.hours .x{position:relative;outline:2px solid var(--ink);outline-offset:1px;z-index:1}.hours .key{display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:12px}.hours .key span{display:inline-flex;align-items:center;gap:6px}.hours .key i{width:14px;height:14px;background:var(--c)}
@media(max-width:640px){.hours>div:not(.key){grid-template-columns:72px minmax(0,1fr) 46px}.hours>div>div{gap:0}}
/* the winter in colour (air/winterDays.ts): a row per winter, a stripe per day, the count of days over the limit */
.days{margin:14px 0 6px;color:var(--muted);font-size:13px}.days>div{display:grid;grid-template-columns:62px minmax(0,1fr) 34px;gap:8px;align-items:center;margin-top:2px}.days svg{display:block;width:100%;height:24px}.days path{fill:var(--c)}.days b{color:var(--ink);font-size:15px;font-weight:600;text-align:right}
.days .mon{grid-template-columns:70px minmax(0,31fr) minmax(0,31fr) minmax(0,29fr) 42px;gap:0}.days .key{display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:10px}.days .key span{display:inline-flex;align-items:center;gap:6px}.days .key i{width:14px;height:14px;background:var(--c)}
/* the year in colour (seo/greenDays.ts): a row per month, a stripe per day, the renewable share */
.green,.versus{margin:0 0 26px}:is(.green,.versus) h2{max-width:34ch;margin:0 0 10px;font-size:clamp(26px,3.4vw,40px);line-height:1.14;letter-spacing:-.02em}:is(.green,.versus) p{max-width:78ch}:is(.green,.versus) .from{color:var(--muted);font-size:14.5px}.days.year>div:not(.key){grid-template-columns:44px minmax(0,1fr) 52px}.days.year>div.mon:not(.key){grid-template-columns:52px minmax(0,10fr) minmax(0,10fr) minmax(0,11fr) 60px}
.g0{--c:color-mix(in srgb,var(--good) 30%,var(--surface))}.g1{--c:color-mix(in srgb,var(--good) 48%,var(--surface))}.g2{--c:color-mix(in srgb,var(--good) 66%,var(--surface))}.g3{--c:color-mix(in srgb,var(--good) 88%,var(--surface))}.g4{--c:color-mix(in srgb,var(--good) 62%,var(--ink))}.days .none{border:1px solid var(--muted);background:none}
rect[class^=t-]{fill:var(--c)}i[class^=t-]{background:var(--c)}
.mapfig{margin:0 0 14px}.mapfig svg{display:block;margin:0 auto;width:auto;height:auto;max-width:100%;max-height:460px;border-radius:12px;background:color-mix(in srgb,var(--accent) 22%,var(--canvas))}.mapfig path{stroke-linejoin:round;vector-effect:non-scaling-stroke}.mapfig .nb{fill:var(--surface-2);stroke:var(--line);stroke-width:1}.mapfig .own{fill:var(--surface);stroke:var(--muted);stroke-width:1.5}.mapfig circle{fill-opacity:.8;stroke:var(--surface);stroke-width:1;vector-effect:non-scaling-stroke}.mapfig circle[class^=t-]{fill:var(--c)}.mapfig .dot{fill:var(--accent)}.mapfig figcaption{margin-top:6px;color:var(--muted);font-size:14px}
/* N-1 (plan N-1): four pictures of a made-up network, two by two where there is room for no more; drawn in the
   build (gridN1.ts), dashed is out of service, faded has no power. The labels sit on the plant and city colours. */
.n1{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:12px;margin:12px 0}.n1 figure{margin:0;padding:12px 14px;border:1px solid var(--line);border-radius:12px;background:var(--surface-2)}.n1 svg{display:block;width:100%;height:auto}.n1 figcaption p{margin:8px 0 0;font-size:14.5px;line-height:1.45}
.n1 .ln{stroke:var(--muted);stroke-width:2.5;stroke-linecap:round}.n1 .ln.out{stroke:var(--bad);stroke-dasharray:5 5}.n1 .off{opacity:.3}.n1 .nd rect,.n1 .nd circle{stroke:var(--surface-2);stroke-width:2}.n1 .plant rect{fill:var(--warm)}.n1 .substation circle{fill:var(--ink)}.n1 .city rect{fill:var(--accent)}.n1 .nd.out circle{fill:var(--surface-2);stroke:var(--bad);stroke-dasharray:3 2}.n1 text{fill:var(--surface);font-size:11px;font-weight:600;text-anchor:middle;dominant-baseline:central}.n1-key{color:var(--muted);font-size:14.5px}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px;margin:0 0 22px}
.kpi{padding:16px 18px;border:1px solid var(--line);border-radius:14px;background:var(--surface);box-shadow:var(--shadow)}.kpi.main{background:linear-gradient(135deg,color-mix(in srgb,var(--good) 20%,var(--surface)),var(--surface) 70%)}
.kpi p{margin:0;color:var(--muted);font-size:13.5px;line-height:1.45}.kpi .label{font-weight:600}
.kpi .big{margin:6px 0 4px;color:var(--ink);font-size:36px;font-weight:600;line-height:1;letter-spacing:-.02em;font-variant-numeric:tabular-nums}.kpi .big small{margin-left:4px;color:var(--muted);font-size:17px;letter-spacing:0}
.kpis.plain .kpi{padding:12px 0 0;border:0;border-top:2px solid var(--line);border-radius:0;background:none;box-shadow:none}
/* the way to the 2030 target (seo/transition.ts): measured columns, the target's line and the gap between them */
.goal{margin:0 0 26px}.goal h2{max-width:34ch;margin:0 0 10px;font-size:clamp(26px,3.6vw,44px);line-height:1.12;letter-spacing:-.02em}.goal p{max-width:74ch}.goal .from{margin:10px 0 0;color:var(--muted);font-size:14.5px}.to-target{margin-top:18px}.to-target svg{display:block;width:100%;height:320px;border-bottom:1px solid var(--muted);overflow:visible}.to-target .col{fill:color-mix(in srgb,var(--good) 42%,var(--surface-2))}.to-target .col.cur{fill:var(--good)}.to-target .gap{fill:color-mix(in srgb,var(--warm) 16%,transparent);stroke:var(--warm);stroke-width:1.5;stroke-dasharray:5 4}.to-target line{stroke:var(--ink);stroke-width:2}.to-target text{fill:var(--ink);font-size:16px;font-weight:600}.to-target .ticks{margin-top:6px;grid-auto-columns:minmax(0,1fr)}@media(max-width:640px){.to-target svg{height:260px}.to-target text{font-size:14px}}
.delta{font-weight:600;white-space:nowrap}.delta b{font-size:.85em}.delta.good{color:var(--good)}.delta.bad{color:var(--bad)}.delta.neutral{color:var(--ink)}
.mix svg,.sbar svg,.columns svg,.rbar svg{display:block;width:100%}
.mix{margin:4px 0 16px}.mix svg{height:16px;border-radius:8px;overflow:hidden}
.sources{display:grid;gap:9px}.srow{display:grid;grid-template-columns:minmax(120px,170px) minmax(0,1fr) 120px 76px;gap:14px;align-items:center}
.sname{display:flex;align-items:center;gap:8px;font-weight:600;font-size:15px;line-height:1.2}.sname i,.key i{flex:none;width:10px;height:10px;border-radius:3px}
.sbar svg{height:21px}.sbar .was{fill:var(--muted);opacity:.5}
.sval{display:grid;text-align:right;line-height:1.2;font-variant-numeric:tabular-nums}.sval b{font-size:15.5px}.sval small{color:var(--muted);font-size:12.5px}
.schg{text-align:right;color:var(--muted);font-size:13.5px;font-weight:600;white-space:nowrap}
.key{display:flex;flex-wrap:wrap;gap:6px 18px;margin-top:6px;color:var(--muted);font-size:13px}.key span{display:inline-flex;align-items:center;gap:7px}.key i.cur{width:18px;height:9px;background:var(--accent)}.key i.was{width:18px;height:4px;background:var(--muted);opacity:.5}.key i.high{background:var(--good)}.key i.low{background:var(--warm)}
.columns{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 10px;margin:12px 0 4px}
.columns .axis{display:flex;flex-direction:column;justify-content:space-between;color:var(--muted);font-size:12px;line-height:1;text-align:right}
.columns svg{height:200px}.columns .grid line{stroke:var(--line);stroke-width:1;vector-effect:non-scaling-stroke}
.columns .col{fill:color-mix(in srgb,var(--good) 42%,var(--surface-2))}.columns .col.prev{fill:color-mix(in srgb,var(--good) 72%,var(--surface-2))}.columns .col.cur{fill:var(--good)}.columns .col.low{fill:var(--warm)}.columns.neutral .col{fill:color-mix(in srgb,var(--accent) 38%,var(--surface-2))}.columns.neutral .col.cur{fill:var(--accent)}
.columns.ranged .col.cur{fill:var(--accent)}.columns.ranged .ticks{grid-auto-columns:minmax(0,1fr)}.columns .rng{fill:color-mix(in srgb,var(--accent) 22%,var(--surface-2));stroke:color-mix(in srgb,var(--accent) 55%,var(--surface-2));stroke-width:1;stroke-dasharray:3 3;vector-effect:non-scaling-stroke}.columns .mid{stroke:var(--accent);stroke-width:2;vector-effect:non-scaling-stroke}
.rkey{display:flex;flex-wrap:wrap;gap:4px 14px;align-items:center;color:var(--muted);font-size:12px;margin:2px 0 8px}.rkey i{display:inline-block;width:14px;height:10px;border-radius:2px;margin-right:4px;vertical-align:-1px}.rkey .k-col{background:var(--accent)}.rkey .k-rng{background:color-mix(in srgb,var(--accent) 22%,var(--surface-2));outline:1px dashed color-mix(in srgb,var(--accent) 55%,var(--surface-2))}.rkey .k-mid{height:2px;background:var(--accent)}
.ticks{grid-column:2;display:grid;grid-auto-flow:column;grid-auto-columns:1fr;color:var(--muted);font-size:12px;text-align:center;white-space:nowrap}.ticks span{overflow:visible}.ticks .cur{color:var(--ink);font-weight:600}
.ranking{display:grid;gap:4px}.rrow{display:grid;grid-template-columns:minmax(120px,190px) minmax(0,1fr) 160px;gap:14px;align-items:center;padding:7px 10px;border-radius:10px}.rrow.own{background:var(--accent-soft)}@media(min-width:641px){.ranking.wide .rrow{grid-template-columns:minmax(110px,170px) minmax(0,1fr) 230px}}
.rname a{color:var(--ink);font-weight:600;text-decoration:none}.rname a:hover{color:var(--accent)}.rbar svg{height:10px}.rbar .track{fill:var(--surface-2)}.rbar .fill{fill:var(--good)}
details.data{margin-top:14px;padding-top:10px;border-top:1px solid var(--line)}details.data summary{color:var(--accent);font-weight:600;cursor:pointer}details.data summary:focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-radius:6px}
/* a motorway with a lane for each direction (motorwayPages.ts); fast, slower and unknown differ in shape too */
.road{margin:4px 0 14px;font-size:13px}.road .ends{display:flex;justify-content:space-between;gap:12px;max-width:none;margin:0;color:var(--muted)}.road svg{display:block;width:100%;height:52px;overflow:visible}.road path{fill:none;stroke-linecap:round;vector-effect:non-scaling-stroke}.road .lane{stroke:var(--line);stroke-width:4;stroke-linecap:butt}.road .gap{stroke:var(--warm);stroke-width:4;stroke-linecap:butt;stroke-dasharray:7 4}.road path.edge{stroke:var(--surface);stroke-width:16}.road path.fast{stroke:var(--good);stroke-width:13}.road path.slower{stroke:var(--muted);stroke-width:8}.road path.unknown{stroke:var(--muted);stroke-width:12}.road path.hole{stroke:var(--surface);stroke-width:7}
.road .key{margin-top:10px}.road .key i{width:12px;height:12px;border-radius:50%}.road i.fast{background:var(--good)}.road .key i.slower{width:8px;height:8px;background:var(--muted)}.road i.unknown{border:2.5px solid var(--muted)}.road .key i.longest{width:18px;height:0;border-top:4px dashed var(--warm);border-radius:0}
@media(max-width:640px){.road path.edge{stroke-width:12}.road path.fast{stroke-width:9}.road path.slower{stroke-width:6}.road path.unknown{stroke-width:9}.road path.hole{stroke-width:5}}
/* the rest of a long lesson (learnPages.ts); paper has nothing to click, so there it is open */
.lesson{margin:12px 0 16px;border:1px solid var(--line);border-radius:10px}.lesson>summary{padding:11px 14px;color:var(--accent);font-weight:600;cursor:pointer}.lesson[open]{padding:0 14px 6px}.lesson[open]>summary{margin:0 -14px}.lesson>summary:focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-radius:10px}@media print{.lesson::details-content{content-visibility:visible;block-size:auto}}
/* a line over the years (charts.ts, monthLine) and the same chart small, one per country */
.line path{fill:none;stroke:var(--accent);stroke-width:2;stroke-linejoin:round;vector-effect:non-scaling-stroke}.line .ref line{stroke:var(--ink);stroke-width:1.5;stroke-dasharray:6 4;vector-effect:non-scaling-stroke}.line .dot{stroke:var(--accent);stroke-width:9;stroke-linecap:round;vector-effect:non-scaling-stroke}.line .axis .cur{color:var(--ink);font-weight:600}.line svg{overflow:visible}
.multiples{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:16px 28px;margin:12px 0}.multiples figure{margin:0}.multiples svg{height:130px}.multiples figcaption{font-size:14.5px}.multiples figcaption span{color:var(--muted)}
@media(max-width:640px){.kpis{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.kpi{padding:13px 14px}.kpi:last-child:nth-child(odd){grid-column:1/-1}.kpi .big{font-size:28px}.kpi .big small{font-size:14px}
.srow{grid-template-columns:minmax(0,1fr) auto;gap:2px 10px}.srow .sbar{grid-column:1/-1;grid-row:2}.srow .sval{grid-column:1;grid-row:3;display:flex;gap:8px;align-items:baseline;text-align:left}.srow .schg{grid-column:2;grid-row:1}
.rrow{grid-template-columns:minmax(0,1fr) auto;gap:4px 10px;padding:7px 8px}.rrow .rbar{grid-column:1/-1;grid-row:2}.ranking.wide .sval{display:contents}.ranking.wide .sval small{grid-column:1/-1;grid-row:3}
.columns svg{height:150px}.ticks{font-size:11px;grid-auto-columns:minmax(0,1fr)}.ticks span{justify-self:center}.ticks .minor{visibility:hidden}}
@media(prefers-reduced-motion:reduce){.doors li,.doors em{transition:none}.doors li:hover{transform:none}}
pre{overflow:auto;padding:10px 12px;border-radius:8px;background:var(--surface-2);font-size:14px}
.content>.cite{background:transparent;box-shadow:none;border-style:dashed}.cite h2{font-size:17px;color:var(--muted)}.cite p{font-size:14.5px}
nav.crumbs{font-size:14px;color:var(--muted);margin:0 0 14px}nav.crumbs a{color:var(--muted)}nav.crumbs ol{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:4px}
nav.crumbs li+li::before{content:"›";margin-right:4px;color:var(--muted)}
footer{margin-top:auto;border-top:1px solid var(--line);background:var(--surface);color:var(--muted);font-size:14px}footer .bar{padding-top:18px;padding-bottom:22px}footer p{margin:.4em 0}footer a{color:var(--muted)}footer a:hover{color:var(--accent)}
.toc-here{display:none}
/* Faza 54-4: sentences as cards, links as a grid, numbered steps, the glossary in two columns on a wide screen */
ul.facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px;margin:10px 0;padding:0;list-style:none}ul.facts li{max-width:none;margin:0;padding:12px 14px 12px 16px;border:1px solid var(--line);border-left:3px solid var(--warm);border-radius:10px;background:var(--surface-2);line-height:1.5}
ul.links{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0;padding:0;list-style:none}ul.links li{margin:0}ul.links a{display:inline-flex;padding:7px 13px;border:1px solid var(--line);border-radius:999px;background:var(--surface-2);color:var(--ink);font-weight:600;font-size:14.5px;text-decoration:none}ul.links a:hover{border-color:var(--accent);color:var(--accent)}
ol.steps{counter-reset:step;display:grid;gap:12px;margin:12px 0;padding:0;list-style:none}ol.steps li{counter-increment:step;position:relative;max-width:72ch;margin:0;padding-left:44px;line-height:1.55}ol.steps li::before{content:counter(step);position:absolute;left:0;top:-1px;display:grid;place-items:center;width:30px;height:30px;border-radius:50%;background:var(--accent-soft);color:var(--accent);font-weight:600;font-size:14.5px}
@media(min-width:1040px){.glossary{grid-template-columns:repeat(2,minmax(0,1fr));align-items:start}}
@media(max-width:1040px){.body.with-side{grid-template-columns:minmax(0,1fr)}.side{display:none}.logo span{display:none}.toc-here{display:block;border:1px solid var(--line);border-radius:14px;background:var(--surface)}.toc-here summary{padding:12px 16px;font-weight:600;cursor:pointer}.toc-here .toc{border:0;padding:0 8px 10px;background:none}.toc-here .toc p{display:none}}
@media(max-width:860px){.top .bar{flex-wrap:wrap;padding-top:8px}.primary{order:3;width:calc(100% + 48px);margin:0 -24px;padding:4px 20px 8px;overflow-x:auto;scrollbar-width:none}.primary::-webkit-scrollbar{display:none}.primary .phone{display:inline-flex}.more{display:none}.primary a{background:var(--surface-2)}.primary a[aria-current]{background:var(--accent-soft)}.lang span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}}
@media(max-width:560px){.bar,main{padding-left:16px;padding-right:16px}.primary{width:calc(100% + 32px);margin:0 -16px;padding:4px 12px 8px}.open-map{padding:8px 12px}main{padding-top:22px}.lead{font-size:16.5px}.content>section{padding:18px 16px;border-radius:14px}dl{grid-template-columns:minmax(0,1fr);gap:0}dt{margin-top:8px}}
/* Faza 54-5: a wide table on a phone. The first column stays while the rest scrolls, a shadow at an edge says
   there is more that way (the shadows scroll away with the content: background-attachment local and scroll),
   and the cells are a little tighter. */
@media(max-width:640px){.scroll{background:linear-gradient(90deg,var(--surface) 30%,transparent) left/36px 100% no-repeat local,linear-gradient(270deg,var(--surface) 30%,transparent) right/36px 100% no-repeat local,radial-gradient(farthest-side at 100% 50%,rgba(0,0,0,.4),transparent) right/14px 100% no-repeat scroll,radial-gradient(farthest-side at 0 50%,rgba(0,0,0,.4),transparent) left/14px 100% no-repeat scroll}.scroll table{font-size:14px}.scroll th,.scroll td{padding:7px 8px}.scroll th:first-child,.scroll td:first-child{position:sticky;left:0;z-index:1;max-width:42vw;background:var(--surface);box-shadow:inset -1px 0 0 var(--line)}}
@media(pointer:coarse){main li{margin:.35em 0}.doors li{margin:0}footer{line-height:2}.primary a,.lang,.open-map{min-height:44px}}
`.trim();
