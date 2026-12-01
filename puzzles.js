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
  const remember = (key, value) => { try { localStorage.setItem(key, value); } catch { /* storage may be unavailable */ } };
  const recall = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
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

  // 1. Sliding tiles, 4 by 4. Click a tile next to the gap, or use the arrow keys.
  function slide(board, say) {
    const N = 4, LAST = N * N - 1;
    const t = [...range(LAST).map((i) => i + 1), 0];
    const near = (a, b) => Math.abs((a % N) - (b % N)) + Math.abs(Math.floor(a / N) - Math.floor(b / N)) === 1;
    const solved = () => t.every((v, i) => v === (i === LAST ? 0 : i + 1));
    let last = -1;
    for (let i = 0; i < 300 || solved(); i++) {
      const gap = t.indexOf(0);
      const options = range(N * N).filter((k) => near(k, gap) && k !== last);
      const k = options[rnd(options.length)];
      [t[gap], t[k]] = [t[k], t[gap]];
      last = gap;
    }
    let moves = 0, won = false;
    const cells = grid(board, N, N * N, 'tile');
    const draw = () => cells.forEach((c, i) => { c.textContent = t[i] || ''; c.classList.toggle('gap', !t[i]); });
    const move = (i) => {
      const gap = t.indexOf(0);
      if (won || i < 0 || i > LAST || !near(i, gap)) return;
      [t[gap], t[i]] = [t[i], t[gap]];
      moves++;
      draw();
      won = solved();
      say(won ? `Solved in ${plural(moves, 'move')}.` : plural(moves, 'move'), won);
    };
    cells.forEach((c, i) => c.addEventListener('click', () => move(i)));
    // An arrow pushes a tile that way into the gap: Up moves the tile under the gap, and so on.
    board.onArrow = (key) => {
      const gap = t.indexOf(0), x = gap % N;
      if (key === 'ArrowUp') move(gap + N);
      if (key === 'ArrowDown') move(gap - N);
      if (key === 'ArrowLeft' && x < N - 1) move(gap + 1);
      if (key === 'ArrowRight' && x > 0) move(gap - 1);
    };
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
    const PICTURES = ['🐶', '🐱', '🦊', '🐼', '🐸', '🦁', '🐵', '🐧', '🦉', '🐢', '🐙', '🦋', '🐝', '🐬', '💎', '🍀', '🌻', '🍎', '🍓', '⭐', '🚀', '🎈'];
    const shapes = shuffle([...PICTURES]).slice(0, 6);
    const deck = shuffle([...range(6), ...range(6)]);
    const cells = grid(board, 4, 12, 'card');
    const found = new Set();
    let open = [], tries = 0, locked = false;
    const draw = () => cells.forEach((c, i) => {
      const up = found.has(i) || open.includes(i);
      c.textContent = up ? shapes[deck[i]] : '';
      c.className = `pz-cell card${up ? ' up' : ''}${found.has(i) ? ' found' : ''}`;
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

  // 4. Towers: move the whole stack to the right-hand peg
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

  // 5. Crossing: the two groups swap sides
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

  // 6. Three in a row, against the panel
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

  // A drawing surface `w` by `h` units, sharp on high-density screens.
  const canvas = (board, w, h) => {
    const c = el('canvas', 'pz-canvas');
    const d = Math.max(1, window.devicePixelRatio || 1);
    c.width = w * d;
    c.height = h * d;
    c.style.aspectRatio = `${w} / ${h}`;
    const g = c.getContext('2d');
    g.scale(d, d);
    board.appendChild(c);
    return [c, g];
  };

  // 7. Dice: race the panel to 50. Roll to add to the turn, hold to keep it; a 1 loses the turn.
  // The die is a real cube: six faces placed in 3D, tumbled round to show the rolled number.
  function dice(board, say, later) {
    const GOAL = 50, PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
    const PLACE = { 1: '', 2: 'rotateX(90deg)', 3: 'rotateY(90deg)', 4: 'rotateY(-90deg)', 5: 'rotateX(-90deg)', 6: 'rotateY(180deg)' };
    // How to turn the cube so that each face looks at the player.
    const TURN = { 1: [0, 0], 2: [-90, 0], 3: [0, -90], 4: [0, 90], 5: [90, 0], 6: [0, 180] };
    const NAMES = ['You', 'Panel'];
    const score = [0, 0];
    let turn = 0, pot = 0, over = false, busy = false, spinX = 0, spinY = 0;
    const scores = board.appendChild(el('div', 'dice-scores'));
    const boxes = NAMES.map((name) => {
      const box = scores.appendChild(el('div', 'dice-score'));
      box.append(el('span', 'who', name), el('b', '', '0'));
      return box;
    });
    const scene = board.appendChild(el('div', 'die-scene'));
    const cube = scene.appendChild(el('div', 'die-tilt')).appendChild(el('div', 'die-cube'));
    for (let n = 1; n <= 6; n++) {
      const f = cube.appendChild(el('div', 'die-face'));
      f.style.transform = `${PLACE[n]} translateZ(var(--half))`;
      range(9).forEach((i) => f.appendChild(el('span', 'pip' + (PIPS[n].includes(i) ? ' on' : ''))));
    }
    const potLine = board.appendChild(el('p', 'dice-pot'));
    const row = board.appendChild(el('div', 'row'));
    const rollBtn = row.appendChild(Object.assign(el('button', 'primary', 'Roll'), { type: 'button' }));
    const holdBtn = row.appendChild(Object.assign(el('button', '', 'Hold'), { type: 'button' }));
    const face = (n, tumble) => {
      // About ten whole turns, shared between both axes, before it lands on the face.
      if (tumble) { spinX += 360 * (4 + rnd(3)); spinY += 360 * (4 + rnd(3)); }
      cube.style.transform = `rotateX(${TURN[n][0] + spinX}deg) rotateY(${TURN[n][1] + spinY}deg)`;
    };
    const draw = () => {
      boxes.forEach((b, i) => { b.lastChild.textContent = score[i]; b.classList.toggle('on', !over && turn === i); });
      potLine.textContent = `This turn: ${pot}`;
      rollBtn.disabled = over || busy || turn !== 0;
      holdBtn.disabled = over || busy || turn !== 0 || !pot;
    };
    const roll = (then) => {
      busy = true;
      draw();
      const v = 1 + rnd(6);
      scene.classList.remove('rolling');
      void scene.offsetWidth; // restart the hop
      scene.classList.add('rolling');
      face(v, true);
      later(() => { busy = false; then(v); }, 1750);
    };
    const pass = () => {
      pot = 0;
      turn = 1 - turn;
      draw();
      if (turn === 1) later(panel, 900);
    };
    const hold = () => {
      score[turn] += pot;
      if (score[turn] >= GOAL) {
        over = true;
        pot = 0;
        draw();
        return say(turn === 0 ? `You win, ${score[0]} to ${score[1]}.` : `The panel wins, ${score[1]} to ${score[0]}.`, turn === 0);
      }
      say(`${NAMES[turn]} held ${pot}.`);
      pass();
    };
    const rolled = (v) => {
      if (v === 1) {
        say(turn === 0 ? 'A 1. You lose this turn.' : 'The panel rolled a 1 and loses its turn.');
        return pass();
      }
      pot += v;
      draw();
      if (turn === 0) return say(`Rolled ${v}. Roll again or hold.`);
      say(`The panel rolled ${v}.`);
      // The panel holds once the turn is worth 15, or as soon as holding wins.
      later(score[1] + pot >= GOAL || pot >= 15 ? hold : panel, 700);
    };
    const panel = () => roll(rolled);
    rollBtn.addEventListener('click', () => { if (!over && !busy && turn === 0) roll(rolled); });
    holdBtn.addEventListener('click', () => { if (!over && !busy && turn === 0 && pot) hold(); });
    face(1);
    draw();
    say(`First to ${GOAL}. Your turn.`);
  }

  // 8. Bowling: five frames down a lane drawn in perspective. Three presses per ball:
  // where it starts, where it points, and how much it spins (spin bends its path).
  function bowling(board, say, later, frame) {
    const LEFT = 30, RIGHT = 170, MID = 100, RB = 9, RP = 6, FRAMES = 5, SPEED = 3.6, START = 272;
    const VW = 250, VH = 250, HORIZON = 30, F = 120, LIFT = 16146;
    const [cv, g] = canvas(board, VW, VH);
    const btn = board.appendChild(Object.assign(el('button', 'primary'), { type: 'button' }));
    // Lane coordinates (x across, y from the pins at 0 to the bowler at 300) to the screen.
    const proj = (x, y) => {
      const z = (310 - y) * 0.6 + 60, s = F / z;
      return { x: VW / 2 + (x - MID) * s, y: HORIZON + LIFT / z, s };
    };
    let pins = [], ball, stage = 'pos', angle = 0, spin = 0, frameNo = 1, ballNo = 1, total = 0, before = 0, endAt = 0, over = false;
    const rack = () => {
      pins = [];
      for (let r = 0; r < 4; r++) for (let k = 0; k <= r; k++) pins.push({ x: MID + (k - r / 2) * 22, y: 84 - r * 19, vx: 0, vy: 0, down: false, fade: 1, tilt: 0, dir: 1 });
    };
    const ready = () => { ball = { x: MID, y: START, vx: 0, vy: 0, gutter: false, turn: 0 }; stage = 'pos'; spin = 0; label(); };
    const label = () => {
      btn.textContent = over ? 'Game over' : { pos: 'Set position', aim: 'Set aim', spin: 'Set spin and bowl', roll: 'Rolling…' }[stage];
      btn.disabled = over || stage === 'roll';
    };
    const where = (note) => say(`${note ? note + ' ' : ''}Frame ${frameNo} of ${FRAMES}, ball ${ballNo}. ${plural(total, 'point')}.`);
    const act = () => {
      if (over) return;
      if (stage === 'pos') stage = 'aim';
      else if (stage === 'aim') stage = 'spin';
      else if (stage === 'spin') { stage = 'roll'; ball.vx = Math.sin(angle) * SPEED; ball.vy = -Math.cos(angle) * SPEED; endAt = 0; }
      label();
    };
    const nextFrame = (note) => {
      frameNo++;
      if (frameNo > FRAMES) {
        over = true;
        label();
        return say(`${note} Game over: ${plural(total, 'point')}.`, true);
      }
      ballNo = 1;
      before = 0;
      rack();
      ready();
      where(note);
    };
    const finish = () => {
      const got = pins.filter((p) => p.down).length, down = before + got;
      total += got;
      if (down === 10 && ballNo === 1) { total += 5; return nextFrame('Strike! 5 extra.'); }
      if (down === 10) { total += 2; return nextFrame('Spare! 2 extra.'); }
      if (ballNo === 2) return nextFrame(got ? `${plural(got, 'pin')}.` : 'Missed.');
      before = down;
      ballNo = 2;
      pins = pins.filter((p) => !p.down);
      ready();
      where(got ? `${plural(got, 'pin')}.` : 'Missed.');
    };
    const hit = (p, nx, ny, speed, from) => {
      p.down = true;
      p.vx = nx * speed * 0.7 + from.vx * 0.3;
      p.vy = ny * speed * 0.7 + from.vy * 0.3;
      p.dir = p.vx < 0 ? -1 : 1;
    };
    const update = (k, now) => {
      // The swings get quicker every frame.
      const pace = 1 + 0.15 * (frameNo - 1);
      if (stage === 'pos') ball.x = MID + 56 * Math.sin(now * pace / 420);
      if (stage === 'aim') angle = 0.3 * Math.sin(now * pace / 330);
      if (stage === 'spin') spin = Math.sin(now * pace / 300);
      for (const p of pins) {
        if (!p.down) continue;
        p.x += p.vx * k;
        p.y += p.vy * k;
        p.vx *= 0.92;
        p.vy *= 0.92;
        p.tilt = Math.min(1, p.tilt + 0.09 * k);
        p.fade = Math.max(0, p.fade - 0.012 * k);
        const sp = Math.hypot(p.vx, p.vy);
        if (sp < 0.6) continue;
        for (const q of pins) {
          if (q.down) continue;
          const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
          if (d < RP * 2) hit(q, dx / d, dy / d, sp, p);
        }
      }
      if (stage !== 'roll') return;
      if (!ball.gutter) ball.vx += spin * 0.016 * k;
      ball.x += ball.vx * k;
      ball.y += ball.vy * k;
      ball.turn += 0.3 * k;
      if (!ball.gutter && (ball.x < LEFT + 3 || ball.x > RIGHT - 3)) {
        ball.gutter = true;
        ball.x = ball.x < MID ? LEFT - 7 : RIGHT + 7;
        ball.vx = 0;
      }
      if (!ball.gutter) for (const p of pins) {
        if (p.down) continue;
        const dx = p.x - ball.x, dy = p.y - ball.y, d = Math.hypot(dx, dy);
        if (d < RB + RP) {
          hit(p, dx / d, dy / d, SPEED, ball);
          ball.vx -= (dx / d) * 0.9; // the ball is pushed off line by every pin it meets
        }
      }
      if (ball.y < -10 && !endAt) endAt = now + 1000;
      if (endAt && now > endAt) { endAt = 0; finish(); }
    };
    const quad = (pts, fill) => {
      g.beginPath();
      pts.forEach(([x, y], i) => { const p = proj(x, y); i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); });
      g.closePath();
      g.fillStyle = fill;
      g.fill();
    };
    const drawPin = (p) => {
      const at = proj(p.x, p.y), h = 30 * at.s, w = 11 * at.s;
      g.save();
      g.translate(at.x, at.y);
      g.globalAlpha = p.down ? p.fade : 1;
      if (!p.down) { g.fillStyle = 'rgba(0, 0, 0, .22)'; g.beginPath(); g.ellipse(0, 0, w * 0.6, w * 0.22, 0, 0, Math.PI * 2); g.fill(); }
      g.rotate(p.dir * p.tilt * 1.45);
      g.fillStyle = '#fff'; g.strokeStyle = '#8b94a3'; g.lineWidth = 0.7;
      g.beginPath(); g.ellipse(0, -h * 0.32, w / 2, h * 0.32, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.beginPath(); g.rect(-w * 0.2, -h * 0.74, w * 0.4, h * 0.2); g.fill();
      g.beginPath(); g.arc(0, -h * 0.84, w * 0.3, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#d92d20'; g.fillRect(-w * 0.22, -h * 0.7, w * 0.44, h * 0.09);
      g.restore();
    };
    const drawBall = () => {
      const at = proj(ball.x, ball.y), r = RB * at.s;
      g.fillStyle = 'rgba(0, 0, 0, .25)'; g.beginPath(); g.ellipse(at.x + r * 0.2, at.y, r * 1.05, r * 0.3, 0, 0, Math.PI * 2); g.fill();
      const cx = at.x, cy = at.y - r;
      const shade = g.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
      shade.addColorStop(0, '#6fb1f5'); shade.addColorStop(0.55, '#1b64be'); shade.addColorStop(1, '#0a3166');
      g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fillStyle = shade; g.fill();
      // Finger holes travel over the ball as it rolls.
      const roll = ((ball.turn % 2) - 1) * r * 1.2;
      g.save(); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip();
      g.fillStyle = '#082548';
      for (const dx of [-0.32, 0, 0.32]) { g.beginPath(); g.ellipse(cx + dx * r, cy - roll + Math.abs(dx) * r * 0.5, r * 0.13, r * 0.11, 0, 0, Math.PI * 2); g.fill(); }
      g.restore();
    };
    const draw = () => {
      g.clearRect(0, 0, VW, VH);
      g.fillStyle = '#2a3342'; g.fillRect(0, 0, VW, VH);
      const far = proj(MID, 0).y;
      g.fillStyle = '#131922'; g.fillRect(0, 0, VW, far);
      g.fillStyle = '#3a4557'; g.fillRect(proj(LEFT - 14, 0).x, far - 34, proj(RIGHT + 14, 0).x - proj(LEFT - 14, 0).x, 12);
      quad([[LEFT - 14, 0], [LEFT, 0], [LEFT, 320], [LEFT - 14, 320]], '#6b7482');
      quad([[RIGHT, 0], [RIGHT + 14, 0], [RIGHT + 14, 320], [RIGHT, 320]], '#6b7482');
      const wood = g.createLinearGradient(0, far, 0, VH);
      wood.addColorStop(0, '#d9b877'); wood.addColorStop(1, '#f3deb0');
      quad([[LEFT, 0], [RIGHT, 0], [RIGHT, 320], [LEFT, 320]], wood);
      g.strokeStyle = 'rgba(150, 105, 45, .3)'; g.lineWidth = 1;
      for (let x = LEFT + 20; x < RIGHT; x += 20) {
        const a = proj(x, 0), b = proj(x, 320);
        g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
      }
      g.fillStyle = 'rgba(120, 75, 30, .55)';
      for (let i = -2; i <= 2; i++) { const d = proj(MID + i * 22, 190 + Math.abs(i) * 10); g.beginPath(); g.arc(d.x, d.y, 2.2 * d.s, 0, Math.PI * 2); g.fill(); }
      const fl = proj(LEFT, 254), fr = proj(RIGHT, 254);
      g.strokeStyle = '#b4573a'; g.lineWidth = 2; g.beginPath(); g.moveTo(fl.x, fl.y); g.lineTo(fr.x, fr.y); g.stroke();
      if (stage === 'aim' || stage === 'spin') {
        const a = proj(ball.x, ball.y), b = proj(ball.x + Math.sin(angle) * 130, ball.y - Math.cos(angle) * 130);
        g.setLineDash([6, 5]); g.strokeStyle = '#0f4a96'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
        g.setLineDash([]);
      }
      // Far things first, so nearer pins and the ball cover them.
      const things = [...pins.map((p) => ({ y: p.y, pin: p })), { y: ball.y, ball: true }].sort((a, b) => a.y - b.y);
      for (const t of things) t.ball ? (ball.y > -10 && drawBall()) : drawPin(t.pin);
      if (stage === 'spin' || stage === 'roll') {
        g.fillStyle = 'rgba(19, 25, 34, .8)'; g.fillRect(8, 8, 84, 22);
        g.fillStyle = '#fff'; g.font = '600 8px system-ui, sans-serif'; g.fillText('SPIN', 12, 17);
        g.fillStyle = '#4b5565'; g.fillRect(14, 21, 72, 4);
        g.fillStyle = '#9aa4b2'; g.fillRect(49.5, 19, 1, 8);
        g.fillStyle = '#ffd65a'; g.fillRect(50 + spin * 34 - 2, 19, 4, 8);
      }
    };
    btn.addEventListener('click', act);
    cv.addEventListener('click', act);
    rack();
    ready();
    where();
    frame((k, now) => { if (!over || endAt) update(k, now); draw(); });
  }

  // 9. Sling: toss berries to the birds. They flap and bob up and down, so time the throw.
  function sling(board, say, later, frame) {
    const W = 250, H = 180, GROUND = 160, AX = 38, AY = 116, R = 4, MAXPULL = 44, POWER = 0.19, G = 0.2, REACH = 11;
    const [cv, g] = canvas(board, W, H);
    const COLOURS = [['#f2a33a', '#c97a12'], ['#4a94ea', '#1b64be'], ['#e96a6a', '#b93838'], ['#5cc08a', '#2b8a57']];
    const birds = shuffle([116, 146, 176, 206, 232]).slice(0, 4).map((x, i) => ({
      x, base: 40 + rnd(80), amp: 7 + rnd(12), period: 520 + rnd(500), phase: Math.random() * 6, colour: COLOURS[i],
      fed: false, y: 0, fx: 0, fy: 0, glow: 0,
    }));
    let shots = 7, ball = null, pull = null, over = false;
    const hungry = () => birds.filter((b) => !b.fed).length;
    const point = (e) => {
      const r = cv.getBoundingClientRect();
      return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height];
    };
    const drag = (e) => {
      const [x, y] = point(e);
      const dx = AX - x, dy = AY - y, d = Math.hypot(dx, dy) || 1, m = Math.min(MAXPULL, d);
      pull = { dx: dx / d * m, dy: dy / d * m };
    };
    cv.addEventListener('pointerdown', (e) => { if (over || ball || !shots) return; cv.setPointerCapture(e.pointerId); drag(e); });
    cv.addEventListener('pointermove', (e) => { if (pull) drag(e); });
    cv.addEventListener('pointerup', () => {
      if (!pull) return;
      if (Math.hypot(pull.dx, pull.dy) > 8) { ball = { x: AX, y: AY, vx: pull.dx * POWER, vy: pull.dy * POWER }; shots--; }
      pull = null;
    });
    cv.addEventListener('pointercancel', () => { pull = null; });
    const settle = () => {
      const left = hungry();
      if (!left) { over = true; return say(`All four birds fed with ${plural(shots, 'berry').replace('berrys', 'berries')} to spare.`, true); }
      if (!shots && !ball) { over = true; return say(`Out of berries. ${plural(left, 'bird')} still hungry.`); }
      say(`${shots} ${shots === 1 ? 'berry' : 'berries'} left, ${plural(left, 'bird')} hungry`);
    };
    const update = (k, now) => {
      for (const b of birds) {
        if (!b.fed) { b.y = b.base + b.amp * Math.sin(now / b.period + b.phase); continue; }
        // A fed bird flies off up and to the right.
        b.fx += 1.7 * k; b.fy -= 1.3 * k; b.glow = Math.max(0, b.glow - 0.02 * k);
      }
      if (!ball) return;
      ball.vy += G * k;
      ball.x += ball.vx * k;
      ball.y += ball.vy * k;
      for (const b of birds) {
        if (b.fed || Math.hypot(ball.x - b.x, ball.y - b.y) > REACH) continue;
        b.fed = true; b.glow = 1;
        ball = null;
        return settle();
      }
      if (ball.y > GROUND - R || ball.x > W + 12 || ball.x < -12) { ball = null; settle(); }
    };
    const berry = (x, y) => {
      g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.fillStyle = '#c81e4a'; g.fill();
      g.beginPath(); g.arc(x - 1.2, y - 1.3, 1.1, 0, Math.PI * 2); g.fillStyle = 'rgba(255, 255, 255, .7)'; g.fill();
      g.strokeStyle = '#2b8a57'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y - R); g.lineTo(x + 2, y - R - 3); g.stroke();
    };
    const bird = (b, now) => {
      const [body, dark] = b.colour;
      const flap = Math.sin(now / (b.fed ? 45 : 85) + b.phase);
      g.save();
      g.translate(b.x + b.fx, b.y + b.fy);
      if (b.fed) g.scale(-1, 1); // turns round to fly away
      g.fillStyle = dark; g.beginPath(); g.moveTo(7, -1); g.lineTo(17, -5); g.lineTo(16, 3); g.closePath(); g.fill();
      g.fillStyle = body; g.beginPath(); g.ellipse(0, 0, 9.5, 7, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255, 255, 255, .55)'; g.beginPath(); g.ellipse(-2, 3, 5.5, 3.2, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = body; g.beginPath(); g.arc(-8, -5, 5.2, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#f08a24'; g.beginPath(); g.moveTo(-12.5, -6.5); g.lineTo(-18, -4.5); g.lineTo(-12.5, -3); g.closePath(); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(-9.5, -6, 1.9, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#1a1f29'; g.beginPath(); g.arc(-10, -6, 0.95, 0, Math.PI * 2); g.fill();
      // The wing swings round its shoulder.
      g.save(); g.translate(1, -2); g.rotate(-0.25 + flap * 0.95);
      g.fillStyle = dark; g.beginPath(); g.moveTo(-3, 0); g.quadraticCurveTo(4, -15, 11, -9); g.quadraticCurveTo(7, -1, 4, 2); g.closePath(); g.fill();
      g.restore();
      g.restore();
      if (b.glow > 0) {
        g.globalAlpha = b.glow; g.fillStyle = '#e11d48'; g.font = '11px system-ui, sans-serif';
        g.fillText('♥', b.x + b.fx - 4, b.y + b.fy - 14); g.globalAlpha = 1;
      }
    };
    const cloud = (x, y, s) => {
      g.fillStyle = 'rgba(255, 255, 255, .9)';
      for (const [dx, dy, r] of [[0, 0, 8], [9, -3, 10], [20, 0, 8], [10, 3, 9]]) { g.beginPath(); g.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2); g.fill(); }
    };
    const draw = (now) => {
      g.clearRect(0, 0, W, H);
      const sky = g.createLinearGradient(0, 0, 0, GROUND);
      sky.addColorStop(0, '#cfe8ff'); sky.addColorStop(1, '#f1f9ff');
      g.fillStyle = sky; g.fillRect(0, 0, W, H);
      g.fillStyle = '#ffe08a'; g.beginPath(); g.arc(22, 22, 11, 0, Math.PI * 2); g.fill();
      cloud(70 + (now / 400) % 30, 26, 0.8); cloud(170 - (now / 600) % 24, 16, 0.6);
      g.fillStyle = '#b9d8a4'; g.fillRect(0, GROUND, W, H - GROUND);
      g.fillStyle = '#8fbf73'; g.fillRect(0, GROUND, W, 3);
      for (const b of birds) if (b.y + b.fy > -30 && b.x + b.fx < W + 30) bird(b, now);
      const px = pull ? AX - pull.dx : AX, py = pull ? AY - pull.dy : AY;
      g.strokeStyle = '#7a5230'; g.lineWidth = 5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(AX, GROUND); g.lineTo(AX, AY + 14); g.moveTo(AX - 8, AY - 4); g.lineTo(AX, AY + 14); g.lineTo(AX + 8, AY - 4); g.stroke();
      if (!ball && !over && shots) {
        g.strokeStyle = '#3d3d3d'; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(AX - 8, AY - 4); g.lineTo(px, py); g.lineTo(AX + 8, AY - 4); g.stroke();
        berry(px, py);
      }
      if (pull) {
        // Dotted preview of the first part of the throw.
        let x = AX, y = AY, vx = pull.dx * POWER, vy = pull.dy * POWER;
        g.fillStyle = 'rgba(52, 64, 84, .45)';
        for (let i = 0; i < 18 && y < GROUND; i++) {
          vy += G; x += vx; y += vy;
          if (i % 2) { g.beginPath(); g.arc(x, y, 1.5, 0, Math.PI * 2); g.fill(); }
        }
      }
      if (ball) berry(ball.x, ball.y);
      for (let i = 0; i < shots - (ball || over ? 0 : 1); i++) berry(10 + i * 11, GROUND + 12);
    };
    settle();
    frame((k, now) => { update(k, now); draw(now); });
  }

  // 10. Mines: open every square that hides no mine. Three sizes to choose from.
  function mines(board, say, later, frame, restart) {
    const LEVELS = [['Easy', 8, 10], ['Medium', 10, 18], ['Hard', 12, 30]];
    const level = Math.min(2, Math.max(0, Number(recall('prokit_mines')) || 0));
    const [, N, M] = LEVELS[level];
    const pick = board.appendChild(el('div', 'pz-levels'));
    LEVELS.forEach(([name, size, count], i) => {
      const b = pick.appendChild(Object.assign(el('button', i === level ? 'on' : ''), { type: 'button' }));
      b.append(el('b', '', name), el('span', '', `${size}×${size} · ${count} mines`));
      b.addEventListener('click', () => { remember('prokit_mines', String(i)); restart(); });
    });
    const cells = grid(board, N, N * N, 'mine');
    cells[0].parentNode.dataset.size = N;
    const mode = board.appendChild(Object.assign(el('button', 'pz-flag'), { type: 'button' }));
    const open = new Set(), flags = new Set();
    let bombs = null, over = false, flagging = false, lost = -1;
    const around = (i) => {
      const x = i % N, y = Math.floor(i / N), out = [];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const a = x + dx, b = y + dy;
        if ((dx || dy) && a >= 0 && a < N && b >= 0 && b < N) out.push(b * N + a);
      }
      return out;
    };
    const near = (i) => around(i).filter((k) => bombs.has(k)).length;
    // Mines are laid after the first click, away from it, so the first square is always safe.
    const lay = (first) => {
      const safe = new Set([first, ...around(first)]);
      bombs = new Set(shuffle(range(N * N).filter((i) => !safe.has(i))).slice(0, M));
    };
    const reveal = (start) => {
      const todo = [start];
      while (todo.length) {
        const i = todo.pop();
        if (open.has(i) || flags.has(i)) continue;
        open.add(i);
        if (!near(i)) todo.push(...around(i));
      }
    };
    const draw = () => {
      cells.forEach((c, i) => {
        const bomb = over && bombs && bombs.has(i);
        const n = open.has(i) ? near(i) : 0;
        c.textContent = open.has(i) ? (n || '') : bomb && lost >= 0 ? '✹' : flags.has(i) || bomb ? '⚑' : '';
        c.className = 'pz-cell mine' + (open.has(i) ? ' open n' + n : '') + (i === lost ? ' boom' : '') + (!open.has(i) && (flags.has(i) || bomb) ? ' flag' : '');
      });
      mode.textContent = flagging ? 'Flag mode is on: a click marks a mine' : 'Flag mode is off (right-click also marks)';
      mode.classList.toggle('on', flagging);
    };
    const flag = (i) => {
      if (over || open.has(i)) return;
      flags.has(i) ? flags.delete(i) : flags.add(i);
      say(`${M - flags.size} mines unmarked`);
      draw();
    };
    const lose = (i) => { over = true; lost = i; draw(); say('That was a mine. Press New game.'); };
    const after = () => {
      if (open.size === N * N - M) { over = true; draw(); return say('Field cleared. No mine touched.', true); }
      say(`${N * N - M - open.size} safe squares left`);
      draw();
    };
    const dig = (i) => {
      if (over || open.has(i) || flags.has(i)) return;
      if (!bombs) lay(i);
      if (bombs.has(i)) return lose(i);
      reveal(i);
      after();
    };
    // The standard chord: on an open number with that many flags around it, open every
    // other square around it at once. A wrong flag means a mine is opened and the game is lost.
    const chord = (i) => {
      if (over || !open.has(i) || !near(i)) return;
      const rest = around(i).filter((k) => !open.has(k));
      if (rest.filter((k) => flags.has(k)).length !== near(i)) return;
      const todo = rest.filter((k) => !flags.has(k));
      const bad = todo.find((k) => bombs.has(k));
      if (bad != null) return lose(bad);
      todo.forEach(reveal);
      after();
    };
    // Both buttons held (or the middle button): the squares around are shown pressed,
    // and letting go chords. The single-button actions are skipped while that happens.
    let both = false, held = -1;
    const press = (i, on) => [i, ...around(i)].forEach((k) => cells[k].classList.toggle('held', on && !open.has(k) && !flags.has(k)));
    const letGo = () => { if (held >= 0) press(held, false); held = -1; };
    cells.forEach((c, i) => {
      c.addEventListener('mousedown', (e) => {
        if (e.buttons !== 3 && e.button !== 1) return;
        e.preventDefault();
        both = true;
        letGo();
        held = i;
        if (!over) press(i, true);
      });
      c.addEventListener('mouseenter', () => { if (held >= 0 && !over) { letGo(); held = i; press(i, true); } });
      c.addEventListener('mouseup', () => {
        if (held < 0) return;
        letGo();
        chord(i);
        later(() => { both = false; }, 120);
      });
      c.addEventListener('contextmenu', (e) => { e.preventDefault(); if (!both) flag(i); });
      c.addEventListener('dblclick', () => chord(i));
      c.addEventListener('click', () => {
        if (both || over) return;
        if (flagging) return flag(i);
        dig(i);
      });
    });
    cells[0].parentNode.addEventListener('mouseleave', () => { if (held >= 0) { letGo(); both = false; } });
    mode.addEventListener('click', () => { flagging = !flagging; draw(); });
    draw();
    say(`${M} mines in the field`);
  }

  const GAMES = [
    ['Slide', 'Put the tiles in order, 1 to 15. Click a tile next to the gap or use the arrow keys.', slide],
    ['Lamps', 'Pressing a lamp flips it and its neighbours. Switch them all off.', lamps],
    ['Pairs', 'Turn over two cards at a time and find the six pairs.', pairs],
    ['Towers', 'Move the whole stack to the right-hand peg, one disc at a time. Tap a peg to lift, tap another to drop.', towers],
    ['Crossing', 'Swap the two groups. A piece steps forward into the gap or hops over one piece.', crossing],
    ['Rows', 'Three in a row. You are X and move first.', rows],
    ['Dice', 'Race the panel to 50. Roll to add to your turn, hold to keep it. Roll a 1 and the turn is lost.', dice],
    ['Bowling', 'Five frames, three presses a ball: stop the ball, stop the aim, stop the spin. Spin bends the path, and every frame is quicker.', bowling],
    ['Sling', 'Drag back from the sling and let go to toss a berry. Feed all four birds. They bob up and down, so time it.', sling],
    ['Mines', 'Open every square that hides no mine. A number says how many mines touch it. Right-click marks a mine; both buttons (or a double-click) on a number opens around it.', mines],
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

  let open = false, current = -1, timers = [], run = 0;
  const frame = (fn) => {
    const mine = run;
    let last = performance.now();
    const step = (now) => {
      if (mine !== run) return;
      fn(Math.min(3, (now - last) / 16.7), now);
      last = now;
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const later = (fn, ms) => { timers.push(setTimeout(fn, ms)); };
  const say = (text, won) => { status.textContent = text; status.classList.toggle('won', !!won); };

  function start(index) {
    timers.forEach(clearTimeout);
    timers = [];
    run++;
    current = index;
    remember('prokit_puzzle', String(index));
    const [, text, play] = GAMES[index];
    [...tabs.children].forEach((t, i) => t.classList.toggle('on', i === index));
    hint.textContent = text;
    board.replaceChildren();
    board.onArrow = null;
    board.dataset.game = GAMES[index][0].toLowerCase();
    say('');
    play(board, say, later, frame, () => start(index));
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
  // Arrow keys go to the puzzle on screen, unless the user is typing in a field.
  document.addEventListener('keydown', (e) => {
    if (!open || root.hidden || !board.onArrow || !e.key.startsWith('Arrow') || e.altKey || e.ctrlKey || e.metaKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    e.preventDefault();
    board.onArrow(e.key);
  });
  toggle.addEventListener('click', () => setOpen(!open));
  setOpen(false);

  window.puzzles = { isOpen: () => open };
})();
