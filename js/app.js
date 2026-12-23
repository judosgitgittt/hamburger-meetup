(function () {
  const $ = s => document.querySelector(s);
  const esc = Draw.esc;
  const DOW = ['일', '월', '화', '수', '목', '금', '토'];
  const MEET = [1, 3, 4];
  const ST = {
    p: { bg: '#D85A30', bd: '#993C1D', fg: '#FFFFFF', t: '출석', ic: 'ti-book' },
    l: { bg: '#FAC775', bd: '#854F0B', fg: '#633806', t: '지각', ic: 'ti-run' },
    a: { bg: '#FCEBEB', bd: '#E24B4A', fg: '#A32D2D', t: '결석', ic: 'ti-bed' },
    H: { bg: '#E6F1FB', bd: '#378ADD', fg: '#0C447C', t: '휴무', ic: 'ti-beach' },
    '': { bg: 'transparent', bd: '#C9BFAE', fg: '#5F5E5A', t: '', ic: '' }
  };
  const CYCLE = ['', 'p', 'l', 'a'];

  const st = { ym: null, b: null, sel: null, open: null, me: load('hb_me') };
  function load(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }

  const pad = n => String(n).padStart(2, '0');
  const ds = (y, m, d) => y + '-' + pad(m) + '-' + pad(d);
  const dow = s => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
  const md = s => { const [, m, d] = s.split('-').map(Number); return m + '/' + d; };
  const lastDay = ym => { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).getUTCDate(); };
  const addMonth = (ym, k) => { let [y, m] = ym.split('-').map(Number); m += k; while (m < 1) { m += 12; y--; } while (m > 12) { m -= 12; y++; } return y + '-' + pad(m); };
  const won = n => n.toLocaleString('ko-KR') + '원';

  // 모임 날: 날짜 바꾸기가 있으면 그걸 따르고, 없으면 월·수·목
  const isMeet = s => (st.b.chg && s in st.b.chg) ? st.b.chg[s] : MEET.includes(dow(s));
  function days() {
    const [y, m] = st.ym.split('-').map(Number), out = [];
    for (let d = 1; d <= lastDay(st.ym); d++) { const s = ds(y, m, d); if (isMeet(s) && s >= st.b.start) out.push(s); }
    return out;
  }

  // 그 날 그 사람의 실제 상태. 기록이 없고 이미 지난 날이면 결석.
  function eff(mid, day) {
    const b = st.b;
    if (b.hol.has(day)) return 'H';
    const r = b.rec[mid + '|' + day];
    if (r && ST[r.status]) return r.status;
    if (day < b.today) return 'a';
    if (day === b.today && b.now >= '10:30') return 'a';
    return '';
  }
  const isAuto = (mid, day) => !st.b.hol.has(day) && !st.b.rec[mid + '|' + day] && eff(mid, day) === 'a';

  function calc(mid) {
    let pass = 3, due = 0, late = 0; const lines = [], mark = {};
    days().forEach(d => {
      const s = eff(mid, d); let unit = false, lab = '';
      if (s === 'a') { unit = true; lab = '<i class="ti ti-bed"></i> 결석' + (isAuto(mid, d) ? '(체크 안 함)' : ''); }
      else if (s === 'l') {
        late++;
        if (late % 2 === 0) { unit = true; mark[d] = 1; lab = '<i class="ti ti-run"></i> 지각 2번째 = 결석 처리'; }
        else lines.push(md(d) + ' <i class="ti ti-run"></i> 지각 1번째 · 한 번 더 하면 결석 처리');
      }
      if (unit) {
        if (pass > 0) { pass--; lines.push(md(d) + ' ' + lab + ' · 감튀 한 봉지 사라짐'); }
        else { due += 1000; lines.push(md(d) + ' ' + lab + ' · 감튀 없음, 1,000원'); }
      }
    });
    return { pass, due, lines, mark };
  }
  // 테이블 자리 순서: 왼쪽 위, 가운데 위, 오른쪽 위, 왼쪽 아래, 오른쪽 아래
  function seated() {
    const order = (window.CONFIG && CONFIG.SEAT_ORDER) || [];
    const ms = st.b.members.slice();
    return ms.sort((a, b) => { const ia = order.indexOf(a.id), ib = order.indexOf(b.id); return (ia < 0 ? 99 + a.id : ia) - (ib < 0 ? 99 + b.id : ib); });
  }
  function payOf(mid) { return st.b.pay[mid + '|' + st.ym + '-01'] || null; }
  function paidOK(mid, due) { const p = payOf(mid); return !!(p && p.paid && p.amount >= due); }

  // ───────── 데이터 ─────────
  async function refresh() {
    const from = st.ym + '-01', to = st.ym + '-' + pad(lastDay(st.ym));
    let raw;
    try { raw = await Api.board(from, to); } catch (e) { toast(e.message || '불러오지 못했어요'); return; }
    const rec = {}; raw.attendance.forEach(a => rec[a.member_id + '|' + a.day] = a);
    const pay = {}; raw.payments.forEach(p => pay[p.member_id + '|' + p.month] = p);
    st.b = { ...raw, rec, pay, hol: new Set(raw.holidays), chg: Object.fromEntries((raw.changes || []).map(c => [c.day, c.meets])), members: raw.members.slice().sort((a, b) => a.id - b.id) };
    const ds_ = days();
    if (!st.sel || !ds_.includes(st.sel)) {
      const past = ds_.filter(d => d <= st.b.today);
      st.sel = past.length ? past[past.length - 1] : ds_[0] || null;
    }
    render();
  }

  // ───────── 그리기 ─────────
  function render() {
    const b = st.b, me = st.me, isAdmin = !!(me && me.is_admin);
    const [y, m] = st.ym.split('-').map(Number);
    $('#month').textContent = y + '년 ' + m + '월';
    $('#meBtn').innerHTML = me ? '<i class="ti ti-user"></i> ' + esc(me.name) + (isAdmin ? ' <i class="ti ti-crown"></i>' : '') : '로그인';
    $('#demo').hidden = !Api.demo;

    const ds_ = days();
    // 장면
    if (st.sel) {
      const hol = b.hol.has(st.sel);
      const cnt = b.members.filter(mm => ['p', 'l'].includes(eff(mm.id, st.sel))).length;
      const sign = md(st.sel) + ' ' + DOW[dow(st.sel)] + ' · ' + (hol ? '오늘은 휴무' : st.sel > b.today ? '아직이에요' : cnt + '/5' + (cnt === 5 ? ' 완성!' : ''));
      $('#scene').innerHTML = Draw.scene(seated(), mm => eff(mm.id, st.sel), sign, hol);
    } else {
      $('#scene').innerHTML = Draw.scene(seated(), () => '', '이 달은 모임이 없어요', false);
    }
    $('#scene').querySelectorAll('.seat').forEach(g => {
      const go = () => openCard(+g.dataset.mid);
      g.addEventListener('click', go);
      g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    });

    renderToday();

    // 날짜 칩
    $('#chips').innerHTML = ds_.map(d => '<button data-d="' + d + '" class="' + (d === st.sel ? 'cur ' : '') + (b.hol.has(d) ? 'hol' : '') + '">' + md(d) + ' ' + DOW[dow(d)] + '</button>').join('');
    $('#chips').querySelectorAll('button').forEach(x => x.onclick = () => { st.sel = x.dataset.d; render(); });
    const cur = $('#chips .cur'), bar = $('#chips');
    if (cur) bar.scrollLeft = cur.offsetLeft - bar.offsetLeft - (bar.clientWidth - cur.offsetWidth) / 2;

    // 방장 휴무 버튼
    $('#admin').innerHTML = isAdmin && st.sel ? '<button id="holBtn"><i class="ti ti-crown"></i> ' + md(st.sel) + (b.hol.has(st.sel) ? ' 휴무 취소' : ' 휴무로 지정') + '</button>' : '';
    if ($('#holBtn')) $('#holBtn').onclick = () => act(Api.setHoliday(me, st.sel, !b.hol.has(st.sel)), b.hol.has(st.sel) ? '휴무를 취소했어요' : '휴무로 정했어요');

    // 멤버 줄
    let unpaid = 0;
    $('#rows').innerHTML = b.members.map(mm => {
      const r = calc(mm.id), ok = paidOK(mm.id, r.due); if (!ok) unpaid += r.due;
      return '<button class="row' + (st.open === mm.id ? ' open' : '') + '" data-mid="' + mm.id + '">' +
        '<span class="dot" style="background:' + mm.color + ';border-color:' + mm.ink + '"></span>' +
        '<span class="nm">' + esc(mm.name) + ' <small>' + mm.ingredient + '</small></span>' +
        '<span class="fr">' + Draw.fries(r.pass, 0.55) + '</span>' +
        '<span class="won' + (r.due && !ok ? ' due' : '') + '">' + won(r.due) + '</span>' +
        (r.due ? '<span class="badge' + (ok ? ' ok' : '') + '">' + (ok ? '냈음' : '미납') + '</span>' : '') + '</button>';
    }).join('');
    $('#rows').querySelectorAll('.row').forEach(x => x.onclick = () => openCard(+x.dataset.mid));

    // 저금통
    $('#jar').innerHTML = '<div class="jar"><svg viewBox="0 0 40 44" width="34" height="38" aria-hidden="true"><rect x="12" y="2" width="16" height="6" rx="2" fill="#D4537E"/><path d="M10 8 h20 q6 6 6 16 v10 q0 8 -8 8 h-16 q-8 0 -8 -8 v-10 q0 -10 6 -16 Z" fill="#FFFFFF" stroke="#993556" stroke-width="2"/><circle cx="15" cy="32" r="5" fill="#FAC775" stroke="#854F0B" stroke-width="1.5"/><circle cx="25" cy="30" r="5" fill="#FAC775" stroke="#854F0B" stroke-width="1.5"/><circle cx="20" cy="23" r="5" fill="#FAC775" stroke="#854F0B" stroke-width="1.5"/></svg>' +
      '<div><div style="font-size:13px">간식 회식 저금통</div><div class="amt jua">' + won(b.jar_total || 0) + '</div></div>' +
      '<div class="side">이번 달 아직 안 걷힌 돈<br>' + won(unpaid) + '</div></div>';

    renderCard();
    renderShelf(ds_);
  }

  const DC = CONFIG.DISCORD_URL || '';
  function dcLink() { return DC ? '<a class="dclink" href="' + DC + '" target="_blank" rel="noopener"><i class="ti ti-brand-discord"></i> 디스코드 들어가기</a>' : ''; }

  function renderToday() {
    const b = st.b, me = st.me, el = $('#today'), t = b.today;
    const todayMeet = isMeet(t) && t >= b.start;
    const inMonth = t.slice(0, 7) === st.ym;
    if (!inMonth) { el.hidden = true; return; }
    el.hidden = false;
    if (!todayMeet) {
      const next = days().find(d => d > t);
      el.innerHTML = '<div class="t">오늘은 모임이 없는 날</div><div class="big jua">' + (next ? '다음 모임은 ' + md(next) + ' ' + DOW[dow(next)] + ' 10시' : '이번 달 모임은 끝났어요') + '</div>' + dcLink();
      return;
    }
    if (b.hol.has(t)) { el.innerHTML = '<div class="t">' + md(t) + ' ' + DOW[dow(t)] + '</div><div class="big jua">오늘은 휴무예요. 푹 쉬어요</div>' + dcLink(); return; }
    if (!me) { el.innerHTML = '<div class="t">' + md(t) + ' ' + DOW[dow(t)] + ' 10시 회동</div><div class="big jua">로그인하고 출석 체크하기</div><div class="btns"><button class="go jua" id="loginGo">로그인</button></div>' + dcLink(); $('#loginGo').onclick = openLogin; return; }
    const r = b.rec[me.id + '|' + t], s = eff(me.id, t);
    let h = '<div class="t">' + md(t) + ' ' + DOW[dow(t)] + ' · 10:10까지 출석, 10:30까지 지각</div>';
    if (r && (r.status === 'p' || r.status === 'l')) h += '<div class="big jua">' + (r.checked_at ? r.checked_at + ' ' : '') + (r.status === 'p' ? '출석 완료! 오늘도 집중해봐요' : '지각이지만 왔어요! 땀 좀 닦고') + '</div>';
    else if (s === 'a') h += '<div class="big jua">' + (r && r.checked_at ? r.checked_at + ' · ' : '') + '오늘은 결석이에요. 다음에 만나요</div>';
    else h += '<div class="big jua">안녕하세요, ' + esc(me.name) + '!</div><div class="btns"><a class="go dcgo jua" id="inGo" href="' + DC + '" target="_blank" rel="noopener"><i class="ti ti-brand-discord"></i> 디코 들어가며 출석</a></div>';
    if (!h.includes('id="inGo"')) h += dcLink();
    el.innerHTML = h;
    if ($('#inGo')) $('#inGo').onclick = () => checkInNow(me, t);
  }

  // 디코 링크는 그대로 열리고(앱으로), 동시에 서버 시각으로 출석이 찍혀요
  async function checkInNow(me, t) {
    const res = await Api.checkIn(me);
    if (!res.ok) return toast(res.error);
    toast(res.status === 'p' ? res.time + ' 출석!' : res.status === 'l' ? res.time + ' 지각이에요' : res.time + ', 10:30이 지나서 결석이에요');
    st.sel = t; refresh();
  }

  function openCard(mid) { st.open = mid; render(); setTimeout(() => $('#card').scrollIntoView({ behavior: 'smooth', block: 'start' }), 30); }

  function renderCard() {
    const el = $('#card'), b = st.b;
    if (st.open == null) { el.innerHTML = ''; return; }
    const mm = b.members.find(x => x.id === st.open); if (!mm) { el.innerHTML = ''; return; }
    const me = st.me, isAdmin = !!(me && me.is_admin), mine = !!(me && me.id === mm.id), r = calc(mm.id), ok = paidOK(mm.id, r.due);
    const leg = ['p', 'l', 'a', 'H'].map(k => '<span><b style="background:' + ST[k].bg + ';border-color:' + ST[k].bd + ';color:' + ST[k].fg + '"><i class="ti ' + ST[k].ic + '"></i></b>' + ST[k].t + '</span>').join('');
    el.innerHTML = '<div class="card" style="border-color:' + mm.ink + '">' +
      '<div class="hd"><span class="ttl jua" style="color:' + mm.ink + '">' + esc(mm.name) + '의 ' + Number(st.ym.slice(5)) + '월 카드 · ' + mm.ingredient + ' 담당</span><button id="cx" aria-label="닫기"><i class="ti ti-x"></i></button></div>' +
      '<div class="cal" id="cal"></div><div class="legend">' + leg + '</div>' +
      (mine && DC ? '<p class="log" style="margin:6px 0 0"><i class="ti ti-brand-discord"></i> ' + (isAdmin ? '오늘 날짜를 누르면 디스코드가 열리고 출석이 찍혀요' : '날짜를 누르면 디스코드가 열려요. 오늘 날짜는 출석도 같이 찍혀요') + '</p>' : '') +
      (isAdmin ? '<p class="log" style="margin:6px 0 0">방장: 날짜를 누를 때마다 출석 → 지각 → 결석 → 빈칸</p>' : '') +
      '<div class="boxes"><div><div class="lbl">감튀 패스 ' + r.pass + '/3</div><div>' + Draw.fries(r.pass, 1) + '</div></div>' +
      '<div><div class="lbl">낼 돈</div><div class="amt jua" style="color:' + (r.due && !ok ? '#A32D2D' : '#444441') + '">' + won(r.due) + '</div>' +
      (r.due ? (isAdmin ? '<button class="mini' + (ok ? ' ok' : '') + '" id="pay">' + (ok ? '<i class="ti ti-check"></i> 냈음' : '냈음 체크') + '</button>' : '<span class="badge' + (ok ? ' ok' : '') + '">' + (ok ? '냈음' : '미납') + '</span>') : '') + '</div></div>' +
      '<div class="log">' + (r.lines.length ? r.lines.join('<br>') : '아직 빠진 날이 없어요') + '</div>' +
      (isAdmin ? '<button class="mini" id="rpin" style="margin-top:10px"><i class="ti ti-key"></i> 비밀번호 다시 정해주기</button>' : '') +
      '</div>';
    const cal = $('#cal');
    days().forEach(d => {
      const rec = b.rec[mm.id + '|' + d];
      // 내 카드: 오늘 칸(아직 기록 없음)은 디코 + 출석, 방장이 아니면 나머지 칸도 디코만 열기
      const canIn = mine && DC && d === b.today && !b.hol.has(d) && !rec;
      const dcOnly = mine && DC && !isAdmin && !canIn;
      const s = eff(mm.id, d), t = ST[s], mk = r.mark[d], btn = document.createElement(canIn || dcOnly ? 'a' : 'button');
      if (canIn || dcOnly) { btn.href = DC; btn.target = '_blank'; btn.rel = 'noopener'; }
      btn.className = 'day' + (canIn ? ' dcday' : '') + (isAdmin && !b.hol.has(d) || canIn || dcOnly ? '' : ' ro');
      btn.style.cssText = 'background:' + t.bg + ';border:' + (mk ? '2.5px solid #E24B4A' : '1.5px ' + (s ? 'solid' : 'dashed') + ' ' + t.bd) + ';color:' + t.fg + (d === st.sel ? ';box-shadow:0 0 0 2px #444441' : '');
      btn.innerHTML = (s ? '<i class="ti ' + t.ic + '"></i><span>' + Number(d.slice(8)) + '일</span>' : '<span style="font-size:13px">' + Number(d.slice(8)) + '</span><span>' + DOW[dow(d)] + '</span>') + (mk ? '<span class="x2">×2</span>' : '');
      btn.title = md(d) + ' ' + (t.t || '기록 없음') + (rec && rec.checked_at ? ' · ' + rec.checked_at : '') + (isAuto(mm.id, d) ? ' · 체크 안 함' : '');
      if (canIn) btn.title += ' · 누르면 디스코드 열고 출석';
      btn.setAttribute('aria-label', btn.title + (mk ? ', 결석 처리' : ''));
      btn.onclick = () => {
        st.sel = d;
        if (canIn) { checkInNow(me, d); return; }
        if (dcOnly) { render(); return; }
        if (!isAdmin || b.hol.has(d)) { render(); return; }
        const curS = rec && CYCLE.includes(rec.status) ? rec.status : '';
        const nxt = CYCLE[(CYCLE.indexOf(curS) + 1) % CYCLE.length];
        act(Api.setStatus(me, mm.id, d, nxt || null), null);
      };
      cal.appendChild(btn);
    });
    $('#cx').onclick = () => { st.open = null; render(); };
    if ($('#pay')) $('#pay').onclick = () => act(Api.setPaid(me, mm.id, st.ym + '-01', !ok, r.due), ok ? '미납으로 바꿨어요' : '냈음으로 체크했어요');
    if ($('#rpin')) $('#rpin').onclick = () => {
      const p = prompt(mm.name + '의 새 비밀번호 (숫자 4자리)');
      if (p == null) return;
      act(Api.resetPin(me, mm.id, p.trim()), '비밀번호를 바꿨어요. ' + mm.name + '에게 알려주세요');
    };
  }

  function renderShelf(ds_) {
    const b = st.b, shown = ds_.filter(d => d <= b.today && !b.hol.has(d));
    if (!shown.length) { $('#shelf').innerHTML = ''; return; }
    $('#shelf').innerHTML = '<h3 class="jua">이번 달 버거 진열대</h3><div class="plank">' + shown.map(d => {
      const on = {}; let n = 0;
      b.members.forEach(mm => { const s = eff(mm.id, d); const v = s === 'p' || s === 'l'; on[mm.ingredient] = v; if (v) n++; });
      return '<figure class="' + (n === 5 ? 'full' : '') + '">' + Draw.miniBurger(on, 46) + '<figcaption>' + md(d) + (n === 5 ? ' ★' : '') + '</figcaption></figure>';
    }).join('') + '</div>';
  }

  // ───────── 공통 ─────────
  async function act(promise, okMsg) {
    const res = await promise;
    if (!res || !res.ok) { toast((res && res.error) || '실패했어요'); if (res && /비밀번호가 맞지/.test(res.error)) logout(); return; }
    if (okMsg) toast(okMsg);
    refresh();
  }
  let tt;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => t.hidden = true, 2600); }
  function logout() { st.me = null; localStorage.removeItem('hb_me'); render(); }

  function openLogin() {
    const md_ = $('#modal'); let pick = null;
    md_.innerHTML = '<div class="sheet" role="dialog" aria-label="로그인"><h2 class="jua">누구세요?</h2><div class="who">' +
      st.b.members.map(mm => '<button data-mid="' + mm.id + '"><span class="dot" style="width:16px;height:16px;background:' + mm.color + ';border-color:' + mm.ink + '"></span>' + esc(mm.name) + '</button>').join('') +
      '</div><input class="pin" id="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" placeholder="····" aria-label="비밀번호 4자리"><div class="err" id="err"></div>' +
      '<button class="go jua" id="lgo">들어가기</button><button class="sub" id="lcancel">닫기</button></div>';
    md_.hidden = false;
    md_.querySelectorAll('.who button').forEach(x => x.onclick = () => { pick = +x.dataset.mid; md_.querySelectorAll('.who button').forEach(y => y.classList.toggle('sel', y === x)); $('#err').textContent = ''; $('#pin').focus(); });
    $('#pin').oninput = () => { $('#err').textContent = ''; };
    const close = () => { md_.hidden = true; md_.innerHTML = ''; };
    $('#lcancel').onclick = close;
    md_.onclick = e => { if (e.target === md_) close(); };
    const go = async () => {
      const pin = $('#pin').value.trim();
      if (!pick) return $('#err').textContent = '이름을 먼저 골라주세요';
      if (!/^\d{4}$/.test(pin)) return $('#err').textContent = '숫자 4자리를 넣어주세요';
      const res = await Api.login(pick, pin);
      if (!res.ok) return $('#err').textContent = res.error;
      st.me = { id: res.id, name: res.name, is_admin: res.is_admin, pin };
      localStorage.setItem('hb_me', JSON.stringify(st.me));
      close(); toast(res.name + '님 반가워요'); render();
    };
    $('#lgo').onclick = go;
    $('#pin').onkeydown = e => { if (e.key === 'Enter') go(); };
  }

  function openMe() {
    const md_ = $('#modal'), me = st.me;
    md_.innerHTML = '<div class="sheet"><h2 class="jua">' + esc(me.name) + '</h2>' +
      '<button class="sub" id="mycard"><i class="ti ti-id-badge"></i> 내 카드 보기</button>' +
      '<button class="sub" id="chpin"><i class="ti ti-key"></i> 내 비밀번호 바꾸기</button>' +
      '<button class="sub" id="out"><i class="ti ti-logout"></i> 로그아웃</button>' +
      (Api.demo ? '<button class="sub" id="dreset"><i class="ti ti-refresh"></i> 체험 기록 처음으로</button>' : '') +
      '<button class="sub" id="mclose">닫기</button></div>';
    md_.hidden = false;
    const close = () => { md_.hidden = true; md_.innerHTML = ''; };
    md_.onclick = e => { if (e.target === md_) close(); };
    $('#mclose').onclick = close;
    $('#mycard').onclick = () => { close(); openCard(me.id); };
    $('#out').onclick = () => { close(); logout(); toast('로그아웃했어요'); };
    $('#chpin').onclick = async () => {
      const p = prompt('새 비밀번호 (숫자 4자리)'); if (p == null) return;
      const res = await Api.changePin(me, p.trim());
      if (!res.ok) return toast(res.error);
      st.me.pin = p.trim(); localStorage.setItem('hb_me', JSON.stringify(st.me)); close(); toast('비밀번호를 바꿨어요');
    };
    if ($('#dreset')) $('#dreset').onclick = () => { Api.reset(); location.reload(); };
  }

  $('#meBtn').onclick = () => st.me ? openMe() : openLogin();
  $('#prev').onclick = () => { st.ym = addMonth(st.ym, -1); st.sel = null; st.open = null; refresh(); };
  $('#next').onclick = () => { st.ym = addMonth(st.ym, 1); st.sel = null; st.open = null; refresh(); };

  st.ym = seoulNow().date.slice(0, 7);
  refresh();
  setInterval(() => { if (document.visibilityState === 'visible' && $('#modal').hidden) refresh(); }, 60000);
})();
