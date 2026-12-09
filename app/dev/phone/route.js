// Dev-only phone preview: open http://localhost:3000/dev/phone while
// `npm run dev` is running.
//
// Shows the site inside phone-sized screens (real phone screen widths) side
// by side, so the mobile layout can be checked while editing. Saved code
// changes refresh the screens automatically. Works in Chrome and in VS
// Code's Simple Browser. No settings or developer tools needed.
//
// It's a route handler (not a page) so the site's own header/layout doesn't
// wrap it. Outside `next dev` it returns 404, so it never exists on the
// live site.

const PAGE = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Phone preview · MoveUrBull (dev)</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body { margin: 0; background: #18201d; color: #e6ebe8; font: 14px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif; }
  .bar { position: sticky; top: 0; z-index: 2; display: flex; flex-wrap: wrap; gap: 10px 18px; align-items: center; padding: 10px 16px; background: #0b3d32; border-bottom: 1px solid rgba(213,170,76,.35); }
  .bar strong { color: #d5aa4c; font-size: 15px; }
  .bar label { display: inline-flex; gap: 6px; align-items: center; }
  .bar input[type=text] { width: 170px; padding: 6px 8px; border-radius: 8px; border: 1px solid #3c5a50; background: #102b24; color: #fff; font: inherit; }
  .bar select { padding: 5px 6px; border-radius: 8px; border: 1px solid #3c5a50; background: #102b24; color: #fff; font: inherit; }
  .bar button { padding: 6px 12px; border-radius: 8px; border: 0; background: #d5aa4c; color: #0b3d32; font: inherit; font-weight: 700; cursor: pointer; }
  .bar button.secondary { background: #24453b; color: #e6ebe8; }
  .devices { display: inline-flex; flex-wrap: wrap; gap: 4px 12px; }
  .hint { color: #9fb1aa; font-size: 12.5px; }
  .stage { display: flex; gap: 32px; padding: 24px 16px 48px; align-items: flex-start; overflow-x: auto; }
  .device { flex: none; }
  .device h2 { margin: 0 0 4px; font-size: 13px; font-weight: 600; color: #cfd8d4; text-align: center; }
  .device .where { margin: 0 0 10px; font-size: 12px; color: #8ea39b; text-align: center; font-family: ui-monospace, Consolas, monospace; }
  .phone { transform-origin: top left; padding: 12px; border-radius: 46px; background: #050807; box-shadow: 0 0 0 2px #2c3532, 0 24px 60px rgba(0,0,0,.55); }
  .phone iframe { display: block; border: 0; border-radius: 34px; background: #fff; }
</style>
</head>
<body>
<div class="bar">
  <strong>Phone preview</strong>
  <label>Page <input id="path" type="text" value="/" spellcheck="false"></label>
  <button id="go">Go</button>
  <button id="reload" class="secondary">Reload</button>
  <label>Size <select id="zoom">
    <option value="1">100%</option><option value="0.85">85%</option><option value="0.7">70%</option><option value="0.55">55%</option>
  </select></label>
  <span class="devices" id="devices"></span>
  <span class="hint">Saved code changes show up here automatically.</span>
</div>
<div class="stage" id="stage"></div>
<script>
  // Common phone screen sizes, in CSS pixels (what the site's layout sees).
  var DEVICES = [
    { id: "iphone", name: "iPhone 15 / 16", w: 393, h: 852, on: true },
    { id: "se", name: "iPhone SE (small)", w: 375, h: 667, on: true },
    { id: "max", name: "iPhone Pro Max (large)", w: 430, h: 932, on: false },
    { id: "pixel", name: "Android (Pixel)", w: 412, h: 915, on: false }
  ];
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem("phonePreview") || "{}"); } catch (e) {}
  var pathInput = document.getElementById("path");
  var zoomSelect = document.getElementById("zoom");
  pathInput.value = saved.path || "/";
  zoomSelect.value = saved.zoom || "1";
  DEVICES.forEach(function (d) { if (saved.on && d.id in saved.on) d.on = saved.on[d.id]; });

  function save() {
    var on = {};
    DEVICES.forEach(function (d) { on[d.id] = d.on; });
    localStorage.setItem("phonePreview", JSON.stringify({ path: pathInput.value, zoom: zoomSelect.value, on: on }));
  }
  function cleanPath(p) {
    p = (p || "/").trim();
    if (/^https?:/i.test(p)) { try { var u = new URL(p); p = u.pathname + u.search + u.hash; } catch (e) { p = "/"; } }
    return p.charAt(0) === "/" ? p : "/" + p;
  }
  // Phones have no visible scrollbar; hide the desktop one inside each screen
  // so the page gets the phone's full width.
  function hideScrollbar(frame) {
    try {
      var doc = frame.contentDocument;
      if (!doc || doc.getElementById("__phone_preview_style")) return;
      var s = doc.createElement("style");
      s.id = "__phone_preview_style";
      s.textContent = "html{scrollbar-width:none}html::-webkit-scrollbar{display:none}";
      doc.head.appendChild(s);
    } catch (e) {}
  }

  var devicesBox = document.getElementById("devices");
  DEVICES.forEach(function (d) {
    var label = document.createElement("label");
    var box = document.createElement("input");
    box.type = "checkbox"; box.checked = d.on;
    box.onchange = function () { d.on = box.checked; save(); render(); };
    label.appendChild(box);
    label.appendChild(document.createTextNode(d.name));
    devicesBox.appendChild(label);
  });

  var stage = document.getElementById("stage");
  var frames = [];
  function render() {
    stage.innerHTML = "";
    frames = [];
    var z = Number(zoomSelect.value) || 1;
    var path = cleanPath(pathInput.value);
    DEVICES.filter(function (d) { return d.on; }).forEach(function (d) {
      var wrap = document.createElement("div");
      wrap.className = "device";
      var outerW = d.w + 24, outerH = d.h + 24;
      wrap.innerHTML = "<h2>" + d.name + " · " + d.w + "×" + d.h + "</h2><p class='where'></p>";
      var box = document.createElement("div");
      box.style.width = (outerW * z) + "px";
      box.style.height = (outerH * z) + "px";
      var phone = document.createElement("div");
      phone.className = "phone";
      phone.style.transform = "scale(" + z + ")";
      var frame = document.createElement("iframe");
      frame.width = d.w; frame.height = d.h;
      frame.title = d.name;
      frame.src = path;
      frame.addEventListener("load", function () { hideScrollbar(frame); });
      phone.appendChild(frame);
      box.appendChild(phone);
      wrap.appendChild(box);
      stage.appendChild(wrap);
      frames.push({ frame: frame, where: wrap.querySelector(".where") });
    });
  }
  // Show which page each phone is on (they can be clicked through independently).
  setInterval(function () {
    frames.forEach(function (f) {
      try {
        hideScrollbar(f.frame);
        var l = f.frame.contentWindow.location;
        f.where.textContent = l.pathname + l.search;
      } catch (e) {}
    });
  }, 700);

  document.getElementById("go").onclick = function () { pathInput.value = cleanPath(pathInput.value); save(); render(); };
  pathInput.addEventListener("keydown", function (e) { if (e.key === "Enter") document.getElementById("go").click(); });
  document.getElementById("reload").onclick = function () { frames.forEach(function (f) { try { f.frame.contentWindow.location.reload(); } catch (e) { f.frame.src = f.frame.src; } }); };
  zoomSelect.onchange = function () { save(); render(); };
  render();
</script>
</body>
</html>`;

export function GET() {
  if (process.env.NODE_ENV !== "development") {
    return new Response("Not found", { status: 404 });
  }
  return new Response(PAGE, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
