// Local MP3 clips are the primary voice. Web Speech is a last resort.
// Keep one player across rounds so iOS can reuse a tap/unlock.
(function () {
  const media = document.createElement('audio');
  media.preload = 'auto';
  media.playsInline = true;
  const index = window.ACORN_INDEX || {};
  const clip = (key) => (window.ACORN_CLIPS || {})[key];
  // Clips live in assets/clips/cNNN.js and are fetched only when a prompt needs them.
  const base = document.currentScript
    ? new URL('clips/', document.currentScript.src).href
    : 'assets/clips/';
  // A file can be shared by repeated taps or by multiple parts of a prompt.
  // Only a registered clip counts as a cache hit. Failed requests can be retried.
  const pending = new Map();
  function fetchClip(key) {
    if (clip(key)) return Promise.resolve(true);
    if (pending.has(key)) return pending.get(key);
    const request = new Promise((resolve) => {
      const el = document.createElement('script');
      const done = () => {
        clearTimeout(timer);
        el.onload = el.onerror = null;
        el.remove();
        resolve(Boolean(clip(key)));
      };
      const timer = setTimeout(done, 10000);
      el.onload = el.onerror = done;
      el.async = true;
      el.src = base + 'c' + String(index[key]).padStart(3, '0') + '.js';
      document.head.appendChild(el);
    }).catch(() => false).finally(() => pending.delete(key));
    pending.set(key, request);
    return request;
  }
  const clean = (s) => String(s || '').replace(/[\s！？。，、：“”！…！?・·]/g, '');
  const hasKey = (key) => Object.prototype.hasOwnProperty.call(index, key);
  let retryOnGesture = null;
  let token = 0,
    ctx = null,
    source = null,
    alarm = 0,
    utterance = null,
    nativeActive = false;
  const voices = () => {
    try {
      return (window.speechSynthesis?.getVoices() || [])
        .filter(
          (v) =>
            /^(zh(-(cn|hans|hans-cn))?|cmn(-hans)?(-cn)?)$/i.test(v.lang.replace(/_/g, '-')) &&
            !/yue|Cantonese|粤语/i.test(v.name),
        )
        .sort((a, b) => rank(b) - rank(a));
    } catch {
      return [];
    }
  };
  function rank(v) {
    return (
      (/ting.?ting|婷婷|xiaoxiao|晓晓|xiaoyi|晓伊|meijia|female|女/i.test(v.name) ? 20 : 0) +
      (/premium|enhanced|natural|neural|自然/i.test(v.name) ? 9 : 0) +
      (v.localService ? 3 : 0)
    );
  }
  function status(t) {
    const el = document.getElementById('voice-note');
    if (el) {
      el.textContent = t;
      el.hidden = !t;
    }
  }
  function unlock() {
    try {
      if ('audioSession' in navigator) navigator.audioSession.type = 'playback';
    } catch {}
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx && (!ctx || ctx.state === 'closed')) ctx = new AudioCtx();
      if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
    } catch {}
    return ctx;
  }
  function activate() {
    unlock();
    const retry = retryOnGesture;
    retryOnGesture = null;
    if (retry) retry();
  }
  for (const event of ['pointerup', 'touchend', 'keydown', 'click'])
    document.addEventListener(event, activate, { capture: true, passive: true });
  function stop() {
    ++token;
    retryOnGesture = null;
    clearTimeout(alarm);
    media.onended = media.onerror = media.onplaying = null;
    media.pause();
    if (source) {
      source.onended = null;
      try {
        source.stop();
      } catch {}
      source = null;
    }
    if (nativeActive)
      try {
        window.speechSynthesis.cancel();
      } catch {}
    utterance = null;
    nativeActive = false;
    status('');
  }
  function system(text, id) {
    if (id !== token) return;
    const fail = () => {
      if (id === token)
        status(
          document.getElementById('listen')
            ? '语音暂时没加载成功，点「重听」再试一次。'
            : '语音暂时没加载成功，点小喇叭再试一次。',
        );
    };
    const synth = window.speechSynthesis;
    if (!synth || !window.SpeechSynthesisUtterance) return fail();
    function speak() {
      if (id !== token) return;
      const v = voices()[0];
      if (!v) return fail();
      try {
        const u = (utterance = new SpeechSynthesisUtterance(text));
        u.lang = 'zh-CN';
        u.voice = v;
        u.rate = 0.9;
        u.pitch = 1;
        u.volume = 1;
        u.onstart = () => {
          if (id === token) {
            clearTimeout(alarm);
            status('');
          }
        };
        u.onerror = () => {
          if (id === token) {
            clearTimeout(alarm);
            fail();
          }
        };
        u.onend = () => {
          if (id === token) {
            clearTimeout(alarm);
            nativeActive = false;
            utterance = null;
          }
        };
        nativeActive = true;
        alarm = setTimeout(fail, 3200);
        synth.speak(u);
      } catch {
        fail();
      }
    }
    if (voices().length) speak();
    else {
      let fired = false;
      const ready = () => {
        if (fired) return;
        fired = true;
        synth.removeEventListener?.('voiceschanged', ready);
        if (id === token) {
          clearTimeout(alarm);
          speak();
        }
      };
      synth.addEventListener?.('voiceschanged', ready, { once: true });
      alarm = setTimeout(ready, 800);
    }
  }
  function play(text, plan) {
    stop();
    if (document.hidden) return;
    const id = token;
    const seq = Array.isArray(plan) ? plan.slice() : [plan || text];
    const keys = seq.map(clean);
    if (!keys.length || keys.some((key) => !hasKey(key))) return system(text, id);

    // Download in parallel, but only wait for the part about to be spoken.
    // Never shift the queue while a cold request is still in flight.
    const downloads = keys.map(fetchClip);
    let pos = 0;
    function advance() {
      if (id !== token || pos === keys.length) return;
      const key = keys[pos];
      const ready = () => {
        if (id !== token) return;
        if (!clip(key)) return system(seq.slice(pos).join('，'), id);
        playClip(clip(key), id, () => {
          pos++;
          advance();
        }, () => system(seq.slice(pos).join('，'), id));
      };
      if (clip(key)) ready();
      else downloads[pos].then(ready);
    }
    advance();
  }

  function playClip(base64, id, next, failed) {
    // Only one output owns this part. Late callbacks from a previous attempt
    // (decode timeout, rejected play promise or rapid game switch) are ignored.
    let attempt = 0;
    const current = (n) => id === token && n === attempt;
    function finished(n) {
      if (!current(n)) return;
      attempt++;
      clearTimeout(alarm);
      source = null;
      media.onended = media.onerror = media.onplaying = null;
      next();
    }

    // Reuse the AudioContext resumed inside the actual touch/click handler.
    // Download completion itself is not a user gesture on mobile browsers.
    function start() {
      if (id !== token) return;
      status('');
      if (ctx?.state !== 'running') return useMedia(true);
      const n = ++attempt;
      const fallback = () => {
        if (current(n)) useMedia();
      };
      alarm = setTimeout(fallback, 2500);
      try {
        const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
        ctx.decodeAudioData(bytes.buffer, (buffer) => {
          if (!current(n)) return;
          clearTimeout(alarm);
          if (ctx.state !== 'running') return fallback();
          try {
            const node = ctx.createBufferSource();
            node.buffer = buffer;
            node.connect(ctx.destination);
            node.onended = () => finished(n);
            node.start();
            source = node;
          } catch {
            fallback();
          }
        }, fallback);
      } catch {
        fallback();
      }
    }

    function useMedia(waitingForContext = false) {
      clearTimeout(alarm);
      const n = ++attempt;
      const fail = (error) => {
        if (!current(n)) return;
        attempt++;
        clearTimeout(alarm);
        media.onended = media.onerror = media.onplaying = null;
        media.pause();
        // resume() may have completed while the media element was starting.
        if (waitingForContext && ctx?.state === 'running') return start();
        if (error?.name === 'NotAllowedError') {
          // A direct link may have no gesture yet. Keep only the current part.
          retryOnGesture = start;
          status('轻触画面即可开启声音。');
        } else failed();
      };
      media.onplaying = () => {
        if (current(n)) clearTimeout(alarm);
      };
      media.onended = () => finished(n);
      media.onerror = fail;
      try {
        media.src = 'data:audio/mpeg;base64,' + base64;
        alarm = setTimeout(() => {
          if (!media.currentTime || media.paused) fail();
        }, 2500);
        media.play()?.catch(fail);
      } catch (error) {
        fail(error);
      }
    }
    start();
  }
  window.addEventListener('pagehide', stop);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
  });
  function prepare(sentences) {
    if (document.hidden) return;
    sentences.map(clean).filter(hasKey).forEach(fetchClip);
  }
  window.ForestVoice = { stop, play, unlock, prepare, has: (text) => hasKey(clean(text)) };
})();
