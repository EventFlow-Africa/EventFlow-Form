/* EventFlow Forms embed helper. Place at: public/embed.js
   <div data-eventflow-form="https://.../f/your-form"></div>      -> the form, resized to fit
   <button data-eventflow-popup="https://.../f/your-form">Open</button> -> the form in a pop-up */
(function () {
  "use strict";
  var frames = [];

  function isWeb(url) {
    return typeof url === "string" && /^https?:\/\//i.test(url);
  }

  function makeFrame(url, minHeight) {
    var f = document.createElement("iframe");
    f.src = url;
    f.title = "Form";
    f.loading = "lazy";
    f.style.cssText = "width:100%;border:0;display:block;min-height:" + minHeight + "px";
    return f;
  }

  // The form tells us how tall it is. Only frames we created are resized.
  window.addEventListener("message", function (e) {
    var d = e.data;
    if (!d || d.type !== "eventflow:height" || typeof d.height !== "number") return;
    for (var i = 0; i < frames.length; i++) {
      if (frames[i].contentWindow === e.source) {
        frames[i].style.height = Math.min(Math.max(Math.round(d.height), 300), 20000) + "px";
      }
    }
  });

  function openPopup(url) {
    var overlay = document.createElement("div");
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.style.cssText =
      "position:fixed;inset:0;z-index:2147483000;background:rgba(11,20,55,.6);display:flex;align-items:center;justify-content:center;padding:16px";
    var box = document.createElement("div");
    box.style.cssText =
      "position:relative;width:100%;max-width:720px;height:90vh;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.3)";
    var close = document.createElement("button");
    close.type = "button";
    close.setAttribute("aria-label", "Close");
    close.textContent = "\u00d7";
    close.style.cssText =
      "position:absolute;top:8px;right:12px;z-index:1;border:0;background:#fff;border-radius:999px;width:36px;height:36px;font-size:24px;line-height:1;cursor:pointer;color:#0b1437;box-shadow:0 1px 4px rgba(0,0,0,.2)";
    var f = makeFrame(url, 300);
    f.style.height = "100%";
    f.loading = "eager";

    function done() {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    }
    function onKey(ev) {
      if (ev.key === "Escape") done();
    }
    var prevOverflow = document.body.style.overflow;
    close.addEventListener("click", done);
    overlay.addEventListener("click", function (ev) {
      if (ev.target === overlay) done();
    });
    document.addEventListener("keydown", onKey);
    box.appendChild(close);
    box.appendChild(f);
    overlay.appendChild(box);
    document.body.style.overflow = "hidden";
    document.body.appendChild(overlay);
    close.focus();
  }

  function mount() {
    var embeds = document.querySelectorAll("[data-eventflow-form]");
    for (var i = 0; i < embeds.length; i++) {
      var el = embeds[i];
      if (el.__efMounted) continue;
      var url = el.getAttribute("data-eventflow-form");
      if (!isWeb(url)) continue;
      el.__efMounted = true;
      var f = makeFrame(url, 480);
      frames.push(f);
      el.appendChild(f);
    }
    var pops = document.querySelectorAll("[data-eventflow-popup]");
    for (var j = 0; j < pops.length; j++) {
      (function (btn) {
        if (btn.__efMounted) return;
        btn.__efMounted = true;
        btn.addEventListener("click", function (ev) {
          ev.preventDefault();
          var url = btn.getAttribute("data-eventflow-popup");
          if (isWeb(url)) openPopup(url);
        });
      })(pops[j]);
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
})();