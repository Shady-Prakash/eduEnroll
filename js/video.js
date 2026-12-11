/* eduEnroll – one video player for every lesson (js/video.js)
   Used by the course player, the lesson editor's preview and free previews on the website.
   Mux videos play in Mux Player (MIT licence), loaded from jsDelivr the first time one is shown.
   Tracking is off, so Mux only streams the video. Uses videoOf() from model.js. */
"use strict";

const Video = {
  PLAYER: "https://cdn.jsdelivr.net/npm/@mux/mux-player@3.14.1/dist/mux-player.js",
  loading: null,
  load: function () {
    if (window.customElements && customElements.get("mux-player")) return Promise.resolve();
    if (!this.loading) {
      this.loading = new Promise(function (ok, fail) {
        const s = document.createElement("script");
        s.src = Video.PLAYER; s.async = true; s.crossOrigin = "anonymous";
        s.onload = function () { customElements.whenDefined("mux-player").then(ok); };
        s.onerror = function () { Video.loading = null; s.remove(); fail(new Error("player")); };
        document.head.appendChild(s);
      });
    }
    return this.loading;
  },
  /* What can be done with an address: "watch" here, "link" only, or "" (nothing to show) */
  can: function (url) { return videoOf(url) ? "watch" : (url || "").trim() ? "link" : ""; },
  thumb: function (url, width) { const v = videoOf(url); return v && v.kind === "mux" ? "https://image.mux.com/" + v.id + "/thumbnail.webp?width=" + (width || 480) + "&time=4" : v && v.kind === "youtube" ? "https://i.ytimg.com/vi/" + v.id + "/hqdefault.jpg" : ""; },

  /* Puts a player in el. opts: { title, start, autoplay, onTime(seconds, length), onEnd(), onLength(seconds) }
     Returns { tracked, seek(t), time(), length(), play() }. tracked is false for YouTube and Vimeo,
     whose players don't tell the page how far someone has watched. */
  mount: function (el, url, opts) {
    opts = opts || {};
    const v = videoOf(url), title = opts.title || "Lesson video";
    el.classList.add("video");
    el.innerHTML = "";
    let media = null;
    const api = { tracked: !!v && (v.kind === "mux" || v.kind === "hls" || v.kind === "file"), seek: function (t) { if (media) { media.currentTime = t; media.play && media.play(); } }, time: function () { return media ? media.currentTime || 0 : 0; }, length: function () { return media && isFinite(media.duration) ? media.duration : 0; }, play: function () { if (media && media.play) media.play().catch(function () {}); } };
    if (!v) { el.innerHTML = '<p class="video-msg">' + icon("alert") + "<span>This address can't be played here.</span></p>"; api.tracked = false; return api; }

    if (v.kind === "youtube" || v.kind === "vimeo") {
      const f = document.createElement("iframe");
      f.src = v.kind === "youtube" ? "https://www.youtube-nocookie.com/embed/" + v.id + "?rel=0&modestbranding=1" + (opts.start ? "&start=" + Math.floor(opts.start) : "") + (opts.autoplay ? "&autoplay=1" : "")
        : "https://player.vimeo.com/video/" + v.id + "?dnt=1" + (opts.autoplay ? "&autoplay=1" : "") + (opts.start ? "#t=" + Math.floor(opts.start) + "s" : "");
      f.title = title;
      f.allow = "autoplay; fullscreen; picture-in-picture; encrypted-media";
      f.allowFullscreen = true;
      f.loading = "lazy";
      f.referrerPolicy = "strict-origin-when-cross-origin";
      el.appendChild(f);
      return api;
    }

    function wire(m) {
      media = m;
      let told = false, last = 0;
      function length() { const d = m.duration; if (d && isFinite(d) && !told) { told = true; if (opts.onLength) opts.onLength(d); } }
      m.addEventListener("loadedmetadata", length);
      m.addEventListener("durationchange", length);
      m.addEventListener("timeupdate", function () {
        length();
        const t = m.currentTime || 0;
        if (opts.onTime && Math.abs(t - last) >= 1) { last = t; opts.onTime(t, m.duration || 0); }
      });
      m.addEventListener("ended", function () { if (opts.onTime) opts.onTime(m.duration || 0, m.duration || 0); if (opts.onEnd) opts.onEnd(); });
    }

    if (v.kind === "file") {
      const m = document.createElement("video");
      m.controls = true; m.preload = "metadata"; m.playsInline = true; m.src = v.src;
      m.setAttribute("aria-label", title);
      if (opts.start) m.addEventListener("loadedmetadata", function () { m.currentTime = opts.start; }, { once: true });
      if (opts.autoplay) m.autoplay = true;
      el.appendChild(m);
      wire(m);
      return api;
    }

    /* Mux, or any HLS stream */
    el.innerHTML = '<p class="video-msg" role="status"><span class="spinner" aria-hidden="true"></span><span>Loading the video…</span></p>';
    Video.load().then(function () {
      if (!el.isConnected) return;
      const m = document.createElement("mux-player");
      if (v.kind === "mux") m.setAttribute("playback-id", v.id); else m.setAttribute("src", v.src);
      m.setAttribute("stream-type", "on-demand");
      m.setAttribute("metadata-video-title", title);
      m.setAttribute("title", title);
      m.setAttribute("disable-tracking", "");
      m.setAttribute("disable-cookies", "");
      m.setAttribute("default-hidden-captions", "");
      const accent = getComputedStyle(document.documentElement).getPropertyValue("--primary").trim();
      if (accent) m.setAttribute("accent-color", accent);
      if (opts.start) m.setAttribute("start-time", String(Math.floor(opts.start)));
      if (opts.autoplay) m.setAttribute("autoplay", "");
      el.innerHTML = "";
      el.appendChild(m);
      wire(m);
    }).catch(function () {
      if (!el.isConnected) return;
      el.innerHTML = '<p class="video-msg">' + icon("alert") + "<span>The video player couldn't load. Check your internet connection, then reload the page.</span></p>";
    });
    return api;
  }
};
