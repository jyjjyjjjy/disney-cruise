/* Disney Adventure cruise planner — vanilla JS, fully offline (localStorage + service worker) */
(function () {
  'use strict';
  var KEY = 'disney-cruise-2027-v1';
  var DAYS = ['2027-05-20', '2027-05-21', '2027-05-22', '2027-05-23', '2027-05-24'];
  var WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var CATS = {
    ship: ['⚓', 'Ship'], port: ['🏝️', 'Port'], dining: ['🍽️', 'Dining'], show: ['🎭', 'Show'],
    char: ['🐭', 'Character'], fun: ['🎢', 'Activity'], other: ['📌', 'Other']
  };
  var EXP_CATS = { food: ['🍹', 'Food & drinks'], shore: ['🏝️', 'Shore trip'], shop: ['🛍️', 'Shopping'], spa: ['💆', 'Spa/Fun'], tips: ['💵', 'Gratuities'], other: ['📦', 'Other'] };
  var COLORS = ['#0B1F4B', '#F2C14E', '#C8102E', '#5B8DEF', '#7CC6A4', '#B39DDB'];
  var PACK_GROUPS = ['Documents', 'Clothes', 'Health', 'Gadgets', 'Family', 'Other'];
  var SHOP_CATS = ['Merch', 'Gifts', 'Snacks', 'Other'];

  function uid() { return Math.random().toString(36).slice(2, 10); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function it(date, time, cat, name, place, note, cost) { return { id: uid(), date: date, time: time, cat: cat, name: name, place: place || '', note: note || '', cost: cost || 0 }; }

  function defaults() {
    var d = DAYS;
    return {
      items: [
        it(d[0], '11:00', 'ship', 'Arrive at Marina Bay Cruise Centre', 'Singapore', 'TBC: use the check-in time on your boarding pass. Bring passports + online check-in QR.'),
        it(d[0], '13:00', 'ship', 'Board the ship & find the stateroom', 'Deck / room TBC', 'Take carry-on only until luggage arrives. Locate lifts and the family meeting point.'),
        it(d[0], '16:00', 'ship', 'Muster drill (safety briefing)', '', 'Compulsory for everyone.'),
        it(d[0], '17:00', 'show', 'Sail-away celebration', 'Main deck', 'TBC: check the daily navigator.'),
        it(d[0], '18:30', 'dining', 'First dinner (rotation dining)', 'Restaurant TBC', 'Confirm seating time and table on your dining card.'),
        it(d[1], '09:00', 'dining', 'Breakfast', 'Buffet / restaurant TBC', ''),
        it(d[1], '11:00', 'char', 'Character meet & greet', 'TBC', 'Check the Disney Cruise Line app / printed navigator for times.'),
        it(d[1], '14:00', 'fun', 'Pool & waterslides', 'Pool deck', 'Pack swimwear and sunscreen in the day bag.'),
        it(d[1], '19:30', 'show', 'Broadway-style show', 'Theatre', 'Arrive 20-30 minutes early for good seats.'),
        it(d[2], '08:00', 'port', 'Port of call: TBC', '', 'Fill in the port, ship times and the all-aboard time.'),
        it(d[2], '17:30', 'ship', 'All aboard (back on ship)', '', 'Check the exact time. The ship will not wait.'),
        it(d[2], '19:00', 'dining', 'Dinner (rotation dining)', 'Restaurant TBC', ''),
        it(d[3], '10:00', 'fun', 'Sea day activities / kids club', 'TBC', ''),
        it(d[3], '15:00', 'char', 'Family photo with characters', 'TBC', ''),
        it(d[3], '19:00', 'dining', 'Final dinner', 'Restaurant TBC', 'Dress up! Optional themed outfits.'),
        it(d[4], '07:00', 'ship', 'Breakfast & final packing', '', 'Put luggage tags outside the room the night before if required.'),
        it(d[4], '09:00', 'ship', 'Disembark at Marina Bay Cruise Centre', 'Singapore', 'Settle onboard account before leaving.')
      ],
      days: {
        '2027-05-20': { type: 'Embarkation day', label: 'Singapore' },
        '2027-05-21': { type: 'Sea day', label: 'At sea' },
        '2027-05-22': { type: 'Port day', label: 'Port TBC' },
        '2027-05-23': { type: 'Sea day', label: 'At sea' },
        '2027-05-24': { type: 'Disembarkation', label: 'Singapore' }
      },
      exps: [], budget: 2000,
      packs: [
        ['Documents', 'Passports (valid 6+ months)', 1], ['Documents', 'Cruise boarding pass / online check-in QR', 1], ['Documents', 'Travel insurance', 1], ['Documents', 'Credit card linked to onboard account', 0],
        ['Clothes', 'Formal / themed dinner outfits', 0], ['Clothes', 'Swimwear + cover-ups', 0], ['Clothes', 'Light jacket (cold air-con)', 0], ['Clothes', 'Comfortable walking shoes', 0],
        ['Health', 'Seasickness tablets / patches', 1], ['Health', 'Personal medication + first aid', 0], ['Health', 'Sunscreen, hat, sunglasses', 0],
        ['Gadgets', 'Power bank + adapter / power strip (no surge protector)', 0], ['Gadgets', 'Download movies, maps and playlists (no Wi-Fi)', 1], ['Gadgets', 'Offline copy of this app: open it once with signal', 1],
        ['Family', 'Grandparents’ medication & walking aids', 1], ['Family', 'Kids’ snacks, toys, costumes', 0], ['Family', 'Lanyards / key-card holders', 0]
      ].map(function (p) { return { id: uid(), group: p[0], name: p[1], done: false, imp: !!p[2] }; }),
      shop: [],
      spots: defaultSpots(),
      maps: []
    };
  }
  function defaultSpots() {
    return [
      ['🛏️', 'Our staterooms', 'Deck / room numbers: TBC'],
      ['🦺', 'Muster station', 'Printed on the back of the stateroom door: TBC'],
      ['📍', 'Family meeting spot', 'e.g. atrium / pool deck: TBC'],
      ['🍽️', 'Dining room & seating', 'Check the dining card: TBC'],
      ['🩺', 'Medical centre', 'Deck: TBC']
    ].map(function (p) { return { id: uid(), icon: p[0], label: p[1], value: p[2] }; });
  }
  function fixState() { if (!S.spots) S.spots = defaultSpots(); if (!S.maps) S.maps = []; }

  var S;
  try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) { S = null; }
  if (!S || !S.items) S = defaults();
  fixState();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } }

  var ui = { tab: 'home', day: DAYS[0], funFilter: 'all', money: 'spent', prep: 'pack', shopHide: false };
  var today = new Date(); var tstr = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
  if (DAYS.indexOf(tstr) >= 0) ui.day = tstr;

  function dparts(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function dlabel(s) { var d = dparts(s); return WD[d.getDay()] + ' ' + d.getDate() + ' May'; }
  function daysTo(s) { var a = new Date(); a.setHours(0, 0, 0, 0); return Math.round((dparts(s) - a) / 864e5); }
  function sgd(n) { return 'S$' + (Math.round(n * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); }
  function sortItems(a) { return a.slice().sort(function (x, y) { return (x.time || '99:99') < (y.time || '99:99') ? -1 : 1; }); }
  var $ = function (id) { return document.getElementById(id); };

  /* ---------- views ---------- */
  function itemCard(x, showDate) {
    var c = CATS[x.cat] || CATS.other;
    return '<div class="card item"><div class="ico">' + c[0] + '</div><div class="body">' +
      '<div class="t">' + (showDate ? dlabel(x.date) + ' · ' : '') + esc(x.time || '--:--') + ' · ' + c[1] + '</div>' +
      '<div class="n">' + esc(x.name) + '</div>' +
      (x.place ? '<div class="m">📍 ' + esc(x.place) + '</div>' : '') +
      (x.cost ? '<div class="m">Est. ' + sgd(x.cost) + '</div>' : '') +
      (x.note ? '<div class="note">' + esc(x.note) + '</div>' : '') +
      '</div><div class="acts"><button class="ib" data-a="edit" data-id="' + x.id + '" aria-label="Edit">✏️</button>' +
      (showDate ? '' : '<button class="ib" data-a="up" data-id="' + x.id + '" aria-label="Move up">▲</button><button class="ib" data-a="down" data-id="' + x.id + '" aria-label="Move down">▼</button>') +
      '</div></div>';
  }
  function dayTag(date) {
    var di = S.days[date] || { type: '', label: '' };
    var n = DAYS.indexOf(date) + 1;
    return '<div class="daytag" data-a="dayinfo" data-date="' + date + '" style="cursor:pointer"><span>🚢</span><div><b>Day ' + n + ' · ' + esc(di.type) + '</b><br><span class="muted">' + esc(di.label) + ' · tap to edit</span></div></div>';
  }

  function vHome() {
    var n = daysTo(DAYS[0]), last = daysTo(DAYS[4]), big, sub, pct = 0;
    if (n > 0) { big = n; sub = 'days until sail-away'; var planned = DAYS.filter(function (d) { return S.items.some(function (i) { return i.date === d && !/TBC/i.test(i.name); }); }).length; pct = planned / 5 * 100; }
    else if (last >= 0) { var dn = -n + 1; big = 'Day ' + dn; sub = 'of 5 · enjoy the cruise!'; pct = dn / 5 * 100; }
    else { big = '✨'; sub = 'Cruise complete. Welcome home!'; pct = 100; }
    var packDone = S.packs.filter(function (p) { return p.done; }).length;
    var spent = S.exps.reduce(function (a, e) { return a + (+e.amount || 0); }, 0);
    var left = S.budget - spent;
    var shopOpen = S.shop.filter(function (p) { return !p.done; }).length;
    var h = '<div class="hero"><small>DISNEY ADVENTURE · SINGAPORE</small><div class="big">' + big + '</div><div>' + sub + '</div>' +
      '<div class="bar"><i style="width:' + pct + '%"></i></div><small>' + (n > 0 ? 'Itinerary planned: ' + Math.round(pct / 20) + '/5 days' : 'Cruise progress') + '</small></div>' +
      '<div class="grid3"><div class="tile" data-a="tab" data-t="prep"><b>' + packDone + '/' + S.packs.length + '</b><span>Packed</span></div>' +
      '<div class="tile" data-a="tab" data-t="money"><b' + (left < 0 ? ' style="color:#C8102E"' : '') + '>' + sgd(left) + '</b><span>' + (left < 0 ? 'Over budget' : 'Budget left') + '</span></div>' +
      '<div class="tile" data-a="shoptab"><b>' + shopOpen + '</b><span>To buy</span></div></div>';
    var showDay = DAYS.indexOf(tstr) >= 0 ? tstr : null;
    if (showDay) {
      h += '<h2>Today</h2>' + dayTag(showDay) + sortItems(S.items.filter(function (i) { return i.date === showDay; })).map(function (x) { return itemCard(x, false); }).join('');
    } else {
      h += '<h2>Sailing schedule</h2>' + DAYS.map(function (d, i) {
        var di = S.days[d] || {};
        return '<div class="card row sp" data-a="goday" data-date="' + d + '" style="cursor:pointer"><div><b>Day ' + (i + 1) + ' · ' + dlabel(d) + '</b><div class="muted">' + esc(di.type) + ' · ' + esc(di.label) + '</div></div><span>›</span></div>';
      }).join('');
    }
    h += '<h2>Backup</h2><div class="card"><div class="muted" style="margin-bottom:8px">No Wi-Fi onboard and no cloud sync. Everything lives on this phone. Export a backup file and share it with family so everyone has the same plan.</div><div class="row"><button class="btn ghost" data-a="export">Export</button><button class="btn ghost" data-a="import">Import</button><button class="btn ghost" data-a="reset">Reset</button></div></div>';
    return h;
  }

  function vPlan() {
    var h = '<div class="dates">' + DAYS.map(function (d) {
      var dt = dparts(d); return '<div class="chip' + (d === ui.day ? ' on' : '') + '" data-a="day" data-date="' + d + '"><small>' + WD[dt.getDay()] + '</small><b>' + dt.getDate() + '</b></div>';
    }).join('') + '</div>' + dayTag(ui.day);
    var list = S.items.filter(function (i) { return i.date === ui.day; });
    var sorted = sortItems(list);
    h += sorted.length ? sorted.map(function (x) { return itemCard(x, false); }).join('') : '<div class="empty">Nothing planned yet.<br>Tap + to add something.</div>';
    return h + '<button class="fab" data-a="add" aria-label="Add">+</button>';
  }

  function vFun() {
    var f = ui.funFilter, keys = ['dining', 'show', 'char'];
    var h = '<h2>Dining, shows &amp; characters</h2><div class="filters">' + [['all', 'All'], ['dining', '🍽️ Dining'], ['show', '🎭 Shows'], ['char', '🐭 Characters']].map(function (p) {
      return '<button class="' + (f === p[0] ? 'on' : '') + '" data-a="funf" data-f="' + p[0] + '">' + p[1] + '</button>';
    }).join('') + '</div>';
    var list = S.items.filter(function (i) { return f === 'all' ? keys.indexOf(i.cat) >= 0 : i.cat === f; });
    list.sort(function (a, b) { return (a.date + (a.time || '99')) < (b.date + (b.time || '99')) ? -1 : 1; });
    h += list.length ? list.map(function (x) { return itemCard(x, true); }).join('') : '<div class="empty">No entries yet.</div>';
    return h + '<button class="fab" data-a="addfun" aria-label="Add">+</button>';
  }

  function vMoney() {
    var spent = S.exps.reduce(function (a, e) { return a + (+e.amount || 0); }, 0);
    var planned = S.items.reduce(function (a, i) { return a + (+i.cost || 0); }, 0);
    var left = S.budget - spent, pct = Math.min(100, S.budget ? spent / S.budget * 100 : 0);
    var h = '<div class="hero' + (left < 0 ? ' over' : '') + '"><small>Total spent</small><div class="big">' + sgd(spent) + '</div><div>' +
      (left < 0 ? '⚠ Over budget by ' + sgd(-left) : sgd(left) + ' left of ' + sgd(S.budget)) + '</div><div class="bar"><i style="width:' + pct + '%"></i></div></div>' +
      '<div class="row" style="margin-bottom:10px"><div class="card" style="flex:1;margin:0"><div class="muted">Planned (itinerary)</div><div class="big-num" style="font-size:1.3rem">' + sgd(planned) + '</div></div>' +
      '<div class="card" style="flex:1;margin:0"><div class="muted">Budget − planned</div><div class="big-num" style="font-size:1.3rem;color:' + (S.budget - planned < 0 ? '#C8102E' : 'inherit') + '">' + sgd(S.budget - planned) + '</div></div></div>' +
      '<button class="btn ghost" data-a="budget" style="margin-bottom:10px">Adjust budget</button>';
    var by = {}; S.exps.forEach(function (e) { by[e.cat] = (by[e.cat] || 0) + (+e.amount || 0); });
    var keys = Object.keys(by).sort(function (a, b) { return by[b] - by[a]; });
    if (keys.length) {
      var acc = 0, stops = keys.map(function (k, i) { var s = acc, e2 = acc + by[k] / spent * 100; acc = e2; return COLORS[i % COLORS.length] + ' ' + s + '% ' + e2 + '%'; });
      h += '<div class="card row"><div class="donut" style="background:conic-gradient(' + stops.join(',') + ')"></div><div class="leg">' + keys.map(function (k, i) {
        var c = EXP_CATS[k] || EXP_CATS.other; return '<div><span><i style="background:' + COLORS[i % COLORS.length] + '"></i>' + c[0] + ' ' + c[1] + '</span><b>' + sgd(by[k]) + '</b></div>';
      }).join('') + '</div></div>';
    }
    h += '<h2>Expenses</h2>';
    var ex = S.exps.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    h += ex.length ? ex.map(function (e) {
      var c = EXP_CATS[e.cat] || EXP_CATS.other;
      return '<div class="card item"><div class="ico">' + c[0] + '</div><div class="body"><div class="n">' + esc(e.name) + '</div><div class="m">' + dlabel(e.date) + ' · ' + esc(e.who ? e.who + ' · ' : '') + c[1] + '</div>' + (e.note ? '<div class="note">' + esc(e.note) + '</div>' : '') + '</div><div style="text-align:right"><b>' + sgd(e.amount) + '</b><br><button class="ib" data-a="editexp" data-id="' + e.id + '">✏️</button></div></div>';
    }).join('') : '<div class="empty">No expenses yet.</div>';
    return h + '<button class="fab" data-a="addexp" aria-label="Add">+</button>';
  }

  function vPrep() {
    var h = '<div class="seg"><button class="' + (ui.prep === 'pack' ? 'on' : '') + '" data-a="prepw" data-w="pack">🧳 Packing</button><button class="' + (ui.prep === 'shop' ? 'on' : '') + '" data-a="prepw" data-w="shop">🛍️ Shopping</button></div>';
    if (ui.prep === 'pack') {
      var done = S.packs.filter(function (p) { return p.done; }).length;
      h += '<div class="card"><div class="row sp"><b>' + done + ' / ' + S.packs.length + ' packed</b><button class="btn gold" data-a="addpack">+ Add</button></div><div class="bar dark"><i style="width:' + (S.packs.length ? done / S.packs.length * 100 : 0) + '%"></i></div></div>';
      PACK_GROUPS.forEach(function (g) {
        var l = S.packs.filter(function (p) { return p.group === g; });
        if (!l.length) return;
        h += '<h2>' + g + '</h2>' + l.map(function (p) {
          return '<div class="card item' + (p.done ? ' done' : '') + '"><div class="chk' + (p.done ? ' on' : '') + '" data-a="tickpack" data-id="' + p.id + '">' + (p.done ? '✓' : '') + '</div><div class="body"><div class="n">' + esc(p.name) + '</div>' + (p.imp ? '<span class="tag red">Important</span>' : '') + '</div><button class="ib" data-a="editpack" data-id="' + p.id + '">✏️</button></div>';
        }).join('');
      });
    } else {
      var open = S.shop.filter(function (p) { return !p.done; }), dn = S.shop.filter(function (p) { return p.done; });
      h += '<div class="card row sp"><b>' + open.length + ' to buy · ' + dn.length + ' bought</b><button class="btn gold" data-a="addshop">+ Add</button></div>';
      var row = function (p) { return '<div class="card item' + (p.done ? ' done' : '') + '"><div class="chk' + (p.done ? ' on' : '') + '" data-a="tickshop" data-id="' + p.id + '">' + (p.done ? '✓' : '') + '</div><div class="body"><div class="n">' + esc(p.name) + '</div><span class="tag">' + esc(p.cat) + '</span>' + (p.imp ? '<span class="tag red">Must buy</span>' : '') + (p.note ? '<div class="m">' + esc(p.note) + '</div>' : '') + '</div><button class="ib" data-a="editshop" data-id="' + p.id + '">✏️</button></div>'; };
      h += open.length ? open.map(row).join('') : '<div class="empty">Nothing on the list. Add souvenirs for the family!</div>';
      if (dn.length) h += '<h2>Bought</h2>' + dn.map(row).join('');
    }
    return h;
  }

  /* ---------- map tab: key spots + offline deck plans (images in IndexedDB) ---------- */
  var DB = null;
  function idb() {
    if (DB) return DB;
    DB = new Promise(function (res, rej) {
      var r = indexedDB.open('disney-cruise-db', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('maps'); };
      r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); };
    });
    return DB;
  }
  function idbOp(mode, fn) {
    return idb().then(function (db) { return new Promise(function (res, rej) { var tx = db.transaction('maps', mode), rq = fn(tx.objectStore('maps')); tx.oncomplete = function () { res(rq && rq.result); }; tx.onerror = function () { rej(tx.error); }; }); });
  }
  function vMap() {
    var h = '<h2>🗺️ Deck plans</h2><div class="card muted">Save the deck plans from the Disney Cruise Line app or website (screenshot or download), then add them here. They are stored on this phone and work with no Wi-Fi. Pinch to zoom.</div>';
    h += S.maps.length ? '<div class="mapgrid">' + S.maps.map(function (m) {
      return '<div class="mapcard" data-a="openmap" data-id="' + m.id + '"><div class="thumb" data-thumb="' + m.id + '">⏳</div><div class="cap">' + esc(m.title) + '</div></div>';
    }).join('') + '</div>' : '<div class="empty">No deck plans yet.</div>';
    h += '<button class="btn gold" data-a="addmap" style="margin:6px 0 4px">+ Add deck plan image</button>';
    h += '<h2>📍 Key spots</h2>' + S.spots.map(function (p) {
      return '<div class="card item"><div class="ico">' + esc(p.icon || '📍') + '</div><div class="body"><div class="n">' + esc(p.label) + '</div><div class="m">' + esc(p.value) + '</div></div><button class="ib" data-a="editspot" data-id="' + p.id + '">✏️</button></div>';
    }).join('');
    h += '<button class="btn ghost" data-a="addspot" style="margin:4px 0 4px">+ Add a spot</button>';
    h += '<h2>🚢 Voyage route</h2><div class="card">' + DAYS.map(function (d, i) {
      var di = S.days[d] || {}; return '<div class="row sp" style="padding:5px 0' + (i ? ';border-top:1px dashed rgba(11,31,75,.15)' : '') + '"><span><b>Day ' + (i + 1) + '</b> · ' + dlabel(d) + '</span><span class="muted">' + esc(di.label) + '</span></div>';
    }).join('') + '</div>';
    return h;
  }
  function hydrateThumbs() {
    S.maps.forEach(function (m) {
      var el = document.querySelector('[data-thumb="' + m.id + '"]'); if (!el) return;
      idbOp('readonly', function (st) { return st.get(m.id); }).then(function (blob) {
        if (!blob) { el.textContent = '⚠️ image missing (re-add it)'; return; }
        var u = URL.createObjectURL(blob); el.textContent = ''; el.style.backgroundImage = 'url(' + u + ')';
      }, function () { el.textContent = '⚠️'; });
    });
  }
  function shrink(file, cb) {
    var url = URL.createObjectURL(file), img = new Image();
    img.onload = function () {
      var s = Math.min(1, 2200 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      c.toBlob(function (b) { URL.revokeObjectURL(url); cb(b); }, 'image/jpeg', 0.85);
    };
    img.onerror = function () { alert('Could not read that image.'); };
    img.src = url;
  }
  function addMap() {
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = function () {
      if (!inp.files[0]) return;
      shrink(inp.files[0], function (blob) {
        var id = uid();
        form('Name this deck plan', [{ k: 'title', l: 'Title', req: 1, ph: 'e.g. Deck 11 · Pool deck' }], { title: '' }, function (o) {
          S.maps.push({ id: id, title: o.title });
          idbOp('readwrite', function (st) { return st.put(blob, id); }).then(render, function () { alert('Could not save the image on this phone.'); });
        });
      });
    };
    inp.click();
  }
  function openViewer(id) {
    var m = find(S.maps, id); if (!m) return;
    idbOp('readonly', function (st) { return st.get(id); }).then(function (blob) {
      if (!blob) { alert('Image missing. Please add it again.'); return; }
      var url = URL.createObjectURL(blob), v = document.createElement('div'); v.id = 'viewer';
      v.innerHTML = '<div class="vbar"><b>' + esc(m.title) + '</b><span><button data-v="reset">⤢</button><button data-v="del">🗑️</button><button data-v="x">✕</button></span></div><div class="vstage"><img alt="' + esc(m.title) + '" draggable="false"></div>';
      document.body.appendChild(v);
      var stage = v.querySelector('.vstage'), img = v.querySelector('img'), X = 0, Y = 0, K = 1, base = 1, nw = 0, nh = 0;
      function apply() { img.style.transform = 'translate(' + X + 'px,' + Y + 'px) scale(' + K + ')'; }
      function fit() { var W = stage.clientWidth, H = stage.clientHeight; base = Math.min(W / nw, H / nh); K = base; X = (W - nw * K) / 2; Y = (H - nh * K) / 2; apply(); }
      img.onload = function () { nw = img.naturalWidth; nh = img.naturalHeight; img.style.width = nw + 'px'; img.style.height = nh + 'px'; fit(); };
      img.src = url;
      function zoomAt(cx, cy, nk) { nk = Math.max(base, Math.min(base * 8, nk)); X = cx - (cx - X) * nk / K; Y = cy - (cy - Y) * nk / K; K = nk; apply(); }
      var g = null;
      function pts(e) { var r = stage.getBoundingClientRect(), t = e.touches, a = t[0], b = t[1]; return b ? { x: (a.clientX + b.clientX) / 2 - r.left, y: (a.clientY + b.clientY) / 2 - r.top, d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) } : { x: a.clientX - r.left, y: a.clientY - r.top, d: 0 }; }
      function begin(e) { if (!e.touches.length) { g = null; return; } var p = pts(e); g = { x: p.x, y: p.y, d: p.d, X: X, Y: Y, K: K }; }
      stage.addEventListener('touchstart', function (e) { e.preventDefault(); begin(e); }, { passive: false });
      stage.addEventListener('touchend', function (e) { begin(e); }, { passive: false });
      stage.addEventListener('touchmove', function (e) {
        e.preventDefault(); if (!g) return; var p = pts(e), nk = g.d && p.d ? g.K * p.d / g.d : g.K; nk = Math.max(base, Math.min(base * 8, nk));
        X = p.x - (g.x - g.X) * nk / g.K; Y = p.y - (g.y - g.Y) * nk / g.K; K = nk; apply();
      }, { passive: false });
      stage.addEventListener('wheel', function (e) { e.preventDefault(); var r = stage.getBoundingClientRect(); zoomAt(e.clientX - r.left, e.clientY - r.top, K * (e.deltaY < 0 ? 1.2 : 1 / 1.2)); }, { passive: false });
      var md = null;
      stage.addEventListener('mousedown', function (e) { md = { x: e.clientX, y: e.clientY, X: X, Y: Y }; });
      window.addEventListener('mousemove', mm); window.addEventListener('mouseup', mu);
      function mm(e) { if (md) { X = md.X + e.clientX - md.x; Y = md.Y + e.clientY - md.y; apply(); } }
      function mu() { md = null; }
      stage.addEventListener('dblclick', function (e) { var r = stage.getBoundingClientRect(); if (K > base * 1.2) fit(); else zoomAt(e.clientX - r.left, e.clientY - r.top, base * 3); });
      var lastTap = 0; stage.addEventListener('touchend', function (e) { if (e.touches.length || e.changedTouches.length > 1) return; var n = Date.now(); if (n - lastTap < 300) { var t = e.changedTouches[0], r = stage.getBoundingClientRect(); if (K > base * 1.2) fit(); else zoomAt(t.clientX - r.left, t.clientY - r.top, base * 3); } lastTap = n; });
      window.addEventListener('resize', fit);
      function close() { window.removeEventListener('mousemove', mm); window.removeEventListener('mouseup', mu); window.removeEventListener('resize', fit); URL.revokeObjectURL(url); v.remove(); }
      v.querySelector('.vbar').addEventListener('click', function (e) {
        var a = e.target.getAttribute('data-v');
        if (a === 'x') close(); else if (a === 'reset') fit();
        else if (a === 'del') { if (confirm('Delete "' + m.title + '" from this phone?')) { S.maps = S.maps.filter(function (x) { return x !== m; }); idbOp('readwrite', function (st) { return st.delete(id); }); save(); close(); render(); } }
      });
    });
  }

  var TABS = [['home', '🏠', 'Home', vHome], ['plan', '🗓️', 'Plan', vPlan], ['fun', '🎭', 'Fun', vFun], ['map', '🗺️', 'Map', vMap], ['money', '💵', 'Spend', vMoney], ['prep', '🧳', 'Prep', vPrep]];
  function render() {
    var t = TABS.filter(function (x) { return x[0] === ui.tab; })[0];
    $('view').innerHTML = t[3]();
    $('nav').innerHTML = TABS.map(function (x) { return '<button data-a="tab" data-t="' + x[0] + '" class="' + (x[0] === ui.tab ? 'on' : '') + '"><span>' + x[1] + '</span>' + x[2] + '</button>'; }).join('');
    if (ui.tab === 'map') hydrateThumbs();
  }
  function spotForm(x) {
    var isNew = !x; x = x || { icon: '📍', label: '', value: '' };
    form(isNew ? 'Add a key spot' : 'Edit spot', [{ k: 'label', l: 'What', req: 1, ph: 'e.g. Mum & Auntie rooms' }, { k: 'icon', l: 'Emoji icon', ph: '📍' }, { k: 'value', l: 'Where / details', t: 'area' }],
      x, function (o) { if (isNew) S.spots.push(Object.assign({ id: uid() }, o)); else Object.assign(x, o); }, isNew ? null : function () { S.spots = S.spots.filter(function (i) { return i !== x; }); });
  }

  /* ---------- modal form ---------- */
  function form(title, fields, vals, onSave, onDelete) {
    var h = '<div class="sheet"><h3>' + esc(title) + '</h3><form id="f" novalidate>';
    var i = 0;
    while (i < fields.length) {
      var f = fields[i], nx = fields[i + 1];
      if (f.half && nx && nx.half) { h += '<div class="two">' + fld(f, vals) + fld(nx, vals) + '</div>'; i += 2; }
      else { h += fld(f, vals); i++; }
    }
    h += '<div class="row sp" style="margin-top:16px"><button type="button" class="btn ghost" data-m="cancel">Cancel</button><button type="submit" class="btn">Save</button></div>';
    if (onDelete) h += '<div id="delbox" style="margin-top:12px;text-align:center"><button type="button" class="btn ghost" data-m="del" style="color:#C8102E">Delete</button></div>';
    h += '</form></div>';
    var m = $('modal'); m.innerHTML = h; m.classList.remove('hidden');
    m.onclick = function (e) {
      var a = e.target.getAttribute && e.target.getAttribute('data-m');
      if (e.target === m || a === 'cancel') closeM();
      else if (a === 'del') { $('delbox').innerHTML = '<div class="muted" style="margin-bottom:8px">Delete this for sure?</div><div class="row sp"><button type="button" class="btn ghost" data-m="cancel">Keep</button><button type="button" class="btn" data-m="del2">Yes, delete</button></div>'; }
      else if (a === 'del2') { onDelete(); closeM(); save(); render(); }
    };
    $('f').onsubmit = function (e) {
      e.preventDefault();
      var out = {}; fields.forEach(function (f) { var el = $('f').elements[f.k]; out[f.k] = f.t === 'number' ? (parseFloat(el.value) || 0) : f.t === 'check' ? el.checked : el.value.trim(); });
      if (fields[0] && fields[0].req &&!out[fields[0].k]) { $('f').elements[fields[0].k].focus(); return; }
      onSave(out); closeM(); save(); render();
    };
  }
  function fld(f, v) {
    var val = v[f.k] != null ? v[f.k] : '';
    var h = '<div><label class="lbl">' + f.l + '</label>';
    if (f.t === 'select') h += '<select class="inp" name="' + f.k + '">' + f.o.map(function (o) { var ov = Array.isArray(o) ? o[0] : o, ol = Array.isArray(o) ? o[1] : o; return '<option value="' + esc(ov) + '"' + (ov === val ? ' selected' : '') + '>' + esc(ol) + '</option>'; }).join('') + '</select>';
    else if (f.t === 'area') h += '<textarea class="inp" name="' + f.k + '">' + esc(val) + '</textarea>';
    else if (f.t === 'check') h += '<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="' + f.k + '"' + (val ? ' checked' : '') + '> ' + (f.c || '') + '</label>';
    else h += '<input class="inp" name="' + f.k + '" type="' + (f.t || 'text') + '" value="' + esc(val) + '"' + (f.t === 'number' ? ' inputmode="decimal" step="any"' : '') + (f.ph ? ' placeholder="' + esc(f.ph) + '"' : '') + '>';
    return h + '</div>';
  }
  function closeM() { $('modal').classList.add('hidden'); $('modal').innerHTML = ''; }
  var catOpts = Object.keys(CATS).map(function (k) { return [k, CATS[k][0] + ' ' + CATS[k][1]]; });
  var dayOpts = DAYS.map(function (d) { return [d, dlabel(d)]; });

  function itemForm(x, preCat) {
    var isNew = !x; x = x || { date: ui.day, time: '', cat: preCat || 'ship', name: '', place: '', note: '', cost: '' };
    form(isNew ? 'Add to itinerary' : 'Edit item', [
      { k: 'name', l: 'What', req: 1, ph: 'e.g. Dinner at …' }, { k: 'date', l: 'Day', t: 'select', o: dayOpts, half: 1 }, { k: 'cat', l: 'Type', t: 'select', o: catOpts, half: 1 },
      { k: 'time', l: 'Time', t: 'time', half: 1 }, { k: 'cost', l: 'Est. cost (SGD)', t: 'number', half: 1 },
      { k: 'place', l: 'Where (deck / venue)' }, { k: 'note', l: 'Notes', t: 'area' }
    ], x, function (o) { if (isNew) S.items.push(Object.assign({ id: uid() }, o)); else Object.assign(x, o); ui.day = o.date; }, isNew ? null : function () { S.items = S.items.filter(function (i) { return i !== x; }); });
  }
  function expForm(x) {
    var isNew = !x; x = x || { cat: 'food', name: '', date: DAYS.indexOf(tstr) >= 0 ? tstr : DAYS[0], amount: '', who: '', note: '' };
    form(isNew ? 'Add expense' : 'Edit expense', [
      { k: 'name', l: 'What', req: 1 }, { k: 'cat', l: 'Category', t: 'select', o: Object.keys(EXP_CATS).map(function (k) { return [k, EXP_CATS[k][0] + ' ' + EXP_CATS[k][1]]; }), half: 1 }, { k: 'date', l: 'Date', t: 'select', o: dayOpts, half: 1 },
      { k: 'amount', l: 'Amount (SGD)', t: 'number', half: 1 }, { k: 'who', l: 'Paid by', half: 1, ph: 'Dad / Auntie…' }, { k: 'note', l: 'Note', t: 'area' }
    ], x, function (o) { if (isNew) S.exps.push(Object.assign({ id: uid() }, o)); else Object.assign(x, o); }, isNew ? null : function () { S.exps = S.exps.filter(function (i) { return i !== x; }); });
  }
  function packForm(x) {
    var isNew = !x; x = x || { name: '', group: 'Other', imp: false };
    form(isNew ? 'Add packing item' : 'Edit item', [{ k: 'name', l: 'Item', req: 1 }, { k: 'group', l: 'Group', t: 'select', o: PACK_GROUPS }, { k: 'imp', l: 'Priority', t: 'check', c: 'Important' }],
      x, function (o) { if (isNew) S.packs.push(Object.assign({ id: uid(), done: false }, o)); else Object.assign(x, o); }, isNew ? null : function () { S.packs = S.packs.filter(function (i) { return i !== x; }); });
  }
  function shopForm(x) {
    var isNew = !x; x = x || { name: '', cat: 'Merch', note: '', imp: false };
    form(isNew ? 'Add to shopping list' : 'Edit item', [{ k: 'name', l: 'Item', req: 1 }, { k: 'cat', l: 'Category', t: 'select', o: SHOP_CATS }, { k: 'note', l: 'Note (size, who for)', t: 'area' }, { k: 'imp', l: 'Priority', t: 'check', c: 'Must buy' }],
      x, function (o) { if (isNew) S.shop.push(Object.assign({ id: uid(), done: false }, o)); else Object.assign(x, o); }, isNew ? null : function () { S.shop = S.shop.filter(function (i) { return i !== x; }); });
  }
  function find(arr, id) { return arr.filter(function (i) { return i.id === id; })[0]; }

  /* ---------- events ---------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('[data-a]') : null; if (!el || el.closest('#modal')) return;
    var a = el.getAttribute('data-a'), id = el.getAttribute('data-id');
    switch (a) {
      case 'tab': ui.tab = el.getAttribute('data-t'); break;
      case 'shoptab': ui.tab = 'prep'; ui.prep = 'shop'; break;
      case 'day': ui.day = el.getAttribute('data-date'); break;
      case 'goday': ui.day = el.getAttribute('data-date'); ui.tab = 'plan'; break;
      case 'funf': ui.funFilter = el.getAttribute('data-f'); break;
      case 'prepw': ui.prep = el.getAttribute('data-w'); break;
      case 'add': itemForm(null); return;
      case 'addfun': itemForm(null, ui.funFilter === 'all' ? 'dining' : ui.funFilter); return;
      case 'edit': itemForm(find(S.items, id)); return;
      case 'up': case 'down': move(id, a === 'up' ? -1 : 1); break;
      case 'dayinfo': var d = el.getAttribute('data-date'), di = S.days[d] || { type: '', label: '' };
        form('Day ' + (DAYS.indexOf(d) + 1) + ' · ' + dlabel(d), [{ k: 'type', l: 'Day type', t: 'select', o: ['Embarkation day', 'Sea day', 'Port day', 'Disembarkation', 'Private island day'] }, { k: 'label', l: 'Port / note', ph: 'e.g. Penang, all aboard 17:30' }], di, function (o) { S.days[d] = o; }); return;
      case 'addexp': expForm(null); return;
      case 'editexp': expForm(find(S.exps, id)); return;
      case 'budget': form('Budget (SGD)', [{ k: 'b', l: 'Total budget', t: 'number' }], { b: S.budget }, function (o) { S.budget = o.b; }); return;
      case 'addmap': addMap(); return;
      case 'openmap': openViewer(id); return;
      case 'addspot': spotForm(null); return;
      case 'editspot': spotForm(find(S.spots, id)); return;
      case 'addpack': packForm(null); return;
      case 'editpack': packForm(find(S.packs, id)); return;
      case 'tickpack': var p = find(S.packs, id); p.done = !p.done; save(); break;
      case 'addshop': shopForm(null); return;
      case 'editshop': shopForm(find(S.shop, id)); return;
      case 'tickshop': var s = find(S.shop, id); s.done = !s.done; save(); break;
      case 'export': doExport(); return;
      case 'import': doImport(); return;
      case 'reset': form('Reset everything?', [], {}, function () { S = defaults(); }); return;
    }
    render(); window.scrollTo(0, 0);
  });
  function move(id, dir) {
    var day = find(S.items, id).date, list = sortItems(S.items.filter(function (i) { return i.date === day; }));
    var i = list.indexOf(find(S.items, id)), j = i + dir; if (j < 0 || j >= list.length) return;
    var a = list[i], b = list[j], t = a.time; a.time = b.time; b.time = t; // swap times to reorder
    if (a.time === b.time) { var ia = S.items.indexOf(a), ib = S.items.indexOf(b); S.items[ia] = b; S.items[ib] = a; }
    save();
  }
  function doExport() {
    var blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'disney-cruise-backup.json'; document.body.appendChild(a); a.click(); a.remove();
  }
  function doImport() {
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json';
    inp.onchange = function () {
      var r = new FileReader(); r.onload = function () { try { var d = JSON.parse(r.result); if (!d.items) throw 0; S = d; fixState(); save(); render(); } catch (e) { alert('That file is not a valid backup.'); } }; r.readAsText(inp.files[0]);
    }; inp.click();
  }

  function net() { $('offline').classList.toggle('hidden', navigator.onLine); }
  window.addEventListener('online', net); window.addEventListener('offline', net); net();
  render();
  if ('serviceWorker' in navigator) window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { }); });
})();
