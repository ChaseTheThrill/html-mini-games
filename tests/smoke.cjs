const fs = require('fs'),
  vm = require('vm'),
  assert = require('assert');
let els = {},
  handlers = 0;
function mock() {
  return {
    addEventListener() {},
    classList: { add() {}, remove() {}, toggle() {} },
    style: {},
    close() {},
    showModal() {},
    getBoundingClientRect() {
      return { bottom: 100 };
    },
    setAttribute() {},
    remove() {},
    set innerHTML(x) {
      this.inner = x;
      if (typeof x === 'string') {
        for (let u of x.matchAll(/onclick="([^"]*)"/g)) {
          new Function(u[1]);
          handlers++;
        }
        if (/#aundefined|>undefined</.test(x)) throw Error(x);
      }
    },
    get innerHTML() {
      return this.inner || '';
    },
  };
}
let callbacks = [];
const sandbox = {
  console,
  assert,
  window: { addEventListener() {} },
  location: { hash: '' },
  URLSearchParams,
  innerHeight: 1024,
  scrollTo() {},
  localStorage: {
    getItem() {
      return null;
    },
    setItem() {},
  },
  document: {
    body: mock(),
    querySelector(k) {
      return (els[k] ??= mock());
    },
    querySelectorAll(k) {
      return Array.from({ length: 8 }, mock);
    },
    addEventListener() {},
  },
  mock,
  setTimeout(f, t) {
    let row = { f, t, cancel: false };
    callbacks.push(row);
    return row;
  },
  clearTimeout(row) {
    row.cancel = true;
  },
  flush() {
    while (callbacks.length) {
      callbacks.sort((a, b) => a.t - b.t);
      let q = callbacks.shift();
      if (!q.cancel) q.f();
    }
  },
};

