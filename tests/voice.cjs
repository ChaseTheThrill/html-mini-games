// Exercise the shipped lazy loader without a network, audio device or system TTS.
// Run with node --test tests/voice.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const tick = () => new Promise(resolve => setImmediate(resolve));
const first = '小兔的耳朵在哪里？';
const second = '小兔的眼睛在哪里？';

function createPlayer({ audioContext, blocked = false } = {}) {
  const loads = [], plays = [], listeners = {}, timers = new Map();
  const note = { hidden: true, textContent: '' };
  const player = {
    pause() {},
    play() {
      if (blocked) return Promise.reject(Object.assign(new Error(), { name: 'NotAllowedError' }));
      plays.push(this.src.split(',')[1]);
      this.onplaying?.();
      return Promise.resolve();
    },
  };
  const window = { addEventListener() {}, AudioContext: audioContext };
  const document = {
    currentScript: { src: 'https://example.org/html-mini-games/assets/voice.js?v=test' },
    createElement: name => name === 'audio' ? player : { remove() {} },
    addEventListener: (event, handler) => { listeners[event] = handler; },
    getElementById: id => id === 'voice-note' ? note : null,
    head: { appendChild: script => loads.push(script) },
  };
  const scope = vm.createContext({
    document, window, URL, atob, navigator: {},
    setTimeout(fn, ms) { timers.set(fn, ms); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
  });
  vm.runInContext(read('assets/voice-index.js'), scope);
  vm.runInContext(read('assets/voice.js'), scope);
  const api = window.ForestVoice;
  async function deliver(i) {
    const script = loads[i];
    assert.match(script.src, /^https:\/\/example\.org\/html-mini-games\/assets\/clips\/c\d{3}\.js$/);
    vm.runInContext(read('assets/clips/' + path.basename(script.src)), scope);
    script.onload?.();
    await tick();
  }
  return { api, player, document, loads, plays, note, deliver, window, timers,
    tap() { blocked = false; listeners.click({isTrusted:true}); } };
}

test('cold playback waits for the clip, speaks once, then reuses it', async () => {
  const p = createPlayer();
  assert.equal(p.loads.length, 0);
  assert(p.api.has(first));
  assert.equal(p.loads.length, 0);
  p.api.play(first);
  assert.equal(p.loads.length, 1);
  assert.equal(p.note.hidden, true, 'must not report failure before download');
  assert.equal(p.plays.length, 0);
  await p.deliver(0);
  assert.deepEqual(p.plays, [p.window.ACORN_CLIPS['小兔的耳朵在哪里']]);
  p.player.onended();
  p.api.play(first);
  await tick();
  assert.equal(p.loads.length, 1);
  assert.equal(p.plays.length, 2);
});

test('a multi-clip prompt keeps order even when the second file arrives first', async () => {
  const p = createPlayer();
  p.api.play('two parts', [first, second]);
  await p.deliver(1);
  assert.equal(p.plays.length, 0);
  await p.deliver(0);
  assert.deepEqual(p.plays, [p.window.ACORN_CLIPS['小兔的耳朵在哪里']]);
  p.player.onended();
  await tick();
  assert.equal(p.plays[1], p.window.ACORN_CLIPS['小兔的眼睛在哪里']);
});

test('fast replay, changing games and stop invalidate obsolete callbacks', async () => {
  const p = createPlayer();
  p.api.play(first);
  p.api.play(first);
  assert.equal(p.loads.length, 1);
  p.api.play(second);
  await p.deliver(1);
  await p.deliver(0);
  assert.deepEqual(p.plays, [p.window.ACORN_CLIPS['小兔的眼睛在哪里']]);
  p.api.play('三');
  p.api.stop();
  await p.deliver(2);
  assert.equal(p.plays.length, 1);
  assert.equal(p.note.hidden, true);
});

test('autoplay denial on a deep link recovers on the first normal tap', async () => {
  const p = createPlayer({ blocked: true });
  p.api.play(first);
  await p.deliver(0);
  assert.equal(p.plays.length, 0);
  p.tap();
  await tick();
  assert.equal(p.plays.length, 1);
  assert(p.note.hidden);
  p.tap();
  assert.equal(p.plays.length, 1);
});

test('one gesture unlocks Web Audio before delayed clips, no HTML autoplay required', async () => {
  const nodes = [];
  class Context {
    state = 'suspended';
    resume() { this.state = 'running'; return Promise.resolve(); }
    decodeAudioData(data, success) { assert(data.byteLength > 1000); success({}); }
    createBufferSource() {
      return { connect() {}, start() {nodes.push(this);}, stop() {} };
    }
  }
  const p = createPlayer({audioContext: Context});
  p.tap();
  p.api.play('two parts', [first,second]);
  await p.deliver(0);
  assert.equal(nodes.length, 1, 'do not wait on later clips');
  nodes[0].onended();
  await p.deliver(1);
  assert.equal(nodes.length, 2);
  assert.equal(p.plays.length, 0);
  assert(p.note.hidden);
});

test('missing or timed-out files can be requested again', async () => {
  const p = createPlayer();
  p.api.play(first);
  p.loads[0].onerror();
  await tick();
  p.api.play(first);
  assert.equal(p.loads.length, 2);
  for (const [fn,ms] of [...p.timers]) if (ms >= 6000) fn();
  await tick();
  p.api.play(first);
  assert.equal(p.loads.length, 3);
  await p.deliver(2);
  assert.equal(p.plays.length, 1);
  assert(p.note.hidden);
});

test('all published clip scripts match the shipped index and contain MP3 audio', () => {
  const p = createPlayer();
  const entries = Object.entries(p.window.ACORN_INDEX);
  assert.equal(entries.length, 167);
  for (const [key,n] of entries) {
    const file = 'assets/clips/c'+String(n).padStart(3,'0')+'.js';
    const scope = {window:{}};
    vm.runInNewContext(read(file), scope);
    assert.deepEqual(Object.keys(scope.window.ACORN_CLIPS),[key]);
    const mp3 = Buffer.from(scope.window.ACORN_CLIPS[key], 'base64');
    assert(mp3.length > 1000 && (mp3.toString('ascii',0,3)==='ID3' || mp3[0]===255),file);
    assert(p.api.has(key));
  }
  for(const file of ['index.html','games/number-orchard.html','games/digits-tank-battle.html']){
    const html = read(file);
    assert.doesNotMatch(html,/mandarin\.js|assets\/clips\//);
    assert(html.indexOf('voice-index.js') >= 0 && html.indexOf('voice-index.js') < html.indexOf('voice.js'));
  }
});

test('countdown preparation is silent and reuses an in-flight request', async () => {
  const p = createPlayer();
  p.api.prepare(['一', '二', '一']);
  assert.equal(p.loads.length, 2);
  p.api.play('二');
  await p.deliver(0);
  assert.equal(p.plays.length, 0);
  await p.deliver(1);
  assert.deepEqual(p.plays, [p.window.ACORN_CLIPS['二']]);
});

test('invalidated decode callbacks cannot start after mute or navigation', async () => {
  let finish;
  class Context {
    state = 'running';
    decodeAudioData(data, success) { finish = success; }
    createBufferSource() { throw Error('unexpected playback'); }
  }
  const p = createPlayer({audioContext: Context});
  p.tap();
  p.api.play(first);
  await p.deliver(0);
  p.api.stop();
  finish({});
  assert.equal(p.plays.length, 0);
  assert(p.note.hidden);
});

test('a failed Web Audio decode falls back to the MP3 element only once', async () => {
  class Context {
    state = 'running';
    decodeAudioData(data, success, failure) { failure(); }
  }
  const p = createPlayer({audioContext: Context});
  p.tap();
  p.api.play(first);
  await p.deliver(0);
  assert.equal(p.plays.length, 1);
  assert(p.note.hidden);
});
