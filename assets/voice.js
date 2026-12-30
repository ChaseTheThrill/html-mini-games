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
  const pending = {},
    ready = {};
  function fetchClip(n) {
    if (ready[n]) return Promise.resolve(true);
    if (!pending[n])
      pending[n] = new Promise((resolve) => {
        const el = document.createElement('script');
        let settled = false;
        const done = (ok) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          if (ok) ready[n] = true;
          else delete pending[n];
          resolve(ok);
        };
        const timer = setTimeout(() => done(false), 6000);
        el.onload = () => done(true);
        el.onerror = () => done(false);
        el.async = true;
        el.src = base + 'c' + String(n).padStart(3, '0') + '.js';
        document.head.appendChild(el);
      });
    return pending[n];
  }
  const clean = (s) => String(s || '').replace(/[\s！？。，、：“”！…！?・·]/g, '');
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
  for (const event of ['pointerup', 'touchend', 'keydown', 'click'])
    document.addEventListener(event, unlock, { capture: true, passive: true });
  function stop() {
    ++token;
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
            ? '请点「重听」，并检查媒体音量。'
            : '请点小喇叭重听，并检查媒体音量。',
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
    let seq = Array.isArray(plan) ? plan.slice() : [plan || text];
    const keys = seq.map(clean);
    if (!keys.length || keys.some((k) => !(k in index))) return system(text, id);
    const wanted = [...new Set(keys.map((k) => index[k]))];
    Promise.all(wanted.map(fetchClip)).then((results) => {
      if (id !== token) return;
      if (results.some((ok) => !ok) || keys.some((k) => !clip(k))) return system(text, id);
      advance();
    });
    function advance() {
      if (id !== token || !seq.length) return;
      const sentence = seq.shift(),
        base64 = clip(clean(sentence));
      if (!base64) return system(sentence, id);
      let switched = false;
      const active = () => id === token && !switched;
      function fallback() {
        if (!active()) return;
        switched = true;
        clearTimeout(alarm);
        media.onended = media.onerror = media.onplaying = null;
        media.pause();
        const context = unlock();
        if (!context || context.state !== 'running') return system(sentence, id);
        try {
          const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
          context.decodeAudioData(
            bytes.buffer,
            (buffer) => {
              if (id !== token) return;
              const node = (source = context.createBufferSource());
              node.buffer = buffer;
              node.connect(context.destination);
              node.onended = () => {
                if (id === token) {
                  source = null;
                  advance();
                }
              };
              node.start();
              status('');
            },
            () => system(sentence, id),
          );
        } catch {
          system(sentence, id);
        }
      }
      media.onplaying = () => {
        if (active()) {
          clearTimeout(alarm);
          status('');
        }
      };
      media.onended = () => {
        if (active()) {
          switched = true;
          clearTimeout(alarm);
          advance();
        }
      };
      media.onerror = fallback;
      try {
        media.src = 'data:audio/mpeg;base64,' + base64;
        alarm = setTimeout(() => {
          if (active() && (!media.currentTime || media.paused)) fallback();
        }, 1900);
        const task = media.play();
        if (task) task.catch(fallback);
      } catch {
        fallback();
      }
    }
    advance();
  }
  window.addEventListener('pagehide', stop);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
  });
  window.ForestVoice = { stop, play, unlock, has: (text) => clean(text) in index };
})();