const { join } = require('node:path');
const readSource = (path) => fs.readFileSync(join(__dirname, '..', path), 'utf8');
const player = {
  window: { addEventListener() {} },
  document: {
    createElement() {
      return { pause() {} };
    },
    addEventListener() {},
    getElementById() {
      return null;
    },
  },
};
vm.runInNewContext(readSource('assets/voice-index.js'), player);
vm.runInNewContext(readSource('assets/voice.js'), player);
const has = player.window.ForestVoice.has;
let requests = 0;
sandbox.ForestVoice = {
  has,
  count: () => requests,
  stop() {},
  play(text, clips) {
    requests++;
    for (const key of clips || [text]) assert(has(key), 'Missing local audio for ' + text + ' / ' + key);
  },
};
sandbox.checkClassic = (key) => {
  const source = readSource('games/' + key + '.html');
  assert(source.includes('assets/arcade.js'));
  for (const inline of source.matchAll(/<script>([\s\S]*?)<\/script>/g))
    new vm.Script(inline[1], { filename: key });
};
const entry = readSource('index.html').split('<script>')[1].split('</script>')[0];
const cases = async () => {
  assert.equal(bySlug.size, 30);
  sound = false;
  for (let i = 0; i < 30; i++) {
    let g = games[i];
    assert(g[7].split(' ').every((s) => skills.has(s)));
    for (const h of ['#game=' + g[6], '#' + (i + 1)]) {
      location.hash = h;
      readLocation();
      assert.equal(idx, i);
    }
    location.hash = '';
    location.search = '?game=' + (i + 1);
    readLocation();
    assert.equal(idx, i);
  }
  for (const m of months) {
    location.hash = '#age=' + m;
    readLocation();
    assert.equal(months[age], m);
    assert.equal((app.innerHTML.match(/data-launch=/g) || []).length, 6);
  }
  for (const [key, name] of skills) {
    location.hash = '#skill=' + key;
    readLocation();
    assert.equal(skill, key);
    assert(app.innerHTML.includes(name));
    let ids = [...app.innerHTML.matchAll(/data-launch="(\d+)"/g)].map((a) => Number(a[1]));
    assert(ids.length > 0);
    assert.deepEqual(
      ids,
      games.map((g, i) => i).filter((i) => hasSkill(games[i], key)),
    );
    for (let i of ids) {
      location.hash = gameHash(i);
      readLocation();
      assert.equal(idx, i);
      assert.equal(skill, key);
    }
  }
  for (const h of ['#bad', '#game=notfound', '#game=1.5', '#skill=nope', '#age=22']) {
    location.hash = h;
    readLocation();
    assert.equal(idx, -1);
  }
  console.log('passed 30 game links, 60 old links, 5 ages, 8 skills and invalid links');
  await Promise.resolve();
  sound = true;
  guide();
  assert(modal.innerHTML.includes('guideitem'));
  album();
  assert.equal(games.length, 30);
  assert.equal(observe.length, 30);
  let total = 0;
  for (let i = 0; i < 30; i++) {
    home(Math.floor(i / 6));
    start(i);
    let count = nRounds[i];
    for (let j = 0; j < count; j++) {
      assert.equal(round, j);
      const before = ForestVoice.count();
      await Promise.resolve();
      assert.equal(ForestVoice.count(), before + 1, 'auto prompt: ' + games[i][0] + ' / ' + j);
      replay();
      if (state.temp.palette) for (let k of state.temp.palette) say(names[k]);
      let m = state.temp,
        b = mock();
      switch (game[2]) {
        case 'body':
          bodyHit(j, b);
          assert(!/啦！[0-9]/.test($('.feedback').innerHTML));
          break;
        case 'count':
        case 'math':
          while (m.n !== m.goal) change(Math.sign(m.goal - m.n));
          verifyCount();
          break;
        case 'act':
          success('已完成');
          break;
        case 'seq':
          seqs[i].forEach((o) => order(o[0], b));
          break;
        case 'memory':
          hideList();
          await Promise.resolve();
          replay();
          m.want.forEach((k) => pack(k, b));
          break;
        case 'water':
          testWater(true);
          flush();
          break;
        case 'beat':
          flush();
          m.seq.forEach((k) => tapBeat(k, b));
          break;
        case 'pairs':
          for (let key of ['狐', '猫', '熊'])
            m.keys.forEach((x, l) => {
              if (x === key) flip(l, mock());
            });
          break;
        case 'story':
          tell(['狐', 'tree', 'book'][j], b);
          break;
        case 'ramp':
          roll(1);
          flush();
          roll(0);
          flush();
          break;
        case 'share':
          while (m.n > 0) give(m.n % 2);
          break;
        case 'calm':
          for (let k = 0; k < 3; k++) calm(k);
          success('ok');
          break;
        case 'draw':
          stamp(null);
          undo();
          stamp(null);
          drawEnd();
          break;
        case 'maze':
          (j ? [1, -4, 1, 1, -4, -4] : [-4, -4, -4, 1, 1, 1]).forEach(walk);
          break;
        default:
          assert(m.ans);
          check(m.ans, b);
      }
      assert(locked, 'failed ' + game[0] + ' ' + j);
      total++;
      next();
    }
    assert(done.includes(i));
  }
  console.log('passed', done.length, 'games', total, 'rounds');
  for (const [key, n] of Object.entries({ all: 9, numbers: 2, adventure: 2, battle: 5 })) {
    location.hash = '#classic=' + key;
    readLocation();
    assert.equal((app.innerHTML.match(/class="card"/g) || []).length, n);
  }

  for (const [file] of classics) checkClassic(file);
  for (const text of [
    ...nums,
    '请瞄准',
    '打中了，太棒啦',
    '再试试吧',
    '零，一个都没有',
    '太棒啦！零到十，你都认识啦！',
  ])
    assert(ForestVoice.has(text), text);
  home();
};
vm.runInNewContext(entry + '\n(' + cases.toString() + ')()', sandbox).then(() => {
  assert(requests >= 84);
  console.log('Passed classic game checks and', requests, 'voice requests.');
}).catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
