/* Local illustration generation + video rendering (Canvas / MediaRecorder / WebAudio) */
(function (global) {
  'use strict';
  var Core = global.MediaCore;

  function shade(hex, amt) {
    var n = parseInt(hex.slice(1), 16);
    var r = Math.max(0, Math.min(255, (n >> 16) + amt));
    var g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
    var b = Math.max(0, Math.min(255, (n & 255) + amt));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function drawScene(ctx, w, h, opts) {
    var style = Core.styleById(opts.style || 'warm');
    var pal = style.palette;
    var rand = Core.rng(opts.seed || 1);
    var scene = opts.sceneType || 'meadow';
    var coloring = !!opts.coloring;
    // sky
    var sky = ctx.createLinearGradient(0, 0, 0, h);
    if (coloring) { sky.addColorStop(0, '#ffffff'); sky.addColorStop(1, '#ffffff'); }
    else if (scene === 'night') { sky.addColorStop(0, '#141433'); sky.addColorStop(1, '#3a3a6e'); }
    else { sky.addColorStop(0, shade(pal[0], 40)); sky.addColorStop(0.6, pal[0]); sky.addColorStop(1, shade(pal[1], 30)); }
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    // sun / moon
    var sx = w * (0.18 + rand() * 0.6), sy = h * (0.14 + rand() * 0.18), sr = Math.min(w, h) * 0.09;
    ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fillStyle = coloring ? '#ffffff' : (scene === 'night' ? '#f4f1de' : '#fff3b0');
    ctx.fill(); if (coloring) { ctx.strokeStyle = '#333'; ctx.lineWidth = 4; ctx.stroke(); }
    if (scene === 'night' && !coloring) {
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      for (var i = 0; i < 90; i++) { ctx.fillRect(rand() * w, rand() * h * 0.55, 2.5, 2.5); }
    }
    // clouds
    ctx.fillStyle = coloring ? '#ffffff' : 'rgba(255,255,255,.85)';
    for (var c = 0; c < 4; c++) {
      var cx = rand() * w, cy = h * (0.08 + rand() * 0.22), cw = w * (0.14 + rand() * 0.12);
      ctx.beginPath();
      ctx.ellipse(cx, cy, cw / 2, cw / 5, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + cw / 3, cy + 6, cw / 3, cw / 6, 0, 0, Math.PI * 2);
      ctx.fill(); if (coloring) { ctx.strokeStyle = '#333'; ctx.lineWidth = 3; ctx.stroke(); }
    }
    var horizon = h * 0.68;
    function hill(color, base, amp, seedOff) {
      ctx.beginPath(); ctx.moveTo(0, h);
      for (var x = 0; x <= w; x += w / 24) {
        var y = base - Math.abs(Math.sin((x / w) * Math.PI * (1.4 + seedOff) + seedOff * 3)) * amp;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h); ctx.closePath();
      ctx.fillStyle = coloring ? '#ffffff' : color; ctx.fill();
      if (coloring) { ctx.strokeStyle = '#333'; ctx.lineWidth = 4; ctx.stroke(); }
    }
    if (scene === 'city' || scene === 'garden') {
      // buildings
      for (var b = 0; b < 9; b++) {
        var bw = w / 9, bh = h * (0.28 + rand() * 0.34), bx = b * bw;
        ctx.fillStyle = coloring ? '#ffffff' : shade(pal[3], -10 + b * 6);
        ctx.fillRect(bx + 3, horizon - bh + h * 0.12, bw - 6, bh);
        if (coloring) { ctx.strokeStyle = '#333'; ctx.lineWidth = 3; ctx.strokeRect(bx + 3, horizon - bh + h * 0.12, bw - 6, bh); }
        if (!coloring) {
          ctx.fillStyle = scene === 'garden' ? 'rgba(255,243,176,.95)' : 'rgba(255,255,255,.75)';
          for (var wy = 0; wy < 5; wy++) for (var wx = 0; wx < 3; wx++)
            if (rand() > 0.45) ctx.fillRect(bx + 10 + wx * (bw / 3.4), horizon - bh + h * 0.12 + 12 + wy * (bh / 6), bw / 6, bh / 12);
        }
      }
      hill(pal[2], h * 0.92, h * 0.05, 0.4);
    } else if (scene === 'sea') {
      hill(pal[2], horizon + h * 0.1, h * 0.08, 0.7);
      ctx.fillStyle = coloring ? '#ffffff' : shade(pal[3], 20);
      ctx.fillRect(0, horizon + h * 0.08, w, h);
      if (!coloring) {
        ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 3;
        for (var wv = 0; wv < 7; wv++) {
          ctx.beginPath();
          var yy = horizon + h * 0.14 + wv * h * 0.035;
          for (var xx = 0; xx <= w; xx += 24) ctx.lineTo(xx, yy + Math.sin(xx / 38 + wv) * 4);
          ctx.stroke();
        }
      }
      // boat
      var bx2 = w * (0.3 + rand() * 0.35), by2 = horizon + h * 0.16;
      ctx.fillStyle = coloring ? '#ffffff' : pal[1];
      ctx.beginPath(); ctx.moveTo(bx2 - 60, by2); ctx.lineTo(bx2 + 60, by2); ctx.lineTo(bx2 + 38, by2 + 26); ctx.lineTo(bx2 - 38, by2 + 26); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(bx2, by2 - 78); ctx.lineTo(bx2, by2); ctx.lineTo(bx2 + 46, by2); ctx.closePath();
      ctx.fillStyle = coloring ? '#ffffff' : '#ffffff'; ctx.fill();
      if (coloring) { ctx.strokeStyle = '#333'; ctx.lineWidth = 3; ctx.stroke(); }
    } else if (scene === 'room') {
      ctx.fillStyle = coloring ? '#ffffff' : shade(pal[0], 55); ctx.fillRect(0, 0, w, h);
      // window
      ctx.fillStyle = coloring ? '#ffffff' : '#cfeef7';
      ctx.fillRect(w * 0.58, h * 0.1, w * 0.32, h * 0.42);
      ctx.strokeStyle = coloring ? '#333' : pal[3]; ctx.lineWidth = 8; ctx.strokeRect(w * 0.58, h * 0.1, w * 0.32, h * 0.42);
      ctx.beginPath(); ctx.moveTo(w * 0.74, h * 0.1); ctx.lineTo(w * 0.74, h * 0.52); ctx.stroke();
      // bookshelf
      for (var sh = 0; sh < 3; sh++) {
        var shelfY = h * (0.22 + sh * 0.18);
        ctx.fillStyle = coloring ? '#ffffff' : pal[3]; ctx.fillRect(w * 0.06, shelfY + h * 0.11, w * 0.42, 8);
        for (var bk = 0; bk < 8; bk++) {
          ctx.fillStyle = coloring ? '#ffffff' : pal[bk % pal.length];
          var bhh = h * (0.08 + rand() * 0.03);
          ctx.fillRect(w * 0.07 + bk * w * 0.05, shelfY + h * 0.11 - bhh, w * 0.038, bhh);
          if (coloring) { ctx.strokeStyle = '#333'; ctx.lineWidth = 2; ctx.strokeRect(w * 0.07 + bk * w * 0.05, shelfY + h * 0.11 - bhh, w * 0.038, bhh); }
        }
      }
      ctx.fillStyle = coloring ? '#ffffff' : shade(pal[2], -25); ctx.fillRect(0, h * 0.82, w, h * 0.18);
    } else {
      hill(shade(pal[2], 35), horizon + h * 0.06, h * 0.16, 0.5);
      hill(pal[2], h * 0.9, h * 0.1, 1.1);
      // trees
      for (var tr = 0; tr < 6; tr++) {
        var tx = rand() * w, ty = h * (0.72 + rand() * 0.16), ts = Math.min(w, h) * (0.05 + rand() * 0.04);
        ctx.fillStyle = coloring ? '#ffffff' : '#7f5539';
        ctx.fillRect(tx - 4, ty, 8, ts);
        ctx.beginPath(); ctx.arc(tx, ty - ts * 0.4, ts * 0.75, 0, Math.PI * 2);
        ctx.fillStyle = coloring ? '#ffffff' : shade(pal[2], -15); ctx.fill();
        if (coloring) { ctx.strokeStyle = '#333'; ctx.lineWidth = 3; ctx.stroke(); }
      }
      if (scene === 'rain' && !coloring) {
        var cols = ['#e63946', '#f4845f', '#f7c873', '#7fb069', '#457b9d'];
        cols.forEach(function (col, i) {
          ctx.beginPath(); ctx.arc(w * 0.5, horizon + h * 0.12, w * (0.42 - i * 0.035), Math.PI, Math.PI * 2);
          ctx.strokeStyle = col; ctx.lineWidth = Math.min(w, h) * 0.028; ctx.stroke();
        });
      }
    }
    // character mascot (simple, consistent)
    if (opts.character !== false) {
      var mx = w * (0.36 + rand() * 0.24), my = h * 0.8, ms = Math.min(w, h) * 0.16;
      ctx.fillStyle = coloring ? '#ffffff' : pal[3];
      ctx.beginPath(); ctx.ellipse(mx, my, ms * 0.42, ms * 0.55, 0, 0, Math.PI * 2); ctx.fill(); // body
      ctx.beginPath(); ctx.arc(mx, my - ms * 0.78, ms * 0.4, 0, Math.PI * 2);
      ctx.fillStyle = coloring ? '#ffffff' : '#ffd9b3'; ctx.fill(); // head
      if (coloring) { ctx.strokeStyle = '#333'; ctx.lineWidth = 4; ctx.stroke(); }
      // hair cap
      ctx.beginPath(); ctx.arc(mx, my - ms * 0.86, ms * 0.4, Math.PI, Math.PI * 2);
      ctx.fillStyle = coloring ? '#ffffff' : '#5a3d2b'; ctx.fill();
      // scarf (signature)
      ctx.fillStyle = coloring ? '#ffffff' : '#e63946';
      ctx.fillRect(mx - ms * 0.34, my - ms * 0.48, ms * 0.68, ms * 0.16);
      ctx.fillRect(mx + ms * 0.18, my - ms * 0.34, ms * 0.16, ms * 0.42);
      if (coloring) { ctx.strokeStyle = '#333'; ctx.lineWidth = 3; ctx.strokeRect(mx - ms * 0.34, my - ms * 0.48, ms * 0.68, ms * 0.16); }
      // face
      ctx.fillStyle = '#333';
      ctx.beginPath(); ctx.arc(mx - ms * 0.14, my - ms * 0.8, ms * 0.045, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(mx + ms * 0.14, my - ms * 0.8, ms * 0.045, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(mx, my - ms * 0.68, ms * 0.13, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.strokeStyle = '#333'; ctx.lineWidth = Math.max(2, ms * 0.03); ctx.stroke();
    }
    // title text
    if (opts.text) {
      ctx.textAlign = 'center';
      var fs = Math.round(Math.min(w, h) * 0.075);
      ctx.font = '700 ' + fs + 'px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      wrapText(ctx, opts.text, w / 2 + 3, h * 0.16 + 3, w * 0.86, fs * 1.25);
      ctx.fillStyle = '#ffffff';
      wrapText(ctx, opts.text, w / 2, h * 0.16, w * 0.86, fs * 1.25);
    }
    // vignette
    if (!coloring) {
      var vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.45, w / 2, h / 2, Math.max(w, h) * 0.75);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.22)');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
    }
  }
  function wrapText(ctx, text, x, y, maxW, lh) {
    var chars = String(text).split(''), line = '', yy = y;
    chars.forEach(function (ch) {
      if (ctx.measureText(line + ch).width > maxW && line) { ctx.fillText(line, x, yy); line = ch; yy += lh; }
      else line += ch;
    });
    if (line) ctx.fillText(line, x, yy);
    return yy;
  }

  function generateImageDataUrl(opts) {
    var aspect = Core.aspectById(opts.aspect || '1:1');
    var scale = opts.fullSize ? 1 : Math.min(1, 1080 / Math.max(aspect.w, aspect.h));
    var w = Math.round(aspect.w * scale), h = Math.round(aspect.h * scale);
    var canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
    var ctx = canvas.getContext('2d');
    drawScene(ctx, w, h, opts);
    applyFilter(ctx, w, h, opts);
    return canvas.toDataURL(opts.format === 'jpg' ? 'image/jpeg' : 'image/png', 0.92);
  }
  function applyFilter(ctx, w, h, opts) {
    var f = opts.filter || 'none';
    if (f === 'none' && (opts.brightness || 100) === 100 && (opts.contrast || 100) === 100 && (opts.saturate || 100) === 100) return;
    var tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h;
    tmp.getContext('2d').drawImage(ctx.canvas, 0, 0);
    var presets = { film: 'contrast(1.12) saturate(.85) sepia(.18)', fresh: 'saturate(1.25) brightness(1.06)', retro: 'sepia(.45) contrast(.95) brightness(1.02)', bw: 'grayscale(1) contrast(1.1)', vivid: 'saturate(1.5) contrast(1.08)' };
    ctx.save();
    ctx.filter = (presets[f] || '') + ' brightness(' + ((opts.brightness || 100) / 100) + ') contrast(' + ((opts.contrast || 100) / 100) + ') saturate(' + ((opts.saturate || 100) / 100) + ')';
    ctx.clearRect(0, 0, w, h); ctx.drawImage(tmp, 0, 0);
    ctx.restore();
  }

  /* ---- generated background music (no copyrighted material) ---- */
  var CHORDS = {
    warm: [[261.6, 329.6, 392], [220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7]],
    happy: [[293.7, 370, 440], [261.6, 329.6, 392], [349.2, 440, 523.3], [392, 493.9, 587.3]],
    calm: [[220, 261.6, 329.6], [196, 246.9, 293.7], [174.6, 220, 261.6], [164.8, 196, 246.9]],
    film: [[146.8, 220, 293.7], [130.8, 196, 261.6], [174.6, 261.6, 349.2], [196, 293.7, 392]]
  };
  function scheduleMusic(audioCtx, destination, durationSec, mood, volume) {
    var chords = CHORDS[mood] || CHORDS.warm;
    var master = audioCtx.createGain(); master.gain.value = volume == null ? 0.16 : volume;
    master.connect(destination);
    var t0 = audioCtx.currentTime + 0.05;
    var chordDur = 2.4;
    for (var t = 0; t < durationSec; t += chordDur) {
      var chord = chords[Math.floor(t / chordDur) % chords.length];
      chord.forEach(function (freq, i) {
        var osc = audioCtx.createOscillator(); osc.type = i === 0 ? 'sine' : 'triangle'; osc.frequency.value = freq;
        var g = audioCtx.createGain();
        var start = t0 + t, end = Math.min(t0 + durationSec, start + chordDur + 0.4);
        g.gain.setValueAtTime(0, start);
        g.gain.linearRampToValueAtTime(0.5 / chord.length, start + 0.35);
        g.gain.setValueAtTime(0.5 / chord.length, Math.max(start + 0.35, end - 0.4));
        g.gain.linearRampToValueAtTime(0, end);
        osc.connect(g); g.connect(master);
        osc.start(start); osc.stop(end + 0.05);
      });
      // gentle melody note
      var mel = audioCtx.createOscillator(); mel.type = 'sine';
      mel.frequency.value = chord[2] * 2;
      var mg = audioCtx.createGain();
      var ms = t0 + t + chordDur / 2;
      mg.gain.setValueAtTime(0, ms); mg.gain.linearRampToValueAtTime(0.12, ms + 0.08);
      mg.gain.exponentialRampToValueAtTime(0.001, ms + 1.1);
      mel.connect(mg); mg.connect(master); mel.start(ms); mel.stop(ms + 1.2);
    }
    return master;
  }

  function loadImage(src) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = reject;
      img.src = src;
    });
  }
  function drawCover(ctx, img, w, h, zoom, panX, panY) {
    var scale = Math.max(w / img.width, h / img.height) * zoom;
    var dw = img.width * scale, dh = img.height * scale;
    var dx = (w - dw) / 2 + panX * w * 0.04, dy = (h - dh) / 2 + panY * h * 0.04;
    ctx.drawImage(img, dx, dy, dw, dh);
  }
  function drawSubtitle(ctx, w, h, text) {
    if (!text) return;
    var fs = Math.round(Math.min(w, h) * 0.052);
    ctx.font = '700 ' + fs + 'px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
    ctx.textAlign = 'center';
    // measure lines
    var lines = [], line = '';
    String(text).split('').forEach(function (ch) {
      if (ctx.measureText(line + ch).width > w * 0.88 && line) { lines.push(line); line = ch; } else line += ch;
    });
    if (line) lines.push(line);
    var lh = fs * 1.3, boxH = lines.length * lh + fs * 0.7, boxY = h - boxH - h * 0.045;
    ctx.fillStyle = 'rgba(0,0,0,.55)';
    roundRect(ctx, w * 0.04, boxY, w * 0.92, boxH, 18); ctx.fill();
    ctx.fillStyle = '#fff';
    lines.forEach(function (l, i) { ctx.fillText(l, w / 2, boxY + fs * 1.05 + i * lh); });
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function drawCard(ctx, w, h, title, subtitle, styleId) {
    var style = Core.styleById(styleId || 'warm');
    var g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, style.palette[3]); g.addColorStop(1, style.palette[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,.16)';
    for (var i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(w * (0.15 + i * 0.18), h * (0.2 + (i % 2) * 0.55), Math.min(w, h) * 0.11, 0, Math.PI * 2); ctx.fill(); }
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
    var fs = Math.round(Math.min(w, h) * 0.085);
    ctx.font = '800 ' + fs + 'px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
    wrapText(ctx, title || '', w / 2, h * 0.46, w * 0.85, fs * 1.3);
    if (subtitle) {
      ctx.font = '500 ' + Math.round(fs * 0.45) + 'px "Noto Sans TC","PingFang TC",sans-serif';
      wrapText(ctx, subtitle, w / 2, h * 0.62, w * 0.85, fs * 0.62);
    }
  }

  function pickMimeType() {
    var candidates = ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    if (typeof MediaRecorder === 'undefined') return '';
    for (var i = 0; i < candidates.length; i++) if (MediaRecorder.isTypeSupported(candidates[i])) return candidates[i];
    return '';
  }

  /* Render video. opts: project, shots(with imageData), onProgress, signal{cancelled},
     music: {type:'generated'|'upload'|'none', mood, buffer}, narrationBuffers: {shotId: AudioBuffer} */
  function renderVideo(opts) {
    return new Promise(function (resolve, reject) {
      var project = opts.project, shots = opts.shots;
      var aspect = Core.aspectById(project.brief.aspect);
      var maxSide = opts.hd ? 1280 : 960;
      var scale = Math.min(1, maxSide / Math.max(aspect.w, aspect.h));
      var w = Math.round(aspect.w * scale / 2) * 2, h = Math.round(aspect.h * scale / 2) * 2;
      var canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
      var ctx = canvas.getContext('2d');
      var titleDur = 2, endDur = 2;
      var total = titleDur + Core.totalDuration(shots) + endDur;
      var mime = pickMimeType();
      if (!mime) { reject(new Error('MediaRecorder not supported')); return; }

      var audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      var dest = audioCtx.createMediaStreamDestination();
      var hasNarration = opts.narrationBuffers && Object.keys(opts.narrationBuffers).length;
      if (opts.music && opts.music.type === 'generated') {
        scheduleMusic(audioCtx, dest, total, opts.music.mood || 'warm', hasNarration ? 0.07 : 0.16);
      } else if (opts.music && opts.music.type === 'upload' && opts.music.buffer) {
        var src = audioCtx.createBufferSource(); src.buffer = opts.music.buffer; src.loop = true;
        var mg = audioCtx.createGain(); mg.gain.value = hasNarration ? 0.12 : 0.5;
        src.connect(mg); mg.connect(dest); src.start(); src.stop(audioCtx.currentTime + total + 0.2);
      }
      // narration per shot
      var tAcc = titleDur;
      shots.forEach(function (s) {
        var buf = opts.narrationBuffers && opts.narrationBuffers[s.id];
        if (buf) {
          var ns = audioCtx.createBufferSource(); ns.buffer = buf;
          var ng = audioCtx.createGain(); ng.gain.value = 1;
          ns.connect(ng); ng.connect(dest);
          ns.start(audioCtx.currentTime + 0.05 + tAcc);
        }
        tAcc += Number(s.durationSec) || 4;
      });

      var stream = canvas.captureStream(30);
      dest.stream.getAudioTracks().forEach(function (tr) { stream.addTrack(tr); });
      var recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 5000000 });
      var chunks = [];
      recorder.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
      recorder.onstop = function () {
        audioCtx.close().catch(function () {});
        var blob = new Blob(chunks, { type: mime.split(';')[0] });
        resolve({ blob: blob, mime: mime, ext: mime.indexOf('mp4') >= 0 ? 'mp4' : 'webm', width: w, height: h, durationSec: total });
      };
      recorder.onerror = function (e) { reject(e.error || new Error('Recorder error')); };

      Promise.all(shots.map(function (s) { return s.imageData ? loadImage(s.imageData).catch(function () { return null; }) : Promise.resolve(null); }))
        .then(function (images) {
          recorder.start(250);
          var start = performance.now();
          function frame(now) {
            if (opts.signal && opts.signal.cancelled) { try { recorder.stop(); } catch (e) {} reject(new Error('cancelled')); return; }
            var t = (now - start) / 1000;
            if (opts.onProgress) opts.onProgress(Math.min(1, t / total), t, total);
            if (t >= total) { recorder.stop(); return; }
            drawFrame(t);
            requestAnimationFrame(frame);
          }
          function drawFrame(t) {
            if (t < titleDur) { drawCard(ctx, w, h, project.name, project.idea, project.brief.style); return; }
            var tt = t - titleDur;
            if (tt >= Core.totalDuration(shots)) { drawCard(ctx, w, h, '多謝收看', project.name, project.brief.style); return; }
            var acc = 0, idx = 0;
            for (var i = 0; i < shots.length; i++) {
              var d = Number(shots[i].durationSec) || 4;
              if (tt < acc + d) { idx = i; break; }
              acc += d; idx = i;
            }
            var shot = shots[idx], local = tt - acc, dur = Number(shot.durationSec) || 4;
            var prog = Math.min(1, local / dur);
            ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
            drawShot(idx, prog, 1);
            // transition into next shot (last 0.6s)
            var transDur = 0.6;
            if (idx < shots.length - 1 && local > dur - transDur && shot.transition !== '直接切換') {
              var tp = (local - (dur - transDur)) / transDur;
              ctx.save();
              if (shot.transition === '滑動') { ctx.translate(w * (1 - tp), 0); drawShot(idx + 1, 0, 1); }
              else if (shot.transition === '縮放') { ctx.globalAlpha = tp; var z = 0.85 + 0.15 * tp; ctx.translate(w / 2, h / 2); ctx.scale(z, z); ctx.translate(-w / 2, -h / 2); drawShot(idx + 1, 0, 1); }
              else { ctx.globalAlpha = tp; drawShot(idx + 1, 0, 1); }
              ctx.restore();
            }
            if (project.settings.subtitles !== false) drawSubtitle(ctx, w, h, shot.subtitle || shot.narration);
          }
          function drawShot(idx, prog, alpha) {
            var shot = shots[idx], img = images[idx];
            ctx.save(); ctx.globalAlpha = alpha;
            var zoomIn = idx % 2 === 0;
            var zoom = zoomIn ? 1.04 + prog * 0.1 : 1.14 - prog * 0.1;
            var panX = (prog - 0.5) * (idx % 3 - 1), panY = (prog - 0.5) * 0.4;
            if (img) {
              ctx.filter = filterCss(shot);
              drawCover(ctx, img, w, h, zoom, panX, panY);
              ctx.filter = 'none';
            } else {
              ctx.save();
              ctx.translate(w / 2, h / 2); ctx.scale(zoom, zoom); ctx.translate(-w / 2 + panX * 20, -h / 2 + panY * 20);
              drawScene(ctx, w, h, { style: project.brief.style, seed: shot.seed, sceneType: shot.sceneType, text: '' });
              ctx.restore();
            }
            ctx.restore();
          }
          requestAnimationFrame(frame);
        })
        .catch(reject);
    });
  }
  function filterCss(shot) {
    var presets = { film: 'contrast(1.12) saturate(.85) sepia(.18)', fresh: 'saturate(1.25) brightness(1.06)', retro: 'sepia(.45) contrast(.95)', bw: 'grayscale(1) contrast(1.1)', vivid: 'saturate(1.5) contrast(1.08)' };
    return ((presets[shot.filter] || '') + ' brightness(' + ((shot.brightness || 100) / 100) + ') contrast(' + ((shot.contrast || 100) / 100) + ') saturate(' + ((shot.saturate || 100) / 100) + ')').trim();
  }

  global.MediaEngine = {
    drawScene: drawScene, generateImageDataUrl: generateImageDataUrl, scheduleMusic: scheduleMusic,
    renderVideo: renderVideo, pickMimeType: pickMimeType, loadImage: loadImage, drawCard: drawCard
  };
})(window);
