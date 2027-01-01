(function(){
'use strict';
var toAsciiDigits = function(v){ return window.toAsciiDigits ? window.toAsciiDigits(v) : String(v); };

var KEY = 'gym.v1';
var $root = document.getElementById('gymRoot');
var G = null;
var ui = {view:'home', exId:null};
var restEndsAt = 0, restTimer = null, elapsedTimer = null;

var ARD = ['٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];
function ar(v){ return String(v).replace(/[0-9]/g, function(d){ return ARD[+d]; }); }
function p2(n){ return (n<10?'0':'')+n; }
function esc(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function uid(){ return 'g'+Date.now().toString(36)+Math.random().toString(36).slice(2,5); }
function kOf(d){ return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate()); }
var MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
var TICK = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 12.5l5 5L19.5 6.8"/></svg>';

function APP(){ return window.APP || {}; }
function toast(t){ if(APP().showToast) APP().showToast(t, '', null, 2600); }

/* ---------- data ---------- */
function makeDefaults(){
  var names = [
    ['بنش برس','صدر'],['بنش عالي','صدر'],['تفريغ دمبل','صدر'],
    ['كتف أمامي','كتف'],['رفرفة جانبية','كتف'],
    ['عقلة','ظهر'],['سحب أمامي','ظهر'],['سحب بار','ظهر'],['سحب أرضي','ظهر'],
    ['بايسبس بار','دراع'],['هامر','دراع'],['ترايسبس حبل','دراع'],
    ['سكوات','رجل'],['دفع أرجل','رجل'],['تمديد أرجل','رجل'],['ثني أرجل','رجل'],['سمانة','رجل'],
    ['بطن','كور']
  ];
  var ex = names.map(function(n, i){ return {id:'ex'+i, name:n[0], grp:n[1]}; });
  var byName = {};
  ex.forEach(function(e){ byName[e.name] = e.id; });
  function tpl(id, name, list){
    return {id:id, name:name, ex:list.map(function(n){ return byName[n]; }).filter(Boolean)};
  }
  return {
    exercises: ex,
    templates: [
      tpl('tp1','دفع',['بنش برس','بنش عالي','كتف أمامي','رفرفة جانبية','ترايسبس حبل']),
      tpl('tp2','سحب',['عقلة','سحب أمامي','سحب بار','بايسبس بار','هامر']),
      tpl('tp3','رجل',['سكوات','دفع أرجل','تمديد أرجل','ثني أرجل','سمانة'])
    ],
    sessions: [], body: [], active: null, rest: 90
  };
}
function load(){
  var raw = null;
  try{ raw = localStorage.getItem(KEY); }catch(e){}
  var d = makeDefaults();
  if(!raw){ G = d; save(); return; }
  try{
    var o = JSON.parse(raw);
    G = {
      exercises: Array.isArray(o.exercises) && o.exercises.length ? o.exercises : d.exercises,
      templates: Array.isArray(o.templates) && o.templates.length ? o.templates : d.templates,
      sessions: Array.isArray(o.sessions) ? o.sessions : [],
      body: Array.isArray(o.body) ? o.body : [],
      active: o.active || null,
      rest: o.rest || 90
    };
  }catch(e){ G = d; }
  save();
}
function save(){
  try{ localStorage.setItem(KEY, JSON.stringify(G)); }catch(e){}
}
function exById(id){
  for(var i=0;i<G.exercises.length;i++){ if(G.exercises[i].id === id) return G.exercises[i]; }
  return null;
}
function exName(id){ var e = exById(id); return e ? e.name : 'تمرين'; }

/* ---------- charts ---------- */
function chart(values){
  if(!values || !values.length) return '';
  var w = 300, h = 92, pad = 8;
  var max = Math.max.apply(null, values), min = Math.min.apply(null, values);
  if(max === min){ max = min + 1; min = Math.max(0, min - 1); }
  var pts = values.map(function(v, i){
    var x = values.length === 1 ? w/2 : pad + i*(w - 2*pad)/(values.length - 1);
    var y = h - pad - (v - min)/(max - min)*(h - 2*pad);
    return [x, y];
  });
  var d = pts.map(function(p, i){ return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
  var dots = pts.map(function(p){ return '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3.2" fill="#7c5cff"/>'; }).join('');
  return '<svg viewBox="0 0 ' + w + ' ' + h + '"><path d="' + d + '" fill="none" stroke="#7c5cff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' + dots + '</svg>';
}

/* ---------- home ---------- */
function setsCount(s){
  var n = 0;
  (s.entries || []).forEach(function(e){ n += (e.sets || []).length; });
  return n;
}
function weekSessions(){
  var now = new Date(), start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6).getTime();
  return G.sessions.filter(function(s){ return (s.startedAt || 0) >= start; }).length;
}
function lastBody(){
  if(!G.body.length) return null;
  return G.body.slice().sort(function(a,b){ return b.at - a.at; })[0];
}
function homeHTML(){
  var html = '<div class="gym-head"><h1>الجيم</h1><span class="sub">' + ar(weekSessions()) + ' تمرين آخر ٧ أيام</span>'
    + '<button class="icon-btn back" data-g="home" aria-label="رجوع"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.4 5.6 15.8 12l-6.4 6.4"/></svg></button></div><div class="gym-body">';

  if(G.active){
    html += '<div class="gcard"><h3>في تمرين شغال</h3><p>' + esc(G.active.name) + ' · بدأت ' + ar(new Date(G.active.startedAt).getHours()) + ':' + ar(p2(new Date(G.active.startedAt).getMinutes())) + '</p>'
      + '<button class="bigbtn" data-g="resume">كمّل التمرين</button></div>';
  } else {
    html += '<div class="gcard"><h3>ابدأ تمرين</h3><p>اختار قالب أو ابدأ من الأول.</p>'
      + '<div class="tpl-row2">';
    for(var i=0;i<G.templates.length;i++){
      html += '<button class="tchip" data-tpl="' + G.templates[i].id + '">' + esc(G.templates[i].name) + '</button>';
    }
    html += '</div><button class="bigbtn" data-g="empty">ابدأ فاضي</button></div>';
  }

  html += '<div class="gcard"><h3>آخر التمارين</h3>';
  if(!G.sessions.length){
    html += '<p>لسه مفيش تمارين متسجلة. أول تمرين هيتسجل هنا.</p>';
  } else {
    var list = G.sessions.slice().sort(function(a,b){ return (b.startedAt||0) - (a.startedAt||0); }).slice(0,5);
    for(var j=0;j<list.length;j++){
      var s = list[j], d = new Date(s.startedAt || Date.now());
      var mins = Math.max(1, Math.round(((s.endedAt || s.startedAt) - s.startedAt)/60000));
      html += '<div class="sess"><div><div class="s1">' + esc(s.name) + '</div>'
        + '<div class="s2">' + ar(d.getDate()) + ' ' + MONTHS[d.getMonth()] + ' · ' + ar(setsCount(s)) + ' سِت</div></div>'
        + '<div class="s3">' + ar(mins) + ' د</div></div>';
    }
  }
  html += '</div>';

  var b = lastBody();
  html += '<div class="gcard"><h3>الوزن</h3>'
    + '<p>' + (b ? 'آخر تسجيل: ' + ar(b.w) + ' كجم · ' + ar(new Date(b.at).getDate()) + ' ' + MONTHS[new Date(b.at).getMonth()] : 'لسه مسجلتش وزنك') + '</p>'
    + '<div class="tpl-row2"><button class="tchip" data-g="body">الوزن والقياسات</button>'
    + '<button class="tchip" data-g="exercises">كل التمارين</button></div></div>';

  html += '</div>';
  return html;
}

/* ---------- session ---------- */
function ensureSet(e){
  if(!e.sets.length) e.sets.push({w:'', r:'', done:false});
  return e;
}
function lastPerf(exId){
  var found = null;
  G.sessions.forEach(function(s){
    (s.entries || []).forEach(function(e){
      if(e.exId !== exId) return;
      var at = s.startedAt || 0;
      if(found && at <= found.at) return;
      var pick = null;
      for(var i=e.sets.length-1;i>=0;i--){ if(e.sets[i].w || e.sets[i].r){ pick = e.sets[i]; break; } }
      if(!pick) return;
      found = {at:at, w:pick.w, r:pick.r};
    });
  });
  return found;
}
function lastLine(exId){
  var p = lastPerf(exId);
  if(!p) return '<div class="ex-last">أول مرة</div>';
  var w = String(p.w || '').trim(), r = String(p.r || '').trim();
  if(!w && !r) return '<div class="ex-last">أول مرة</div>';
  var txt = w ? (ar(w) + ' كجم') : '';
  if(r) txt += (txt ? ' × ' : '') + ar(r) + ' عدة';
  return '<div class="ex-last">آخر مرة ' + txt + '</div>';
}
function sessionHTML(){
  var a = G.active;
  var total = 0, done = 0;
  a.entries.forEach(function(e){ total += e.sets.length; e.sets.forEach(function(s){ if(s.done) done++; }); });
  var html = '<div class="gym-head"><h1>' + esc(a.name) + '</h1>'
    + '<span class="elapsed" id="elapsed">٠٠:٠٠</span>'
    + '<button class="ghost" data-g="finish">خلص</button></div>'
    + '<div class="gym-body">'
    + '<div class="gcard"><h3 id="sessCount">' + ar(done) + ' من ' + ar(total) + ' سِت</h3><p id="sessVol">' + volumeText() + '</p></div>';

  if(!a.entries.length){
    html += '<div class="gcard"><p>مفيش تمارين في التمرين ده. ضيف أول تمرين.</p></div>';
  }
  for(var i=0;i<a.entries.length;i++){
    var e = a.entries[i];
    ensureSet(e);
    html += '<div class="ex" data-ex="' + e.exId + '"><div class="ex-top">'
      + '<div class="ex-n">' + esc(exName(e.exId)) + '</div>'
      + '<button class="ex-h" data-hist="' + e.exId + '">السجل</button></div>'
      + lastLine(e.exId)
      + '<div class="sets">';
    for(var k=0;k<e.sets.length;k++){
      var s = e.sets[k];
      html += '<div class="set' + (s.done ? ' on' : '') + '" data-si="' + k + '">'
        + '<span class="sn">' + ar(k+1) + '</span>'
        + '<input class="num" inputmode="decimal" type="text" placeholder="كجم" value="' + (s.w === '' ? '' : esc(s.w)) + '" data-f="w">'
        + '<input class="num" inputmode="numeric" type="text" placeholder="عدة" value="' + (s.r === '' ? '' : esc(s.r)) + '" data-f="r">'
        + '<button class="okb" data-ok="' + k + '">' + TICK + '</button></div>';
    }
    html += '</div><button class="addset" data-addset="' + e.exId + '">+ سِت</button></div>';
  }
  html += '<button class="bigbtn ghostb" data-g="addex">+ ضيف تمرين</button>';
  html += '<div id="restBox"></div>';
  html += '</div>';
  return html;
}
function syncInputs(){
  if(!G.active) return;
  var exs = $root.querySelectorAll('.ex');
  for(var i=0;i<exs.length;i++){
    var exId = exs[i].getAttribute('data-ex');
    var entry = null;
    for(var j=0;j<G.active.entries.length;j++){ if(G.active.entries[j].exId === exId) entry = G.active.entries[j]; }
    if(!entry) continue;
    var rows = exs[i].querySelectorAll('.set');
    for(var k=0;k<rows.length;k++){
      var w = rows[k].querySelector('[data-f="w"]'), r = rows[k].querySelector('[data-f="r"]');
      if(entry.sets[k]){
        entry.sets[k].w = w ? w.value.trim() : '';
        entry.sets[k].r = r ? r.value.trim() : '';
      }
    }
  }
  save();
}
function startSession(tplId){
  var name = 'تمرين', entries = [];
  if(tplId){
    var tp = null;
    for(var i=0;i<G.templates.length;i++){ if(G.templates[i].id === tplId) tp = G.templates[i]; }
    if(tp){
      name = tp.name;
      entries = tp.ex.map(function(id){ return {exId:id, sets:[{w:'', r:'', done:false}]}; });
    }
  }
  G.active = {name:name, startedAt:Date.now(), entries:entries};
  ui.prev = null;
  ui.view = 'session';
  save(); render(); startElapsed();
}
function finishSession(){
  syncInputs();
  var a = G.active;
  var entries = [];
  a.entries.forEach(function(e){
    var sets = e.sets.filter(function(s){ return s.done || s.w || s.r; });
    if(sets.length) entries.push({exId:e.exId, sets:sets});
  });
  if(entries.length){
    G.sessions.push({id:uid(), name:a.name, startedAt:a.startedAt, endedAt:Date.now(), entries:entries});
  }
  G.active = null;
  ui.view = 'home';
  save(); stopRest(); stopElapsed(); render();
  toast(entries.length ? ('اتسجل التمرين · ' + ar(Math.round(sessionVolume(G.sessions[G.sessions.length-1]))) + ' كجم') : 'التمرين اتلغى');
}

/* ---------- rest + elapsed ---------- */
function startRest(sec){
  restEndsAt = Date.now() + sec*1000;
  stopRest();
  restTimer = setInterval(updateRest, 500);
  updateRest();
}
function stopRest(){
  if(restTimer){ clearInterval(restTimer); restTimer = null; }
  var box = document.getElementById('restBox');
  if(box) box.innerHTML = '';
}
function updateRest(){
  var box = document.getElementById('restBox');
  if(!box) return;
  var rem = Math.max(0, Math.ceil((restEndsAt - Date.now())/1000));
  if(rem <= 0){
    box.innerHTML = '';
    if(restTimer){ clearInterval(restTimer); restTimer = null; }
    if(navigator.vibrate){ try{ navigator.vibrate([110,70,110]); }catch(e){} }
    return;
  }
  box.innerHTML = '<div class="rest"><div><div class="rt">' + ar(p2(Math.floor(rem/60)) + ':' + p2(rem%60)) + '</div>'
    + '<div class="rl">راحة بين السِتات</div></div>'
    + '<div class="btns"><button data-rest="30">+٣٠</button><button data-rest="skip">تخطي</button></div></div>';
}
function startElapsed(){
  stopElapsed();
  elapsedTimer = setInterval(function(){
    var el = document.getElementById('elapsed');
    if(!el || !G.active){ return; }
    var s = Math.max(0, Math.floor((Date.now() - G.active.startedAt)/1000));
    el.textContent = ar(p2(Math.floor(s/60)) + ':' + p2(s%60));
  }, 1000);
}
function stopElapsed(){ if(elapsedTimer){ clearInterval(elapsedTimer); elapsedTimer = null; } }

/* ---------- exercise history ---------- */
function exHistory(exId){
  var rows = [];
  G.sessions.forEach(function(s){
    (s.entries || []).forEach(function(e){
      if(e.exId !== exId) return;
      var best = 0, bestSet = null, tot = 0;
      e.sets.forEach(function(st){
        var w = parseFloat(String(toAsciiDigits(st.w)).replace(',', '.')) || 0;
        var r = parseFloat(toAsciiDigits(st.r)) || 0;
        tot += w*r;
        if(w > best){ best = w; bestSet = st; }
      });
      rows.push({at:s.startedAt || 0, sets:e.sets, best:best, vol:tot});
    });
  });
  rows.sort(function(a,b){ return a.at - b.at; });
  return rows;
}
function setNums(st){
  var w = parseFloat(String(toAsciiDigits(st.w)).replace(',', '.')) || 0;
  var r = parseFloat(toAsciiDigits(st.r)) || 0;
  return {w:w, r:r};
}
function e1rm(st){
  var n = setNums(st);
  if(!n.w || !n.r) return 0;
  return Math.round(n.w * (1 + n.r/30) * 10) / 10;
}
function entryVolume(e){
  var v = 0;
  (e.sets || []).forEach(function(st){ var n = setNums(st); v += n.w * n.r; });
  return v;
}
function sessionVolume(s){
  var v = 0;
  (s.entries || []).forEach(function(e){ v += entryVolume(e); });
  return v;
}
function volumeText(){
  return 'كل سِت خلصتها بتحسب راحة ' + ar(Math.round(G.rest/60*10)/10) + ' دقيقة · حجم التمرين ' + ar(Math.round(activeVolume())) + ' كجم';
}
function activeVolume(){
  if(!G.active) return 0;
  var v = 0;
  (G.active.entries || []).forEach(function(e){ v += entryVolume(e); });
  return v;
}
function exercisePRs(exId){
  var bestW = 0, bestE = 0, vol = 0;
  G.sessions.forEach(function(s){
    (s.entries || []).forEach(function(e){
      if(e.exId !== exId) return;
      (e.sets || []).forEach(function(st){
        var n = setNums(st);
        if(n.w > bestW) bestW = n.w;
        var est = e1rm(st);
        if(est > bestE) bestE = est;
      });
      vol = Math.max(vol, entryVolume(e));
    });
  });
  return {bestW:bestW, bestE:bestE, bestVol:vol};
}
function exHTML(){
  var id = ui.exId, name = exName(id);
  var rows = exHistory(id);
  var html = '<div class="gym-head"><h1>' + esc(name) + '</h1><button class="icon-btn back" data-g="back" aria-label="رجوع"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.4 5.6 15.8 12l-6.4 6.4"/></svg></button></div><div class="gym-body">';
  if(!rows.length){
    html += '<div class="gcard"><h3>لسه مسجلتش ' + esc(name) + '</h3><p>أول ما تعمله في تمرين هيظهر هنا مع تطور الوزن.</p></div>';
  } else {
    var bests = rows.map(function(r){ return r.best; });
    var top = Math.max.apply(null, bests);
    var prs = exercisePRs(id);
    html += '<div class="gcard"><h3>أعلى وزن: ' + ar(top) + ' كجم</h3>'
      + '<div class="chart">' + chart(bests) + '</div>'
      + '<div class="cl"><span>' + ar(rows.length) + ' مرة</span><span>آخر ' + ar(rows.length) + ' تمرين</span></div></div>';
    html += '<div class="gcard"><h3>أرقامك في ' + esc(name) + '</h3>'
      + '<div class="hist-row"><b>أعلى وزن</b><span>' + ar(prs.bestW) + ' كجم</span></div>'
      + '<div class="hist-row"><b>أقصى وزن تقديري (١ عدة)</b><span>' + ar(prs.bestE) + ' كجم</span></div>'
      + '<div class="hist-row"><b>أكبر حجم في تمرين</b><span>' + ar(Math.round(prs.bestVol)) + ' كجم</span></div>'
      + '</div>';
    html += '<div class="gcard"><h3>التفاصيل</h3>';
    for(var i=rows.length-1;i>=0;i--){
      var r = rows[i], d = new Date(r.at);
      var txt = r.sets.map(function(st){ return ar(st.w || '٠') + '×' + ar(st.r || '٠'); }).join(' · ');
      html += '<div class="hist-row"><b>' + txt + '</b><span>' + ar(Math.round(r.vol)) + ' كجم · ' + ar(d.getDate()) + ' ' + MONTHS[d.getMonth()] + '</span></div>';
    }
    html += '</div>';
  }
  html += '</div>';
  return html;
}

/* ---------- body ---------- */
function bodyHTML(){
  var list = G.body.slice().sort(function(a,b){ return b.at - a.at; });
  var html = '<div class="gym-head"><h1>الوزن</h1>'
    + '<button class="icon-btn" data-g="bodyadd" aria-label="سجّل"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></button>'
    + '<button class="icon-btn back" data-g="back" aria-label="رجوع"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.4 5.6 15.8 12l-6.4 6.4"/></svg></button></div><div class="gym-body">';
  if(!list.length){
    html += '<div class="gcard"><h3>لسه مفيش قياسات</h3><p>سجّل وزنك كل فترة وشوف التغيير في رسمة واحدة.</p></div>';
  } else {
    var ws = list.slice().sort(function(a,b){ return a.at - b.at; }).map(function(x){ return +x.w; });
    html += '<div class="gcard"><h3>الوزن الحالي: ' + ar(list[0].w) + ' كجم</h3>'
      + '<div class="chart">' + chart(ws) + '</div>'
      + '<div class="cl"><span>' + ar(ws.length) + ' تسجيل</span><span>' + (ws.length>1 ? (ws[ws.length-1] >= ws[0] ? '+' : '') + ar(Math.round((ws[ws.length-1]-ws[0])*10)/10) + ' كجم' : '') + '</span></div></div>';
    html += '<div class="gcard"><h3>القياسات</h3>';
    for(var i=0;i<list.length;i++){
      var b = list[i], d = new Date(b.at);
      var extra = [];
      if(b.waist) extra.push('وسط ' + ar(b.waist));
      if(b.chest) extra.push('صدر ' + ar(b.chest));
      if(b.arm) extra.push('دراع ' + ar(b.arm));
      html += '<div class="hist-row"><b>' + ar(b.w) + ' كجم' + (extra.length ? ' · ' + extra.join(' · ') : '') + '</b>'
        + '<span>' + ar(d.getDate()) + ' ' + MONTHS[d.getMonth()] + '</span></div>';
    }
    html += '</div>';
  }
  html += '</div>';
  return html;
}

/* ---------- sheets ---------- */
function openExPicker(){
  var A = APP();
  if(!A.openSheet) return;
  var html = '<div class="grab"></div><div class="shead"><h2>ضيف تمرين</h2><button type="button" class="x-btn" data-close>إغلاق</button></div>'
    + '<div class="search" style="margin-top:0"><input id="exSearch" type="search" placeholder="دوّر على تمرين" autocomplete="off"></div>'
    + '<div class="acts" id="exList" style="margin-top:10px"></div>';
  A.panel.innerHTML = html;
  var listEl = A.panel.querySelector('#exList');
  function draw(q){
    var out = '';
    G.exercises.forEach(function(e){
      if(q && e.name.indexOf(q) < 0) return;
      out += '<button type="button" data-pick="' + e.id + '">' + esc(e.name) + '<span>' + e.grp + '</span></button>';
    });
    listEl.innerHTML = out || '<div class="subempty" style="padding:14px 2px">مفيش تمرين بالاسم ده</div>';
  }
  draw('');
  A.panel.querySelector('#exSearch').addEventListener('input', function(){ draw(this.value.trim()); });
  listEl.addEventListener('click', function(e){
    var b = e.target.closest('[data-pick]'); if(!b) return;
    var id = b.getAttribute('data-pick');
    if(!G.active){ A.closeSheet(); ui.exId = id; ui.view = 'ex'; render(); return; }
    syncInputs();
    var exists = false;
    G.active.entries.forEach(function(x){ if(x.exId === id) exists = true; });
    if(!exists) G.active.entries.push({exId:id, sets:[{w:'', r:'', done:false}]});
    save(); A.closeSheet(); render();
  });
  A.openSheet();
}
function openBodySheet(){
  var A = APP();
  if(!A.openSheet) return;
  A.panel.innerHTML = '<div class="grab"></div><div class="shead"><h2>تسجيل الوزن</h2><button type="button" class="x-btn" data-close>إلغاء</button></div>'
    + '<div class="fields"><label class="field set"><span>الوزن (كجم)</span><input type="text" inputmode="decimal" id="bW"></label></div>'
    + '<div class="fields">'
    + '<label class="field"><span>الوسط</span><input type="text" inputmode="decimal" id="bWaist"></label>'
    + '<label class="field"><span>الصدر</span><input type="text" inputmode="decimal" id="bChest"></label>'
    + '<label class="field"><span>الدراع</span><input type="text" inputmode="decimal" id="bArm"></label>'
    + '</div>'
    + '<button type="button" class="primary" id="bSave">حفظ</button>';
  A.panel.querySelector('#bSave').addEventListener('click', function(){
    var w = parseFloat(toAsciiDigits(A.panel.querySelector('#bW').value).replace(',', '.'));
    if(!w){ A.panel.querySelector('#bW').classList.add('shake'); return; }
    G.body.push({
      id:uid(), at:Date.now(), w:w,
      waist:parseFloat(toAsciiDigits(A.panel.querySelector('#bWaist').value).replace(',', '.')) || null,
      chest:parseFloat(toAsciiDigits(A.panel.querySelector('#bChest').value).replace(',', '.')) || null,
      arm:parseFloat(A.panel.querySelector('#bArm').value.replace(',', '.')) || null
    });
    save(); A.closeSheet(); ui.view = 'body'; render();
  });
  A.openSheet();
  setTimeout(function(){ var el = A.panel.querySelector('#bW'); if(el) el.focus(); }, 100);
}

/* ---------- render + events ---------- */
function render(){
  if(!G) return;
  if(ui.view === 'session' && !G.active) ui.view = 'home';
  var html = '';
  if(ui.view === 'session') html = sessionHTML();
  else if(ui.view === 'ex') html = exHTML();
  else if(ui.view === 'body') html = bodyHTML();
  else html = homeHTML();
  $root.innerHTML = html;
  if(ui.view === 'session') startElapsed(); else stopElapsed();
}

$root.addEventListener('click', function(e){
  var b;
  if((b = e.target.closest('[data-tpl]'))){ startSession(b.getAttribute('data-tpl')); return; }
  if((b = e.target.closest('[data-g]'))){
    var g = b.getAttribute('data-g');
    if(g === 'empty'){ startSession(null); return; }
    if(g === 'resume'){ ui.view = 'session'; render(); return; }
    if(g === 'finish'){ finishSession(); return; }
    if(g === 'back'){ ui.view = ui.prev || 'home'; ui.prev = null; render(); return; }
    if(g === 'home'){ document.dispatchEvent(new CustomEvent('gymhome')); return; }
    if(g === 'body'){ ui.prev = ui.view; ui.view = 'body'; render(); return; }
    if(g === 'bodyadd'){ openBodySheet(); return; }
    if(g === 'addex'){ openExPicker(); return; }
    if(g === 'exercises'){ openExPicker(); return; }
  }
  if((b = e.target.closest('[data-hist]'))){
    syncInputs();
    ui.prev = ui.view;
    ui.exId = b.getAttribute('data-hist');
    ui.view = 'ex'; render(); return;
  }
  if((b = e.target.closest('[data-addset]'))){
    syncInputs();
    var exId = b.getAttribute('data-addset');
    G.active.entries.forEach(function(x){
      if(x.exId === exId){
        var last = x.sets[x.sets.length-1];
        x.sets.push({w:last ? last.w : '', r:last ? last.r : '', done:false});
      }
    });
    save(); render(); return;
  }
  if((b = e.target.closest('[data-ok]'))){
    var row = b.closest('.set');
    var wrap = b.closest('.ex');
    var eid = wrap.getAttribute('data-ex');
    var si = +b.getAttribute('data-ok');
    syncInputs();
    G.active.entries.forEach(function(x){
      if(x.exId !== eid) return;
      var st = x.sets[si];
      if(!st) return;
      st.done = !st.done;
      row.classList.toggle('on', st.done);
      if(st.done){
        if(navigator.vibrate){ try{ navigator.vibrate(8); }catch(e2){} }
        startRest(G.rest);
      }
    });
    save();
    var vEl = document.getElementById('sessVol');
    if(vEl) vEl.textContent = volumeText();
    var cEl = document.getElementById('sessCount');
    if(cEl){
      var tot = 0, dn = 0;
      G.active.entries.forEach(function(x){ tot += x.sets.length; x.sets.forEach(function(st){ if(st.done) dn++; }); });
      cEl.textContent = ar(dn) + ' من ' + ar(tot) + ' سِت';
    }
    return;
  }
  if((b = e.target.closest('[data-rest]'))){
    if(b.getAttribute('data-rest') === 'skip'){ stopRest(); return; }
    restEndsAt += 30000; updateRest(); return;
  }
});

$root.addEventListener('change', function(e){
  if(e.target.classList && e.target.classList.contains('num')) syncInputs();
});

document.addEventListener('viewchange', function(e){
  var v = e.detail && e.detail.view;
  if(v === 'gym'){ if(!G) load(); render(); }
  else { stopRest(); stopElapsed(); }
});

window.GYM = {
  search: function(q){
    if(!G) load();
    q = String(q||'').trim();
    if(!q) return [];
    var out = [];
    G.sessions.forEach(function(s){
      var names = (s.entries||[]).map(function(e){ return exName(e.exId); });
      var hay = String(s.name||'') + ' ' + names.join(' ');
      if(hay.indexOf(q) >= 0) out.push({id:s.id, name:s.name || 'تمرين', at:s.startedAt, sets:setsCount(s), ex:names.slice(0,4)});
    });
    return out.sort(function(a,b){ return (b.at||0)-(a.at||0); });
  },
  reload: function(){ load(); if(ui.view === 'session' && !G.active) ui.view = 'home'; render(); },
  renderNow: function(){ if(document.getElementById('gymRoot')) render(); },
  top: function(){ var b = document.querySelector('#gymRoot .gym-body'); if(b) b.scrollTop = 0; },
  summary: function(){
    if(!G) load();
    var today = kOf(new Date());
    var list = G.sessions.slice().sort(function(a,b){ return (b.startedAt||0) - (a.startedAt||0); });
    var last = list[0] || null;
    var todayName = null, when = '';
    if(last){
      if(kOf(new Date(last.startedAt)) === today) todayName = last.name;
      var d = new Date(last.startedAt), now = new Date();
      var diff = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) -
                             new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
      when = diff === 0 ? 'النهارده' : diff === 1 ? 'امبارح' : (ar(d.getDate()) + ' ' + MONTHS[d.getMonth()]);
    }
    return {active:!!G.active, today:todayName, lastName:last ? last.name : '', lastWhen:when, week:weekSessions()};
  }
};

load();
render();
if(window.APP && window.APP.refresh) window.APP.refresh();
})();
