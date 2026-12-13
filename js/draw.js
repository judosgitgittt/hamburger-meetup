// 그림 함수 모음: 가게 배경, 테이블, 버거, 감튀, 침대
(function () {
  const ING_ORDER = ['치즈', '패티', '토마토', '양파', '상추'];
  const SEATS = [[66, 262], [180, 200], [294, 262], [112, 392], [248, 392]];
  const ghost = ' fill="none" stroke="#BA7517" stroke-width="1.2" stroke-dasharray="4 3"';

  const FILL = {
    '패티': [10, (y, on) => '<rect x="139" y="' + y + '" width="62" height="10" rx="5"' + (on ? ' fill="#712B13" stroke="#4A1B0C" stroke-width="1.8"' : ghost) + '/>' +
      (on ? '<path d="M148 ' + (y + 3) + ' h6 M162 ' + (y + 6) + ' h8 M180 ' + (y + 3) + ' h6" stroke="#993C1D" stroke-width="1.5" stroke-linecap="round"/>' : '')],
    '치즈': [6, (y, on) => '<path d="M138 ' + y + ' L202 ' + y + ' L198 ' + (y + 5) + ' L182 ' + (y + 5) + ' L178 ' + (y + 10) + ' L174 ' + (y + 5) + ' L150 ' + (y + 5) + ' L146 ' + (y + 9) + ' L142 ' + (y + 5) + ' Z"' + (on ? ' fill="#FAC775" stroke="#854F0B" stroke-width="1.8"' : ghost) + '/>'],
    '토마토': [7, (y, on) => on
      ? '<ellipse cx="156" cy="' + (y + 3.5) + '" rx="15" ry="4" fill="#E24B4A" stroke="#791F1F" stroke-width="1.8"/><ellipse cx="184" cy="' + (y + 3.5) + '" rx="15" ry="4" fill="#E24B4A" stroke="#791F1F" stroke-width="1.8"/>' +
        [152, 160, 180, 188].map(x => '<circle cx="' + x + '" cy="' + (y + 3.5) + '" r="1.2" fill="#FAC775"/>').join('')
      : '<rect x="141" y="' + y + '" width="58" height="7" rx="3.5"' + ghost + '/>'],
    '양파': [6, (y, on) => on
      ? [[152, 12], [172, 12], [190, 10]].map(([x, r]) => '<ellipse cx="' + x + '" cy="' + (y + 3) + '" rx="' + r + '" ry="3.5" fill="#FFFFFF" stroke="#7F77DD" stroke-width="1.8"/><ellipse cx="' + x + '" cy="' + (y + 3) + '" rx="' + (r / 2) + '" ry="1.6" fill="none" stroke="#AFA9EC" stroke-width="1.2"/>').join('')
      : '<rect x="141" y="' + y + '" width="58" height="6" rx="3"' + ghost + '/>'],
    '상추': [7, (y, on) => '<path d="M134 ' + (y + 7) + ' q5 -9 11 -2 q5 -8 11 -1 q5 -8 11 -1 q5 -8 11 -1 q5 -8 11 -1 q5 -8 13 2 Z"' + (on ? ' fill="#97C459" stroke="#27500A" stroke-width="1.8"' : ghost) + '/>']
  };

  // onByIng: { '패티': true, ... }  좌표는 x 134~206, y 약 96~190
  function burgerInner(onByIng, plate) {
    let y = 172, o = plate === false ? '' : '<ellipse cx="170" cy="182" rx="46" ry="8" fill="#FFFFFF" stroke="#888780" stroke-width="1.5"/>';
    y -= 11;
    o += '<path d="M140 ' + y + ' L200 ' + y + ' Q200 ' + (y + 11) + ' 170 ' + (y + 11) + ' Q140 ' + (y + 11) + ' 140 ' + y + ' Z" fill="#EF9F27" stroke="#633806" stroke-width="1.8"/>';
    ING_ORDER.forEach(f => { const [h, fn] = FILL[f]; y -= h + 2; o += fn(y, !!onByIng[f]); });
    y -= 22;
    o += '<path d="M139 ' + (y + 21) + ' Q139 ' + y + ' 170 ' + y + ' Q201 ' + y + ' 201 ' + (y + 21) + ' Z" fill="#EF9F27" stroke="#633806" stroke-width="1.8"/>' +
      [[158, 8], [170, 5], [182, 9], [165, 13], [190, 14]].map(([x, dy]) => '<ellipse cx="' + x + '" cy="' + (y + dy) + '" rx="2" ry="1.2" fill="#FAEEDA"/>').join('');
    return o;
  }

  function miniBurger(onByIng, size) {
    return '<svg viewBox="130 100 80 92" width="' + size + '" height="' + Math.round(size * 92 / 80) + '" aria-hidden="true">' + burgerInner(onByIng, true) + '</svg>';
  }

  function fry(full, sc) {
    const w = Math.round(30 * sc), h = Math.round(42 * sc);
    if (!full) return '<svg viewBox="0 0 42 58" width="' + w + '" height="' + h + '" aria-hidden="true"><path d="M7 26 L35 26 L31 54 L11 54 Z" fill="none" stroke="#B4B2A9" stroke-width="1.5" stroke-dasharray="3 3"/></svg>';
    const xs = [13, 17, 21, 25, 29, 15, 27], hs = [26, 30, 28, 31, 25, 22, 23];
    let s = '';
    for (let k = 0; k < 7; k++) s += '<rect x="' + (xs[k] - 2) + '" y="' + (30 - hs[k]) + '" width="4.5" height="' + (hs[k] + 4) + '" rx="1" fill="#FAC775" stroke="#BA7517" stroke-width="1" transform="rotate(' + ((k % 3 - 1) * 6) + ' ' + xs[k] + ' 30)"/>';
    return '<svg viewBox="0 0 42 58" width="' + w + '" height="' + h + '" aria-hidden="true">' + s +
      '<path d="M7 26 L35 26 L31 54 L11 54 Z" fill="#E24B4A" stroke="#791F1F" stroke-width="1.8" stroke-linejoin="round"/><path d="M7 26 Q21 34 35 26" fill="none" stroke="#791F1F" stroke-width="1.8"/><circle cx="21" cy="42" r="4" fill="none" stroke="#FCEBEB" stroke-width="1.5"/></svg>';
  }
  function fries(pass, sc) { let h = ''; for (let k = 0; k < 3; k++) h += fry(k < pass, sc); return h; }

  function chair(x, y, solid) {
    return '<rect x="' + (x - 22) + '" y="' + (y - 27) + '" width="44" height="52" rx="12" fill="' + (solid ? '#D85A30' : '#FAECE7') + '" stroke="#993C1D" stroke-width="2" ' + (solid ? '' : 'stroke-dasharray="4 3"') + '/>' +
      (solid ? '<rect x="' + (x - 16) + '" y="' + (y - 21) + '" width="32" height="40" rx="9" fill="none" stroke="#F0997B" stroke-width="1.5"/>' : '');
  }
  function face(m, x, y, late) {
    let o = '<circle cx="' + x + '" cy="' + y + '" r="17" fill="' + m.color + '" stroke="' + m.ink + '" stroke-width="2"/>' +
      '<circle cx="' + (x - 5) + '" cy="' + (y - 2) + '" r="2" fill="' + m.ink + '"/><circle cx="' + (x + 5) + '" cy="' + (y - 2) + '" r="2" fill="' + m.ink + '"/>' +
      '<circle cx="' + (x - 10) + '" cy="' + (y + 4) + '" r="2.5" fill="#F0997B"/><circle cx="' + (x + 10) + '" cy="' + (y + 4) + '" r="2.5" fill="#F0997B"/>';
    if (late) o += '<path d="M' + (x - 4) + ' ' + (y + 7) + ' h8" stroke="' + m.ink + '" stroke-width="1.8"/>' +
      '<path d="M' + (x + 15) + ' ' + (y - 14) + ' q4 6 0 9 q-4 -3 0 -9" fill="#85B7EB" stroke="#185FA5" stroke-width="1"/>' +
      '<path d="M' + (x - 34) + ' ' + (y - 4) + ' h8 M' + (x - 36) + ' ' + (y + 2) + ' h10 M' + (x - 34) + ' ' + (y + 8) + ' h8" stroke="#5F5E5A" stroke-width="1.5" stroke-linecap="round"/>';
    else o += '<path d="M' + (x - 5) + ' ' + (y + 5) + ' q5 4 10 0" stroke="' + m.ink + '" fill="none" stroke-width="1.8"/>' +
      '<rect x="' + (x - 11) + '" y="' + (y + 12) + '" width="22" height="9" rx="1.5" fill="#FFFFFF" stroke="' + m.ink + '" stroke-width="1.5"/><path d="M' + x + ' ' + (y + 12) + ' v9" stroke="' + m.ink + '" stroke-width="1.2"/>';
    return o;
  }
  function bed(m, x, y) {
    return '<rect x="' + (x - 26) + '" y="' + (y - 28) + '" width="52" height="56" fill="transparent"/>' +
      '<rect x="' + (x - 22) + '" y="' + (y - 4) + '" width="44" height="17" rx="3" fill="#FFFFFF" stroke="#5F5E5A" stroke-width="1.5"/>' +
      '<rect x="' + (x - 22) + '" y="' + (y - 15) + '" width="5" height="32" rx="2" fill="#854F0B"/>' +
      '<rect x="' + (x - 16) + '" y="' + (y - 7) + '" width="11" height="7" rx="3" fill="#F1EFE8" stroke="#888780" stroke-width="1.2"/>' +
      '<circle cx="' + (x - 8) + '" cy="' + (y - 6) + '" r="6" fill="' + m.color + '" stroke="' + m.ink + '" stroke-width="1.5"/>' +
      '<path d="M' + (x - 10) + ' ' + (y - 6) + ' h3 M' + (x - 6) + ' ' + (y - 6) + ' h3" stroke="' + m.ink + '" stroke-width="1.2"/>' +
      '<path d="M' + (x - 2) + ' ' + (y - 2) + ' L' + (x + 22) + ' ' + (y - 2) + ' L' + (x + 22) + ' ' + (y + 9) + ' L' + (x - 2) + ' ' + (y + 9) + ' Z" fill="' + m.color + '" stroke="' + m.ink + '" stroke-width="1.5"/>' +
      '<text x="' + (x + 6) + '" y="' + (y - 13) + '" font-size="11" fill="#444441">z z</text>';
  }

  function backdrop(signLine) {
    let o = '<rect width="360" height="175" fill="#FAEEDA"/>';
    for (let x = 0; x < 360; x += 24) o += '<rect x="' + x + '" y="0" width="12" height="175" fill="#FAC775" opacity="0.25"/>';
    o += '<rect x="0" y="0" width="360" height="22" fill="#D85A30"/>';
    for (let x = 0; x < 360; x += 30) o += '<path d="M' + x + ' 22 Q' + (x + 15) + ' 40 ' + (x + 30) + ' 22 Z" fill="' + ((x / 30) % 2 ? '#D85A30' : '#FFFFFF') + '" stroke="#993C1D" stroke-width="1"/>';
    // 창문
    o += '<rect x="24" y="52" width="104" height="86" rx="6" fill="#B5D4F4" stroke="#854F0B" stroke-width="4"/><circle cx="104" cy="74" r="12" fill="#FAC775" stroke="#EF9F27" stroke-width="2"/>' +
      '<path d="M38 100 q8 -10 18 -4 q6 -8 16 -2 q10 0 10 8 Z" fill="#FFFFFF"/><path d="M28 130 q20 -18 40 -6 q20 -14 56 2 L124 134 L28 134 Z" fill="#97C459"/>' +
      '<path d="M76 52 v86 M24 95 h104" stroke="#854F0B" stroke-width="3"/><rect x="18" y="136" width="116" height="7" rx="2" fill="#854F0B"/><path d="M26 136 q4 -12 10 -10 q2 -8 8 -2 q4 -4 6 4 Z" fill="#639922"/>';
    // 조명
    o += '<path d="M180 22 v20" stroke="#444441" stroke-width="2"/><path d="M164 58 Q180 36 196 58 Z" fill="#EF9F27" stroke="#633806" stroke-width="2"/><circle cx="180" cy="61" r="4" fill="#FAEEDA" stroke="#633806" stroke-width="1.5"/>';
    // 시계 10:00
    o += '<circle cx="296" cy="64" r="24" fill="#FFFFFF" stroke="#633806" stroke-width="3"/>';
    for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; o += '<circle cx="' + (296 + 19 * Math.sin(a)).toFixed(1) + '" cy="' + (64 - 19 * Math.cos(a)).toFixed(1) + '" r="1.4" fill="#633806"/>'; }
    o += '<path d="M296 64 L285.6 58" stroke="#412402" stroke-width="3" stroke-linecap="round"/><path d="M296 64 L296 47" stroke="#412402" stroke-width="2" stroke-linecap="round"/><circle cx="296" cy="64" r="2.5" fill="#D85A30"/>';
    // 간판
    o += '<rect x="200" y="98" width="138" height="56" rx="6" fill="#444441" stroke="#854F0B" stroke-width="4"/>' +
      '<text x="269" y="121" text-anchor="middle" font-size="15" fill="#FAEEDA" class="jua">햄버거 회동</text>' +
      '<text x="269" y="142" text-anchor="middle" font-size="12" fill="#FAC775">' + signLine + '</text>';
    // 바닥
    o += '<rect x="0" y="158" width="360" height="17" fill="#993C1D"/><rect x="0" y="158" width="360" height="3" fill="#712B13"/><rect x="0" y="175" width="360" height="265" fill="#FFFFFF"/>';
    for (let y = 175, r = 0; y < 440; y += 30, r++) for (let x = (r % 2) * 30; x < 360; x += 60) o += '<rect x="' + x + '" y="' + y + '" width="30" height="30" fill="#F5C4B3"/>';
    o += '<ellipse cx="180" cy="330" rx="150" ry="98" fill="#FAEEDA" opacity="0.55"/>' +
      '<ellipse cx="180" cy="322" rx="112" ry="56" fill="#854F0B"/><ellipse cx="180" cy="316" rx="112" ry="56" fill="#FAC775" stroke="#633806" stroke-width="2"/>' +
      '<ellipse cx="180" cy="316" rx="96" ry="44" fill="none" stroke="#EF9F27" stroke-width="1.5"/>';
    return o;
  }

  // members: [{id,name,ingredient,color,ink}], statusOf(member) -> 'p','l','a','h','H',''
  function scene(members, statusOf, signLine, holiday) {
    let o = backdrop(signLine);
    if (holiday) {
      o += '<path d="M150 262 L180 240 L210 262" fill="none" stroke="#633806" stroke-width="2"/><rect x="128" y="262" width="104" height="44" rx="6" fill="#FFFFFF" stroke="#633806" stroke-width="2.5"/>' +
        '<text x="180" y="282" text-anchor="middle" font-size="14" fill="#0C447C" class="jua">CLOSED</text><text x="180" y="298" text-anchor="middle" font-size="12" fill="#5F5E5A">오늘은 다 같이 쉬어요</text>';
    } else {
      const on = {};
      members.forEach(m => { const s = statusOf(m); on[m.ingredient] = s === 'p' || s === 'l'; });
      o += '<g transform="translate(10,154)">' + burgerInner(on) + '</g>';
    }
    members.slice(0, 5).forEach((m, i) => {
      const [x, y] = SEATS[i], s = statusOf(m), sit = s === 'p' || s === 'l';
      o += '<g data-mid="' + m.id + '" class="seat" role="button" tabindex="0" aria-label="' + esc(m.name) + ' 카드 열기">';
      if (s === 'a') o += bed(m, x, y);
      else {
        o += chair(x, y, sit);
        if (sit) o += face(m, x, y, s === 'l');
        else o += '<text x="' + x + '" y="' + (y + 4) + '" text-anchor="middle" font-size="12" fill="#993C1D">' + (s === 'h' ? '면제' : s === 'H' ? '휴무' : '?') + '</text>';
      }
      o += '<rect x="' + (x - 36) + '" y="' + (y + 30) + '" width="72" height="17" rx="8.5" fill="#FFFFFF" stroke="' + m.ink + '" stroke-width="1.2"/>' +
        '<text x="' + x + '" y="' + (y + 42) + '" text-anchor="middle" font-size="11" fill="' + m.ink + '">' + esc(m.name) + ' · ' + m.ingredient + '</text></g>';
    });
    return o;
  }

  function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  window.Draw = { scene, fries, miniBurger, esc };
})();
