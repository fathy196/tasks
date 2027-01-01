/* مهامي — اليوميات والريكاب الشهري */
(function(){
'use strict';

var KEY = 'diary.v1';
var ARD = ['٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];
var MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
var WD = ['الأحد','الاتنين','التلات','الأربع','الخميس','الجمعة','السبت'];
var $root = document.getElementById('diaryRoot');

function ar(v){ return String(v).replace(/[0-9]/g, function(d){ return ARD[+d]; }); }
function p2(n){ return (n<10?'0':'')+n; }
function esc(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function uid(){ return 'p'+Date.now().toString(36)+Math.random().toString(36).slice(2,6); }
function kOf(d){ return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate()); }
function dOf(k){ var p=String(k).split('-'); return new Date(+p[0], +p[1]-1, +p[2]); }
function todayK(){ return kOf(new Date()); }
function monthK(d){ return d.getFullYear()+'-'+p2(d.getMonth()+1); }
function APP(){ return window.APP || {}; }
function toast(t){ if(APP().showToast) APP().showToast(t, '', null, 2400); }
function num(v){ return ar(Math.round(v).toLocaleString('en-US').replace(/,/g,'٬')); }

/* ---------------- state ---------------- */
var D = { entries:{}, recaps:{}, filter:null };
var DEF_FILTER = {period:'month', from:'', to:'', parts:{tasks:true, money:true, gym:true, diary:true}};
function normFilter(f){
  var out = {period:'month', from:'', to:'', parts:{tasks:true, money:true, gym:true, diary:true}};
  if(f && typeof f === 'object'){
    if(['week','lastweek','month','lastmonth','range'].indexOf(f.period) >= 0) out.period = f.period;
    if(/^\d{4}-\d{2}-\d{2}$/.test(f.from || '')) out.from = f.from;
    if(/^\d{4}-\d{2}-\d{2}$/.test(f.to || '')) out.to = f.to;
    if(f.parts && typeof f.parts === 'object'){
      ['tasks','money','gym','diary'].forEach(function(k){ out.parts[k] = f.parts[k] !== false; });
    }
  }
  return out;
}
function filt(){ if(!D.filter) D.filter = normFilter(null); return D.filter; }
var ui = { view:'home', month:monthK(new Date()), busy:false };

function load(){
  var raw = null;
  try{ raw = localStorage.getItem(KEY); }catch(e){}
  var d = { entries:{}, recaps:{} };
  if(raw){
    try{
      var o = JSON.parse(raw);
      if(o && o.entries && typeof o.entries === 'object'){
        Object.keys(o.entries).forEach(function(k){
          var e = o.entries[k];
          if(!e || !/^\d{4}-\d{2}-\d{2}$/.test(k)) return;
          d.entries[k] = {
            text: String(e.text || ''),
            fav: !!e.fav,
            photos: Array.isArray(e.photos) ? e.photos.filter(function(p){ return p && p.id; }).map(function(p){ return {id:String(p.id)}; }) : [],
            updatedAt: +e.updatedAt || 0
          };
        });
      }
      if(o && o.recaps && typeof o.recaps === 'object') d.recaps = o.recaps;
      if(o && o.filter) d.filter = normFilter(o.filter);
      if(o && typeof o.weekSeen === 'string') d.weekSeen = o.weekSeen;
    }catch(e){}
  }
  D = d;
}
function save(){
  try{ localStorage.setItem(KEY, JSON.stringify(D)); }catch(e){ toast('مساحة التخزين قربت تخلص'); }
}

/* ---------------- photos (IndexedDB) ---------------- */
var dbp = null;
function db(){
  if(dbp) return dbp;
  dbp = new Promise(function(res, rej){
    var r = indexedDB.open('diary.v1', 1);
    r.onupgradeneeded = function(){
      var d = r.result;
      if(!d.objectStoreNames.contains('photos')) d.createObjectStore('photos', {keyPath:'id'});
    };
    r.onsuccess = function(){ res(r.result); };
    r.onerror = function(){ rej(r.error); };
  });
  return dbp;
}
function putPhoto(rec){
  return db().then(function(d){
    return new Promise(function(res, rej){
      var t = d.transaction('photos','readwrite');
      t.objectStore('photos').put(rec);
      t.oncomplete = function(){ res(rec); };
      t.onerror = function(){ rej(t.error); };
    });
  });
}
function getPhoto(id){
  return db().then(function(d){
    return new Promise(function(res, rej){
      var t = d.transaction('photos','readonly');
      var q = t.objectStore('photos').get(id);
      q.onsuccess = function(){ res(q.result || null); };
      q.onerror = function(){ rej(q.error); };
    });
  });
}
function delPhoto(id){
  return db().then(function(d){
    return new Promise(function(res){
      var t = d.transaction('photos','readwrite');
      t.objectStore('photos').delete(id);
      t.oncomplete = function(){ res(true); };
      t.onerror = function(){ res(false); };
    });
  });
}
function allPhotos(){
  return db().then(function(d){
    return new Promise(function(res, rej){
      var t = d.transaction('photos','readonly');
      var q = t.objectStore('photos').getAll();
      q.onsuccess = function(){ res(q.result || []); };
      q.onerror = function(){ rej(q.error); };
    });
  });
}
function clearPhotos(){
  return db().then(function(d){
    return new Promise(function(res){
      var t = d.transaction('photos','readwrite');
      t.objectStore('photos').clear();
      t.oncomplete = function(){ res(true); };
      t.onerror = function(){ res(false); };
    });
  });
}

/* compress on device: max 1600px, JPEG 0.8 */
function compress(file){
  return new Promise(function(res, rej){
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function(){
      try{
        var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
        var sc = Math.min(1, 1600 / Math.max(w, h));
        var cw = Math.max(1, Math.round(w * sc)), ch = Math.max(1, Math.round(h * sc));
        var c = document.createElement('canvas');
        c.width = cw; c.height = ch;
        var ctx = c.getContext('2d');
        ctx.fillStyle = '#fff'; ctx.fillRect(0,0,cw,ch);
        ctx.drawImage(img, 0, 0, cw, ch);
        URL.revokeObjectURL(url);
        c.toBlob(function(b){
          if(b) res({blob:b, w:cw, h:ch});
          else rej(new Error('compress'));
        }, 'image/jpeg', 0.8);
      }catch(e){ URL.revokeObjectURL(url); rej(e); }
    };
    img.onerror = function(){ URL.revokeObjectURL(url); rej(new Error('read')); };
    img.src = url;
  });
}

var urls = {};
function urlFor(rec){
  if(!rec) return '';
  if(urls[rec.id]) return urls[rec.id];
  try{ urls[rec.id] = URL.createObjectURL(rec.blob); }catch(e){ return ''; }
  return urls[rec.id];
}
function dropUrl(id){ if(urls[id]){ try{ URL.revokeObjectURL(urls[id]); }catch(e){} delete urls[id]; } }

/* fill every [data-photo] placeholder in a container */
function hydrate(container){
  var nodes = container.querySelectorAll('[data-photo]');
  for(var i=0;i<nodes.length;i++){
    (function(node){
      var id = node.getAttribute('data-photo');
      getPhoto(id).then(function(rec){
        if(!rec){ node.classList.add('gone'); return; }
        var u = urlFor(rec);
        if(!u) return;
        if(node.tagName === 'IMG'){ node.src = u; }
        else { node.style.backgroundImage = 'url(' + u + ')'; }
        node.classList.add('has');
      }).catch(function(){});
    })(nodes[i]);
  }
}

/* ---------------- ranges ---------------- */
function shiftDays(k, n){ var d = dOf(k); d.setDate(d.getDate() + n); return kOf(d); }
function weekStart(k){
  var d = dOf(k);
  var back = (d.getDay() + 1) % 7; /* week starts Saturday */
  d.setDate(d.getDate() - back);
  return kOf(d);
}
function rangeFor(f){
  var tk = todayK();
  if(f.period === 'week'){ var a = weekStart(tk); return {from:a, to:shiftDays(a,6)}; }
  if(f.period === 'lastweek'){ var b = shiftDays(weekStart(tk), -7); return {from:b, to:shiftDays(b,6)}; }
  if(f.period === 'lastmonth'){
    var d = dOf(tk + ''); var y = d.getFullYear(), m = d.getMonth() - 1;
    var first = new Date(y, m, 1), last = new Date(y, m + 1, 0);
    return {from:kOf(first), to:kOf(last)};
  }
  if(f.period === 'range'){
    var from = f.from || shiftDays(tk, -29), to = f.to || tk;
    if(from > to){ var t = from; from = to; to = t; }
    return {from:from, to:to};
  }
  var dd = dOf(tk);
  return {from:kOf(new Date(dd.getFullYear(), dd.getMonth(), 1)), to:kOf(new Date(dd.getFullYear(), dd.getMonth()+1, 0))};
}
function periodLabel(f, r){
  if(f.period === 'week') return 'الأسبوع ده';
  if(f.period === 'lastweek') return 'الأسبوع اللي فات';
  if(f.period === 'lastmonth') return 'الشهر اللي فات';
  if(f.period === 'range') return ar(dOf(r.from).getDate()) + ' ' + MONTHS[dOf(r.from).getMonth()] + ' → ' + ar(dOf(r.to).getDate()) + ' ' + MONTHS[dOf(r.to).getMonth()];
  return MONTHS[dOf(r.from).getMonth()] + ' ' + ar(dOf(r.from).getFullYear());
}
function partsKey(p){
  return ['tasks','money','gym','diary'].filter(function(k){ return p[k]; }).join(',') || 'none';
}
function recapKey(r, p){ return r.from + '_' + r.to + '_' + partsKey(p); }
function inRange(k, r){ return k >= r.from && k <= r.to; }

/* ---------------- helpers ---------------- */
function entryOf(k){
  return D.entries[k] || null;
}
function daysOf(mk){
  return Object.keys(D.entries).filter(function(k){ return k.indexOf(mk) === 0; }).sort().reverse();
}
function dayTitle(k){
  var d = dOf(k);
  return WD[d.getDay()] + ' ' + ar(d.getDate()) + ' ' + MONTHS[d.getMonth()];
}
function snippet(t, n){
  t = String(t || '').replace(/\s+/g, ' ').trim();
  return t.length > n ? t.slice(0, n) + '…' : t;
}

/* ---------------- render ---------------- */
function render(){
  if(!$root) return;
  if(ui.view === 'recap'){ renderRecapView(); return; }
  var tk = todayK();
  var today = entryOf(tk);
  var mk = ui.month;
  var days = daysOf(mk);
  var photosThisMonth = 0;
  days.forEach(function(k){ photosThisMonth += (D.entries[k].photos || []).length; });
  var fr = rangeFor(filt());
  var recap = D.recaps[recapKey(fr, filt().parts)];

  var html = '<div class="gym-head"><h1>يوميات</h1>'
    + '<span class="badge">' + MONTHS[dOf(mk + '-01').getMonth()] + ' ' + ar(dOf(mk + '-01').getFullYear()) + '</span>'
    + '<button class="icon-btn back" data-d="home" aria-label="رجوع"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.4 5.6 15.8 12l-6.4 6.4"/></svg></button></div>'
    + '<div class="gym-body">';

  /* today card */
  html += '<button type="button" class="d-today' + (today ? ' has' : '') + '" data-d-day="' + tk + '">'
    + '<div class="dt-top"><span class="dt-l">النهارده · ' + dayTitle(tk) + '</span>'
    + (today && today.fav ? '<span class="dt-fav">★</span>' : '')
    + '</div>';
  if(today){
    html += '<div class="dt-tx">' + esc(snippet(today.text, 120) || 'صور بس') + '</div>'
      + '<div class="dt-ph">' + ((today.photos || []).length ? ar(today.photos.length) + ' صورة' : 'اكتب أو ضيف صورة') + '</div>';
  } else {
    html += '<div class="dt-empty">اكتب يومك في سطرين، وضيف صور لو حبيت.</div>';
  }
  html += '</button>';

  /* recap button */
  html += '<button type="button" class="d-recap-btn" data-d-recap>'
    + '<span>' + (recap ? 'ريكاب ' + periodLabel(filt(), fr) : 'اعمل ريكاب · ' + periodLabel(filt(), fr)) + '</span>'
    + '<b>' + (recap ? 'جاهز' : 'جديد') + '</b></button>';

  /* month days */
  html += '<div class="ghead"><span>أيام الشهر</span><b>' + ar(days.length) + '</b></div>';
  if(!days.length){
    html += '<div class="gcard"><h3>لسه مفيش يوميات</h3><p>أول ما تكتب يوم، هيتحفظ هنا مع صوره.</p></div>';
  } else {
    for(var i=0;i<days.length;i++){
      var k = days[i], e = D.entries[k];
      var ph = (e.photos || []).length;
      html += '<div class="d-row" data-d-day="' + k + '">'
        + '<div class="d-day"><b>' + ar(dOf(k).getDate()) + '</b><span>' + WD[dOf(k).getDay()].slice(0,3) + '</span></div>'
        + '<div class="d-body"><div class="d-tx">' + esc(snippet(e.text, 60) || 'صور بس') + '</div>'
        + '<div class="d-meta">' + (ph ? ar(ph) + ' صورة' : 'من غير صور') + (e.fav ? ' · ★' : '') + '</div></div>'
        + (ph ? '<div class="d-thumb" data-photo="' + esc(e.photos[0].id) + '"></div>' : '')
        + '</div>';
    }
  }
  html += '<div class="money-note">الصور بتتصغر على الموبايل قبل ما تتخزن، والنسخة الاحتياطية بتشيلها معاها.</div>';
  html += '</div>';
  $root.innerHTML = html;
  hydrate($root);
}

function renderRecapView(){
  var key = ui.recapKey;
  var rc = D.recaps[key];
  var f = filt();
  var r = rangeFor(f);
  var html = '<div class="gym-head"><h1>ريكاب</h1><span class="badge">' + periodLabel(f, r) + '</span>'
    + '<button class="icon-btn back" data-d="back" aria-label="رجوع"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.4 5.6 15.8 12l-6.4 6.4"/></svg></button></div>'
    + '<div class="gym-body">';
  html += '<div class="d-filterbar">'
    + '<button type="button" class="d-chip on" data-d-filter>الفلتر · ' + periodLabel(f, r) + '</button>'
    + '<span class="d-parts">' + [['tasks','مهام'],['money','مصاريف'],['gym','جيم'],['diary','يوميات']]
        .filter(function(x){ return f.parts[x[0]]; }).map(function(x){ return x[1]; }).join(' · ') + '</span>'
    + '</div>';
  if(!rc){
    html += '<div class="gcard"><h3>مفيش ريكاب للفلتر ده</h3><p>دوس «الفلتر» واعمل ريكاب.</p></div></div>';
    $root.innerHTML = html;
    return;
  }
  var d = rc.data || {};
  html += '<div class="d-recap-hero">'
    + '<div class="rh-top"><span class="rh-n">' + ar(d.days || 0) + '</span>'
    + '<span class="rh-l">يوم مكتوب</span></div>'
    + '<div class="rh-s">' + esc(d.line || '') + '</div>'
    + '</div>';
  var stats = [];
  if(f.parts.diary){ stats.push([d.photos || 0, 'صورة']); }
  if(f.parts.gym){ stats.push([d.gym || 0, 'تمرين']); }
  if(f.parts.tasks){ stats.push([d.tasksDone || 0, 'مهمة خلصت']); }
  if(stats.length){
    html += '<div class="d-stats">';
    stats.forEach(function(x){ html += '<div class="k"><b>' + ar(x[0]) + '</b><span>' + x[1] + '</span></div>'; });
    html += '</div>';
  }
  if(f.parts.money){
    html += '<div class="gcard"><h3>فلوس الفترة</h3><p>صرفت ' + num(d.spent || 0) + ' ج.م'
      + (d.topCat ? ' · أكتر بند «' + esc(d.topCat.cat) + '» بـ' + num(d.topCat.amount) + ' ج.م' : '')
      + '</p></div>';
  }
  if(f.parts.tasks){
    html += '<div class="gcard"><h3>المهام</h3><p>خلصت ' + ar(d.tasksDone || 0) + ' مهمة · كان عندك ' + ar(d.tasksOpen || 0) + ' مهمة في الفترة</p></div>';
  }
  if(f.parts.diary && d.favs && d.favs.length){
    html += '<div class="gcard"><h3>أحلى لحظات (فيفوريت)</h3>';
    for(var i=0;i<d.favs.length && i<5;i++){
      html += '<div class="d-fav-row"><b>' + ar(dOf(d.favs[i].date).getDate()) + ' ' + MONTHS[dOf(d.favs[i].date).getMonth()] + '</b>'
        + '<span>' + esc(snippet(d.favs[i].text, 90) || 'يوم فيفوريت') + '</span></div>';
    }
    html += '</div>';
  }
  if(f.parts.diary && d.best && d.best.length){
    html += '<div class="ghead"><span>أحلى ٩ صور</span><b>' + ar(d.best.length) + '</b></div><div class="d-grid">';
    for(var q=0;q<d.best.length;q++) html += '<div class="d-cell" data-photo="' + esc(d.best[q].id) + '"></div>';
    html += '</div>';
  }
  html += '<button type="button" class="ghost-btn" data-d-regen style="width:100%;margin-top:14px">اعمل الريكاب تاني</button>';
  html += '<div class="money-note">الريكاب بيتحفظ زي ما هو على الفلتر اللي عملته بيه.</div>';
  html += '</div>';
  $root.innerHTML = html;
  hydrate($root);
}

/* ---------------- weekly recap ---------------- */
function weekRangeLast(){
  var a = shiftDays(weekStart(todayK()), -7);
  return {from:a, to:shiftDays(a, 6)};
}
function allParts(){ return {tasks:true, money:true, gym:true, diary:true}; }
function hasDataIn(r){
  var any = false;
  Object.keys(D.entries).forEach(function(k){ if(k >= r.from && k <= r.to) any = true; });
  if(any) return true;
  try{
    var g = JSON.parse(localStorage.getItem('gym.v1') || 'null');
    if(g && Array.isArray(g.sessions)){
      g.sessions.forEach(function(x){ if(inRange(kOf(new Date(x.startedAt || Date.now())), r)) any = true; });
    }
  }catch(e){}
  try{
    var m = JSON.parse(localStorage.getItem('money.v1') || 'null');
    if(m && Array.isArray(m.expenses)){
      m.expenses.forEach(function(x){ if(inRange(String(x.date || ''), r)) any = true; });
    }
  }catch(e){}
  try{
    var data = (APP().data && APP().data()) || null;
    if(data && Array.isArray(data.log)){
      data.log.forEach(function(l){ if(inRange(String(l.date || ''), r)) any = true; });
    }
  }catch(e){}
  return any;
}
function ensureWeek(){
  var r = weekRangeLast();
  var parts = allParts();
  var key = recapKey(r, parts);
  if(!D.recaps[key]){
    if(!hasDataIn(r)) return null;
    D.recaps[key] = {at:Date.now(), data:computeRecap(r, parts)};
    save();
  }
  return {key:key, from:r.from, to:r.to};
}
function pendingWeek(){
  var w = ensureWeek();
  if(!w) return null;
  if(D.weekSeen === w.key) return null;
  return w;
}
function markWeekSeen(key){
  D.weekSeen = key || (ensureWeek() || {}).key || null;
  save();
}
function openWeek(key, from, to){
  if(!key){
    var w = ensureWeek();
    if(!w) return;
    key = w.key;
  }
  ui.recapKey = key;
  ui.view = 'recap';
  render();
}

/* ---------------- recap filter sheet ---------------- */
function openFilter(){
  var A = APP(); if(!A.openSheet) return;
  var f = filt();
  var periods = [['week','الأسبوع ده'],['lastweek','الأسبوع اللي فات'],['month','الشهر ده'],['lastmonth','الشهر اللي فات'],['range','من تاريخ لتاريخ']];
  var partsList = [['tasks','مهام'],['money','مصاريف'],['gym','جيم'],['diary','يوميات']];
  var html = '<div class="grab"></div><div class="shead"><h2>فلتر الريكاب</h2><button type="button" class="x-btn" data-close>إلغاء</button></div>'
    + '<div class="slabel" style="margin-top:0">الفترة</div><div class="chips" id="rfPeriod">';
  periods.forEach(function(x){ html += '<button type="button" class="chip' + (f.period === x[0] ? ' on' : '') + '" data-rp="' + x[0] + '">' + x[1] + '</button>'; });
  html += '</div>'
    + '<div class="fields" id="rfRange"' + (f.period === 'range' ? '' : ' hidden') + '>'
    +   '<label class="field set"><span>من</span><input type="date" id="rfFrom" value="' + (f.from || shiftDays(todayK(), -29)) + '"></label>'
    +   '<label class="field set"><span>لـ</span><input type="date" id="rfTo" value="' + (f.to || todayK()) + '"></label>'
    + '</div>'
    + '<div class="slabel">اللي يدخل في الريكاب</div><div class="chips" id="rfParts">';
  partsList.forEach(function(x){
    html += '<button type="button" class="chip' + (f.parts[x[0]] ? ' on' : '') + '" data-rpart="' + x[0] + '">' + x[1] + '</button>';
  });
  html += '</div><button type="button" class="primary" id="rfGo">اعمل الريكاب</button>';
  A.panel.innerHTML = html;
  var period = f.period, parts = {tasks:f.parts.tasks, money:f.parts.money, gym:f.parts.gym, diary:f.parts.diary};
  var $range = A.panel.querySelector('#rfRange');
  A.panel.querySelector('#rfPeriod').addEventListener('click', function(ev){
    var btn = ev.target.closest('[data-rp]'); if(!btn) return;
    period = btn.getAttribute('data-rp');
    var all = A.panel.querySelectorAll('[data-rp]');
    for(var i=0;i<all.length;i++) all[i].classList.toggle('on', all[i] === btn);
    $range.hidden = period !== 'range';
  });
  A.panel.querySelector('#rfParts').addEventListener('click', function(ev){
    var btn = ev.target.closest('[data-rpart]'); if(!btn) return;
    var k = btn.getAttribute('data-rpart');
    parts[k] = !parts[k];
    btn.classList.toggle('on', parts[k]);
  });
  A.panel.querySelector('#rfGo').addEventListener('click', function(){
    var on = ['tasks','money','gym','diary'].filter(function(k){ return parts[k]; });
    if(!on.length){ toast('اختار حاجة واحدة على الأقل'); return; }
    var from = A.panel.querySelector('#rfFrom') ? A.panel.querySelector('#rfFrom').value : '';
    var to = A.panel.querySelector('#rfTo') ? A.panel.querySelector('#rfTo').value : '';
    if(period === 'range' && (!from || !to)){ toast('اختار التاريخين'); return; }
    D.filter = normFilter({period:period, from:from, to:to, parts:parts});
    save();
    A.closeSheet();
    setTimeout(function(){ openRecap(true); }, 200);
  });
  A.openSheet();
}

/* ---------------- day sheet ---------------- */
var sheetState = null;
function openDay(k){
  var A = APP(); if(!A.openSheet) return;
  var e = entryOf(k) || {text:'', fav:false, photos:[]};
  var pending = (e.photos || []).map(function(p){ return p.id; });
  sheetState = {key:k, pending:pending, removed:[]};
  A.panel.innerHTML = '<div class="grab"></div>'
    + '<div class="shead"><h2>' + dayTitle(k) + '</h2><button type="button" class="x-btn" data-close>إلغاء</button></div>'
    + '<textarea class="inp area" id="dText" rows="6" placeholder="اكتب يومك… خروجة، شغل، حاجة جديدة عملتها">' + esc(e.text || '') + '</textarea>'
    + '<div class="slabel">صور اليوم</div>'
    + '<div class="d-photos" id="dThumbs"></div>'
    + '<div class="d-tools">'
    +   '<button type="button" class="ghost-btn" id="dAdd">+ صورة من الموبايل</button>'
    +   '<button type="button" class="d-fav' + (e.fav ? ' on' : '') + '" id="dFav">' + (e.fav ? '★ فيفوريت' : '☆ خليها فيفوريت') + '</button>'
    + '</div>'
    + '<input type="file" id="dFile" accept="image/*" multiple hidden>'
    + '<button type="button" class="primary" id="dSave">حفظ</button>'
    + (entryOf(k) ? '<button type="button" class="danger" id="dDel">امسح اليوم</button>' : '');
  var fav = !!e.fav;
  var $thumbs = A.panel.querySelector('#dThumbs');
  var $file = A.panel.querySelector('#dFile');

  function paint(){
    if(!pending.length){ $thumbs.innerHTML = '<div class="subempty" style="padding:4px 2px 10px">مفيش صور في اليوم ده</div>'; return; }
    var h = '';
    for(var i=0;i<pending.length;i++){
      h += '<div class="d-ph"><div class="d-cell" data-photo="' + esc(pending[i]) + '"></div>'
        + '<button type="button" class="d-x" data-d-del="' + esc(pending[i]) + '">×</button></div>';
    }
    $thumbs.innerHTML = h;
    hydrate($thumbs);
  }
  paint();

  A.panel.querySelector('#dAdd').addEventListener('click', function(){ $file.click(); });
  $file.addEventListener('change', function(){
    var files = Array.prototype.slice.call(this.files || []);
    this.value = '';
    if(!files.length) return;
    if(pending.length + files.length > 12){ toast('١٢ صورة كتير على يوم واحد'); }
    var seq = Promise.resolve();
    files.slice(0, Math.max(0, 12 - pending.length)).forEach(function(f){
      seq = seq.then(function(){
        return compress(f).then(function(out){
          var id = uid();
          return putPhoto({id:id, date:k, at:Date.now(), w:out.w, h:out.h, blob:out.blob}).then(function(){
            pending.push(id); paint();
          });
        });
      }).catch(function(){ toast('الصورة مش اتقدرت تتقرا'); });
    });
    seq.then(function(){ if(pending.length) toast('الصور جاهزة'); });
  });
  A.panel.querySelector('#dFav').addEventListener('click', function(){
    fav = !fav;
    this.classList.toggle('on', fav);
    this.textContent = fav ? '★ فيفوريت' : '☆ خليها فيفوريت';
  });
  $thumbs.addEventListener('click', function(ev){
    var b = ev.target.closest('[data-d-del]'); if(!b) return;
    var id = b.getAttribute('data-d-del');
    pending = pending.filter(function(x){ return x !== id; });
    sheetState.removed.push(id);
    paint();
  });
  A.panel.querySelector('#dSave').addEventListener('click', function(){
    var txt = (A.panel.querySelector('#dText').value || '').trim();
    var cur = entryOf(k);
    if(!txt && !pending.length && !fav){
      if(cur){ delete D.entries[k]; save(); }
      sheetState.removed.forEach(function(id){ dropUrl(id); delPhoto(id); });
      A.closeSheet(); render(); return;
    }
    D.entries[k] = {text:txt, fav:fav, photos:pending.map(function(id){ return {id:id}; }), updatedAt:Date.now()};
    save();
    sheetState.removed.forEach(function(id){ dropUrl(id); delPhoto(id); });
    A.closeSheet(); render(); toast('اتحفظ يوم ' + ar(dOf(k).getDate()));
  });
  var del = A.panel.querySelector('#dDel');
  if(del) del.addEventListener('click', function(){
    var e2 = entryOf(k);
    (e2 && e2.photos || []).forEach(function(p){ dropUrl(p.id); delPhoto(p.id); });
    delete D.entries[k]; save();
    A.closeSheet(); render(); toast('اتمسح اليوم');
  });
  A.openSheet();
}

/* ---------------- monthly recap ---------------- */
function computeRecap(range, partsIn){
  var f = filt(), r = range || rangeFor(f), parts = partsIn || f.parts;
  var days = Object.keys(D.entries).filter(function(k){ return inRange(k, r); }).sort().reverse();
  var photos = 0, favs = [], withPhoto = [];
  if(parts.diary){
    days.forEach(function(k){
      var e = D.entries[k];
      var ph = e.photos || [];
      photos += ph.length;
      if(e.fav) favs.push({date:k, text:e.text || ''});
      ph.forEach(function(x){ withPhoto.push({id:x.id, date:k, fav:e.fav}); });
    });
  } else {
    days = [];
  }
  withPhoto.sort(function(x,y){
    if(x.fav !== y.fav) return x.fav ? -1 : 1;
    return x.date < y.date ? 1 : x.date > y.date ? -1 : 0;
  });
  var best = withPhoto.slice(0, 9);

  var gymN = 0;
  if(parts.gym){
    try{
      var g = JSON.parse(localStorage.getItem('gym.v1') || 'null');
      if(g && Array.isArray(g.sessions)){
        g.sessions.forEach(function(x){ if(inRange(kOf(new Date(x.startedAt || Date.now())), r)) gymN++; });
      }
    }catch(e){}
  }

  var spent = 0, byCat = {};
  if(parts.money){
    try{
      var m = JSON.parse(localStorage.getItem('money.v1') || 'null');
      if(m && Array.isArray(m.expenses)){
        m.expenses.forEach(function(x){
          if(!inRange(String(x.date || ''), r)) return;
          var amt = +x.amount || 0;
          spent += amt;
          var c = x.cat || 'غير مصنف';
          byCat[c] = (byCat[c] || 0) + amt;
        });
      }
    }catch(e){}
  }
  var topCat = null;
  Object.keys(byCat).forEach(function(c){ if(!topCat || byCat[c] > topCat.amount) topCat = {cat:c, amount:byCat[c]}; });

  var tasksDone = 0, tasksOpen = 0;
  if(parts.tasks){
    try{
      var data = (APP().data && APP().data()) || null;
      if(data && Array.isArray(data.log)){
        data.log.forEach(function(l){ if(inRange(String(l.date || ''), r)) tasksDone++; });
      }
      if(data && Array.isArray(data.tasks)){
        data.tasks.forEach(function(t){
          if(t.habit) return;
          if(t.date >= r.from && t.date <= r.to) tasksOpen++;
        });
      }
    }catch(e){}
  }

  var line = [];
  if(parts.diary && days.length) line.push('كتبت ' + ar(days.length) + ' يوم');
  if(parts.diary && photos) line.push(ar(photos) + ' صورة');
  if(parts.gym && gymN) line.push(ar(gymN) + ' تمرين');
  if(parts.money && topCat) line.push('أكتر صرف على ' + topCat.cat);
  if(parts.tasks && tasksDone) line.push(ar(tasksDone) + ' مهمة خلصت');
  if(parts.diary && favs.length) line.push(ar(favs.length) + ' يوم فيفوريت');
  return {
    from:r.from, to:r.to, parts:parts, period:periodLabel(f, r),
    days: days.length, photos: photos, favs: favs.slice(0, 8), best: best,
    gym: gymN, spent: spent, topCat: topCat, tasksDone: tasksDone, tasksOpen: tasksOpen,
    line: line.join(' · ') || 'مفيش حاجة في الفترة دي'
  };
}
function openRecap(force){
  var f = filt(), r = rangeFor(f);
  var key = recapKey(r, f.parts);
  ui.recapKey = key;
  if(!D.recaps[key] || force){
    D.recaps[key] = {at:Date.now(), data:computeRecap()};
    save();
  }
  ui.view = 'recap';
  render();
}

/* ---------------- backup ---------------- */
function exportData(){
  return allPhotos().then(function(list){
    return {
      diary: {entries: D.entries, recaps: D.recaps},
      photos: list.map(function(p){
        return {id:p.id, date:p.date, at:p.at, w:p.w, h:p.h, data:''};
      })
    };
  });
}
function blobToDataURL(b){
  return new Promise(function(res, rej){
    var r = new FileReader();
    r.onload = function(){ res(String(r.result || '')); };
    r.onerror = function(){ rej(r.error); };
    r.readAsDataURL(b);
  });
}
/* full export with photo bytes */
function exportFull(){
  return allPhotos().then(function(list){
    var out = [];
    var seq = Promise.resolve();
    list.forEach(function(p){
      seq = seq.then(function(){
        return blobToDataURL(p.blob).then(function(d){
          out.push({id:p.id, date:p.date, at:p.at, w:p.w, h:p.h, data:d});
        }).catch(function(){});
      });
    });
    return seq.then(function(){
      return {diary:{entries:D.entries, recaps:D.recaps}, photos:out};
    });
  });
}
function importData(pack, merge){
  if(!pack) return Promise.resolve(false);
  var seq = Promise.resolve();
  if(pack.diary && pack.diary.entries){
    if(merge){
      Object.keys(pack.diary.entries).forEach(function(k){ if(!D.entries[k]) D.entries[k] = pack.diary.entries[k]; });
    } else {
      D.entries = pack.diary.entries;
    }
    if(pack.diary.recaps){
      if(merge){ Object.keys(pack.diary.recaps).forEach(function(k){ if(!D.recaps[k]) D.recaps[k] = pack.diary.recaps[k]; }); }
      else { D.recaps = pack.diary.recaps; }
    }
    save();
  }
  var list = Array.isArray(pack.photos) ? pack.photos : [];
  list.forEach(function(p){
    if(!p || !p.id || !p.data) return;
    seq = seq.then(function(){
      return new Promise(function(res){
        try{
          var bin = atob(String(p.data).split(',')[1] || '');
          var arr = new Uint8Array(bin.length);
          for(var i=0;i<bin.length;i++) arr[i] = bin.charCodeAt(i);
          var blob = new Blob([arr], {type:'image/jpeg'});
          putPhoto({id:p.id, date:p.date, at:p.at || Date.now(), w:p.w || 0, h:p.h || 0, blob:blob}).then(function(){ res(true); }).catch(function(){ res(false); });
        }catch(e){ res(false); }
      });
    });
  });
  return seq.then(function(){ render(); return true; });
}
function clearAll(){
  D = {entries:{}, recaps:{}, filter:null, weekSeen:null};
  save();
  Object.keys(urls).forEach(dropUrl);
  return clearPhotos().then(function(){ render(); });
}

/* ---------------- events ---------------- */
if($root){
  $root.addEventListener('click', function(e){
    var b;
    if((b = e.target.closest('[data-d="home"]'))){ document.dispatchEvent(new CustomEvent('diaryhome')); return; }
    if((b = e.target.closest('[data-d="back"]'))){ ui.view = 'home'; render(); return; }
    if((b = e.target.closest('[data-d-recap]'))){ openRecap(false); return; }
    if((b = e.target.closest('[data-d-regen]'))){ openRecap(true); return; }
    if((b = e.target.closest('[data-d-filter]'))){ openFilter(); return; }
    if((b = e.target.closest('[data-d-day]'))){ openDay(b.getAttribute('data-d-day')); return; }
  });
}
document.addEventListener('viewchange', function(e){
  var v = e.detail && e.detail.view;
  if(v === 'diary'){ ui.view = 'home'; ui.month = monthK(new Date()); render(); }
});

load();
if($root) render();
setTimeout(function(){ try{ if(window.APP && window.APP.banner) window.APP.banner(); }catch(e){} }, 80);

window.DIARY = {
  render: render,
  reload: function(){ load(); render(); },
  renderNow: function(){ if(document.getElementById('diaryRoot')) render(); },
  exportFull: exportFull,
  importData: importData,
  clearAll: clearAll,
  hasData: function(){ return Object.keys(D.entries).length > 0; },
  recap: function(force){ openRecap(!!force); },
  search: function(q){
    q = String(q||'').trim();
    if(!q) return [];
    var out = [];
    Object.keys(D.entries).forEach(function(k){
      var e = D.entries[k];
      if(String(e.text||'').indexOf(q) >= 0) out.push({date:k, text:e.text, photos:(e.photos||[]).length, fav:!!e.fav});
    });
    return out.sort(function(a,b){ return a.date < b.date ? 1 : -1; });
  },
  openDay: function(k){ openDay(k); },
  pendingWeek: pendingWeek,
  openWeek: function(key){ openWeek(key); },
  markWeekSeen: markWeekSeen,
  filter: function(){ return filt(); },
  count: function(){ return Object.keys(D.entries).length; }
};
})();
