// Optional small puzzles to pass the time while a resume is being written.
// Self-contained: builds its own controls inside #play and exposes window.puzzles.isOpen().
(() => {
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const rnd = (n) => Math.floor(Math.random() * n);
  const shuffle = (a) => {
    for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : word.endsWith('s') ? 'es' : 's'}`;
  const range = (n) => Array.from({ length: n }, (_, i) => i);
  // A grid of buttons, `cols` wide.
  const grid = (board, cols, count, cls) => {
    const g = el('div', 'pz-grid');
    g.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
    const cells = range(count).map(() => g.appendChild(Object.assign(el('button', 'pz-cell ' + (cls || '')), { type: 'button' })));
    board.appendChild(g);
    return cells;
  };

  // Every game gets: the element to draw in, say(text, won) for the status line,
  // and later(fn, ms), a timeout that is cancelled when the game is left.

  // 1. Sliding tiles
  function slide(board, say) {
    const t = [1, 2, 3, 4, 5, 6, 7, 8, 0];
    const near = (a, b) => Math.abs((a % 3) - (b % 3)) + Math.abs(Math.floor(a / 3) - Math.floor(b / 3)) === 1;
    const solved = () => t.join('') === '123456780';
    let last = -1;
    for (let i = 0; i < 120 || solved(); i++) {
      const gap = t.indexOf(0);
      const options = range(9).filter((k) => near(k, gap) && k !== last);
      const k = options[rnd(options.length)];
      [t[gap], t[k]] = [t[k], t[gap]];
      last = gap;
    }
    let moves = 0, won = false;
    const cells = grid(board, 3, 9, 'tile');
    const draw = () => cells.forEach((c, i) => { c.textContent = t[i] || ''; c.classList.toggle('gap', !t[i]); });
    cells.forEach((c, i) => c.addEventListener('click', () => {
      const gap = t.indexOf(0);
      if (won || !near(i, gap)) return;
      [t[gap], t[i]] = [t[i], t[gap]];
      moves++;
      draw();
      won = solved();
      say(won ? `Solved in ${plural(moves, 'move')}.` : `${plural(moves, 'move')}`, won);
    }));
    draw();
  }

  // 2. Lamps: a press flips a lamp and its neighbours
  function lamps(board, say) {
    const N = 4, on = Array(N * N).fill(false);
    const flip = (i) => {
      const x = i % N, y = Math.floor(i / N);
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = x + dx, b = y + dy;
        if (a >= 0 && a < N && b >= 0 && b < N) on[b * N + a] = !on[b * N + a];
      }
    };
    do { shuffle(range(N * N)).slice(0, 5 + rnd(3)).forEach(flip); } while (!on.some(Boolean));
    let moves = 0, won = false;
    const cells = grid(board, N, N * N, 'lamp');
    const draw = () => cells.forEach((c, i) => c.classList.toggle('on', on[i]));
    cells.forEach((c, i) => c.addEventListener('click', () => {
      if (won) return;
      flip(i);
      moves++;
      draw();
      won = !on.some(Boolean);
      say(won ? `All off in ${plural(moves, 'press')}.` : `${plural(moves, 'press')}`, won);
    }));
    draw();
  }

  // 3. Pairs
  function pairs(board, say, later) {
    const shapes = ['◆', '●', '▲', '■', '★', '♥'];
    const deck = shuffle([...range(6), ...range(6)]);
    const cells = grid(board, 4, 12, 'card');
    const found = new Set();
    let open = [], tries = 0, locked = false;
    const draw = () => cells.forEach((c, i) => {
      const up = found.has(i) || open.includes(i);
      c.textContent = up ? shapes[deck[i]] : '';
      c.className = `pz-cell card${up ? ' up s' + deck[i] : ''}${found.has(i) ? ' found' : ''}`;
    });
    cells.forEach((c, i) => c.addEventListener('click', () => {
      if (locked || found.has(i) || open.includes(i)) return;
      open.push(i);
      draw();
      if (open.length < 2) return;
      tries++;
      const [a, b] = open;
      if (deck[a] === deck[b]) {
        found.add(a); found.add(b); open = [];
        draw();
        const won = found.size === 12;
        say(won ? `All pairs found in ${tries} ${tries === 1 ? 'try' : 'tries'}.` : `${tries} ${tries === 1 ? 'try' : 'tries'}`, won);
      } else {
        locked = true;
        say(`${tries} ${tries === 1 ? 'try' : 'tries'}`);
        later(() => { open = []; locked = false; draw(); }, 750);
      }
    }));
    draw();
  }

  // 4. Count: tap 1 to 16 in order, against the clock
  function count(board, say, later) {
    const nums = shuffle(range(16).map((n) => n + 1));
    const cells = grid(board, 4, 16, 'num');
    let next = 1, started = 0;
    cells.forEach((c, i) => {
      c.textContent = nums[i];
      c.addEventListener('click', () => {
        if (next > 16) return;
        if (nums[i] !== next) {
          c.classList.add('bad');
          later(() => c.classList.remove('bad'), 300);
          return;
        }
        if (next === 1) started = Date.now();
        c.classList.add('done');
        next++;
        if (next > 16) say(`Done in ${((Date.now() - started) / 1000).toFixed(1)} seconds.`, true);
        else say(`Next: ${next}`);
      });
    });
  }

  // 5. Towers: move the whole stack to the right-hand peg
  function towers(board, say) {
    const SIZE = 4;
    const pegs = [range(SIZE).map((i) => SIZE - i), [], []];
    let held = null, moves = 0, won = false;
    const row = board.appendChild(el('div', 'pz-pegs'));
    const buttons = range(3).map(() => row.appendChild(Object.assign(el('button', 'peg'), { type: 'button' })));
    const draw = () => buttons.forEach((b, i) => {
      b.replaceChildren(...pegs[i].map((size, k) => {
        const d = el('span', 'disc d' + size);
        d.style.width = 28 + size * 18 + '%';
        if (held === i && k === pegs[i].length - 1) d.classList.add('up');
        return d;
      }));
      b.classList.toggle('goal', i === 2);
    });
    buttons.forEach((b, i) => b.addEventListener('click', () => {
      if (won) return;
      if (held === null) {
        if (pegs[i].length) held = i;
      } else if (held === i) {
        held = null;
      } else {
        const disc = pegs[held].at(-1), top = pegs[i].at(-1);
        if (top && top < disc) {
          say('A bigger disc cannot sit on a smaller one.');
        } else {
          pegs[i].push(pegs[held].pop());
          moves++;
          won = pegs[2].length === SIZE;
          say(won ? `Moved in ${plural(moves, 'move')} (the best possible is 15).` : `${plural(moves, 'move')}`, won);
        }
        held = null;
      }
      draw();
    }));
    draw();
  }

  // 6. Crossing: the two groups swap sides
  function crossing(board, say) {
    const cells = ['R', 'R', 'R', '', 'L', 'L', 'L'];
    const dir = (f) => (f === 'R' ? 1 : -1);
    const target = (i) => {
      const f = cells[i];
      if (!f) return -1;
      const d = dir(f);
      if (cells[i + d] === '') return i + d;
      if (cells[i + d] && cells[i + 2 * d] === '') return i + 2 * d;
      return -1;
    };
    let moves = 0, over = false;
    const buttons = grid(board, 7, 7, 'pad');
    const draw = () => buttons.forEach((b, i) => {
      b.textContent = cells[i] === 'R' ? '▶' : cells[i] === 'L' ? '◀' : '';
      b.className = `pz-cell pad${cells[i] ? ' ' + cells[i].toLowerCase() : ''}`;
    });
    buttons.forEach((b, i) => b.addEventListener('click', () => {
      const to = target(i);
      if (over || to < 0) return;
      cells[to] = cells[i];
      cells[i] = '';
      moves++;
      draw();
      if (cells.join(',') === 'L,L,L,,R,R,R') { over = true; return say(`Everyone crossed in ${plural(moves, 'move')}.`, true); }
      if (!range(7).some((k) => target(k) >= 0)) { over = true; return say('Stuck: nobody can move. Press New game.'); }
      say(`${plural(moves, 'move')}`);
    }));
    draw();
  }

  // 7. Three in a row, against the panel
  function rows(board, say, later) {
    const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
    const b = Array(9).fill('');
    const cells = grid(board, 3, 9, 'mark');
    let over = false, waiting = false;
    const line = (who) => LINES.find((l) => l.every((i) => b[i] === who));
    const finishing = (who) => {
      for (const l of LINES) {
        const empty = l.filter((i) => !b[i]);
        if (empty.length === 1 && l.filter((i) => b[i] === who).length === 2) return empty[0];
      }
      return -1;
    };
    const draw = () => cells.forEach((c, i) => { c.textContent = b[i]; c.className = `pz-cell mark ${b[i].toLowerCase()}`; });
    const ended = () => {
      const w = line('X') || line('O');
      if (w) {
        w.forEach((i) => cells[i].classList.add('win'));
        over = true;
        say(b[w[0]] === 'X' ? 'You win.' : 'The panel wins this one.', b[w[0]] === 'X');
      } else if (b.every(Boolean)) {
        over = true;
        say('A draw.');
      }
      return over;
    };
    const reply = () => {
      const free = range(9).filter((i) => !b[i]);
      let i = finishing('O');
      if (i < 0) i = finishing('X');
      if (i < 0 && !b[4] && Math.random() < 0.8) i = 4;
      if (i < 0) i = free[rnd(free.length)];
      b[i] = 'O';
      waiting = false;
      draw();
      if (!ended()) say('Your turn (X).');
    };
    cells.forEach((c, i) => c.addEventListener('click', () => {
      if (over || waiting || b[i]) return;
      b[i] = 'X';
      draw();
      if (ended()) return;
      waiting = true;
      later(reply, 380);
    }));
    draw();
  }

  // 8. Echo: repeat a growing sequence
  function echo(board, say, later) {
    const pads = grid(board, 2, 4, 'echo');
    pads.forEach((p, i) => p.classList.add('e' + i));
    const seq = [];
    let pos = 0, listening = false, over = false;
    const flash = (i, ms = 320) => { pads[i].classList.add('lit'); later(() => pads[i].classList.remove('lit'), ms); };
    const round = () => {
      seq.push(rnd(4));
      pos = 0;
      listening = false;
      say(`Round ${seq.length}: watch`);
      seq.forEach((k, n) => later(() => flash(k), 500 + n * 560));
      later(() => { listening = true; say(`Round ${seq.length}: your turn`); }, 500 + seq.length * 560);
    };
    pads.forEach((p, i) => p.addEventListener('click', () => {
      if (!listening || over) return;
      flash(i, 180);
      if (i !== seq[pos]) {
        over = true;
        return say(`Missed. You repeated ${seq.length - 1} in a row.`);
      }
      pos++;
      if (pos === seq.length) { listening = false; later(round, 700); }
    }));
    later(round, 300);
  }

  // 9. Code: find four different digits
  function code(board, say) {
    const secret = shuffle(range(6).map((n) => n + 1)).slice(0, 4);
    const TRIES = 8;
    const history = board.appendChild(el('div', 'pz-history'));
    const slots = board.appendChild(el('div', 'pz-slots'));
    const keys = board.appendChild(el('div', 'pz-keys'));
    let guess = [], tries = 0, over = false;
    const digits = range(6).map((n) => keys.appendChild(Object.assign(el('button', 'key', String(n + 1)), { type: 'button' })));
    const back = keys.appendChild(Object.assign(el('button', 'key', '⌫'), { type: 'button', title: 'Remove the last digit' }));
    const draw = () => {
      slots.replaceChildren(...range(4).map((i) => el('span', 'slot', guess[i] ?? '')));
      digits.forEach((d, n) => { d.disabled = over || guess.includes(n + 1); });
      back.disabled = over || !guess.length;
    };
    const judge = () => {
      const exact = guess.filter((d, i) => secret[i] === d).length;
      const near = guess.filter((d, i) => secret[i] !== d && secret.includes(d)).length;
      tries++;
      const line = el('div', 'guess');
      line.append(el('span', 'digits', guess.join(' ')), el('span', 'marks', '●'.repeat(exact) + '○'.repeat(near) || '–'));
      history.appendChild(line);
      guess = [];
      if (exact === 4) { over = true; say(`Cracked in ${tries} ${tries === 1 ? 'try' : 'tries'}.`, true); }
      else if (tries === TRIES) { over = true; say(`Out of tries. It was ${secret.join(' ')}.`); }
      else say(`${TRIES - tries} ${TRIES - tries === 1 ? 'try' : 'tries'} left`);
    };
    digits.forEach((d, n) => d.addEventListener('click', () => {
      if (over || guess.length === 4) return;
      guess.push(n + 1);
      if (guess.length === 4) judge();
      draw();
    }));
    back.addEventListener('click', () => { guess.pop(); draw(); });
    draw();
  }

  // 10. Words: unscramble a workplace word
  function words(board, say, later) {
    const LIST = ['RESUME', 'CAREER', 'SALARY', 'OFFICE', 'MANAGER', 'PROJECT', 'DEADLINE', 'COFFEE', 'LAPTOP', 'MEETING', 'HIRING', 'PAYDAY', 'BUDGET', 'MENTOR', 'KEYBOARD', 'HOLIDAY'];
    const word = LIST[rnd(LIST.length)];
    let letters;
    do { letters = shuffle(word.split('')); } while (letters.join('') === word);
    const answer = board.appendChild(el('div', 'pz-slots wide'));
    const keys = board.appendChild(el('div', 'pz-keys'));
    let picked = [], over = false;
    const buttons = letters.map((ch) => keys.appendChild(Object.assign(el('button', 'key', ch), { type: 'button' })));
    const back = keys.appendChild(Object.assign(el('button', 'key', '⌫'), { type: 'button', title: 'Remove the last letter' }));
    const draw = () => {
      answer.replaceChildren(...range(word.length).map((i) => el('span', 'slot', picked[i] != null ? letters[picked[i]] : '')));
      buttons.forEach((b, i) => { b.disabled = over || picked.includes(i); });
      back.disabled = over || !picked.length;
    };
    buttons.forEach((b, i) => b.addEventListener('click', () => {
      if (over || picked.includes(i)) return;
      picked.push(i);
      draw();
      if (picked.length < word.length) return;
      if (picked.map((k) => letters[k]).join('') === word) { over = true; draw(); return say(`${word}. Got it.`, true); }
      answer.classList.add('bad');
      say('Not that word. Try again.');
      later(() => { answer.classList.remove('bad'); picked = []; draw(); }, 650);
    }));
    back.addEventListener('click', () => { picked.pop(); draw(); });
    draw();
  }

  const GAMES = [
    ['Slide', 'Slide the tiles next to the gap until they read 1 to 8.', slide],
    ['Lamps', 'Pressing a lamp flips it and its neighbours. Switch them all off.', lamps],
    ['Pairs', 'Turn over two cards at a time and find the six pairs.', pairs],
    ['Count', 'Tap the numbers in order from 1 to 16, as fast as you can.', count],
    ['Towers', 'Move the whole stack to the right-hand peg, one disc at a time. Tap a peg to lift, tap another to drop.', towers],
    ['Crossing', 'Swap the two groups. A piece steps forward into the gap or hops over one piece.', crossing],
    ['Rows', 'Three in a row. You are X and move first.', rows],
    ['Echo', 'Watch the pads light up, then repeat the sequence. It grows by one each round.', echo],
    ['Code', 'Find four different digits from 1 to 6. ● right digit in the right place, ○ right digit in the wrong place.', code],
    ['Words', 'Tap the letters in order to spell a workplace word.', words],
  ];

  const root = document.getElementById('play');
  if (!root) return;
  const toggle = root.appendChild(Object.assign(el('button', 'pz-toggle'), { type: 'button' }));
  const body = root.appendChild(el('div', 'pz-body'));
  const tabs = body.appendChild(el('div', 'pz-tabs'));
  const hint = body.appendChild(el('p', 'muted pz-hint'));
  const board = body.appendChild(el('div', 'pz-board'));
  const foot = body.appendChild(el('div', 'pz-foot'));
  const status = foot.appendChild(el('span', 'pz-say'));
  status.setAttribute('aria-live', 'polite');
  const again = foot.appendChild(Object.assign(el('button', '', 'New game'), { type: 'button' }));

  let open = false, current = -1, timers = [];
  const later = (fn, ms) => { timers.push(setTimeout(fn, ms)); };
  const say = (text, won) => { status.textContent = text; status.classList.toggle('won', !!won); };
  const remember = (key, value) => { try { localStorage.setItem(key, value); } catch { /* storage may be unavailable */ } };
  const recall = (key) => { try { return localStorage.getItem(key); } catch { return null; } };

  function start(index) {
    timers.forEach(clearTimeout);
    timers = [];
    current = index;
    remember('prokit_puzzle', String(index));
    const [, text, play] = GAMES[index];
    [...tabs.children].forEach((t, i) => t.classList.toggle('on', i === index));
    hint.textContent = text;
    board.replaceChildren();
    board.dataset.game = GAMES[index][0].toLowerCase();
    say('');
    play(board, say, later);
  }
  function setOpen(value) {
    open = value;
    body.hidden = !open;
    toggle.textContent = open ? 'Hide the puzzles' : 'Play a small puzzle while you wait';
    if (open && current < 0) start(Math.min(GAMES.length - 1, Math.max(0, Number(recall('prokit_puzzle')) || 0)));
    // Closed after the resume arrived: nothing left to wait for, so the whole block goes.
    if (!open && document.getElementById('working')?.hidden) root.hidden = true;
  }

  GAMES.forEach(([name], i) => {
    const t = tabs.appendChild(Object.assign(el('button', 'pz-tab', name), { type: 'button' }));
    t.addEventListener('click', () => start(i));
  });
  again.addEventListener('click', () => start(current));
  toggle.addEventListener('click', () => setOpen(!open));
  setOpen(false);

  window.puzzles = { isOpen: () => open };
})();
