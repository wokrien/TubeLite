const html = document.documentElement;
const key = "tubelite.material.v1";
const prefersDark = matchMedia("(prefers-color-scheme: dark)");
const palettes = [
  ["system", "Windows", tubeAccent], ["iris", "Ирис", "#7458c6"],
  ["ocean", "Океан", "#187cbd"], ["mint", "Мята", "#138672"],
  ["sunset", "Закат", "#c65b25"], ["rose", "Пион", "#c43873"]
];
const modes = [["auto","Авто"],["light","День"],["dark","Ночь"],["oled","OLED"]];
const styles = [["native","YouTube"],["material","Material 3"]];
const defaults = {style:"material", mode:"auto", palette:"iris"};
const prefs = {...defaults};
try {
  const saved = JSON.parse(localStorage.getItem(key));
  for (const [k, list] of Object.entries({style:styles, mode:modes, palette:palettes})) {
    if (list.some(([value]) => value === saved?.[k])) prefs[k] = saved[k];
  }
} catch {}
// Derive the hue in OKLab. Lightness and chroma come from the Material role.
function hue(hex) {
  const [r,g,b] = hex.slice(1).match(/../g).map(pair => {
    const n = parseInt(pair,16) / 255;
    return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(.4122214708*r + .5363325363*g + .0514459929*b);
  const m = Math.cbrt(.2119034982*r + .6806995451*g + .1073969566*b);
  const s = Math.cbrt(.0883024619*r + .2817188376*g + .6299787005*b);
  const a = 1.9779984951*l - 2.428592205*m + .4505937099*s;
  const b2 = .0259040371*l + .7827717662*m - .808675766*s;
  return Math.hypot(a,b2) < .01 ? 275 : Math.round(Math.atan2(b2,a)*180/Math.PI+360)%360;
}
const hues = new Map(palettes.map(([id,,color]) => [id, hue(color)]));
let originalDark = html.hasAttribute("dark");
const host = document.createElement("div");
host.id = "tubelite-appearance";
const shadow = host.attachShadow({mode:"open"});
function make(parent, tag, cls, text) {
  const el=document.createElement(tag);
  if (cls) el.className=cls;
  if (text) el.textContent=text;
  parent.append(el);
  return el;
}
function icon(parent, name) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns,"svg");
  svg.setAttribute("viewBox","0 0 24 24");
  svg.setAttribute("aria-hidden","true");
  const path = document.createElementNS(ns,"path");
  path.setAttribute("d", {
    brush:"M12 3a9 9 0 0 0 0 18h1a2 2 0 0 0 1.5-3.3 2 2 0 0 1 1.5-3.4h1.7c2.4 0 3.3-1.6 3.3-3.6C21 6.5 16.9 3 12 3ZM7.4 11.6h.1m2-4h.1m4.2-.3h.1m3.3 3h.1",
    close:"M6 6l12 12M18 6 6 18",
    check:"m5 12 4 4 10-10",
    auto:"M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18ZM12 3v18m2-16v14m2-13v12m2-10v8",
    light:"M12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10ZM12 2v1m0 18v1M2 12h1m18 0h1M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1",
    dark:"M20.5 14.5A9 9 0 0 1 9.5 3.5a9 9 0 1 0 11 11Z",
    oled:"M4 5h16v14H4zM8 9h8v6H8z",
  }[name]);
  svg.append(path);
  parent.append(svg);
}
make(shadow,"style","",`:host {
  --bg:oklch(97% .016 var(--h)); --low:oklch(93% .022 var(--h));
  --card:oklch(99% .006 var(--h)); --ink:oklch(22% .024 var(--h));
  --muted:oklch(45% .034 var(--h)); --line:oklch(82% .024 var(--h));
  --primary:oklch(45% .145 var(--h)); --on:#fff;
  --active:oklch(89% .055 var(--h)); --accent:oklch(31% .09 var(--h));
  display:inline-flex; align-items:center; flex:0 0 auto; margin-inline-end:8px;
  font:500 14px/1.35 "Segoe UI",Roboto,sans-serif; color:var(--ink);
}
:host([night]) {
  --bg:oklch(22% .023 var(--h)); --low:oklch(17% .018 var(--h));
  --card:oklch(27% .023 var(--h)); --ink:oklch(94% .012 var(--h));
  --muted:oklch(81% .027 var(--h)); --line:oklch(42% .04 var(--h));
  --primary:oklch(82% .108 var(--h)); --on:oklch(22% .065 var(--h));
  --active:oklch(35% .069 var(--h)); --accent:oklch(92% .05 var(--h));
}
:host([floating]) { position:fixed; right:14px; bottom:22px; z-index:2201 }
* { box-sizing:border-box }
button {
  background:transparent; color:inherit; font:inherit; line-height:1.25;
  border:0; cursor:pointer; padding:0; border-radius:100px;
  display:flex; align-items:center; justify-content:center; gap:7px;
  transition:background-color .15s, color .15s, border-radius .15s;
}
button:hover { background-color:var(--low) }
button:focus-visible { outline:3px solid var(--primary); outline-offset:2px }
svg { width:20px; height:20px; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round; fill:none }
.launcher,.close { width:40px; height:40px }
.launcher { color:var(--accent); background:var(--active) }
.launcher svg { width:24px; height:24px; stroke-width:2 }
.launcher:hover,.done { background:var(--primary); color:var(--on) }
dialog {
  position:fixed; inset:0; margin:auto; padding:24px;
  border:0; border-radius:28px; color:var(--ink); background:var(--bg);
  width:min(430px,calc(100vw - 28px)); max-width:none;
  max-height:calc(100dvh - 28px); overflow:auto;
  font:inherit; text-align:left; box-shadow:0 16px 70px #0003;
}
dialog::backdrop { background:rgb(8 7 15 / .46) }
header,footer { display:flex; align-items:center; justify-content:space-between }
h2,h3 { margin:0; font-weight:550 }
h2 { font-size:25px; letter-spacing:-.65px }
h3 { font-size:14px; margin:22px 0 10px 3px; color:var(--muted) }
.close { margin-inline-end:-4px; background:var(--low) }
.close:hover { background:var(--active) }
.options { display:grid; gap:6px; grid-template-columns:repeat(2,minmax(0,1fr)) }
.style .options { gap:3px; padding:4px; background:var(--low); border-radius:28px; margin-top:17px }
.style button { height:39px; font-weight:600 }
.style button[aria-pressed=false] svg { display:none }
.style button[aria-pressed=true] { background:var(--active); color:var(--accent) }
.mode .options { grid-template-columns:repeat(4,minmax(0,1fr)); gap:4px }
.mode button {
  flex-direction:column; height:69px; gap:6px; font-size:13px;
  border-radius:9px; background:var(--card); color:var(--muted)
}
.mode button:first-child { border-radius:23px 9px 9px 23px }
.mode button:last-child { border-radius:9px 23px 23px 9px }
.mode button[aria-pressed=true] { border-radius:24px; background:var(--primary); color:var(--on) }
.palette .options { grid-template-columns:repeat(3,minmax(0,1fr)); gap:8px }
.palette button {
  height:80px; flex-direction:column; gap:5px; background:var(--card);
  border-radius:20px; border:2px solid transparent; font-size:13px
}
.palette button[aria-pressed=true] { border-color:var(--primary); color:var(--accent); background:var(--active) }
.mode button[aria-pressed=false]:hover,.palette button[aria-pressed=false]:hover { background:var(--low); box-shadow:inset 0 0 0 1px var(--line) }
.sample {
  display:grid; place-items:center; width:36px; height:36px; border-radius:50%;
  background:conic-gradient(oklch(65% .17 var(--swatch)) 0 25%,oklch(86% .09 var(--swatch)) 25% 50%,oklch(42% .13 var(--swatch)) 50%);
}
.sample svg { opacity:0 }
[aria-pressed=true] .sample svg { opacity:1; width:23px; height:23px; padding:3px; border-radius:50%; stroke-width:3; background:var(--ink); color:var(--bg) }
footer { margin-top:24px; color:var(--muted); font-size:13px; padding-inline-start:4px }
footer .done { height:42px; padding:0 25px; font-size:14px; font-weight:600 }
.done:hover { background:var(--accent); color:var(--active) }
@media (max-width:380px) {
  dialog { padding:16px }
  .palette .options { grid-template-columns:1fr 1fr }
  .style button { font-size:12px }
}
@media (prefers-reduced-motion:reduce) { button { transition:none } }
`);
const button = make(shadow,"button","launcher");
button.title="Оформление TubeLite (Alt+T)";
button.setAttribute("aria-label",button.title);
button.setAttribute("aria-haspopup","dialog");
icon(button,"brush");
let dialog;
const choices = [];
const sections = [];
function apply(save=false) {
  const enabled = prefs.style === "material";
  const dark = prefs.mode === "auto" ? prefersDark.matches : prefs.mode !== "light";
  const tone = hues.get(prefs.palette);
  host.style.setProperty("--h", tone);
  if (enabled) {
    if (!html.dataset.tlTheme) originalDark = html.hasAttribute("dark");
    html.dataset.tlTheme = "material";
    html.style.setProperty("--tl-h",tone);
    html.toggleAttribute("data-tl-dark",dark);
    html.toggleAttribute("data-tl-oled",prefs.mode==="oled");
    html.toggleAttribute("dark",dark);
  } else if (html.dataset.tlTheme) {
    delete html.dataset.tlTheme;
    html.style.removeProperty("--tl-h");
    html.removeAttribute("data-tl-dark");
    html.removeAttribute("data-tl-oled");
    html.toggleAttribute("dark",originalDark);
  }
  host.toggleAttribute("night",enabled ? dark : html.hasAttribute("dark"));
  for (const [el,k,id] of choices) el.setAttribute("aria-pressed",String(prefs[k]===id));
  for (const group of sections) group.hidden=!enabled;
  if (save) {
    try { localStorage.setItem(key,JSON.stringify(prefs)); } catch {}
  }
}
function section(k,title,items) {
  const section = make(dialog,"section",k);
  section.setAttribute("aria-label", title);
  if(k!=="style"){
    sections.push(section);
    make(section,"h3","",title);
  }
  const group = make(section,"div","options");
  for (const [id,label] of items) {
    const el=make(group,"button","choice");
    el.dataset.option=id;
    choices.push([el,k,id]);
    if (k==="palette") {
      const sample=make(el,"span","sample");
      sample.style.setProperty("--swatch",hues.get(id));
      icon(sample,"check");
    } else {
      icon(el,k==="style"?"check":id);
    }
    make(el,"span","",label);
    el.addEventListener("click",()=>{prefs[k]=id;apply(true);});
  }
}
function open() {
  if (dialog?.open) { dialog.close(); return; }
  if (!dialog) {
    dialog = make(shadow,"dialog");
    dialog.setAttribute("aria-labelledby","tl-title");
    dialog.lang = "ru";
    dialog.dir = "ltr";
    const header=make(dialog,"header");
    make(header,"h2","","Оформление").id="tl-title";
    const close=make(header,"button","close");
    close.setAttribute("aria-label","Закрыть");
    icon(close,"close");
    close.addEventListener("click",()=>dialog.close());
    section("style","Стиль",styles);
    section("mode","Режим",modes);
    section("palette","Палитра",palettes);
    const footer=make(dialog,"footer");
    make(footer,"span","","Alt + T");
    make(footer,"button","done","Готово").addEventListener("click",()=>dialog.close());
    dialog.addEventListener("click",event=>{
      if(event.target!==dialog)return;
      const r=dialog.getBoundingClientRect();
      if(event.clientX<r.left || event.clientX>r.right || event.clientY<r.top || event.clientY>r.bottom) dialog.close();
    });
  }
  apply();
  dialog.showModal();
}
button.addEventListener("click",open);
document.addEventListener("keydown",event=>{
  if (event.code!=="KeyT" || !event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.repeat) return;
  event.preventDefault();
  event.stopPropagation();
  open();
},true);
function mount() {
  const slot = document.querySelector("ytd-masthead #end");
  if (slot && host.parentNode!==slot) {
    host.removeAttribute("floating");
    slot.prepend(host);
  } else if (!slot && !host.isConnected) {
    host.setAttribute("floating","");
    document.body.append(host);
  }
}
prefersDark.addEventListener("change",()=>apply());
document.addEventListener("yt-navigate-finish",mount);
document.addEventListener("yt-page-data-updated",mount);
window.addEventListener("load",mount,{once:true});
apply();
mount();

