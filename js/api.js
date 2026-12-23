// 장부와 이야기하는 부분. Supabase 가 있으면 Supabase, 없으면 체험 모드.
(function () {
  function seoulNow() {
    const f = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
    const p = Object.fromEntries(f.formatToParts(new Date()).map(x => [x.type, x.value]));
    return { date: p.year + '-' + p.month + '-' + p.day, time: (p.hour === '24' ? '00' : p.hour) + ':' + p.minute };
  }
  // 체험 모드용 날짜 바꾸기 (실제 장부는 Supabase 의 day_changes 표)
  const DEMO_CHANGES = { '2026-12-15': false, '2026-12-16': true, '2026-12-17': false, '2026-12-22': false, '2026-12-23': true };
  function isMeetDay(s) { if (s in DEMO_CHANGES) return DEMO_CHANGES[s]; const [y, m, d] = s.split('-').map(Number); return [1, 3, 4].includes(new Date(Date.UTC(y, m - 1, d)).getUTCDay()); }

  // ───────── Supabase ─────────
  function supa(c) {
    const base = c.SUPABASE_URL.replace(/\/$/, '') + '/rest/v1/rpc/';
    async function rpc(fn, args) {
      try {
        const r = await fetch(base + fn, { keepalive: true,
          method: 'POST',
          headers: { 'Content-Type': 'application/json', apikey: c.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + c.SUPABASE_ANON_KEY },
          body: JSON.stringify(args)
        });
        if (!r.ok) return { ok: false, error: '장부에 연결하지 못했어요 (' + r.status + ')' };
        return await r.json();
      } catch (e) { return { ok: false, error: '인터넷 연결을 확인해주세요' }; }
    }
    return {
      demo: false,
      board: async (from, to) => { const b = await rpc('get_board', { p_from: from, p_to: to }); if (b && b.ok === false) throw new Error(b.error); b.start = c.START_DATE; return b; },
      login: (id, pin) => rpc('login', { p_id: id, p_pin: pin }),
      checkIn: (me) => rpc('check_in', { p_id: me.id, p_pin: me.pin }),
      setStatus: (me, target, day, status) => rpc('set_status', { p_id: me.id, p_pin: me.pin, p_target: target, p_day: day, p_status: status }),
      setHoliday: (me, day, on) => rpc('set_holiday', { p_id: me.id, p_pin: me.pin, p_day: day, p_on: on }),
      setPaid: (me, target, month, paid, amount) => rpc('set_paid', { p_id: me.id, p_pin: me.pin, p_target: target, p_month: month, p_paid: paid, p_amount: amount }),
      resetPin: (me, target, pin) => rpc('reset_pin', { p_id: me.id, p_pin: me.pin, p_target: target, p_new: pin }),
      changePin: (me, pin) => rpc('change_pin', { p_id: me.id, p_pin: me.pin, p_new: pin })
    };
  }

  // ───────── 체험 모드: Supabase 함수와 같은 규칙을 브라우저 안에서 흉내 ─────────
  function demo() {
    const KEY = 'hb_demo_v4';
    const seed = () => ({
      members: [
        { id: 1, name: '주도', ingredient: '상추', color: '#C0DD97', ink: '#27500A', is_admin: true, pin: '0000' },
        { id: 2, name: '예사', ingredient: '패티', color: '#F5C4B3', ink: '#712B13', is_admin: false, pin: '0000' },
        { id: 3, name: '세은', ingredient: '양파', color: '#CECBF6', ink: '#3C3489', is_admin: false, pin: '0000' },
        { id: 4, name: '영빈', ingredient: '토마토', color: '#F7C1C1', ink: '#791F1F', is_admin: false, pin: '0000' },
        { id: 5, name: '현서', ingredient: '치즈', color: '#FAC775', ink: '#633806', is_admin: false, pin: '0000' }
      ],
      att: {
        '1|2026-12-01': { status: 'p', checked_at: '09:58' }, '1|2026-12-03': { status: 'p', checked_at: '10:01' }, '1|2026-12-07': { status: 'p', checked_at: '09:55' }, '1|2026-12-08': { status: 'p', checked_at: '10:00' }, '1|2026-12-10': { status: 'p', checked_at: '10:02' },
        '2|2026-12-01': { status: 'p', checked_at: '10:05' }, '2|2026-12-03': { status: 'l', checked_at: '10:14' }, '2|2026-12-07': { status: 'a' }, '2|2026-12-08': { status: 'l', checked_at: '10:22' }, '2|2026-12-10': { status: 'p', checked_at: '10:00' },
        '3|2026-12-01': { status: 'a' }, '3|2026-12-03': { status: 'a' }, '3|2026-12-07': { status: 'p', checked_at: '10:09' }, '3|2026-12-10': { status: 'p', checked_at: '09:59' },
        '4|2026-12-01': { status: 'p', checked_at: '09:50' }, '4|2026-12-03': { status: 'p', checked_at: '10:03' }, '4|2026-12-07': { status: 'p', checked_at: '10:07' }, '4|2026-12-08': { status: 'a' }, '4|2026-12-10': { status: 'l', checked_at: '10:12' },
        '5|2026-12-01': { status: 'l', checked_at: '10:11' }, '5|2026-12-03': { status: 'p', checked_at: '10:00' }, '5|2026-12-07': { status: 'p', checked_at: '10:06' }, '5|2026-12-08': { status: 'p', checked_at: '10:04' }, '5|2026-12-10': { status: 'a' }
      },
      hol: ['2026-12-24', '2026-12-31'],
      pay: {}, fails: {}
    });
    let db;
    try { db = JSON.parse(localStorage.getItem(KEY)) || seed(); } catch (e) { db = seed(); }
    const save = () => localStorage.setItem(KEY, JSON.stringify(db));
    const fail = e => ({ ok: false, error: e });
    const wait = v => new Promise(r => setTimeout(() => r(v), 120));
    function check(id, pin) {
      const m = db.members.find(x => x.id === id);
      if (!m) return '없는 멤버예요';
      const f = db.fails[id] || { n: 0, until: 0 };
      if (f.until > Date.now()) return '비밀번호를 여러 번 틀려서 잠시 잠겼어요. 10분 뒤에 다시 해주세요';
      if (m.pin !== pin) { f.n++; if (f.n >= 5) { f.n = 0; f.until = Date.now() + 600000; } db.fails[id] = f; save(); return '비밀번호가 맞지 않아요'; }
      db.fails[id] = { n: 0, until: 0 }; save(); return null;
    }
    const admin = id => db.members.find(x => x.id === id).is_admin;
    return {
      demo: true,
      board: async (from, to) => {
        const n = seoulNow();
        return wait({
          today: n.date, now: n.time, start: '2026-12-01',
          members: db.members.map(({ pin, ...m }) => m),
          attendance: Object.entries(db.att).map(([k, v]) => { const [id, day] = k.split('|'); return { member_id: +id, day, status: v.status, checked_at: v.checked_at || null }; }).filter(a => a.day >= from && a.day <= to),
          holidays: db.hol.filter(d => d >= from && d <= to),
          changes: Object.entries(DEMO_CHANGES).filter(([d]) => d >= from && d <= to).map(([day, meets]) => ({ day, meets })),
          payments: Object.entries(db.pay).map(([k, v]) => { const [id, month] = k.split('|'); return { member_id: +id, month, paid: v.paid, amount: v.amount }; }),
          jar_total: Object.values(db.pay).filter(v => v.paid).reduce((s, v) => s + v.amount, 0)
        });
      },
      login: async (id, pin) => { const e = check(id, pin); if (e) return wait(fail(e)); const m = db.members.find(x => x.id === id); return wait({ ok: true, id, name: m.name, is_admin: m.is_admin }); },
      checkIn: async (me) => {
        const e = check(me.id, me.pin); if (e) return fail(e);
        const n = seoulNow(), k = me.id + '|' + n.date;
        if (!isMeetDay(n.date)) return wait(fail('오늘은 모임이 없는 날이에요'));
        if (db.hol.includes(n.date)) return wait(fail('오늘은 휴무예요'));
        if (n.time < '09:50') return wait(fail('아직 체크할 시간이 아니에요'));
        if (db.att[k] && ['p', 'l', 'h'].includes(db.att[k].status)) return wait(fail('오늘은 이미 체크했어요'));
        const s = n.time < '10:10' ? 'p' : n.time < '10:30' ? 'l' : 'a';
        db.att[k] = { status: s, checked_at: n.time }; save();
        return wait({ ok: true, status: s, time: n.time });
      },
      setStatus: async (me, target, day, status) => {
        const e = check(me.id, me.pin); if (e) return fail(e);
        if (!isMeetDay(day)) return wait(fail('모임이 있는 날이 아니에요'));
        if (!admin(me.id)) {
          return wait(fail('출석은 왔어요 버튼으로만 체크해요. 고칠 건 방장에게 말해주세요'));
        }
        const k = target + '|' + day;
        if (!status) delete db.att[k]; else db.att[k] = { status, checked_at: (db.att[k] || {}).checked_at };
        save(); return wait({ ok: true });
      },
      setHoliday: async (me, day, on) => {
        const e = check(me.id, me.pin); if (e) return fail(e);
        if (!admin(me.id)) return wait(fail('휴무는 방장만 정할 수 있어요'));
        db.hol = db.hol.filter(d => d !== day); if (on) db.hol.push(day); save(); return wait({ ok: true });
      },
      setPaid: async (me, target, month, paid, amount) => {
        const e = check(me.id, me.pin); if (e) return fail(e);
        if (!admin(me.id)) return wait(fail('냈음 체크는 방장만 할 수 있어요'));
        db.pay[target + '|' + month] = { paid, amount }; save(); return wait({ ok: true });
      },
      resetPin: async (me, target, pin) => {
        const e = check(me.id, me.pin); if (e) return fail(e);
        if (!admin(me.id)) return wait(fail('비밀번호 재설정은 방장만 할 수 있어요'));
        if (!/^\d{4}$/.test(pin)) return wait(fail('비밀번호는 숫자 4자리예요'));
        db.members.find(x => x.id === target).pin = pin; save(); return wait({ ok: true });
      },
      changePin: async (me, pin) => {
        const e = check(me.id, me.pin); if (e) return fail(e);
        if (!/^\d{4}$/.test(pin)) return wait(fail('비밀번호는 숫자 4자리예요'));
        db.members.find(x => x.id === me.id).pin = pin; save(); return wait({ ok: true });
      },
      reset: () => { localStorage.removeItem(KEY); }
    };
  }

  const c = window.CONFIG || {};
  window.Api = (c.SUPABASE_URL && c.SUPABASE_ANON_KEY) ? supa(c) : demo();
  window.seoulNow = seoulNow;
})();
