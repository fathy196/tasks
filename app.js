(function(){
'use strict';

/* الأرقام العربية والفارسية بتتحوّل ASCII في كل حاجة: الإدخال، التخزين، والعرض */
var AR_DIGMAP = {'٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9','۰':'0','۱':'1','۲':'2','۳':'3','۴':'4','۵':'5','۶':'6','۷':'7','۸':'8','۹':'9'};
function toAsciiDigits(s){ return String(s == null ? '' : s).replace(/[٠-٩۰-۹]/g, function(d){ return AR_DIGMAP[d] || d; }); }
window.toAsciiDigits = toAsciiDigits;
window.numOf = function(v){ var n = parseFloat(toAsciiDigits(v).replace(/[٬,\s]/g,'').replace(/[٫.]/g,'.')); return isFinite(n) ? n : null; };
/* مرة واحدة: أي رقم متخزن بأرقام عربي في بياناته يتحول إنجليزي */
(function normalizeStoresOnce(){
  var keys = ['tasks.v2','money.v1','gym.v1','diary.v1'];
  for(var i=0;i<keys.length;i++){
    try{
      var raw = localStorage.getItem(keys[i]);
      if(!raw) continue;
      var fixed = toAsciiDigits(raw);
      if(fixed !== raw) localStorage.setItem(keys[i], fixed);
    }catch(e){}
  }
})();
/* وأي كتابة جديدة: الخانة نفسها بتتحول ASCII وهي بتتكتب */
document.addEventListener('input', function(e){
  var el = e.target;
  if(!el || typeof el.value !== 'string' || !el.value) return;
  var v = el.value, f = toAsciiDigits(v);
  if(f === v) return;
  var pos = el.selectionStart;
  el.value = f;
  try{ if(typeof pos === 'number') el.setSelectionRange(pos, pos); }catch(err){}
}, true);

/* ================= tokens ================= */
var CATS = {
  work:{name:'شغل',color:'#7c5cff',tint:'#f0eaff'},
  personal:{name:'شخصي',color:'#ff5d8f',tint:'#ffe9f0'},
  learn:{name:'تعلّم',color:'#12b886',tint:'#e6f8f2'},
  health:{name:'صحة',color:'#f0a30a',tint:'#fff6e3'}
};
var CAT_ORDER = ['work','personal','learn','health'];
var WD = ['السبت','الأحد','الاتنين','الثلاث','الأربع','الخميس','الجمعة'];
var DAY1 = ['س','ح','ن','ث','ر','خ','ج'];
var WDS = ['الأحد','الاتنين','الثلاث','الأربع','الخميس','الجمعة','السبت'];
var MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
var ARD = ['٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];

/* ================= dates ================= */
function ar(v){ return String(v).replace(/[0-9]/g, function(d){ return ARD[+d]; }); }
function p2(n){ return (n<10?'0':'')+n; }
function kOf(d){ return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate()); }
function dOf(k){ var p=String(k).split('-'); return new Date(+p[0], +p[1]-1, +p[2]); }
function addD(d,n){ return new Date(d.getFullYear(), d.getMonth(), d.getDate()+n); }
function midnight(d){ return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
function wdIndex(d){ return (d.getDay()+1)%7; }
function weekStart(d){ return addD(midnight(d), -wdIndex(d)); }
function daysInMonth(y,m){ return new Date(y,m+1,0).getDate(); }
function todayK(){ return kOf(midnight(new Date())); }
function arTime(hhmm){
  var p = String(hhmm).split(':'), h = +p[0], m = +p[1];
  var ap = h < 12 ? 'ص' : 'م';
  var h12 = h % 12 === 0 ? 12 : h % 12;
  return ar(h12)+':'+ar(p2(m))+' '+ap;
}
function arClock(ms){
  var total = Math.max(0, Math.round(ms/1000));
  var m = Math.floor(total/60), s = total%60;
  return ar(p2(m))+':'+ar(p2(s));
}
function esc(s){
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function uid(){ return 't'+Date.now().toString(36)+Math.random().toString(36).slice(2,6); }

/* ================= quick add (Arabic text → date/time) ================= */
var AR_DIG = {'٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9','۰':'0','۱':'1','۲':'2','۳':'3','۴':'4','۵':'5','۶':'6','۷':'7','۸':'8','۹':'9'};

var QW = [
  {re:/\bبعد\s+بكرة\b/, off:2},
  {re:/\bبكرة\b/, off:1},
  {re:/\b(النهاردة|النهارده|اليوم)\b/, off:0}
];
var QWD = [['السبت',0],['الاحد',1],['الأحد',1],['الاتنين',2],['الاثنين',2],['الثلاثاء',3],['الثلاث',3],['الاربعاء',4],['الأربعاء',4],['الاربع',4],['الأربع',4],['الخميس',5],['الجمعة',6],['الجمعه',6]];
function periodHour(h, per){
  if(!per) return h;
  if(/الصبح|صباح/.test(per)) return h === 12 ? 0 : h;
  if(/الفجر/.test(per)) return h === 12 ? 0 : h;
  if(/الظهر|الضهر/.test(per)) return h === 12 ? 12 : (h < 12 ? h + 12 : h);
  if(/العصر|المغرب|بالليل|الليل|المسا|المساء/.test(per)) return h === 12 ? 12 : (h < 12 ? h + 12 : h);
  return h;
}
function parseQuick(raw){
  var toks = toAsciiDigits(String(raw||'')).replace(/[،,]/g,' ').replace(/\s+/g,' ').trim().split(' ');
  var date=null, time=null, hit=false, keep=[];
  var DAY={ 'النهاردة':0,'النهارده':0,'اليوم':0,'بكرة':1,'بكره':1 };
  var WDNAME={ 'السبت':0,'الاحد':1,'الأحد':1,'الاتنين':2,'الاثنين':2,'الثلاثاء':3,'الثلاث':3,'الاربعاء':4,'الأربعاء':4,'الاربع':4,'الأربع':4,'الخميس':5,'الجمعة':6,'الجمعه':6 };
  var PER=/^(الصبح|صباحا|صباحاً|الفجر|الظهر|الضهر|العصر|المغرب|بالليل|الليل|المسا|المساء)$/;
  for(var i=0;i<toks.length;i++){
    var tk = toks[i];
    if(!tk) continue;
    if(tk === 'بعد' && toks[i+1] === 'بكرة'){ date = kOf(addD(midnight(new Date()),2)); hit = true; i++; continue; }
    if(DAY.hasOwnProperty(tk)){ date = kOf(addD(midnight(new Date()), DAY[tk])); hit = true; continue; }
    if(WDNAME.hasOwnProperty(tk)){
      var today = midnight(new Date());
      var diff = (WDNAME[tk] - wdIndex(today) + 7) % 7;
      date = kOf(addD(today, diff)); hit = true; continue;
    }
    var mt = tk.match(/^(\d{1,2})(?::(\d{2}))?$/);
    var hasSaa = (i > 0 && toks[i-1] === 'الساعة');
    if(mt){
      var nxt = toks[i+1] || '';
      var per = PER.test(nxt) ? nxt : null;
      if(mt[2] || per || hasSaa){
        var h = +mt[1], mi = mt[2] ? +mt[2] : 0;
        if(h <= 23 && mi <= 59){
          time = p2(periodHour(h, per)) + ':' + p2(mi);
          hit = true;
          if(per) i++;
          if(hasSaa && keep.length && keep[keep.length-1] === 'الساعة') keep.pop();
          continue;
        }
      }
    }
    keep.push(tk);
  }
  return {title:keep.join(' ').trim(), date:date, time:time, hit:hit};
}

/* ================= state ================= */
var KEY = 'tasks.v2', OLDKEY = 'tasks.v1';
var S = {tasks:[], log:[], projects:[], templates:[], focusLog:[], settings:{lastCat:'work', lastSummary:null, reviewDone:null, weekGoal:{type:'tasks', value:10}, dur:25}, timer:null};
var sel = midnight(new Date());
var doneSet = {};
var view = 'tasks';
var archFilter = 'all', archQuery = '';

function validTask(t){
  return t && t.id && typeof t.title === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t.date||'');
}
function validLog(e){ return e && e.tid && /^\d{4}-\d{2}-\d{2}$/.test(e.date||''); }

var trimmedOnLoad = false;
function load(){
  var raw = null;
  try{ raw = localStorage.getItem(KEY); }catch(e){}
  if(raw){
    try{
      var o = JSON.parse(raw);
      if(o && Array.isArray(o.tasks)){
        S.tasks = o.tasks.filter(validTask).map(function(t){
          return {
            id:t.id, title:t.title, cat:CATS[t.cat]?t.cat:'work', time:t.time||null,
            repeat:t.repeat||null, date:t.date, habit:!!t.habit,
            start:t.start||t.date, createdAt:t.createdAt||Date.now(), best:t.best||0,
            sub:Array.isArray(t.sub)?t.sub:[], projectId:t.projectId||null,
            habitMode:t.habitMode||null, perWeek:t.perWeek||3,
            off:Array.isArray(t.off)?t.off.filter(function(x){return /^\d{4}-\d{2}-\d{2}$/.test(x);}):[],
            over:(t.over && typeof t.over === 'object' && !Array.isArray(t.over)) ? t.over : {}
          };
        });
        S.log = Array.isArray(o.log) ? o.log.filter(validLog) : [];
        if(S.log.length > 20000){ S.log = S.log.slice(S.log.length - 20000); trimmedOnLoad = true; }
        S.projects = Array.isArray(o.projects) ? o.projects : [];
        S.templates = Array.isArray(o.templates) ? o.templates : [];
        S.focusLog = Array.isArray(o.focusLog) ? o.focusLog : [];
        if(o.settings && typeof o.settings === 'object') S.settings = Object.assign(S.settings, o.settings);
        S.timer = o.timer || null;
      }
    }catch(e){}
  } else {
    try{
      var old = JSON.parse(localStorage.getItem(OLDKEY)||'null');
      if(old && Array.isArray(old.tasks)){
        old.tasks.filter(validTask).forEach(function(t){
          S.tasks.push({id:t.id, title:t.title, cat:CATS[t.cat]?t.cat:'work', time:t.time||null,
            repeat:null, date:t.date, habit:false, start:t.date, createdAt:t.createdAt||Date.now(), best:0});
          if(t.done) S.log.push({tid:t.id, date:t.date, at:t.doneAt||Date.now(), cat:t.cat||'work', title:t.title});
        });
        if(old.lastCat && CATS[old.lastCat]) S.settings.lastCat = old.lastCat;
        save();
      }
    }catch(e){}
  }
  migrateDays();
}
/* هجرة مرة واحدة: أيام التكرار كانت بتتخزن بترتيب شريط الأسبوع (السبت = ٠)،
   والقراءة بقت بـgetDay (الأحد = ٠). بنحوّل البيانات القديمة مرة واحدة بس. */
function migrateDays(){
  if(S.settings && S.settings.daysSchema === 2) return;
  for(var i=0;i<S.tasks.length;i++){
    var t = S.tasks[i];
    if(t.repeat && t.repeat.type === 'weekly' && Array.isArray(t.repeat.days)){
      t.repeat.days = t.repeat.days.map(function(v){ return (v + 6) % 7; });
    }
  }
  S.settings.daysSchema = 2;
  try{ save(); }catch(e){}
}
var _refreshTimer = null;
function refreshLater(){
  if(_refreshTimer) return;
  _refreshTimer = setTimeout(function(){
    _refreshTimer = null;
    try{ renderAll(); }catch(e){}
    try{ if(window.MONEY && window.MONEY.renderNow) window.MONEY.renderNow(); }catch(e){}
    try{ if(window.DIARY && window.DIARY.renderNow) window.DIARY.renderNow(); }catch(e){}
    try{ if(window.GYM && window.GYM.renderNow) window.GYM.renderNow(); }catch(e){}
  }, 16);
}
var storageWarned = false;
function trimLogTo(n){
  if(!S.log || S.log.length <= n) return false;
  S.log = S.log.slice(S.log.length - n);
  try{ S.settings.logTrimmed = Date.now(); }catch(e){}
  return true;
}
function storageWarn(){
  if(storageWarned) return;
  storageWarned = true;
  try{
    showToast('مساحة المتصفح اتملت — امسح أو صدّر نسخة احتياطية', 'صدّر', function(){ openBackup(); }, 12000);
  }catch(e){}
}
function save(){
  logIdx = null;
  try{ if(window.PUSH) window.PUSH.touch(); }catch(e){}
  var raw;
  try{ raw = JSON.stringify(S); }catch(e){ refreshLater(); return false; }
  try{ localStorage.setItem(KEY, raw); refreshLater(); return true; }
  catch(err){
    /* المساحة اتملت: نقرا السجل القديم ونحاول تاني قبل ما نستسلم */
    var tries = [Math.max(2000, Math.floor((S.log || []).length * 0.6)), 1500, 500];
    for(var i=0;i<tries.length;i++){
      if(!trimLogTo(tries[i])) break;
      try{
        localStorage.setItem(KEY, JSON.stringify(S));
        try{ showToast('المساحة كانت اتملت — اتنقل جزء من السجل القديم', '', null, 3200); }catch(e2){}
        refreshLater();
        return true;
      }catch(e3){}
    }
    storageWarn();
    refreshLater();
    return false;
  }
}
function findTask(id){
  for(var i=0;i<S.tasks.length;i++){ if(S.tasks[i].id===id) return S.tasks[i]; }
  return null;
}
function findProject(id){
  for(var i=0;i<S.projects.length;i++){ if(S.projects[i].id===id) return S.projects[i]; }
  return null;
}
function projectStats(pid){
  var total = 0, done = 0;
  for(var i=0;i<S.tasks.length;i++){
    var t = S.tasks[i];
    if(t.projectId !== pid) continue;
    total++;
    if(isDone(t.id, t.date)) done++;
  }
  return {total:total, done:done};
}
function logKey(tid,date){ return tid+'|'+date; }
function buildDoneSet(){
  doneSet = {};
  for(var i=0;i<S.log.length;i++){ if(S.log[i].slip) continue; doneSet[logKey(S.log[i].tid, S.log[i].date)] = true; }
}
function isDone(tid,date){ return !!doneSet[logKey(tid,date)]; }
function logAt(tid,date){
  for(var i=S.log.length-1;i>=0;i--){ if(S.log[i].tid===tid && S.log[i].date===date) return S.log[i]; }
  return null;
}

/* ================= schedule ================= */
function repLabel(r){
  if(!r) return '';
  if(r.type==='daily') return 'كل يوم';
  if(r.type==='every') return 'كل ' + ar(r.n || 2) + ' أيام';
  if(r.type==='weekly'){
    var ds=(r.days||[]).slice().sort(function(a,b){ return ((a+1)%7)-((b+1)%7); });
    if(ds.length>=7) return 'كل يوم';
    if(!ds.length) return 'كل يوم';
    if(ds.length===1) return 'كل '+WD[(ds[0]+1)%7];
    return 'أيام '+ds.map(function(i){ return DAY1[(i+1)%7]; }).join(' ');
  }
  if(r.type==='after') return 'كل ' + ar(r.n || 1) + ' يوم بعد ما تخلص';
  if(r.type==='monthly') return 'كل شهر يوم '+ar(r.dom||1);
  return '';
}
/* المصدر الوحيد للحقيقة: المهمة دي مطلوبة في اليوم ده؟
   أي حاجة في التطبيق بتسأل السؤال ده لازم تنادي الدالة دي، مفيش منطق تاني. */
function occursOn(t, key){
  if(!t) return false;
  if(!t.repeat) return t.date === key;
  if(t.start && key < t.start) return false;
  if(t.off && t.off.indexOf(key) >= 0) return false;
  var d = dOf(key), r = t.repeat;
  if(r.until && key > r.until) return false;
  if(r.type==='daily') return true;
  if(r.type==='every') return t.date === key;
  if(r.type==='after') return t.date === key;
  if(r.type==='weekly') return (r.days||[]).indexOf(d.getDay()) >= 0;
  if(r.type==='monthly'){
    var dom = r.dom || 1;
    return d.getDate() === Math.min(dom, daysInMonth(d.getFullYear(), d.getMonth()));
  }
  return false;
}
function isScheduled(t,key){ return occursOn(t,key); }
function nextOccur(t, fromKey){
  var r = t.repeat; if(!r) return null;
  var d = dOf(fromKey), i, x;
  if(r.type==='daily') return kOf(addD(d,1));
  if(r.type==='every') return kOf(addD(d, Math.max(1, r.n || 2)));
  if(r.type==='after') return kOf(addD(d, Math.max(1, r.n || 1)));
  if(r.type==='weekly'){
    var ds = (r.days && r.days.length) ? r.days : [d.getDay()];
    for(i=1;i<=14;i++){
      x = addD(d,i);
      if(ds.indexOf(x.getDay())>=0 && !(r.until && kOf(x) > r.until) && !(t.off && t.off.indexOf(kOf(x)) >= 0)) return kOf(x);
    }
    return kOf(addD(d,7));
  }
  if(r.type==='monthly'){
    var dom = r.dom || d.getDate(), y = d.getFullYear(), m = d.getMonth();
    for(i=0;i<24;i++){
      m++; if(m>11){ m=0; y++; }
      var cand = new Date(y, m, Math.min(dom, daysInMonth(y, m)));
      if(cand > d) return kOf(cand);
    }
  }
  return null;
}
function advance(t, doneKey){
  var tk = todayK();
  var n = nextOccur(t, doneKey), guard = 0;
  while(n && n < tk && guard++ < 600){ n = nextOccur(t, n); }
  return n;
}
function prevScheduled(t, key){
  var d = addD(dOf(key), -1);
  for(var i=0;i<600;i++){
    var k = kOf(d);
    if(t.start && k < t.start) return null;
    if(isScheduled(t, k)) return k;
    d = addD(d, -1);
  }
  return null;
}
function lastScheduledUpTo(t, key){
  var k = key;
  for(var i=0;i<600;i++){
    if(isScheduled(t, k)) return k;
    if(t.start && k <= t.start) return null;
    k = kOf(addD(dOf(k), -1));
  }
  return null;
}
function streakOf(t){
  var tk = todayK();
  var k = lastScheduledUpTo(t, tk);
  if(!k) return 0;
  if(k === tk && !isDone(t.id, k)) k = prevScheduled(t, k);
  var n = 0, guard = 0;
  while(k && guard++ < 600){
    if(!isDone(t.id, k)) break;
    n++;
    k = prevScheduled(t, k);
  }
  return n;
}

/* ================= aggregates ================= */
var logIdx = null;
function buildLogIdx(){
  var habit = {}, i;
  for(i=0;i<S.tasks.length;i++){ if(S.tasks[i].habit) habit[S.tasks[i].id] = true; }
  var byDate = {}, byDateNH = {};
  for(i=0;i<S.log.length;i++){
    var e = S.log[i];
    if(e.slip) continue;
    byDate[e.date] = (byDate[e.date] || 0) + 1;
    if(!habit[e.tid]) byDateNH[e.date] = (byDateNH[e.date] || 0) + 1;
  }
  logIdx = {byDate:byDate, byDateNH:byDateNH};
}
function logCount(date, nonHabitOnly){
  if(!logIdx) buildLogIdx();
  return (nonHabitOnly ? logIdx.byDateNH[date] : logIdx.byDate[date]) || 0;
}
function weekStats(){
  var ws = weekStart(new Date());
  var from = kOf(ws), to = kOf(addD(ws,6));
  var sched = 0, done = 0;
  var habitIds = {};
  for(var h=0;h<S.tasks.length;h++){ if(S.tasks[h].habit) habitIds[S.tasks[h].id] = true; }
  for(var i=0;i<7;i++){
    var k = kOf(addD(ws,i));
    for(var j=0;j<S.tasks.length;j++){
      if(S.tasks[j].habit) continue;
      if(isScheduled(S.tasks[j], k)) sched++;
    }
  }
  for(var q=0;q<7;q++){ done += logCount(kOf(addD(ws,q)), true); }
  return {sched:sched, done:Math.min(done, sched || done)};
}
function dayStreak(){
  var today = midnight(new Date());
  function has(k){ return logCount(k) > 0; }
  var start = has(kOf(today)) ? 0 : 1, n = 0;
  for(var i=start;i<400;i++){
    if(has(kOf(addD(today,-i)))) n++; else break;
  }
  return n;
}
function statsData(){
  var today = midnight(new Date());
  var sched = 0, done = 0;
  for(var i=-6;i<=0;i++){
    var k = kOf(addD(today,i));
    for(var j=0;j<S.tasks.length;j++){
      if(S.tasks[j].habit) continue;
      if(isScheduled(S.tasks[j], k)) sched++;
    }
    done += logCount(k, true);
  }
  var buckets = [0,0,0,0,0,0];
  var from = Date.now() - 30*864e5;
  for(var r=0;r<S.log.length;r++){
    var at = S.log[r].at || 0;
    if(at < from) continue;
    var h = new Date(at).getHours();
    buckets[Math.floor(h/4)]++;
  }
  var peak = -1, pv = 0;
  for(var b=0;b<6;b++){ if(buckets[b] > pv){ pv = buckets[b]; peak = b; } }
  var wk = weekStats();
  return {
    rate: sched ? Math.min(100, Math.round(done/sched*100)) : 0,
    sched: sched, done: done,
    buckets: buckets, peak: peak,
    weekDone: wk.done, weekSched: wk.sched,
    days: dayStreak()
  };
}
function hourRange(b){
  var starts = [[0,'١٢–٤ ص'],[4,'٤–٨ ص'],[8,'٨–١٢ ص'],[12,'١٢–٤ م'],[16,'٤–٨ م'],[20,'٨–١٢ م']];
  return starts[b] ? starts[b][1] : '';
}

/* ================= elements ================= */
var $month = document.getElementById('monthTitle');
var $badge = document.getElementById('weekBadge');
var $week = document.getElementById('week');
var $list = document.getElementById('list');
var $statC = document.getElementById('statCount');
var $statB = document.getElementById('statBar');
var $banner = document.getElementById('bannerWrap');
var $fab = document.getElementById('fab');
var $tabs = document.getElementById('tabs');
var $sheet = document.getElementById('sheet');
var $panel = document.getElementById('panel');
var $toast = document.getElementById('toast');
var $toastTx = document.getElementById('toastText');
var $toastBtn = document.getElementById('toastBtn');
var $focusList = document.getElementById('focusList');
var $focusSub = document.getElementById('focusSub');
var $habitList = document.getElementById('habitList');
var $habitSub = document.getElementById('habitSub');
var $setList = document.getElementById('setList');
var $statsList = document.getElementById('statsList');
var $archList = document.getElementById('archList');
var $archInput = document.getElementById('archInput');
var $archChips = document.getElementById('archChips');
var $projList = document.getElementById('projList');
var $tplList = document.getElementById('tplList');

var TICK = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 12.5l5 5L19.5 6.8"/></svg>';

/* ================= tasks view ================= */
function buildRows(){
  var selK = kOf(sel), nextK = kOf(addD(sel,1)), rows = [];
  for(var i=0;i<S.tasks.length;i++){
    var t = S.tasks[i];
    if(t.habit) continue;
    if(t.repeat){
      var cands = [selK, nextK];
      for(var c=0;c<cands.length;c++){
        var k = cands[c];
        if(!isScheduled(t, k)) continue;
        var ovK = (t.over && t.over[k]) ? Object.assign({}, t, t.over[k]) : t;
        rows.push({key:t.id+'@'+k, t:ovK, date:k, done:isDone(t.id, k)});
      }
      /* آخر مرة فاتت من غير ما تتعمل: تظهر متأخرة بدل ما تختفي */
      if(!isScheduled(t, selK)){
        for(var bk=1;bk<=7;bk++){
          var mk = kOf(addD(sel,-bk));
          if(mk < (t.start || t.date)) break;
          if(!isScheduled(t, mk)) continue;
          if(!isDone(t.id, mk)){
            var ovM = (t.over && t.over[mk]) ? Object.assign({}, t, t.over[mk]) : t;
            rows.push({key:t.id+'@'+mk, t:ovM, date:mk, done:false});
          }
          break;
        }
      }
    } else {
      var dn = isDone(t.id, t.date);
      if(dn && t.date < todayK()) continue; /* خلصت ومعدّي يومها: مكانها الأرشيف مش المتأخر */
      rows.push({key:t.id+'@'+t.date, t:t, date:t.date, done:dn});
    }
  }
  return rows;
}
function groupRows(rows){
  var selK = kOf(sel), nextK = kOf(addD(sel,1));
  var g = {over:[], day:[], next:[], later:[]};
  for(var i=0;i<rows.length;i++){
    var r = rows[i];
    if(r.date < selK) g.over.push(r);
    else if(r.date === selK) g.day.push(r);
    else if(r.date === nextK) g.next.push(r);
    else g.later.push(r);
  }
  function sortG(a){
    a.sort(function(x,y){
      if(x.done !== y.done) return x.done ? 1 : -1;
      var xo = x.t.ord, yo = y.t.ord;
      if(typeof xo === 'number' && typeof yo === 'number') return xo - yo;
      if(typeof xo === 'number') return -1;
      if(typeof yo === 'number') return 1;
      var at = x.t.time || '99:99', bt = y.t.time || '99:99';
      if(at !== bt) return at < bt ? -1 : 1;
      return (x.t.createdAt||0) - (y.t.createdAt||0);
    });
    return a;
  }
  sortG(g.over); sortG(g.day); sortG(g.next); sortG(g.later);
  return g;
}
function rowHTML(r){
  var t = r.t, c = CATS[t.cat] || CATS.work;
  var selK = kOf(sel);
  var over = (r.date < selK) && !r.done;
  var cls = 'row' + (r.done ? ' done' : '') + (over ? ' over' : '');
  var meta = '';
  if(t.time) meta = arTime(t.time);
  else if(over){
    meta = (r.date === kOf(addD(midnight(new Date()),-1))) ? 'أمس' : WD[wdIndex(dOf(r.date))];
  }
  var sub = c.name + (t.repeat ? ' · ' + repLabel(t.repeat) : '');
  if(t.sub && t.sub.length){
    var sd = 0;
    for(var z=0;z<t.sub.length;z++){ if(t.sub[z].done) sd++; }
    sub += ' · ' + ar(sd) + '/' + ar(t.sub.length);
  }
  if(t.projectId){
    var pj = findProject(t.projectId);
    if(pj) sub += ' · ' + pj.name;
  }
  if(selMode && selIds[t.id]) cls += ' selon';
  return '<div class="' + cls + '" data-row="' + r.key + '" data-tid="' + t.id + '" data-date="' + r.date + '"' + (selMode ? ' data-selid="' + t.id + '"' : '') + ' style="--c:' + c.color + ';--tint:' + c.tint + (selMode && selIds[t.id] ? ';outline:2px solid ' + c.color : '') + '">'
    + (t.habit ? '' : '<span class="tdrag" data-tdrag="' + r.key + '" aria-label="اسحب للترتيب">⋮⋮</span>')
    + '<span class="cb" data-cb="' + r.key + '" role="checkbox" aria-checked="' + !!r.done + '">' + TICK + '</span>'
    + '<div class="t"><div class="x">' + esc(t.title) + '</div><div class="s">' + sub + '</div>'
    + (t.sub && t.sub.length ? (function(){
        var dn = 0;
        for(var z2=0;z2<t.sub.length;z2++){ if(t.sub[z2].done) dn++; }
        return '<button type="button" class="subline" data-subtoggle="' + t.id + '">'
          + '<span class="sl-t">' + ar(dn) + ' من ' + ar(t.sub.length) + '</span>'
          + '<span class="sl-bar"><i style="width:' + Math.round(dn / t.sub.length * 100) + '%"></i></span>'
          + '<span class="sl-c">' + (openSubs[t.id] ? '▲' : '▼') + '</span></button>';
      })() : '')
    + '</div>'
    + (meta ? '<span class="m">' + meta + '</span>' : '')
    + '</div>';
}
function renderHead(){
  var w = weekStats();
  $badge.textContent = ar(w.done) + ' من ' + ar(w.sched);
  var h1 = document.querySelector('#v-tasks .head h1');
  if(h1){
    var tk = todayK(), sk = kOf(sel);
    h1.textContent = sk === tk ? 'النهارده' : (WD[wdIndex(sel)] + ' ' + ar(sel.getDate()));
  }
}
var $wkbar = null;
function ensureWeekBar(){
  if($wkbar) return $wkbar;
  $wkbar = document.createElement('div');
  $wkbar.id = 'wkbar';
  $wkbar.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:14px;padding:0 2px';
  $week.parentNode.insertBefore($wkbar, $week);
  $week.style.marginTop = '8px';
  $wkbar.addEventListener('click', function(e){
    var nav = e.target.closest('[data-wknav]');
    if(nav){
      sel = addD(sel, 7 * (+nav.getAttribute('data-wknav')));
      renderTasks();
      return;
    }
    if(e.target.closest('[data-wktoday]')){
      sel = midnight(new Date());
      renderTasks();
    }
  });
  return $wkbar;
}
function renderWeek(){
  ensureWeekBar();
  var ws = weekStart(sel);
  var selK = kOf(sel);
  var curWeek = kOf(weekStart(new Date())) === kOf(ws);
  var from = ws, to = addD(ws, 6);
  var range = ar(from.getDate()) + ' ' + MONTHS[from.getMonth()] + ' إلى ' + ar(to.getDate()) + ' ' + MONTHS[to.getMonth()];
  var btn = 'style="border:0;background:transparent;color:var(--lilac-ink);font-family:inherit;font-size:17px;font-weight:700;line-height:1;padding:6px 10px;cursor:pointer"';
  $wkbar.innerHTML = '<button type="button" data-wknav="-1" aria-label="الأسبوع اللي فات" ' + btn + '>›</button>'
    + '<button type="button" data-wktoday ' + btn + ' style="border:0;background:transparent;font-family:inherit;font-size:12px;font-weight:600;color:var(--muted);padding:6px 4px;cursor:pointer">' + (curWeek ? 'الأسبوع ده' : range + ' · ارجع للأسبوع ده') + '</button>'
    + '<button type="button" data-wknav="1" aria-label="الأسبوع الجاي" ' + btn + '>‹</button>';
  var has = {};
  for(var i=0;i<7;i++){
    var k = kOf(addD(ws,i));
    for(var j=0;j<S.tasks.length;j++){ if(isScheduled(S.tasks[j], k)) has[k] = true; }
  }
  for(var q=0;q<S.log.length;q++){ has[S.log[q].date] = true; }
  var html = '';
  for(var d=0;d<7;d++){
    var day = addD(ws,d), key = kOf(day), on = key === selK;
    html += '<button class="day' + (on?' on':'') + '" data-day="' + key + '" role="tab" aria-selected="' + on + '">'
      + '<b>' + WD[d] + '</b><i>' + ar(day.getDate()) + '</i>'
      + (has[key] ? '<span class="dot"></span>' : '')
      + '</button>';
  }
  $week.innerHTML = html;
}
function gymSummary(){
  if(window.GYM && window.GYM.summary) return window.GYM.summary();
  return null;
}
function renderHomeStats(){
  var el = document.getElementById('statsCard');
  if(!el) return;
  if(listOnly){ el.innerHTML = ''; return; }
  var wk = weekStats();
  var days = dayStreak();
  var tk = todayK(), todayMins = 0;
  for(var i=0;i<S.focusLog.length;i++){
    if(kOf(new Date(S.focusLog[i].at)) === tk) todayMins += (S.focusLog[i].mins || 0);
  }
  var habitIds = {};
  for(var h=0;h<S.tasks.length;h++){ if(S.tasks[h].habit) habitIds[S.tasks[h].id] = true; }
  var counts = [], maxC = 1;
  for(var d=6;d>=0;d--){
    var k = kOf(addD(midnight(new Date()), -d)), c = 0;
    for(var q=0;q<S.log.length;q++){
      if(S.log[q].date === k && !habitIds[S.log[q].tid] && !S.log[q].slip) c++;
    }
    if(c > maxC) maxC = c;
    counts.push({k:k, c:c, lbl:DAY1[dOf(k).getDay()], today:k === tk});
  }
  var bars = '';
  for(var b=0;b<counts.length;b++){
    var pct = Math.round(counts[b].c / maxC * 100);
    var hpx = Math.max(8, Math.round(pct * 0.46));
    bars += '<div class="sb' + (counts[b].today ? ' on' : '') + '"><i style="height:' + hpx + 'px"></i><b>' + counts[b].lbl + '</b></div>';
  }
  el.innerHTML = '<div class="stat-card">'
    + '<div class="sc-top"><span class="sc-t">إحصائيات الأسبوع</span>'
    +   '<button type="button" class="sc-link" data-statslink>التفاصيل<span>›</span></button></div>'
    + '<div class="sc-nums">'
    +   '<div class="sc-n"><b>' + ar(wk.done) + ' من ' + ar(wk.sched) + '</b><span>مهمة خلصتها</span></div>'
    +   '<div class="sc-n"><b>' + ar(days) + ' أيام</b><span>متواصلة</span></div>'
    +   '<div class="sc-n"><b>' + ar(Math.round(todayMins)) + ' د</b><span>تركيز النهارده</span></div>'
    + '</div>'
    + '<div class="sc-bars">' + bars + '</div>'
    + '</div>';
}

function renderModules(){
  var tk = todayK();
  var due = 0, over = 0, doneT = 0;
  for(var i=0;i<S.tasks.length;i++){
    var t = S.tasks[i];
    if(t.habit) continue;
    if(occursOn(t, tk)){ if(isDone(t.id, tk)) doneT++; else due++; }
    else {
      var lastDue = t.repeat ? lastScheduledUpTo(t, kOf(addD(midnight(new Date()),-1))) : (t.date < tk ? t.date : null);
      if(lastDue && !isDone(t.id, lastDue)) over++;
    }
  }
  var hs = S.tasks.filter(function(x){ return x.habit; });
  var hDone = 0, bestSt = 0;
  for(var j=0;j<hs.length;j++){
    if(isDone(hs[j].id, tk)) hDone++;
    var st = streakOf(hs[j]);
    if(st > bestSt) bestSt = st;
  }
  var sess = focusSessionsToday(), mins = 0;
  for(var k=0;k<S.focusLog.length;k++){
    if(kOf(new Date(S.focusLog[k].at)) === tk) mins += (S.focusLog[k].mins || 0);
  }
  var gs = gymSummary();

  var taskFoot = over ? ar(over) + ' متأخرة' : (doneT ? ar(doneT) + ' خلصوا' : 'مفيش متأخر');

  var gymV = 'ابدأ', gymF = 'مفيش تمارين لسه';
  if(gs){
    if(gs.active){ gymV = 'شغال دلوقتي'; gymF = 'كمّل التمرين'; }
    else if(gs.today){ gymV = gs.today; gymF = 'خلصت النهارده'; }
    else if(gs.lastName){ gymV = gs.lastName; gymF = 'آخر تمرين ' + gs.lastWhen; }
    else if(gs.week){ gymV = ar(gs.week) + ' تمارين'; gymF = 'الأسبوع ده'; }
  }
  var focV = sess ? ar(sess) + ' جلسة' : 'ابدأ';
  var focF = sess ? ar(mins) + ' دقيقة النهارده' : '٢٥ دقيقة تركيز';

  var dots = '';
  for(var d=0; d<Math.min(4, hs.length); d++){
    dots += '<i class="' + (isDone(hs[d].id, tk) ? 'on' : '') + '"></i>';
  }
  var stTxt = bestSt === 1 ? 'يوم' : (ar(bestSt) + ' أيام');
  var habF = hs.length ? (ar(hDone) + ' من ' + ar(hs.length) + (bestSt ? ' · ' + stTxt : '')) : 'مفيش عادات لسه';

  document.getElementById('mods').innerHTML =
      '<button class="mod" data-mod="tasks"><div><div class="k">مهام اليوم</div><div class="v">' + ar(due) + '</div></div><div class="f">' + taskFoot + '</div></button>'
    + '<button class="mod lil" data-mod="gym"><div><div class="k">الجيم</div><div class="v sm">' + esc(gymV) + '</div></div><div class="f">' + esc(gymF) + '</div></button>'
    + '<button class="mod" data-mod="focus"><div><div class="k">التركيز</div><div class="v">' + focV + '</div></div><div class="f">' + focF + '</div></button>'
    + '<button class="mod" data-mod="habits"><div><div class="k">العادات</div>'
    + (dots ? '<div class="dots">' + dots + '</div>' : '<div class="v sm">ابدأ</div>')
    + '</div><div class="f">' + habF + '</div></button>';
}

var bannerDismissed = false;
function suggestion(){
  var tk = todayK(), tmK = kOf(addD(midnight(new Date()),1)), hour = new Date().getHours(), cands = [];
  for(var i=0;i<S.tasks.length;i++){
    var t = S.tasks[i];
    var when = t.repeat ? (occursOn(t, tk) ? tk : (occursOn(t, tmK) ? tmK : null)) : t.date;
    if(!when || when > tmK || isDone(t.id, when)) continue;
    var score = 0, why = '';
    if(when < tk){ score += 100; why = 'متأخرة من ' + WD[wdIndex(dOf(when))]; }
    if(t.time){
      var hh = +String(t.time).split(':')[0];
      var diff = Math.abs(hh - hour);
      if(diff <= 2){ score += 40; why = why || ('معادها ' + arTime(t.time)); }
      if(!why) why = 'معادها ' + arTime(t.time);
    }
    if(t.habit) score += 15;
    if(t.sub && t.sub.length) score += 5;
    if(!why) why = 'مستنياك';
    cands.push({t:t, score:score, why:why});
  }
  cands.sort(function(a,b){ return b.score - a.score; });
  return cands[0] || null;
}
function renderBanner(){
  var tk = todayK(), hour = new Date().getHours();
  var html = '';
  if(window.DIARY && window.DIARY.pendingWeek){
    var wk = null;
    try{ wk = window.DIARY.pendingWeek(); }catch(e){ wk = null; }
    if(wk){
      html = '<div class="sug"><div class="bt"><h4>ريكاب الأسبوع اللي فات جاهز</h4><p>اللي خلص واللي زحلق، في شاشة واحدة</p></div>'
        + '<button class="mini go" data-weekrecap>شوفه</button></div>';
      $banner.innerHTML = html;
      return;
    }
  }
  if(hour >= 21 && S.settings.reviewDone !== tk){
    html = '<div class="sug rev">'
      + '<div class="bt"><h4>مراجعة قبل النوم</h4><p>دقيقة تراجع فيها يومك وتخطط لبكرة</p></div>'
      + '<button class="mini go" data-review>ابدأ</button></div>';
  } else if(!bannerDismissed && hour >= 6){
    var sg = suggestion();
    if(sg){
      var c = CATS[sg.t.cat] || CATS.work;
      html = '<div class="sug" style="--c:' + c.color + '">'
        + '<span class="sug-dot"></span>'
        + '<div class="bt"><h4>ابدأ ب: ' + esc(sg.t.title) + '</h4><p>' + sg.why + '</p></div>'
        + '<button class="mini go" data-sug-start="' + sg.t.id + '">ابدأ</button>'
        + '<button class="x" data-banner-x aria-label="إخفاء">×</button></div>';
    }
  }
  $banner.innerHTML = html;
}
var openSubs = {};
function subBoxHTML(t){
  if(!openSubs[t.id] || !t.sub || !t.sub.length) return '';
  var c = CATS[t.cat] || CATS.work;
  var h = '<div class="subbox" data-subbox="' + t.id + '" style="--c:' + c.color + ';--tint:' + c.tint + '">';
  for(var i=0;i<t.sub.length;i++){
    h += '<button type="button" class="subrow' + (t.sub[i].done ? ' on' : '') + '" data-sdone="' + t.id + '|' + i + '">'
      + '<span class="sbox">' + TICK + '</span>'
      + '<span class="stx">' + esc(t.sub[i].title) + '</span></button>';
  }
  h += '</div>';
  return h;
}
function renderList(){
  var g = groupRows(buildRows());
  var selK = kOf(sel), tk = todayK();
  var past = selK < tk;
  var dayLabel = selK === tk ? 'اليوم' : (WD[wdIndex(sel)] + ' ' + ar(sel.getDate()) + ' ' + MONTHS[sel.getMonth()]);
  var nextLabel = selK === tk ? 'بكرة' : WD[wdIndex(addD(sel,1))];
  var blocks = [
    {label:'متأخر', items:g.over},
    {label:dayLabel, items:g.day}
  ];
  if(!past){
    blocks.push({label:nextLabel, items:g.next});
    blocks.push({label:'قادم', items:g.later});
  }
  var cap = listOnly ? Infinity : 4, total = 0;
  for(var c0=0;c0<blocks.length;c0++) total += blocks[c0].items.length;
  var html = '', shown = 0;
  if(selMode){
    var sc = selCount();
    html += '<div style="display:flex;align-items:center;gap:8px;margin:6px 0 2px;padding:8px 10px;background:var(--lilac-soft);border-radius:14px">'
      + '<b style="font-size:13px;font-weight:700;color:#3d2b8c">' + (sc ? ar(sc) + ' محدد' : 'اختار مهام') + '</b>'
      + '<span style="flex:1"></span>'
      + '<button type="button" data-selall style="border:0;background:transparent;font-family:inherit;font-size:12px;font-weight:700;color:var(--lilac-ink);padding:6px 8px">الكل</button>'
      + '<button type="button" data-seldel style="border:0;background:#fde8e8;color:#c0392b;font-family:inherit;font-size:12px;font-weight:700;padding:6px 12px;border-radius:10px">حذف</button>'
      + '<button type="button" data-selx style="border:0;background:transparent;font-family:inherit;font-size:12px;font-weight:600;color:var(--muted);padding:6px 8px">إلغاء</button>'
      + '</div>';
  }
  for(var i=0;i<blocks.length;i++){
    var b = blocks[i];
    if(!b.items.length || shown >= cap) continue;
    var take = Math.min(b.items.length, cap - shown);
    shown += take;
    html += '<div class="ghead"><span>' + b.label + '</span><b>' + ar(b.items.length) + '</b></div><div class="group">';
    for(var j=0;j<take;j++){ html += rowHTML(b.items[j]) + subBoxHTML(b.items[j].t); }
    html += '</div>';
  }
  if(!shown){
    html = past
      ? '<div class="empty"><h3>مفيش حاجة في اليوم ده</h3><p>مفيش مهام اتسجلت فيه</p></div>'
      : '<div class="empty"><h3>مفيش مهام</h3><p>دوس على + وابدأ تضيف أول مهمة</p></div>';
  } else if(!listOnly && total > shown){
    html += '<button type="button" class="all-tasks" data-alltasks>كل المهام <b>' + ar(total) + '</b></button>';
  }
  $list.innerHTML = html;
}

/* ================= focus view ================= */
function focusItems(){
  var tk = todayK(), items = [];
  for(var i=0;i<S.tasks.length;i++){
    var t = S.tasks[i];
    if(t.repeat){
      if(occursOn(t, tk) && !isDone(t.id, tk)) items.push({t:t, date:tk, over:false});
      else {
        var lp = lastScheduledUpTo(t, kOf(addD(midnight(new Date()),-1)));
        if(lp && !isDone(t.id, lp)) items.push({t:t, date:lp, over:true});
      }
    } else if(t.date <= tk && !isDone(t.id, t.date)) items.push({t:t, date:t.date, over:t.date < tk});
  }
  items.sort(function(a,b){
    if(a.over !== b.over) return a.over ? -1 : 1;
    var at = a.t.time || '99:99', bt = b.t.time || '99:99';
    if(at !== bt) return at < bt ? -1 : 1;
    return (a.t.createdAt||0) - (b.t.createdAt||0);
  });
  var top = items.slice(0,3);
  if(S.timer){
    var has = false;
    for(var k=0;k<top.length;k++){ if(top[k].t.id === S.timer.tid) has = true; }
    if(!has){
      for(var j=0;j<items.length;j++){ if(items[j].t.id === S.timer.tid){ top.unshift(items[j]); break; } }
    }
  }
  return top;
}
function timerFor(t, date){
  return (S.timer && S.timer.tid === t.id && S.timer.date === date) ? S.timer : null;
}
function timerRemain(tm){
  if(!tm) return 0;
  if(tm.paused) return tm.remain || 0;
  return Math.max(0, tm.endsAt - Date.now());
}
function renderFocus(){
  var items = focusItems();
  var tk = todayK();
  var sess = focusSessionsToday();
  $focusSub.textContent = items.length ? (sess ? ar(sess) + ' جلسة النهارده' : 'ابدأ جلسة') : 'خلصت اللي عليك';
  if(!items.length){
    $focusList.innerHTML = '<div class="empty"><h3>مفيش حاجة مستنياك</h3><p>خلصت اللي عليك النهارده.<br>روح للعادات لو عايز تكمّل سلسلتك.</p></div>';
    return;
  }
  var html = '';
  for(var i=0;i<items.length;i++){
    var it = items[i], t = it.t, c = CATS[t.cat] || CATS.work;
    var tm = timerFor(t, it.date);
    var sub = c.name + (it.over ? ' · متأخرة من ' + WD[wdIndex(dOf(it.date))] : (t.time ? ' · ' + arTime(t.time) : ''));
    html += '<div class="focus-card" data-fcard="' + t.id + '" data-date="' + it.date + '" style="--c:' + c.color + ';--tint:' + c.tint + '">'
      + '<div class="fc-top"><span class="fc-dot"></span>'
      + '<div class="fc-t"><div class="x">' + esc(t.title) + '</div><div class="s">' + sub + '</div></div></div>';
    if(tm){
      var rem = timerRemain(tm);
      var done = rem <= 0;
      html += '<div class="timer"><div><div class="tt" data-clock="' + t.id + '">' + arClock(rem) + '</div>'
        + '<div class="tl">' + (done ? 'خلص الوقت' : (tm.paused ? 'موقف مؤقتاً' : 'شغال دلوقتي')) + '</div></div>'
        + '<div class="tacts">'
        + (done ? '' : '<button class="mini" data-tpause="' + t.id + '">' + (tm.paused ? 'كمل' : 'وقف') + '</button>')
        + '<button class="mini done" data-tdone="' + t.id + '">خلصت</button>'
        + '</div></div>'
        + '<div class="fc-row"><button class="pill" data-tstop="' + t.id + '">إلغاء المؤقت</button></div>';
    } else {
      html += '<div class="fc-row"><div class="durs">'
        + '<button class="dur' + ((S.settings.dur||25)===15?' on':'') + '" data-dur="15">١٥</button>'
        + '<button class="dur' + ((S.settings.dur||25)===25?' on':'') + '" data-dur="25">٢٥</button>'
        + '<button class="dur' + ((S.settings.dur||25)===45?' on':'') + '" data-dur="45">٤٥</button>'
        + '</div><button class="pill go" data-tstart="' + t.id + '">ابدأ التركيز</button></div>';
    }
    html += '</div>';
  }
  html += '<div class="focus-note">تلات مهام بس في المرة — الباقي مستني دوره.</div>';
  $focusList.innerHTML = html;
}

/* ================= habits view ================= */
function habitTasks(){
  return S.tasks.filter(function(t){ return t.habit; });
}
function habitModeOf(t){ return t.habitMode || 'daily'; }
function habitWeekCount(t, wsK){
  var n = 0;
  for(var d=0;d<7;d++){ if(isDone(t.id, kOf(addD(dOf(wsK), d)))) n++; }
  return n;
}
function habitWeekStreak(t){
  var target = Math.max(1, t.perWeek || 3);
  var ws = weekStart(new Date()), n = 0;
  var thisWeek = habitWeekCount(t, kOf(ws));
  var startOffset = thisWeek >= target ? 0 : 1;
  for(var w=startOffset;w<60;w++){
    var k = kOf(addD(ws, -7*w));
    if(habitWeekCount(t, k) >= target) n++;
    else break;
  }
  return n;
}
function lastSlip(t){
  var last = null;
  for(var i=0;i<S.log.length;i++){
    var e = S.log[i];
    if(e.tid !== t.id || !e.slip) continue;
    if(!last || e.date > last) last = e.date;
  }
  return last;
}
function quitStreak(t){
  var last = lastSlip(t);
  var from = last ? dOf(last) : dOf(t.start || t.date);
  var days = Math.round((midnight(new Date()) - midnight(from)) / 864e5);
  return Math.max(0, days);
}
function renderHabits(){
  var hs = habitTasks();
  $habitSub.textContent = hs.length ? ar(hs.length) + ' عادات' : '';
  if(!hs.length){
    $habitList.innerHTML = '<div class="empty"><h3>مفيش عادات لسه</h3><p>دوس على + وضيف عادة بتتكرر،<br>والتطبيق هيحسبلك سلسلتك.</p></div>';
    return;
  }
  var ws = weekStart(new Date()), tk = todayK();
  var html = '';
  for(var i=0;i<hs.length;i++){
    var t = hs[i], c = CATS[t.cat] || CATS.work;
    var mode = habitModeOf(t);
    var done = isDone(t.id, tk);
    var slipToday = false;
    if(mode === 'quit'){
      for(var q=0;q<S.log.length;q++){ if(S.log[q].tid===t.id && S.log[q].date===tk && S.log[q].slip) slipToday = true; }
    }
    var st = 0, meta = '', badge = '', badgeLbl = '';
    if(mode === 'quit'){
      st = quitStreak(t);
      meta = 'بتوقفها · ' + (lastSlip(t) ? 'آخر مرة وقعت ' + fullDateLabel(lastSlip(t)) : 'مفيش ولا يوم وقعت');
      badgeLbl = 'يوم نضيف';
    } else if(mode === 'week'){
      var target = Math.max(1, t.perWeek || 3);
      var cnt = habitWeekCount(t, kOf(ws));
      st = habitWeekStreak(t);
      meta = ar(cnt) + ' من ' + ar(target) + ' الأسبوع ده' + (cnt >= target ? ' · هدف الأسبوع خلص' : '');
      badgeLbl = 'أسبوع';
    } else {
      st = streakOf(t);
      meta = repLabel(t.repeat) + ' · أطول سلسلة ' + ar(Math.max(t.best||0, st));
      badgeLbl = 'يوم';
    }
    var cls = 'habit' + (done?' done':'') + (mode === 'quit' ? ' quit' : '');
    html += '<div class="' + cls + '" data-habit="' + t.id + '" style="--c:' + c.color + ';--tint:' + c.tint + '">'
      + '<div class="hrow">'
      + '<button class="hcheck' + (slipToday ? ' slip' : '') + '" data-hcheck="' + t.id + '" aria-label="' + (mode==='quit' ? 'وقعت النهارده' : 'خلصت النهارده') + '">' + (mode==='quit' ? '<b>×</b>' : TICK) + '</button>'
      + '<div class="ht"><div class="hn">' + esc(t.title) + '</div>'
      + '<div class="hm">' + meta + '</div></div>'
      + '<div class="streak"><b>' + ar(st) + '</b><span>' + badgeLbl + '</span></div>'
      + '</div><div class="hweek">';
    for(var d=0;d<7;d++){
      var k = kOf(addD(ws,d));
      var sched = isScheduled(t,k);
      var ddone = isDone(t.id,k);
      var dslip = false;
      for(var q2=0;q2<S.log.length;q2++){ if(S.log[q2].tid===t.id && S.log[q2].date===k && S.log[q2].slip) dslip = true; }
      var cls2 = 'hd';
      if(mode === 'quit'){
        if(dslip) cls2 += ' miss';
        else if(k < tk) cls2 += ' yes';
      } else if(ddone) cls2 += ' yes';
      else if(sched && k < tk) cls2 += ' miss';
      if(k === tk) cls2 += ' today';
      html += '<div class="' + cls2 + '" title="' + WDS[d] + '"><b>' + DAY1[d] + '</b><i></i></div>';
    }
    html += '</div></div>';
  }
  $habitList.innerHTML = html;
}

/* ================= stats view ================= */
function weekFocusMinutes(){
  var ws = weekStart(new Date()), from = kOf(ws), to = kOf(addD(ws,6)), m = 0;
  for(var i=0;i<S.focusLog.length;i++){
    var d = kOf(new Date(S.focusLog[i].at));
    if(d >= from && d <= to) m += (S.focusLog[i].mins || 0);
  }
  return m;
}
function goalProgress(){
  var g = S.settings.weekGoal || {type:'tasks', value:10};
  var cur = g.type === 'hours' ? (weekFocusMinutes()/60) : weekStats().done;
  var pct = g.value ? Math.min(100, Math.round(cur / g.value * 100)) : 0;
  return {g:g, cur:cur, pct:pct};
}
function focusSessionsToday(){
  var tk = todayK(), n = 0;
  for(var i=0;i<S.focusLog.length;i++){ if(kOf(new Date(S.focusLog[i].at)) === tk) n++; }
  return n;
}
function focusByProject(){
  var from = Date.now() - 30*864e5;
  var map = {}, order = [];
  for(var i=0;i<S.focusLog.length;i++){
    var f = S.focusLog[i];
    if((f.at||0) < from) continue;
    var pid = '';
    var t = f.tid ? findTask(f.tid) : null;
    if(t && t.projectId) pid = t.projectId;
    if(!(pid in map)){ map[pid] = 0; order.push(pid); }
    map[pid] += (f.mins || 0);
  }
  order.sort(function(a,b){ return map[b] - map[a]; });
  var rows = [];
  for(var j=0;j<order.length;j++){
    var p = order[j] ? findProject(order[j]) : null;
    rows.push({name:p ? p.name : 'بدون مشروع', mins:Math.round(map[order[j]])});
  }
  return rows;
}
function renderStats(){
  var st = statsData();
  var gp = goalProgress();
  var maxB = Math.max.apply(null, st.buckets.concat([1]));
  var bucketTotal = 0;
  for(var bt=0;bt<6;bt++) bucketTotal += st.buckets[bt];
  var bars = '';
  for(var i=0;i<6;i++){
    var h = Math.round(st.buckets[i] / maxB * 100);
    bars += '<div class="b' + (i===st.peak?' pk':'') + '"><i style="height:' + h + '%"></i></div>';
  }
  var goalTxt = gp.g.type === 'hours'
    ? (ar(Math.round(gp.cur*10)/10) + ' من ' + ar(gp.g.value) + ' ساعة تركيز')
    : (ar(gp.cur) + ' من ' + ar(gp.g.value) + ' مهمة');
  var html = ''
    + '<div class="big-card" data-goal>'
    +   '<div class="sl"><span>هدف الأسبوع</span><b>' + Math.round(gp.pct) + '٪</b></div>'
    +   '<div class="sbar"><i style="width:' + gp.pct + '%"></i></div>'
    +   '<div class="stat-note">' + goalTxt + ' — دوس تغيّره</div>'
    + '</div>'
    + '<div class="big-card">'
    +   '<div class="big-num">' + ar(st.rate) + '٪</div>'
    +   '<div class="big-lbl">نسبة الإنجاز آخر ٧ أيام — خلصت ' + ar(st.done) + ' من ' + ar(st.sched) + '</div>'
    +   '<div class="sbar"><i style="width:' + st.rate + '%"></i></div>'
    + '</div>'
    + '<div class="big-card">'
    +   '<div class="big-lbl" style="margin-top:0">أكتر وقت بتنجز فيه</div>'
    +   '<div class="big-num" style="font-size:26px;margin-top:8px">' + (st.peak>=0 ? hourRange(st.peak) : 'لسه مفيش') + '</div>'
    +   (bucketTotal ? '<div class="bars">' + bars + '</div><div class="stat-note">الأعمدة من ١٢ الصبح لـ١٢ بالليل، آخر ٣٠ يوم.</div>' : '<div class="stat-note">لسه مفيش إنجاز متسجل — أول ما تخلص مهام هتعرف ساعتك اللي بتنجز فيها.</div>')
    + '</div>'
    + '<div class="two">'
    +   '<div class="k"><b>' + ar(st.weekDone) + '</b><span>خلصت الأسبوع ده</span></div>'
    +   '<div class="k"><b>' + ar(st.days) + '</b><span>أيام ورا بعض</span></div>'
    + '</div>'
    + '<div class="two">'
    +   '<div class="k"><b>' + ar(focusSessionsToday()) + '</b><span>جلسات تركيز النهارده</span></div>'
    +   '<div class="k"><b>' + ar(Math.round(weekFocusMinutes())) + '</b><span>دقيقة تركيز الأسبوع</span></div>'
    + '</div>'
    + projectFocusHTML();
  $statsList.innerHTML = html;
}
function projectFocusHTML(){
  var rows = focusByProject();
  if(!rows.length) return '';
  var max = 1;
  for(var i=0;i<rows.length;i++) max = Math.max(max, rows[i].mins);
  var h = '<div class="big-card"><div class="big-lbl" style="margin-top:0">التركيز حسب المشروع</div><div class="stat-note" style="margin-top:2px">آخر ٣٠ يوم</div>';
  for(var j=0;j<rows.length;j++){
    h += '<div class="pf-row"><div class="pf-top"><span>' + esc(rows[j].name) + '</span><b>' + ar(rows[j].mins) + ' د</b></div>'
      + '<div class="sbar"><i style="width:' + Math.round(rows[j].mins / max * 100) + '%"></i></div></div>';
  }
  h += '</div>';
  return h;
}

/* ================= projects / templates ================= */
function renderProjects(){
  if(!S.projects.length){
    $projList.innerHTML = '<div class="empty"><h3>مفيش مشاريع</h3><p>دوس + واعمل مشروع، وبعدها اربط بيه مهامك من شاشة المهمة.</p></div>';
    return;
  }
  var html = '';
  for(var i=0;i<S.projects.length;i++){
    var p = S.projects[i], st = projectStats(p.id);
    var pct = st.total ? Math.round(st.done / st.total * 100) : 0;
    html += '<div class="proj" data-proj="' + p.id + '">'
      + '<div class="pj-top"><span class="pj-n">' + esc(p.name) + '</span><span class="pj-c">' + ar(st.done) + '/' + ar(st.total) + '</span></div>'
      + '<div class="sbar"><i style="width:' + pct + '%"></i></div></div>';
  }
  $projList.innerHTML = html;
}
function openProjectAdd(){
  $panel.innerHTML = '<div class="grab"></div>'
    + '<div class="shead"><h2>مشروع جديد</h2><button type="button" class="x-btn" data-close>إلغاء</button></div>'
    + '<input class="inp" id="pName" type="text" placeholder="اسم المشروع" maxlength="60" autocomplete="off">'
    + '<button type="button" class="primary" id="pSave">إضافة</button>';
  var inp = $panel.querySelector('#pName');
  function commit(){
    var v = inp.value.trim();
    if(!v){ inp.classList.add('shake'); inp.focus(); setTimeout(function(){ inp.classList.remove('shake'); },400); return; }
    S.projects.push({id:uid(), name:v, createdAt:Date.now()});
    save(); closeSheet(); renderProjects();
  }
  $panel.querySelector('#pSave').addEventListener('click', commit);
  inp.addEventListener('keydown', function(e){ if(e.key === 'Enter'){ e.preventDefault(); commit(); } });
  openSheet();
  setTimeout(function(){ try{ inp.focus({preventScroll:true}); }catch(e){ inp.focus(); } }, 80);
}
function openProjectSheet(p){
  var st = projectStats(p.id);
  var html = '<div class="grab"></div><div class="shead"><h2>' + esc(p.name) + '</h2><button type="button" class="x-btn" data-close>إغلاق</button></div>';
  var list = S.tasks.filter(function(t){ return t.projectId === p.id; });
  html += '<div class="acts">';
  if(!list.length) html += '<div class="subempty" style="padding:14px 2px">مفيش مهام في المشروع ده</div>';
  for(var i=0;i<list.length;i++){
    var t = list[i], done = isDone(t.id, t.date);
    html += '<button type="button" data-ptask="' + t.id + '">' + esc(t.title) + '<span>' + (done ? 'خلصت' : fullDateLabel(t.date)) + '</span></button>';
  }
  html += '<button type="button" data-padd="1">أضف مهمة للمشروع<span>' + ar(st.done) + '/' + ar(st.total) + '</span></button>';
  html += '</div>';
  $panel.innerHTML = html;
  $panel.querySelector('.acts').addEventListener('click', function(e){
    var b = e.target.closest('[data-ptask]');
    if(b){ var t = findTask(b.getAttribute('data-ptask')); closeSheet(); if(t) setTimeout(function(){ openAdd(t); }, 180); return; }
    if(e.target.closest('[data-padd]')){ closeSheet(); setTimeout(function(){ openAdd(null, {projectId:p.id}); }, 180); }
  });
  openSheet();
}
function renderTemplates(){
  if(!S.templates.length){
    $tplList.innerHTML = '<div class="empty"><h3>مفيش قوالب</h3><p>القالب مجموعة مهام بتضيفها كلها بضغطة.<br>دوس + واعمل أول قالب.</p></div>';
    return;
  }
  var html = '';
  for(var i=0;i<S.templates.length;i++){
    var tp = S.templates[i];
    html += '<div class="tpl" data-tpl="' + tp.id + '">'
      + '<div class="pj-top"><span class="pj-n">' + esc(tp.name) + '</span><span class="pj-c">' + ar(tp.items.length) + '</span></div>'
      + '<div class="tpl-items">' + tp.items.slice(0,3).map(function(it){ return esc(it.title); }).join(' · ') + (tp.items.length>3 ? ' …' : '') + '</div>'
      + '<div class="tpl-row"><button class="mini go" data-tpl-add="' + tp.id + '">أضف النهارده</button>'
      + '<button class="mini" data-tpl-del="' + tp.id + '">حذف</button></div></div>';
  }
  $tplList.innerHTML = html;
}
function openTemplateAdd(){
  $panel.innerHTML = '<div class="grab"></div>'
    + '<div class="shead"><h2>قالب جديد</h2><button type="button" class="x-btn" data-close>إلغاء</button></div>'
    + '<input class="inp" id="tName" type="text" placeholder="اسم القالب — مثلاً صبح المنصورة" maxlength="60" autocomplete="off">'
    + '<div class="slabel">المهام — كل مهمة في سطر</div>'
    + '<textarea class="inp area" id="tItems" rows="6" placeholder="مراجعة الإيميلات&#10;تمرين ٢٠ دقيقة&#10;قراءة ٢٠ صفحة"></textarea>'
    + '<button type="button" class="primary" id="tSave">حفظ القالب</button>';
  $panel.querySelector('#tSave').addEventListener('click', function(){
    var name = $panel.querySelector('#tName').value.trim();
    var lines = $panel.querySelector('#tItems').value.split('\n').map(function(x){ return x.trim(); }).filter(Boolean);
    if(!name || !lines.length){
      var el = !name ? $panel.querySelector('#tName') : $panel.querySelector('#tItems');
      el.classList.add('shake'); el.focus(); setTimeout(function(){ el.classList.remove('shake'); }, 400);
      return;
    }
    S.templates.push({id:uid(), name:name, items:lines.map(function(x){ return {title:x, cat:'work', time:null}; })});
    save(); closeSheet(); renderTemplates();
  });
  openSheet();
  setTimeout(function(){ try{ $panel.querySelector('#tName').focus({preventScroll:true}); }catch(e){} }, 80);
}

/* ================= more sheet ================= */
function openAddChoice(){
  $panel.innerHTML = '<div class="grab"></div>'
    + '<div class="shead"><h2>تضيف إيه؟</h2><button type="button" class="x-btn" data-close>إلغاء</button></div>'
    + '<div class="acts">'
    + '<button type="button" data-add="task">مهمة<span>مهمة أو عادة</span></button>'
    + '<button type="button" data-add="expense">مصروف<span>يتسجل في المصاريف</span></button>'
    + '<button type="button" data-add="paste">لصق من الحافظة<span>من رسالة البنك</span></button>'
    + '</div>';
  $panel.querySelector('.acts').addEventListener('click', function(e){
    var b = e.target.closest('[data-add]'); if(!b) return;
    var kind = b.getAttribute('data-add');
    closeSheet();
    setTimeout(function(){
      if(kind === 'expense'){ if(window.MONEY) window.MONEY.add(); }
      else if(kind === 'paste'){ if(window.MONEY) window.MONEY.paste(); }
      else openAdd(null);
    }, 170);
  });
  openSheet();
}

var selMode = false, selIds = {};
function enterSelect(){
  selMode = true; selIds = {};
  setView('tasks');
  renderList();
  showToast('دوس على المهام اللي عايز تحذفها', '', null, 2600);
}
function exitSelect(){
  selMode = false; selIds = {};
  renderList();
}
function selCount(){ var n = 0; for(var k in selIds){ if(selIds[k]) n++; } return n; }
function bulkDelete(){
  var ids = Object.keys(selIds).filter(function(k){ return selIds[k]; });
  if(!ids.length){ showToast('محددتش حاجة', '', null, 2000); return; }
  var removed = [];
  S.tasks = S.tasks.filter(function(t){
    if(ids.indexOf(t.id) >= 0){ removed.push(t); return false; }
    return true;
  });
  var n = removed.length;
  selMode = false; selIds = {};
  save(); renderAll();
  showToast('اتحذف ' + ar(n) + ' مهمة', 'تراجع', function(){
    S.tasks = S.tasks.concat(removed);
    save(); renderAll();
  }, 6000);
}
function openMore(){
  var rows = [
    ['select','تحديد مهام','اختار كذا مهمة واحذفهم مرة واحدة'],
    ['backup','نسخة احتياطية','صدّر كل حاجة أو رجّعها'],
    ['habits','العادات','تابع سلسلتك اليومية'],
    ['projects','المشاريع','كل مشروع ونسبة إنجازه'],
    ['templates','القوالب','مجموعة مهام بضغطة'],
    ['archive','البحث والأرشيف','كل حاجة خلصتها أو لسه'],
    ['money','المصاريف','المرتب والالتزامات والتحويش'],
    ['settings','إعدادات المصاريف','المرتب وهدف التحويش وزرار +']
  ];
  var html = '<div class="grab"></div><div class="shead"><h2>المزيد</h2><button type="button" class="x-btn" data-close>إغلاق</button></div><div class="acts">';
  for(var i=0;i<rows.length;i++){
    html += '<button type="button" data-go="' + rows[i][0] + '">' + rows[i][1] + '<span>' + rows[i][2] + '</span></button>';
  }
  html += '</div>';
  $panel.innerHTML = html;
  $panel.querySelector('.acts').addEventListener('click', function(e){
    var b = e.target.closest('[data-go]'); if(!b) return;
    var v = b.getAttribute('data-go');
    closeSheet();
    if(v === 'settings'){ setTimeout(function(){ if(window.MONEY) window.MONEY.settings(); }, 160); return; }
    if(v === 'backup'){ setTimeout(openBackup, 160); return; }
    if(v === 'select'){ setTimeout(enterSelect, 160); return; }
    setTimeout(function(){ setView(v); }, 160);
  });
  openSheet();
}

/* ================= backup sheet ================= */
function openBackup(){
  var html = '<div class="grab"></div>'
    + '<div class="shead"><h2>نسخة احتياطية</h2><button type="button" class="x-btn" data-close>إغلاق</button></div>'
    + '<div class="slabel" style="margin-top:0">النسخة بقت ملفين: واحد للبيانات وواحد للصور. البيانات صغيرة وسريعة، والصور بتتقسم لوحدها عشان ما تبطأش.</div>'
    + '<div class="acts">'
    + '<button type="button" data-bk="exp">تصدير البيانات<span>المهام والعادات والمصاريف والجيم واليوميات من غير صور</span></button>'
    + '<button type="button" data-bk="expph">تصدير الصور<span>صور اليوميات لوحدها</span></button>'
    + '<button type="button" data-bk="imp">استيراد ملف<span>بيانات أو صور، بيتعرف لوحده</span></button>'
    + (S.settings && S.settings.logTrimmed ? '<div class="slabel" style="font-weight:500;margin-top:10px">اتشال جزء من السجل القديم مرة بسبب مساحة المتصفح، عشان يفضل فيه مكان للجديد.</div>' : '')
    + '</div>'
    + '<div class="gcard" style="margin-top:12px"><h3 id="pstT">ثبات البيانات</h3><p id="pstP">بنسأل المتصفح يثبّت البيانات.</p>'
    + '<button type="button" class="ghost-btn" id="pstB" style="margin-top:10px;width:100%">ثبّت البيانات</button></div>';
  $panel.innerHTML = html;
  var t = $panel.querySelector('#pstT'), p = $panel.querySelector('#pstP'), pb = $panel.querySelector('#pstB');
  function show(state){
    if(state === true){ t.textContent = 'البيانات مثبتة'; p.textContent = 'المتصفح قال إنه مش هيمسح بيانات التطبيق لو المساحة قلت.'; pb.style.display = 'none'; }
    else if(state === false){ t.textContent = 'البيانات مش مثبتة'; p.textContent = 'لو مساحة المتصفح قلت ممكن يمسح بيانات التطبيق. اضغط ثبّت وجرّب تاني، وخُد نسخة كل فترة.'; pb.style.display = ''; }
    else { t.textContent = 'ثبات البيانات'; p.textContent = 'المتصفح مش بيقول إذا كان مثبت البيانات، فخُد نسخة كل فترة.'; pb.style.display = 'none'; }
  }
  show(null);
  if(navigator.storage && navigator.storage.persisted){
    navigator.storage.persisted().then(show).catch(function(){ show(null); });
  }
  pb.addEventListener('click', function(){
    if(!(navigator.storage && navigator.storage.persist)){ show(null); return; }
    navigator.storage.persist().then(function(ok){ show(!!ok); }).catch(function(){ show(null); });
  });
  $panel.querySelector('.acts').addEventListener('click', function(e){
    var b = e.target.closest('[data-bk]'); if(!b) return;
    var k = b.getAttribute('data-bk');
    closeSheet();
    setTimeout(function(){
      if(k === 'exp') doExport('data');
      else if(k === 'expph') doExport('photos');
      else document.getElementById('impFile').click();
    }, 180);
  });
  openSheet();
}

/* ================= pre-sleep review ================= */
function openReview(){
  var tk = todayK(), tm = kOf(addD(midnight(new Date()),1));
  var done = [], left = [], tomorrow = [];
  for(var i=0;i<S.tasks.length;i++){
    var t = S.tasks[i];
    if(t.habit) continue;
    if(occursOn(t, tk)){ if(isDone(t.id,tk)) done.push(t); else left.push(t); }
    else if(occursOn(t, tm)) tomorrow.push(t);
  }
  function line(t, cls){
    return '<div class="rev-line ' + cls + '"><span class="rl-t">' + esc(t.title) + '</span><span class="rl-s">' + (CATS[t.cat]||CATS.work).name + '</span></div>';
  }
  var html = '<div class="grab"></div>'
    + '<div class="shead"><h2>مراجعة قبل النوم</h2><button type="button" class="x-btn" data-close>إغلاق</button></div>';
  html += '<div class="slabel" style="margin-top:0">خلصت النهارده · ' + ar(done.length) + '</div>';
  html += done.length ? done.map(function(t){ return line(t,'ok'); }).join('') : '<div class="subempty">مفيش حاجة خلصت النهارده</div>';
  html += '<div class="slabel">لسه فاضل · ' + ar(left.length) + '</div>';
  html += left.length ? left.map(function(t){ return line(t,''); }).join('') : '<div class="subempty">خلصت كل حاجة — تمام</div>';
  html += '<div class="slabel">بكرة · ' + ar(tomorrow.length) + '</div>';
  html += tomorrow.length ? tomorrow.map(function(t){ return line(t,''); }).join('') : '<div class="subempty">لسه مفيش حاجة لبكرة</div>';
  html += '<div class="addrow" style="margin-top:12px"><input class="inp sm" id="revInput" type="text" placeholder="ضيف مهمة لبكرة" maxlength="120" autocomplete="off"><button type="button" class="addbtn" id="revAdd">+</button></div>';
  html += '<button type="button" class="primary" id="revDone">خلصت المراجعة</button>';
  $panel.innerHTML = html;

  var inp = $panel.querySelector('#revInput');
  function addTomorrow(){
    var v = inp.value.trim(); if(!v) return;
    S.tasks.push({id:uid(), title:v, cat:S.settings.lastCat||'work', time:null, repeat:null, date:tm,
      habit:false, start:tm, createdAt:Date.now(), best:0, sub:[], projectId:null});
    save(); inp.value = '';
    openReview();
  }
  $panel.querySelector('#revAdd').addEventListener('click', addTomorrow);
  inp.addEventListener('keydown', function(e){ if(e.key === 'Enter'){ e.preventDefault(); addTomorrow(); } });
  $panel.querySelector('#revDone').addEventListener('click', function(){
    S.settings.reviewDone = tk; save(); closeSheet(); renderAll();
    showToast('تمام، بكرة محسوب', '', null, 2600);
  });
  openSheet();
}

/* ================= weekly goal ================= */
function openGoal(){
  var g = S.settings.weekGoal || {type:'tasks', value:10};
  $panel.innerHTML = '<div class="grab"></div>'
    + '<div class="shead"><h2>هدف الأسبوع</h2><button type="button" class="x-btn" data-close>إلغاء</button></div>'
    + '<div class="reps" id="gType">'
    +   '<button type="button" class="rep' + (g.type==='tasks'?' on':'') + '" data-gt="tasks">مهام</button>'
    +   '<button type="button" class="rep' + (g.type==='hours'?' on':'') + '" data-gt="hours">ساعات تركيز</button>'
    + '</div>'
    + '<div class="mrow"><span class="ml" id="gLbl">الهدف</span><select id="gVal"></select></div>'
    + '<button type="button" class="primary" id="gSave">حفظ</button>';
  var type = g.type;
  var sel = $panel.querySelector('#gVal');
  function fill(){
    var opts = '', max = type === 'hours' ? 20 : 40;
    for(var i=1;i<=max;i++){
      opts += '<option value="' + i + '"' + (i === +g.value ? ' selected' : '') + '>' + ar(i) + (type==='hours'?' ساعة':' مهمة') + '</option>';
    }
    sel.innerHTML = opts;
  }
  fill();
  $panel.querySelector('#gType').addEventListener('click', function(e){
    var b = e.target.closest('[data-gt]'); if(!b) return;
    type = b.getAttribute('data-gt');
    var all = $panel.querySelectorAll('#gType .rep');
    for(var i=0;i<all.length;i++) all[i].classList.toggle('on', all[i] === b);
    fill();
  });
  $panel.querySelector('#gSave').addEventListener('click', function(){
    S.settings.weekGoal = {type:type, value:+sel.value || 10};
    save(); closeSheet(); renderStats();
  });
  openSheet();
}
/* ================= archive view ================= */
function renderArchChips(){
  var opts = [['all','الكل'],['open','لسه'],['done','خلصت'],['habits','عادات']];
  var html = '';
  for(var i=0;i<opts.length;i++){
    html += '<button class="chip' + (archFilter===opts[i][0]?' on':'') + '" data-af="' + opts[i][0] + '">' + opts[i][1] + '</button>';
  }
  $archChips.innerHTML = html;
}
function renderArchive(){
  renderArchChips();
  var q = archQuery.trim();
  var items = S.tasks.filter(function(t){
    if(q && t.title.indexOf(q) < 0) return false;
    var done = isDone(t.id, t.date);
    if(archFilter==='open' && done) return false;
    if(archFilter==='done' && !done) return false;
    if(archFilter==='habits' && !t.habit) return false;
    return true;
  }).sort(function(a,b){ return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });

  var html = '';
  if(items.length){
    html += '<div class="ghead"><span>' + (q ? 'نتيجة البحث' : 'المهام') + '</span><b>' + ar(items.length) + '</b></div><div class="group">';
    for(var i=0;i<items.length;i++){
      var t = items[i], c = CATS[t.cat] || CATS.work;
      var done = isDone(t.id, t.date);
      var meta = t.habit ? 'عادة' : (t.repeat ? repLabel(t.repeat) : WD[wdIndex(dOf(t.date))]);
      html += '<div class="row' + (done?' done':'') + '" data-arow="' + t.id + '" style="--c:' + c.color + '">'
        + '<span class="cb">' + TICK + '</span>'
        + '<div class="t"><div class="x">' + esc(t.title) + '</div>'
        + '<div class="s">' + c.name + ' · ' + meta + '</div></div>'
        + '<span class="m">' + ar(dOf(t.date).getDate()) + ' ' + MONTHS[dOf(t.date).getMonth()] + '</span>'
        + '</div>';
    }
    html += '</div>';
  } else {
    html = '<div class="empty"><h3>مفيش حاجة</h3><p>' + (q ? 'مفيش مهمة بالاسم ده' : 'مفيش حاجة هنا لسه') + '</p></div>';
  }

  var recent = S.log.slice().sort(function(a,b){ return (b.at||0)-(a.at||0); }).slice(0,15);
  if(recent.length){
    html += '<div class="ghead"><span>آخر اللي خلصته</span><b>' + ar(S.log.length) + '</b></div><div class="group">';
    for(var j=0;j<recent.length;j++){
      var e = recent[j], ec = CATS[e.cat] || CATS.work;
      var dt = new Date(e.at || Date.now());
      html += '<div class="row done" style="--c:' + ec.color + '">'
        + '<span class="cb">' + TICK + '</span>'
        + '<div class="t"><div class="x">' + esc(e.title || '') + '</div>'
        + '<div class="s">' + ec.name + ' · ' + ar(dt.getDate()) + ' ' + MONTHS[dt.getMonth()] + '</div></div>'
        + '<span class="m">' + arTime(p2(dt.getHours()) + ':' + p2(dt.getMinutes())) + '</span>'
        + '</div>';
    }
    html += '</div>';
  }
  $archList.innerHTML = html;
}

/* ================= render ================= */
function renderTasks(){
  renderHead(); renderWeek(); renderModules();
  renderBanner(); renderList();
}
function renderAll(){
  buildDoneSet();
  renderTasks();
  if(view === 'focus') renderFocus();
  if(view === 'habits') renderHabits();
  if(view === 'stats') renderStats();
  if(view === 'archive') renderArchive();
}

/* ================= flip + toast ================= */
function captureRects(container){
  var m = {}, els = container.querySelectorAll('[data-row]');
  for(var i=0;i<els.length;i++){ m[els[i].getAttribute('data-row')] = els[i].getBoundingClientRect().top; }
  return m;
}
function playFlip(container, first){
  var els = container.querySelectorAll('[data-row]');
  for(var i=0;i<els.length;i++){
    (function(el){
      var a = first[el.getAttribute('data-row')];
      if(a == null) return;
      var dy = a - el.getBoundingClientRect().top;
      if(Math.abs(dy) < 1) return;
      el.style.transition = 'none';
      el.style.transform = 'translateY(' + dy + 'px)';
      requestAnimationFrame(function(){
        el.style.transition = 'transform .38s cubic-bezier(.22,1,.36,1)';
        el.style.transform = '';
        el.addEventListener('transitionend', function h(){
          el.style.transition = ''; el.removeEventListener('transitionend', h);
        });
      });
    })(els[i]);
  }
}
var toastTimer = null, toastFn = null;
function showToast(text, label, fn, ms){
  $toastTx.textContent = text;
  $toastBtn.textContent = label || '';
  $toastBtn.style.display = label ? '' : 'none';
  toastFn = fn || null;
  $toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, ms || 5000);
}
function hideToast(){
  $toast.classList.remove('show');
  toastFn = null;
  clearTimeout(toastTimer);
}
$toastBtn.addEventListener('click', function(){
  var f = toastFn; hideToast(); if(f) f();
});

/* ================= complete / undo ================= */
var busy = {};
function isHabitEl(el){ return el && el.classList.contains('habit'); }

function commitDone(t, date){
  if(t.sub && t.sub.length){ for(var si=0;si<t.sub.length;si++) t.sub[si].done = true; }
  S.log.push({tid:t.id, date:date, at:Date.now(), cat:t.cat, title:t.title});
  if(t.repeat){
    var n = advance(t, date);
    if(n) t.date = n;
  }
  buildDoneSet();
  if(t.habit) t.best = Math.max(t.best||0, streakOf(t));
  save();
}
function undoDone(tid, date, prevDate){
  S.log = S.log.filter(function(e){ return !(e.tid === tid && e.date === date); });
  var t = findTask(tid);
  if(t && t.repeat && prevDate) t.date = prevDate;
  buildDoneSet();
  save();
}

function toggleDone(key, el){
  if(busy[key]) return;
  var row = el || document.querySelector('[data-row="' + key + '"]');
  if(!row) return;
  var tid = row.getAttribute('data-tid'), date = row.getAttribute('data-date');
  var t = findTask(tid);
  if(!t) return;

  if(isDone(tid, date)){
    var first = captureRects($list);
    undoDone(tid, date, date);
    renderAll();
    playFlip($list, first);
    return;
  }
  busy[key] = true;
  row.classList.add('checking');
  if(navigator.vibrate){ try{ navigator.vibrate(8); }catch(e){} }
  var prevDate = t.date;
  setTimeout(function(){
    var first = captureRects($list);
    commitDone(t, date);
    renderAll();
    playFlip($list, first);
    delete busy[key];
    showToast('خلصت "' + t.title + '"', 'تراجع', function(){
      var f2 = captureRects($list);
      undoDone(tid, date, prevDate);
      renderAll();
      playFlip($list, f2);
    });
  }, 440);
}

function toggleHabit(tid, cardEl){
  var key = 'h' + tid;
  if(busy[key]) return;
  var t = findTask(tid);
  if(!t) return;
  var tk = todayK();
  if(habitModeOf(t) === 'quit'){
    var had = false;
    for(var i=0;i<S.log.length;i++){ if(S.log[i].tid===tid && S.log[i].date===tk && S.log[i].slip) had = true; }
    if(had){
      S.log = S.log.filter(function(e){ return !(e.tid === tid && e.date === tk && e.slip); });
      buildDoneSet(); save(); renderAll();
      showToast('اتشالت، اليوم رجع نضيف', '', null, 2600);
      return;
    }
    S.log.push({tid:tid, date:tk, at:Date.now(), cat:t.cat, title:t.title, slip:true});
    buildDoneSet(); save(); renderAll();
    showToast('متزعلش، ابدأ من تاني بكرة', 'تراجع', function(){
      S.log = S.log.filter(function(e){ return !(e.tid === tid && e.date === tk && e.slip); });
      buildDoneSet(); save(); renderAll();
    }, 4200);
    return;
  }
  if(isDone(tid, tk)){
    undoDone(tid, tk, tk);
    renderAll();
    return;
  }
  busy[key] = true;
  cardEl.classList.add('checking');
  if(navigator.vibrate){ try{ navigator.vibrate(8); }catch(e){} }
  setTimeout(function(){
    commitDone(t, tk);
    renderAll();
    delete busy[key];
    var st = habitModeOf(t) === 'week' ? habitWeekStreak(t) : streakOf(t);
    showToast('خلصت النهارده · سلسلة ' + ar(st), 'تراجع', function(){
      undoDone(tid, tk, tk);
      renderAll();
    }, 4200);
  }, 440);
}

/* ================= sheet ================= */
var sheetOpen = false, openedAt = 0, mode = 'add', editing = null;

function openSheet(){
  sheetOpen = true; openedAt = Date.now();
  $sheet.classList.add('open');
  $sheet.setAttribute('aria-hidden','false');
}
function closeSheet(){
  sheetOpen = false;
  $sheet.classList.remove('open');
  $sheet.setAttribute('aria-hidden','true');
  var a = document.activeElement;
  if(a && a.blur) a.blur();
  document.documentElement.style.setProperty('--kb','0px');
  setTimeout(function(){ if(!sheetOpen) $panel.innerHTML = ''; }, 420);
}
$sheet.addEventListener('click', function(e){
  if(!(e.target.hasAttribute && e.target.hasAttribute('data-close'))) return;
  if(Date.now() - openedAt < 340) return;
  closeSheet();
});

var ICON_CAL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><rect x="3.5" y="5" width="17" height="15.5" rx="3.4"/><path d="M8 3v4M16 3v4M3.5 10.2h17"/></svg>';
var ICON_CLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="8.6"/><path d="M12 7.4V12l3 1.8"/></svg>';

function dateLabel(key){
  var tk = todayK();
  if(key === tk) return 'اليوم';
  if(key === kOf(addD(midnight(new Date()),1))) return 'بكرة';
  var d = dOf(key);
  return WD[wdIndex(d)] + ' ' + ar(d.getDate());
}
function fullDateLabel(key){
  var d = dOf(key);
  return WD[wdIndex(d)] + ' ' + ar(d.getDate());
}

function openAdd(task, opts){
  opts = opts || {};
  mode = task ? 'edit' : 'add';
  editing = task || null;
  var isHabit = task ? !!task.habit : !!opts.habit;
  var cat = task ? task.cat : (S.settings.lastCat || 'work');
  if(!CATS[cat]) cat = 'work';
  var date = task ? task.date : (opts.date || kOf(midnight(new Date())));
  var time = task ? (task.time || '') : '';
  var repType = (task && task.repeat) ? task.repeat.type : (isHabit ? 'daily' : 'once');
  var repDays = (task && task.repeat && task.repeat.days) ? task.repeat.days.slice() : [dOf(date).getDay()];
  var domVal = (task && task.repeat && task.repeat.dom) ? task.repeat.dom : dOf(date).getDate();
  var everyN = (task && task.repeat && task.repeat.n) ? task.repeat.n : 2;
  var subs = (task && Array.isArray(task.sub)) ? task.sub.map(function(x){ return {id:x.id||uid(), title:x.title, done:!!x.done}; }) : [];
  var projSel = task ? (task.projectId || '') : (opts.projectId || '');

  var catChips = '';
  for(var i=0;i<CAT_ORDER.length;i++){
    var k = CAT_ORDER[i], c = CATS[k];
    catChips += '<button type="button" class="cat' + (k===cat?' on':'') + '" data-cat="' + k + '" style="--c:' + c.color + ';--tint:' + c.tint + '"><i></i>' + c.name + '</button>';
  }
  var reps = [['once','مرة واحدة'],['daily','كل يوم'],['weekly','أيام محددة'],['monthly','شهري'],['every','كل كام يوم'],['after','بعد الإنجاز']];
  var repChips = '';
  for(var r=0;r<reps.length;r++){
    repChips += '<button type="button" class="rep' + (repType===reps[r][0]?' on':'') + '" data-rep="' + reps[r][0] + '">' + reps[r][1] + '</button>';
  }
  var dayBtns = '';
  for(var d=0;d<7;d++){
    var gd = (d+6)%7; /* الشريط بيبدأ بالسبت، والتخزين بـgetDay (الأحد = ٠) */
    dayBtns += '<button type="button" class="dbtn' + (repDays.indexOf(gd)>=0?' on':'') + '" data-d="' + gd + '">' + DAY1[d] + '</button>';
  }
  var offList = (c && Array.isArray(c.off)) ? c.off.slice() : [];
  var offChips = '';
  for(var ofi=0;ofi<offList.length;ofi++){
    offChips += '<button type="button" class="chip on" data-off="' + offList[ofi] + '">' + dateLabel(offList[ofi]) + ' ×</button>';
  }
  var domOpts = '';
  for(var n=1;n<=31;n++){ domOpts += '<option value="' + n + '"' + (n===+domVal?' selected':'') + '>' + ar(n) + '</option>'; }
  var everyOpts = '';
  for(var e=2;e<=14;e++){ everyOpts += '<option value="' + e + '"' + (e===+everyN?' selected':'') + '>' + ar(e) + '</option>'; }
  var afterOpts = '';
  for(var e2=1;e2<=14;e2++){ afterOpts += '<option value="' + e2 + '"' + (e2===(task&&task.repeat&&task.repeat.type==='after'?(task.repeat.n||1):2)?' selected':'') + '>' + ar(e2) + '</option>'; }
  var habitKind = task ? (task.habitMode || 'daily') : 'daily';
  var perWeek = task ? (task.perWeek || 3) : 3;
  var perWeekOpts = '';
  for(var pw=2;pw<=7;pw++){ perWeekOpts += '<option value="' + pw + '"' + (pw===+perWeek?' selected':'') + '>' + ar(pw) + '</option>'; }
  var projChips = '<button type="button" class="chip' + (projSel===''?' on':'') + '" data-proj="">بدون</button>';
  for(var pi=0;pi<S.projects.length;pi++){
    projChips += '<button type="button" class="chip' + (projSel===S.projects[pi].id?' on':'') + '" data-proj="' + S.projects[pi].id + '">' + esc(S.projects[pi].name) + '</button>';
  }

  function subHTML(){
    if(!subs.length) return '<div class="subempty">مفيش خطوات جوه المهمة</div>';
    var h = '';
    for(var q=0;q<subs.length;q++){
      h += '<div class="sub' + (subs[q].done?' on':'') + '">'
        + '<button type="button" class="sbox" data-stoggle="' + q + '">' + TICK + '</button>'
        + '<span class="stx">' + esc(subs[q].title) + '</span>'
        + '<button type="button" class="sdel" data-sdel="' + q + '">×</button></div>';
    }
    return h;
  }

  var heading = task ? (isHabit ? 'تعديل العادة' : 'تعديل المهمة') : (isHabit ? 'عادة جديدة' : 'مهمة جديدة');

  $panel.innerHTML =
      '<div class="grab"></div>'
    + '<div class="shead"><h2>' + heading + '</h2><button type="button" class="x-btn" data-close>إلغاء</button></div>'
    + '<input class="inp" id="fTitle" type="text" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" maxlength="120" placeholder="اكتب المهمة" value="' + esc(task?task.title:'') + '">'
    + (!task ? '<div class="qhint">تقدر تكتب اليوم والوقت معاها: بكرة ٥ العصر كلم محمد</div>' : '')
    + '<div class="fields">'
    +   '<label class="field set" id="fDateWrap">' + ICON_CAL + '<span id="fDateLabel">' + dateLabel(date) + '</span><input type="date" id="fDate" value="' + date + '"></label>'
    +   '<label class="field' + (time?' set':'') + '" id="fTimeWrap">' + ICON_CLOCK + '<span id="fTimeLabel">' + (time?arTime(time):'وقت') + '</span>'
    +     '<input type="time" id="fTime" value="' + time + '"><button type="button" class="tclear" id="fTimeClear" aria-label="امسح الوقت">×</button></label>'
    + '</div>'
    + '<div class="slabel">التصنيف</div>'
    + '<div class="cats" id="fCats">' + catChips + '</div>'
    + '<div class="slabel">التكرار</div>'
    + '<div class="reps" id="fReps">' + repChips + '</div>'
    + '<div class="days" id="fDays"' + (repType==='weekly'?'':' hidden') + '>' + dayBtns + '</div>'
    + '<div class="mrow" id="fDomRow"' + (repType==='monthly'?'':' hidden') + '><span class="ml">يوم الشهر</span><select id="fDom">' + domOpts + '</select></div>'
    + '<div class="slabel" id="fDomHint"' + (repType==='monthly'?'':' hidden') + ' style="font-weight:500">لو الشهر أقصر من اليوم ده، بتتحسب آخر يوم فيه.</div>'
    + '<div class="mrow" id="fUntilRow"' + (repType==='once'?' hidden':'') + '><span class="ml">لحد يوم (اختياري)</span><label class="field set"><span id="fUntilLabel">' + (task && task.repeat && task.repeat.until ? dateLabel(task.repeat.until) : 'مفتوح') + '</span><input type="date" id="fUntil" value="' + (task && task.repeat && task.repeat.until ? task.repeat.until : '') + '"></label></div>'
    + '<div id="fOffWrap"' + (repType==='once'?' hidden':'') + '>'
    +   '<div class="slabel">أيام مستثناة (أجازات)</div>'
    +   '<div class="chips" id="fOffList">' + offChips + '</div>'
    +   '<div class="addrow"><input class="inp sm" type="date" id="fOffDate"><button type="button" class="addbtn" id="fOffAdd">+</button></div>'
    + '</div>'
    + '<div class="mrow" id="fEveryRow"' + (repType==='every'?'':' hidden') + '><span class="ml">كل</span><select id="fEvery">' + everyOpts + '</select><span class="ml">يوم من آخر مرة</span></div>'
    + '<div class="mrow" id="fAfterRow"' + (repType==='after'?'':' hidden') + '><span class="ml">كل</span><select id="fAfter">' + afterOpts + '</select><span class="ml">يوم بعد ما تخلصها</span></div>'
    + '<div class="mrow" id="fHabitRow"' + (repType==='once'?' hidden':'') + '><span class="ml">اعتبره عادة في تاب العادات</span>'
    +   '<span class="sw"><input type="checkbox" id="fHabit"' + (isHabit?' checked':'') + '><i></i></span></div>'
    + '<div id="fHabitKindWrap"' + (repType==='once'?' hidden':'') + '>'
    + '<div class="slabel">نوع العادة</div>'
    + '<div class="chips" id="fHabitKind">'
    +   '<button type="button" class="chip' + (habitKind==='daily'?' on':'') + '" data-hk="daily">كل يوم</button>'
    +   '<button type="button" class="chip' + (habitKind==='week'?' on':'') + '" data-hk="week">مرات في الأسبوع</button>'
    +   '<button type="button" class="chip' + (habitKind==='quit'?' on':'') + '" data-hk="quit">حاجة بتبطلها</button>'
    + '</div>'
    + '<div class="mrow" id="fPerWeekRow"' + (habitKind==='week'?'':' hidden') + '><span class="ml">هدف الأسبوع</span><select id="fPerWeek">' + perWeekOpts + '</select><span class="ml">مرات</span></div>'
    + '</div>'
    + '<div class="slabel">خطوات جوه المهمة</div>'
    + '<div class="subs" id="fSubs">' + subHTML() + '</div>'
    + '<div class="addrow"><input class="inp sm" id="fSubInput" type="text" autocomplete="off" placeholder="ضيف خطوة" maxlength="80"><button type="button" class="addbtn" id="fSubAdd">+</button></div>'
    + '<div class="slabel">المشروع</div>'
    + '<div class="chips" id="fProj">' + projChips + '</div>'
    + '<button type="button" class="primary" id="fSave">' + (task?'حفظ':'إضافة') + '</button>'
    + (task && task.repeat ? '<div class="mrow" style="margin-top:6px"><span class="ml">التعديل على المرة دي بس</span><span class="sw"><input type="checkbox" id="fOnceOnly"><i></i></span></div>' : '')
    + (task && task.repeat ? '<div class="mrow" style="margin-top:10px;gap:8px"><button type="button" class="mini" id="fSkipOne">تخطى المرة دي</button><button type="button" class="mini" id="fDelOne">احذف المرة دي</button></div>' : '')
    + (task?'<button type="button" class="danger" id="fDel">حذف</button>':'');

  var catSel = cat, repSel = repType, daysSel = repDays.slice(), projValue = projSel, offSel = offList.slice();
  var $t = $panel.querySelector('#fTitle');
  var $d = $panel.querySelector('#fDate');
  var $tm = $panel.querySelector('#fTime');
  var $dl = $panel.querySelector('#fDateLabel');
  var $tl = $panel.querySelector('#fTimeLabel');
  var $tw = $panel.querySelector('#fTimeWrap');
  var $days = $panel.querySelector('#fDays');
  var $domRow = $panel.querySelector('#fDomRow');
  var $everyRow = $panel.querySelector('#fEveryRow');
  var $afterRow = $panel.querySelector('#fAfterRow');
  var $habitRow = $panel.querySelector('#fHabitRow');
  var $habit = $panel.querySelector('#fHabit');
  var $habitKindWrap = $panel.querySelector('#fHabitKindWrap');
  var $perWeekRow = $panel.querySelector('#fPerWeekRow');
  var hkSel = habitKind;
  var $subs = $panel.querySelector('#fSubs');
  var $subInput = $panel.querySelector('#fSubInput');

  function syncRep(){
    var chips = $panel.querySelectorAll('.rep');
    for(var i2=0;i2<chips.length;i2++) chips[i2].classList.toggle('on', chips[i2].getAttribute('data-rep') === repSel);
    $days.hidden = repSel !== 'weekly';
    $domRow.hidden = repSel !== 'monthly';
    $everyRow.hidden = repSel !== 'every';
    $afterRow.hidden = repSel !== 'after';
    $habitRow.hidden = repSel === 'once';
    if($panel.querySelector('#fUntilRow')) $panel.querySelector('#fUntilRow').hidden = repSel === 'once';
    if(offWrap) offWrap.hidden = repSel === 'once';
    if($panel.querySelector('#fDomHint')) $panel.querySelector('#fDomHint').hidden = repSel !== 'monthly';
    syncHabitUI();
  }
  function syncHabitUI(){
    var on = repSel !== 'once' && !!($habit && $habit.checked);
    $habitKindWrap.hidden = !on;
    $perWeekRow.hidden = !on || hkSel !== 'week';
    var ks = $panel.querySelectorAll('[data-hk]');
    for(var i9=0;i9<ks.length;i9++) ks[i9].classList.toggle('on', ks[i9].getAttribute('data-hk') === hkSel);
  }
  $panel.querySelector('#fHabitKind').addEventListener('click', function(e){
    var b = e.target.closest('[data-hk]'); if(!b) return;
    hkSel = b.getAttribute('data-hk');
    syncHabitUI();
  });
  if($habit) $habit.addEventListener('change', syncHabitUI);
  $panel.querySelector('#fReps').addEventListener('click', function(e){
    var b = e.target.closest('[data-rep]'); if(!b) return;
    repSel = b.getAttribute('data-rep');
    syncRep();
  });
  $days.addEventListener('click', function(e){
    var b = e.target.closest('[data-d]'); if(!b) return;
    var v = +b.getAttribute('data-d'), idx = daysSel.indexOf(v);
    if(idx >= 0){ if(daysSel.length > 1) daysSel.splice(idx,1); }
    else daysSel.push(v);
    var all = $days.querySelectorAll('.dbtn');
    for(var i3=0;i3<all.length;i3++) all[i3].classList.toggle('on', daysSel.indexOf(+all[i3].getAttribute('data-d')) >= 0);
  });
  $panel.querySelector('#fCats').addEventListener('click', function(e){
    var b = e.target.closest('[data-cat]'); if(!b) return;
    catSel = b.getAttribute('data-cat');
    var all = $panel.querySelectorAll('.cat');
    for(var i4=0;i4<all.length;i4++) all[i4].classList.toggle('on', all[i4] === b);
  });
  $panel.querySelector('#fProj').addEventListener('click', function(e){
    var b = e.target.closest('[data-proj]'); if(!b) return;
    projValue = b.getAttribute('data-proj');
    var all = $panel.querySelectorAll('#fProj .chip');
    for(var i5=0;i5<all.length;i5++) all[i5].classList.toggle('on', all[i5] === b);
  });
  $subs.addEventListener('click', function(e){
    var tg = e.target.closest('[data-stoggle]');
    if(tg){
      var i6 = +tg.getAttribute('data-stoggle');
      subs[i6].done = !subs[i6].done;
      $subs.innerHTML = subHTML();
      return;
    }
    var dl = e.target.closest('[data-sdel]');
    if(dl){
      subs.splice(+dl.getAttribute('data-sdel'), 1);
      $subs.innerHTML = subHTML();
    }
  });
  function addSub(){
    var v = $subInput.value.trim();
    if(!v) return;
    subs.push({id:uid(), title:v, done:false});
    $subInput.value = '';
    $subs.innerHTML = subHTML();
    $subInput.focus();
  }
  $panel.querySelector('#fSubAdd').addEventListener('click', addSub);
  $subInput.addEventListener('keydown', function(e){ if(e.key === 'Enter'){ e.preventDefault(); addSub(); } });

  $d.addEventListener('change', function(){ if($d.value) $dl.textContent = dateLabel($d.value); });
  function syncTime(){
    if($tm.value){ $tl.textContent = arTime($tm.value); $tw.classList.add('set'); }
    else { $tl.textContent = 'وقت'; $tw.classList.remove('set'); }
  }
  $tm.addEventListener('change', syncTime);
  $panel.querySelector('#fTimeClear').addEventListener('click', function(e){
    e.preventDefault(); e.stopPropagation(); $tm.value = ''; syncTime();
  });

  function commit(){
    var title = $t.value.trim();
    if(!title){
      $t.classList.add('shake'); $t.focus();
      setTimeout(function(){ $t.classList.remove('shake'); }, 400);
      return;
    }
    var date2 = $d.value || kOf(midnight(new Date()));
    var time2 = $tm.value || null;
    var rep = null;
    if(repSel === 'daily') rep = {type:'daily'};
    else if(repSel === 'weekly') rep = {type:'weekly', days: daysSel.slice().sort(function(a,b){return a-b;})};
    else if(repSel === 'monthly') rep = {type:'monthly', dom: +$panel.querySelector('#fDom').value || 1};
    else if(repSel === 'every') rep = {type:'every', n: +$panel.querySelector('#fEvery').value || 2};
    else if(repSel === 'after') rep = {type:'after', n: +$panel.querySelector('#fAfter').value || 1};
    var untilEl = $panel.querySelector('#fUntil');
    if(rep && untilEl && /^\d{4}-\d{2}-\d{2}$/.test(untilEl.value)) rep.until = untilEl.value;
    var habit = rep ? !!$habit.checked : false;
    var hk = habit ? hkSel : null;
    var pw = habit ? (+$panel.querySelector('#fPerWeek').value || 3) : 3;
    var qInfo = null;
    if(!editing){
      var q = parseQuick(title);
      if(q.hit){
        if(q.title) title = q.title;
        if(q.date) date2 = q.date;
        if(q.time) time2 = q.time;
        qInfo = q;
      }
    }
    S.settings.lastCat = catSel;
    var added = null;
    var onceEl = $panel.querySelector('#fOnceOnly');
    if(editing && onceEl && onceEl.checked && editing.repeat){
      var occKey = kOf(sel);
      if(!editing.over || typeof editing.over !== 'object') editing.over = {};
      editing.over[occKey] = {title:title, time:time2, cat:catSel};
      save(); closeSheet(); renderAll();
      showToast('اتعدلت المرة دي بس', '', null, 3000);
      return;
    }
    if(editing){
      editing.title = title; editing.date = date2; editing.time = time2; editing.cat = catSel;
      editing.repeat = rep; editing.habit = habit; editing.habitMode = hk; editing.perWeek = pw; editing.sub = subs; editing.projectId = projValue || null;
      editing.off = offSel.slice();
      if(!rep || repSel === 'every' || repSel === 'after') editing.start = date2;
    } else {
      added = {id:uid(), title:title, cat:catSel, time:time2, repeat:rep, date:date2, habit:habit, habitMode:hk, perWeek:pw,
        start:date2, createdAt:Date.now(), best:0, sub:subs, projectId:projValue || null, off:offSel.slice()};
      S.tasks.push(added);
    }
    save(); closeSheet(); renderAll();
    if(qInfo){
      showToast('اتظبطت على ' + dateLabel(date2) + (time2 ? ' · ' + arTime(time2) : ''), '', null, 3200);
    }
    if(added && view === 'tasks'){
      var el = $list.querySelector('[data-row="' + added.id + '@' + added.date + '"]');
      if(el) el.classList.add('entering');
    }
  }
  var offWrap = $panel.querySelector('#fOffWrap'), offListEl = $panel.querySelector('#fOffList'), offDateEl = $panel.querySelector('#fOffDate');
  function paintOff(){
    if(!offListEl) return;
    var h = '';
    for(var oi=0;oi<offSel.length;oi++){ h += '<button type="button" class="chip on" data-off="' + offSel[oi] + '">' + dateLabel(offSel[oi]) + ' ×</button>'; }
    offListEl.innerHTML = h;
  }
  if(offListEl) offListEl.addEventListener('click', function(ev){
    var b = ev.target.closest('[data-off]'); if(!b) return;
    var k = b.getAttribute('data-off');
    offSel = offSel.filter(function(x){ return x !== k; });
    paintOff();
  });
  if($panel.querySelector('#fOffAdd')) $panel.querySelector('#fOffAdd').addEventListener('click', function(){
    var v = offDateEl && offDateEl.value;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(v || '')){ if(offDateEl) offDateEl.classList.add('shake'); return; }
    if(offSel.indexOf(v) < 0) offSel.push(v);
    offSel.sort();
    paintOff();
    offDateEl.value = '';
  });
  $panel.querySelector('#fSave').addEventListener('click', commit);
  $t.addEventListener('keydown', function(e){ if(e.key === 'Enter'){ e.preventDefault(); commit(); } });
  if(task){
    $panel.querySelector('#fDel').addEventListener('click', function(){ deleteTask(task); });
    var occK = kOf(sel);
    function dropOne(msg){
      if(!Array.isArray(task.off)) task.off = [];
      if(task.off.indexOf(occK) < 0) task.off.push(occK);
      task.off.sort();
      save(); closeSheet(); renderAll();
      showToast(msg + ' ' + dateLabel(occK), '', null, 3000);
    }
    var so = $panel.querySelector('#fSkipOne'), do1 = $panel.querySelector('#fDelOne');
    if(so) so.addEventListener('click', function(){ dropOne('اتخطت'); });
    if(do1) do1.addEventListener('click', function(){ dropOne('اتشالت'); });
  }
  openSheet();
  setTimeout(function(){ try{ $t.focus({preventScroll:true}); }catch(e){ $t.focus(); } }, 80);
}

/* ================= actions + delete ================= */
function deleteTask(task){
  var f = captureRects($list);
  var idx = S.tasks.indexOf(task);
  var logs = S.log.filter(function(e){ return e.tid === task.id; });
  S.tasks = S.tasks.filter(function(x){ return x.id !== task.id; });
  S.log = S.log.filter(function(e){ return e.tid !== task.id; });
  if(S.timer && S.timer.tid === task.id) S.timer = null;
  buildDoneSet(); save(); closeSheet(); renderAll(); playFlip($list, f);
  showToast('اتحذفت "' + task.title + '"', 'تراجع', function(){
    S.tasks.splice(Math.min(idx, S.tasks.length), 0, task);
    S.log = S.log.concat(logs);
    buildDoneSet(); save(); renderAll();
  });
}
function skipOccurrence(t){
  var n = nextOccur(t, t.date);
  if(!n) return;
  t.date = n;
  save(); renderAll();
  showToast('اتخطت المرة دي', '', null, 2400);
}
/* ================= calendar (.ics) ================= */
function icsStamp(d){
  return d.getFullYear() + p2(d.getMonth()+1) + p2(d.getDate()) + 'T' + p2(d.getHours()) + p2(d.getMinutes()) + '00';
}
function icsEsc(s){
  return String(s).replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\n/g,'\\n');
}
function addToCalendar(task){
  if(!task || !task.time) { showToast('المهمة ملهاش وقت', '', null, 2600); return; }
  var p = String(task.time).split(':'), h = +p[0] || 0, mi = +p[1] || 0;
  var d0 = dOf(task.date);
  var start = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate(), h, mi);
  var end = new Date(start.getTime() + 30*60000);
  var now = new Date();
  var lines = [
    'BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//mihami//tasks//AR','CALSCALE:GREGORIAN','BEGIN:VEVENT',
    'UID:' + task.id + '-' + task.date + '@mihami',
    'DTSTAMP:' + icsStamp(now) + 'Z',
    'DTSTART:' + icsStamp(start),
    'DTEND:' + icsStamp(end),
    'SUMMARY:' + icsEsc(task.title),
    'DESCRIPTION:' + icsEsc((CATS[task.cat]||CATS.work).name + ' · من تطبيق مهامي'),
    'BEGIN:VALARM','TRIGGER:-PT10M','ACTION:DISPLAY','DESCRIPTION:' + icsEsc(task.title),'END:VALARM',
    'END:VEVENT','END:VCALENDAR'
  ];
  var text = lines.join('\r\n') + '\r\n';
  try{
    var url = URL.createObjectURL(new Blob([text], {type:'text/calendar;charset=utf-8'}));
    var a = document.createElement('a');
    a.href = url; a.download = 'task-' + task.date + '.ics';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function(){ URL.revokeObjectURL(url); }, 5000);
    showToast('نزّل الملف، افتحه يتحط في التقويم', '', null, 3200);
  }catch(e){
    showToast('المتصفح مش سايبني أعمل الملف', '', null, 3000);
  }
}

function openActions(task){
  editing = task;
  var tk = todayK();
  var html = '<div class="grab"></div>'
    + '<div class="shead"><h2>' + esc(task.title) + '</h2><button type="button" class="x-btn" data-close>إغلاق</button></div>'
    + '<div class="acts">';
  if(!task.habit){
    html += '<button type="button" data-act="tomorrow">تأجيل لبكرة<span>' + fullDateLabel(kOf(addD(dOf(tk),1))) + '</span></button>';
  }
  if(task.repeat){
    html += '<button type="button" data-act="skip">تخطي المرة دي<span>' + fullDateLabel(nextOccur(task, task.date) || task.date) + '</span></button>';
  }
  if(task.time){
    html += '<button type="button" data-act="ics">ضيف للتقويم<span>' + arTime(task.time) + ' · ' + fullDateLabel(task.date) + '</span></button>';
  }
  if(!task.habit){
    html += '<button type="button" data-act="focus">ابدأ تركيز<span>جلسة مربوطة بالمهمة دي</span></button>';
  }
  html += '<button type="button" data-act="edit">تعديل</button>'
    + '<button type="button" class="danger-row" data-act="delete">حذف</button></div>';
  $panel.innerHTML = html;
  $panel.querySelector('.acts').addEventListener('click', function(e){
    var b = e.target.closest('[data-act]'); if(!b) return;
    var act = b.getAttribute('data-act');
    closeSheet();
    if(act === 'edit'){ setTimeout(function(){ openAdd(task); }, 180); return; }
    if(act === 'delete'){ setTimeout(function(){ deleteTask(task); }, 120); return; }
    if(act === 'tomorrow'){
      task.date = kOf(addD(dOf(tk),1));
      save(); renderAll();
      showToast('اتأجلت لبكرة', '', null, 2400);
      return;
    }
    if(act === 'skip'){ skipOccurrence(task); }
    if(act === 'ics'){ addToCalendar(task); return; }
    if(act === 'focus'){
      timerStart(task, task.date);
      setView('focus');
      return;
    }
  });
  openSheet();
}

/* ================= import / export ================= */
function normalizeTask(t){
  if(!t || !t.id || typeof t.title !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(t.date||'')) return null;
  return {
    id:t.id, title:t.title, cat:CATS[t.cat]?t.cat:'work', time:t.time||null,
    repeat:t.repeat||null, date:t.date, habit:!!t.habit, start:t.start||t.date,
    createdAt:t.createdAt||Date.now(), best:t.best||0,
    sub: Array.isArray(t.sub) ? t.sub.filter(function(x){ return x && typeof x.title === 'string'; }).map(function(x){
      return {id:x.id || uid(), title:x.title, done:!!x.done};
    }) : [],
    projectId: t.projectId || null,
    habitMode: t.habitMode || null,
    perWeek: +t.perWeek || 3
  };
}
function mergeGym(existing, incoming){
  var out = (existing && typeof existing === 'object') ? JSON.parse(JSON.stringify(existing)) : {exercises:[], templates:[], sessions:[], body:[], active:null, rest:90};
  ['exercises','templates','sessions','body'].forEach(function(k){ if(!Array.isArray(out[k])) out[k] = []; });
  function ids(arr){ var m = {}; (arr||[]).forEach(function(x){ if(x && x.id) m[x.id] = true; }); return m; }
  var ex = ids(out.exercises);
  (incoming.exercises||[]).forEach(function(x){ if(x && x.id && !ex[x.id]){ out.exercises.push(x); ex[x.id] = true; } });
  var tp = ids(out.templates);
  (incoming.templates||[]).forEach(function(x){ if(x && x.id && !tp[x.id]){ out.templates.push(x); tp[x.id] = true; } });
  var ss = ids(out.sessions);
  (incoming.sessions||[]).forEach(function(x){ if(x && x.id && !ss[x.id]){ out.sessions.push(x); ss[x.id] = true; } });
  var bd = {};
  out.body.forEach(function(x){ bd[String((x && x.at) || '')] = true; });
  (incoming.body||[]).forEach(function(x){ var k = String((x && x.at) || ''); if(x && !bd[k]){ out.body.push(x); bd[k] = true; } });
  if(!out.active && incoming.active) out.active = incoming.active;
  if(!out.rest && incoming.rest) out.rest = incoming.rest;
  return out;
}
function openImportSheet(data){
  var tasks = (data.tasks||[]).map(normalizeTask).filter(Boolean);
  var logs = (data.log||[]).filter(validLog);
  var gIn = data.gym && typeof data.gym === 'object' ? data.gym : null;
  var hasGym = !!(gIn && (((gIn.sessions||[]).length) || ((gIn.templates||[]).length) || ((gIn.exercises||[]).length)));
  var hasMoney = !!(data.money && ((((data.money.expenses||[]).length) || ((data.money.commits||[]).length))));
  var hasDiary = !!(data.diary && data.diary.entries && Object.keys(data.diary.entries).length);
  if(!tasks.length && !hasGym && !hasMoney && !hasDiary){
    showToast('الملف مش فيه حاجة أعرفها', '', null, 3000);
    $impFile.value = '';
    return;
  }
  var parts = [];
  if(tasks.length) parts.push(ar(tasks.length) + ' مهمة');
  if(hasMoney) parts.push('مصاريف');
  if(hasGym) parts.push('جيم');
  if(hasDiary) parts.push('يوميات');
  var summary = parts.join(' · ');
  $panel.innerHTML = '<div class="grab"></div>'
    + '<div class="shead"><h2>استيراد</h2><button type="button" class="x-btn" data-close>إلغاء</button></div>'
    + '<div class="slabel" style="margin-top:0">الملف فيه: ' + summary + '</div>'
    + '<div class="acts">'
    + '<button type="button" data-imp="merge">دمج مع اللي عندك<span>يضيف اللي مش موجود بس، ومش بيمسح حاجة</span></button>'
    + '<button type="button" data-imp="replace">استبدال كل حاجة<span>يمسح اللي عندك ويحط اللي في الملف</span></button>'
    + '</div>';
  $panel.querySelector('.acts').addEventListener('click', function(e){
    var b = e.target.closest('[data-imp]'); if(!b) return;
    var how = b.getAttribute('data-imp');
    closeSheet();
    setTimeout(function(){
      if(how === 'replace'){
        S.tasks = tasks; S.log = logs; S.timer = null;
        S.projects = Array.isArray(data.projects) ? data.projects : [];
        S.templates = Array.isArray(data.templates) ? data.templates : [];
        S.focusLog = Array.isArray(data.focusLog) ? data.focusLog : [];
      } else {
        if(Array.isArray(data.projects)){
          var pids = {};
          for(var pi=0;pi<S.projects.length;pi++) pids[S.projects[pi].id] = true;
          for(var pj=0;pj<data.projects.length;pj++){ if(!pids[data.projects[pj].id]) S.projects.push(data.projects[pj]); }
        }
        if(Array.isArray(data.templates)){
          var tids = {};
          for(var ti=0;ti<S.templates.length;ti++) tids[S.templates[ti].id] = true;
          for(var tj=0;tj<data.templates.length;tj++){ if(!tids[data.templates[tj].id]) S.templates.push(data.templates[tj]); }
        }
        if(Array.isArray(data.focusLog)) S.focusLog = S.focusLog.concat(data.focusLog);
        var ids = {};
        for(var i=0;i<S.tasks.length;i++) ids[S.tasks[i].id] = true;
        for(var j=0;j<tasks.length;j++){ if(!ids[tasks[j].id]) S.tasks.push(tasks[j]); }
        var seen = {};
        for(var q=0;q<S.log.length;q++) seen[logKey(S.log[q].tid, S.log[q].date)] = true;
        for(var r=0;r<logs.length;r++){ if(!seen[logKey(logs[r].tid, logs[r].date)]) S.log.push(logs[r]); }
      }
      if(gIn){
        try{
          if(how === 'replace'){
            localStorage.setItem('gym.v1', JSON.stringify(gIn));
          } else {
            var curG = null;
            try{ curG = JSON.parse(localStorage.getItem('gym.v1') || 'null'); }catch(e){}
            localStorage.setItem('gym.v1', JSON.stringify(mergeGym(curG, gIn)));
          }
          if(window.GYM && window.GYM.reload) window.GYM.reload();
        }catch(e){}
      }
      if(data.money){
        try{
          if(how === 'replace' || !localStorage.getItem('money.v1')){
            localStorage.setItem('money.v1', JSON.stringify(data.money));
          } else {
            var curM = JSON.parse(localStorage.getItem('money.v1') || 'null');
            if(curM){
              if(!(+curM.salary > 0) && +data.money.salary > 0) curM.salary = +data.money.salary;
              var incSave = data.money.save || {};
              if(!curM.save || typeof curM.save !== 'object') curM.save = {monthly:0, goal:0, saved:0, deadline:''};
              ['monthly','goal','saved'].forEach(function(k2){
                if(!(+curM.save[k2] > 0) && +incSave[k2] > 0) curM.save[k2] = +incSave[k2];
              });
              if(!curM.save.deadline && incSave.deadline) curM.save.deadline = incSave.deadline;
              if(!Array.isArray(curM.expenses)) curM.expenses = [];
              if(!Array.isArray(curM.commits)) curM.commits = [];
              var eids = {};
              curM.expenses.forEach(function(x){ if(x && x.id) eids[x.id] = true; });
              (data.money.expenses||[]).forEach(function(x){ if(x && x.id && !eids[x.id]){ curM.expenses.push(x); eids[x.id] = true; } });
              var cids = {};
              curM.commits.forEach(function(x){ if(x && x.id) cids[x.id] = true; });
              (data.money.commits||[]).forEach(function(x){ if(x && x.id && !cids[x.id]){ curM.commits.push(x); cids[x.id] = true; } });
              if(!Array.isArray(curM.recurs)) curM.recurs = [];
              var rids = {};
              curM.recurs.forEach(function(x){ if(x && x.id) rids[x.id] = true; });
              (data.money.recurs||[]).forEach(function(x){ if(x && x.id && !rids[x.id]){ curM.recurs.push(x); rids[x.id] = true; } });
              localStorage.setItem('money.v1', JSON.stringify(curM));
            }
          }
          if(window.MONEY && window.MONEY.reload) window.MONEY.reload();
        }catch(e){}
      }
      buildDoneSet(); save(); renderAll();
      if(window.DIARY && window.DIARY.importData && (data.diary || data.photos)){
        window.DIARY.importData({diary:data.diary, photos:data.photos}, how === 'merge').then(function(){
          showToast('تم الاستيراد', '', null, 2600);
        }).catch(function(){ showToast('تم الاستيراد', '', null, 2600); });
      } else {
        showToast('تم الاستيراد', '', null, 2600);
      }
    }, 160);
  });
  openSheet();
}
function doExport(kind){
  kind = kind || 'data';
  if(window.DIARY && window.DIARY.exportFull){
    showToast(kind === 'photos' ? 'بنجهز الصور…' : 'بنجهز النسخة…', '', null, 2000);
    window.DIARY.exportFull().then(function(pack){ doExportWith(pack, kind); }).catch(function(){ doExportWith(null, kind); });
    return;
  }
  doExportWith(null, kind);
}
function doExportWith(diaryPack, kind){
  kind = kind || 'data';
  var gymData = null;
  try{ gymData = JSON.parse(localStorage.getItem('gym.v1') || 'null'); }catch(e){}
  var moneyData = null;
  try{ moneyData = JSON.parse(localStorage.getItem('money.v1') || 'null'); }catch(e){}
  var payload = {app:'mihami', v:5, exportedAt:new Date().toISOString(), tasks:S.tasks, log:S.log,
    projects:S.projects, templates:S.templates, focusLog:S.focusLog, settings:S.settings, gym:gymData, money:moneyData};
  if(kind === 'photos'){
    payload = {app:'mihami-photos', v:1, exportedAt:new Date().toISOString(), photos:(diaryPack && diaryPack.photos) || []};
  } else {
    if(diaryPack){
      payload.diary = diaryPack.diary;
      var ph = (diaryPack.photos || []).length;
      if(ph) payload.photosNote = 'الصور في ملف لوحدها (' + ph + ')';
    }
  }
  var text = JSON.stringify(payload, null, 2);
  var name = (kind === 'photos' ? 'mihami-photos-' : 'mihami-data-') + todayK() + '.json';
  var file = null;
  try{ file = new File([text], name, {type:'application/json'}); }catch(e){}
  function download(){
    try{
      var url = URL.createObjectURL(new Blob([text], {type:'application/json'}));
      var a = document.createElement('a');
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function(){ URL.revokeObjectURL(url); }, 5000);
      showToast(kind === 'photos' ? 'اتعمل ملف الصور' : 'اتعمل ملف البيانات', '', null, 2600);
    }catch(e){
      showToast('المتصفح مش سايبني أصدّر', '', null, 3000);
    }
  }
  if(file && navigator.canShare && navigator.canShare({files:[file]})){
    navigator.share({files:[file], title:'نسخة من مهامي'}).then(function(){
      showToast('النسخة جاهزة', '', null, 2400);
    }).catch(download);
    return;
  }
  download();
}

/* ================= timer ================= */
var tickHandle = null;
function startTick(){
  if(tickHandle) return;
  tickHandle = setInterval(function(){
    if(!S.timer || S.timer.paused) return;
    var rem = S.timer.endsAt - Date.now();
    if(rem <= 0){
      clearInterval(tickHandle); tickHandle = null;
      S.timer.paused = true; S.timer.remain = 0;
      logFocus(S.timer.dur || 25, S.timer.tid, S.timer.date);
      save();
      if(view === 'focus') renderFocus();
      if(navigator.vibrate){ try{ navigator.vibrate([120,80,120]); }catch(e){} }
      return;
    }
    var el = document.querySelector('[data-clock="' + S.timer.tid + '"]');
    if(el) el.textContent = arClock(rem);
  }, 500);
}
function logFocus(mins, tid, date){
  if(!mins || mins < 1) return;
  var entry = {at:Date.now(), mins:Math.round(mins)};
  if(tid){ entry.tid = tid; entry.date = date || null; }
  S.focusLog.push(entry);
  save();
}
function timerStart(t, date){
  var dur = S.settings.dur || 25;
  S.timer = {tid:t.id, date:date, endsAt:Date.now() + dur*60000, paused:false, remain:dur*60000, dur:dur, startedAt:Date.now()};
  save(); renderFocus(); startTick();
}
function timerPause(t){
  if(!S.timer) return;
  if(S.timer.paused){
    S.timer.endsAt = Date.now() + (S.timer.remain || 0);
    S.timer.paused = false;
    startTick();
  } else {
    S.timer.remain = Math.max(0, S.timer.endsAt - Date.now());
    S.timer.paused = true;
  }
  save(); renderFocus();
}
function timerStop(){ S.timer = null; save(); if(view === 'focus') renderFocus(); }

/* ================= press helper ================= */
function bindPress(container, onLong){
  var timer = null, fired = false, xy = null, el = null;
  container.addEventListener('pointerdown', function(e){
    if(e.target.closest('[data-tdrag]')) return;
    var row = e.target.closest('[data-row],[data-habit]');
    if(!row) return;
    el = row; fired = false; xy = [e.clientX, e.clientY];
    clearTimeout(timer);
    timer = setTimeout(function(){
      fired = true;
      row.classList.remove('press');
      var id = row.getAttribute('data-tid') || row.getAttribute('data-habit');
      var t = findTask(id);
      if(t) onLong(t);
    }, 460);
    setTimeout(function(){ if(xy && !fired) row.classList.add('press'); }, 90);
  });
  container.addEventListener('pointermove', function(e){
    if(!xy) return;
    if(Math.abs(e.clientX - xy[0]) > 9 || Math.abs(e.clientY - xy[1]) > 9){
      clearTimeout(timer);
      if(el) el.classList.remove('press');
      xy = null;
    }
  });
  function end(){ clearTimeout(timer); if(el) el.classList.remove('press'); xy = null; }
  container.addEventListener('pointerup', end);
  container.addEventListener('pointercancel', end);
  container.addEventListener('contextmenu', function(e){ e.preventDefault(); });
  return { consumed: function(){ var f = fired; fired = false; return f; } };
}
var listPress = bindPress($list, openActions);

/* ===== سحب لترتيب المهام داخل نفس المجموعة ===== */
var taskDragMoved = 0;
function startTaskDrag(ev, key){
  var row = ev.target.closest('[data-row]');
  if(!row) return;
  var rows = [].slice.call($list.querySelectorAll('.row[data-row]'));
  var idx = rows.indexOf(row);
  if(idx < 0) return;
  var startY = ev.clientY, rect = row.getBoundingClientRect();
  var h = rect.height || 64;
  var ghost = row.cloneNode(true);
  ghost.style.cssText = 'position:fixed;left:' + rect.left + 'px;top:' + rect.top + 'px;width:' + rect.width + 'px;z-index:9999;pointer-events:none;margin:0;border-radius:16px;box-shadow:0 8px 24px rgba(0,0,0,.16);background:#fff;opacity:.96';
  document.body.appendChild(ghost);
  row.style.opacity = '.3';
  var target = idx;
  function onMove(e2){
    var dy = e2.clientY - startY;
    ghost.style.transform = 'translateY(' + dy + 'px)';
    target = Math.max(0, Math.min(rows.length - 1, idx + Math.round(dy / h)));
  }
  function onUp(){
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', onUp);
    document.removeEventListener('pointercancel', onUp);
    if(ghost.parentNode) ghost.parentNode.removeChild(ghost);
    row.style.opacity = '';
    taskDragMoved = 1;
    if(target !== idx) applyTaskOrder(rows.map(function(r2){ return r2.getAttribute('data-tid'); }), idx, target);
  }
  document.addEventListener('pointermove', onMove);
  document.addEventListener('pointerup', onUp);
  document.addEventListener('pointercancel', onUp);
  if(ev.preventDefault) ev.preventDefault();
}
function applyTaskOrder(order, from, to){
  var ids = order.slice();
  var moved = ids.splice(from, 1)[0];
  ids.splice(to, 0, moved);
  for(var i = 0; i < ids.length; i++){
    var t = findTask(ids[i]);
    if(t) t.ord = i + 1;
  }
  save(); renderAll();
}
document.addEventListener('pointerdown', function(){ taskDragMoved = 0; }, true);
document.addEventListener('pointerdown', function(e){
  var h = e.target.closest('[data-tdrag]');
  if(!h) return;
  startTaskDrag(e, h.getAttribute('data-tdrag'));
}, true);
document.addEventListener('click', function(e){
  if(!taskDragMoved) return;
  taskDragMoved = 0;
  e.stopPropagation(); e.preventDefault();
}, true);
var habitPress = bindPress($habitList, openActions);

/* ================= events ================= */
document.getElementById('mods').addEventListener('click', function(e){
  var b = e.target.closest('[data-mod]'); if(!b) return;
  var m = b.getAttribute('data-mod');
  if(m === 'tasks'){ setView('tasks', {listOnly:true}); return; }
  if(m === 'gym'){ setView('gym'); return; }
  if(m === 'focus'){ setView('focus'); return; }
  if(m === 'habits'){ setView('habits'); return; }
});

$week.addEventListener('click', function(e){
  var b = e.target.closest('[data-day]'); if(!b) return;
  sel = dOf(b.getAttribute('data-day'));
  renderTasks();
});

$list.addEventListener('click', function(e){
  if(e.target.closest('[data-selx]')){ exitSelect(); return; }
  if(e.target.closest('[data-seldel]')){ bulkDelete(); return; }
  if(e.target.closest('[data-selall]')){
    var all = {};
    S.tasks.forEach(function(t){ all[t.id] = true; });
    selIds = selCount() === S.tasks.length ? {} : all;
    renderList();
    return;
  }
  if(selMode){
    var row = e.target.closest('[data-selid]');
    if(row){
      var id = row.getAttribute('data-selid');
      if(selIds[id]) delete selIds[id]; else selIds[id] = true;
      renderList();
    }
    e.preventDefault(); e.stopPropagation();
    return;
  }
  if(listPress.consumed()){ e.preventDefault(); e.stopPropagation(); return; }
  var st = e.target.closest('[data-subtoggle]');
  if(st){
    var sid = st.getAttribute('data-subtoggle');
    if(openSubs[sid]) delete openSubs[sid]; else openSubs[sid] = true;
    renderList();
    return;
  }
  var sd = e.target.closest('[data-sdone]');
  if(sd){
    e.preventDefault();
    e.stopPropagation();
    var parts = sd.getAttribute('data-sdone').split('|');
    var tk2 = findTask(parts[0]);
    if(tk2 && tk2.sub && tk2.sub[+parts[1]]){
      tk2.sub[+parts[1]].done = !tk2.sub[+parts[1]].done;
      save(); renderList();
      if(navigator.vibrate){ try{ navigator.vibrate(8); }catch(e2){} }
    }
    return;
  }
  var cb = e.target.closest('[data-cb]');
  if(cb){ e.preventDefault(); toggleDone(cb.getAttribute('data-cb')); return; }
  var row = e.target.closest('[data-row]');
  if(row){
    var t = findTask(row.getAttribute('data-tid'));
    if(t) openAdd(t);
  }
});

$banner.addEventListener('click', function(e){
  if(e.target.hasAttribute && e.target.hasAttribute('data-banner-x')){
    if(new Date().getHours() < 12 && S.settings.lastSummary !== todayK()){
      S.settings.lastSummary = todayK(); save();
    } else {
      bannerDismissed = true;
    }
    renderBanner();
    return;
  }
  if(e.target.closest('[data-review]')){ openReview(); return; }
  var sg = e.target.closest('[data-sug-start]');
  if(sg){
    var t = findTask(sg.getAttribute('data-sug-start'));
    if(t){ setView('focus'); timerStart(t, t.date); }
  }
});

$focusList.addEventListener('click', function(e){
  var b;
  if((b = e.target.closest('[data-dur]'))){
    S.settings.dur = +b.getAttribute('data-dur'); save(); renderFocus(); return;
  }
  var card = e.target.closest('[data-fcard]');
  if(!card) return;
  var tid = card.getAttribute('data-fcard'), date = card.getAttribute('data-date');
  var t = findTask(tid);
  if(!t) return;
  if((b = e.target.closest('[data-tstart]'))){ timerStart(t, date); return; }
  if((b = e.target.closest('[data-tpause]'))){ timerPause(t); return; }
  if((b = e.target.closest('[data-tstop]'))){ timerStop(); return; }
  if((b = e.target.closest('[data-tdone]'))){
    if(S.timer && S.timer.startedAt){
      var mins = (Date.now() - S.timer.startedAt) / 60000;
      logFocus(Math.min(mins, S.timer.dur || 25), tid, date);
    }
    S.timer = null; save();
    var key = tid + '@' + date;
    commitDone(t, date);
    renderAll();
    showToast('خلصت "' + t.title + '"', 'تراجع', function(){
      undoDone(tid, date, date);
      renderAll();
    });
    return;
  }
  openAdd(t);
});

$habitList.addEventListener('click', function(e){
  if(habitPress.consumed()){ e.preventDefault(); e.stopPropagation(); return; }
  var chk = e.target.closest('[data-hcheck]');
  if(chk){
    var card = chk.closest('.habit');
    toggleHabit(chk.getAttribute('data-hcheck'), card);
    return;
  }
  var h = e.target.closest('[data-habit]');
  if(h){
    var t = findTask(h.getAttribute('data-habit'));
    if(t) openAdd(t);
  }
});

$tabs.addEventListener('click', function(e){
  var b = e.target.closest('[data-view]'); if(!b) return;
  var v = b.getAttribute('data-view');
  if(v === 'home'){ setView('tasks', {listOnly:false}); return; }
  if(v === 'tasks'){ setView('tasks', {listOnly:true}); return; }
  setView(v);
});
$fab.addEventListener('click', function(){
  var def = (window.MONEY && window.MONEY.defaultAdd) ? window.MONEY.defaultAdd() : 'task';
  if(def === 'expense'){ window.MONEY.add(); return; }
  if(def === 'task'){ openAdd(null); return; }
  openAddChoice();
});
document.getElementById('moreBtn').addEventListener('click', openMore);
var addBtnEl = document.getElementById('addBtn');
if(addBtnEl) addBtnEl.addEventListener('click', function(){ openAddChoice(); });
$setList.addEventListener('click', function(e){
  var b = e.target.closest('[data-set]'); if(!b) return;
  var k = b.getAttribute('data-set');
  if(k === 'backup'){ openBackup(); return; }
  if(k === 'moneyset'){ if(window.MONEY) window.MONEY.settings(); return; }
  if(k === 'goal'){ openGoal(); return; }
  if(k === 'starter'){ openStarter(); return; }
  if(k === 'wipe'){ openWipe(); return; }
  if(k === 'push'){
    if(!window.PUSH) return;
    if(PUSH.isOn()){
      PUSH.unsubscribe().then(function(){ showToast('التنبيهات اتقفلت','مش هتوصلك تنبيهات مواعيد',null,2500); renderSettings(); });
    } else {
      showToast('بنجهّز التنبيهات…','',null,2000);
      PUSH.subscribe().then(function(r){
        if(r.ok){ showToast('التنبيهات اتفعّلت','هتوصلك تنبيه على وقت كل مهمة ليها معاد',null,3500); }
        else { showToast(r.msg,'',null,4500); }
        renderSettings();
      }).catch(function(){ showToast('مش عرفت أفعّل التنبيهات','جرّب تاني بعد شوية',null,3500); renderSettings(); });
    }
    return;
  }
  setView(k);
});
if($badge) $badge.addEventListener('click', function(){ setView('stats'); });
document.getElementById('habitAdd').addEventListener('click', function(){ openAdd(null, {habit:true}); });
document.getElementById('projAdd').addEventListener('click', openProjectAdd);
document.getElementById('tplAdd').addEventListener('click', openTemplateAdd);
document.addEventListener('change', function(e){
  var el = e.target;
  if(!el || !el.closest) return;
  var field = el.closest('.field.set');
  if(!field) return;
  var span = field.querySelector('span');
  if(!span) return;
  if(el.type === 'date'){
    span.textContent = el.value ? (window.APP && window.APP.dateLabel ? window.APP.dateLabel(el.value) : el.value) : 'اختار التاريخ';
  } else if(el.type === 'month'){
    span.textContent = el.value ? el.value : 'اختار الشهر';
  }
}, true);
document.addEventListener('input', function(e){
  var el = e.target;
  if(!el || !el.closest || (el.type !== 'date' && el.type !== 'month')) return;
  var field = el.closest('.field.set');
  if(!field) return;
  var span = field.querySelector('span');
  if(!span) return;
  if(el.type === 'date') span.textContent = el.value ? (window.APP && window.APP.dateLabel ? window.APP.dateLabel(el.value) : el.value) : 'اختار التاريخ';
  else span.textContent = el.value ? el.value : 'اختار الشهر';
}, true);
document.addEventListener('click', function(e){
  if(e.target.closest('[data-mback]')) goBack();
  if(e.target.closest('#pasteFab')){ if(window.MONEY) window.MONEY.paste(); }
});
document.addEventListener('gymhome', function(){ goBack(); });
document.addEventListener('diaryhome', function(){ goBack(); });
document.addEventListener('click', function(e){
  if(!e.target.closest('[data-weekrecap]')) return;
  if(!(window.DIARY && window.DIARY.openWeek)) return;
  window.DIARY.markWeekSeen();
  setView('diary');
  setTimeout(function(){ window.DIARY.openWeek(); }, 260);
});
document.addEventListener('click', function(e){
  var b = e.target.closest('[data-jamtake]');
  if(!b) return;
  if(window.MONEY && window.MONEY.takeJam){
    window.MONEY.takeJam(b.getAttribute('data-jamtake'));
    renderBanner(); renderAll();
    showToast('مبروك، القبض اتسجل', '', null, 3000);
  }
});
document.addEventListener('click', function(e){
  if(e.target.closest('[data-statslink]')){ setView('stats'); return; }
  if(e.target.closest('[data-alltasks]')){ setView('tasks', {listOnly:true}); return; }
});
var backs = document.querySelectorAll('[data-back]');
for(var bi=0;bi<backs.length;bi++){
  backs[bi].addEventListener('click', function(){ goBack(); });
}
$projList.addEventListener('click', function(e){
  var b = e.target.closest('[data-proj]'); if(!b) return;
  var pj = findProject(b.getAttribute('data-proj'));
  if(pj) openProjectSheet(pj);
});
$tplList.addEventListener('click', function(e){
  var add = e.target.closest('[data-tpl-add]');
  if(add){
    var tp = null;
    for(var i=0;i<S.templates.length;i++){ if(S.templates[i].id === add.getAttribute('data-tpl-add')) tp = S.templates[i]; }
    if(!tp) return;
    var d = kOf(midnight(new Date()));
    for(var j=0;j<tp.items.length;j++){
      var it = tp.items[j];
      S.tasks.push({id:uid(), title:it.title, cat:CATS[it.cat]?it.cat:'work', time:it.time||null, repeat:null,
        date:d, habit:false, start:d, createdAt:Date.now(), best:0, sub:[], projectId:null});
    }
    save(); renderAll(); setView('tasks');
    showToast('اتضافت ' + ar(tp.items.length) + ' مهام', '', null, 2800);
    return;
  }
  var del = e.target.closest('[data-tpl-del]');
  if(del){
    var id = del.getAttribute('data-tpl-del');
    S.templates = S.templates.filter(function(x){ return x.id !== id; });
    save(); renderTemplates();
    return;
  }
});
$statsList.addEventListener('click', function(e){
  if(e.target.closest('[data-goal]')) openGoal();
});
$archInput.addEventListener('input', function(){ archQuery = $archInput.value; renderArchive(); });
$archChips.addEventListener('click', function(e){
  var b = e.target.closest('[data-af]'); if(!b) return;
  archFilter = b.getAttribute('data-af');
  renderArchive();
});
$archList.addEventListener('click', function(e){
  var row = e.target.closest('[data-arow]'); if(!row) return;
  var t = findTask(row.getAttribute('data-arow'));
  if(t) openAdd(t);
});
document.getElementById('expBtn').addEventListener('click', function(){ doExport('data'); });
if(navigator.storage && navigator.storage.persist){
  try{ navigator.storage.persist().catch(function(){}); }catch(e){}
}
document.getElementById('impBtn').addEventListener('click', function(){ document.getElementById('impFile').click(); });
document.getElementById('impFile').addEventListener('change', function(){
  var f = this.files && this.files[0];
  if(!f) return;
  var r = new FileReader();
  r.onload = function(){
    var data = null;
    try{ data = JSON.parse(String(r.result)); }catch(e){}
    document.getElementById('impFile').value = '';
    if(data && data.app === 'mihami-photos'){
      if(!Array.isArray(data.photos) || !data.photos.length){ showToast('الملف فيه صور', 'مفيش صور جوّاه', null, 3000); return; }
      showToast('بنجهز الصور…', '', null, 2000);
      if(window.DIARY && window.DIARY.importData){
        window.DIARY.importData({photos:data.photos}, true).then(function(){ showToast('اتضاف ' + ar(data.photos.length) + ' صورة', '', null, 3000); })
          .catch(function(){ showToast('مش عرفت أضيف الصور', '', null, 3000); });
      }
      return;
    }
    if(!data || !Array.isArray(data.tasks)){ showToast('الملف مش صالح', '', null, 3000); return; }
    openImportSheet(data);
  };
  r.readAsText(f);
});

/* keyboard-aware layout */
function syncKb(){
  var vv = window.visualViewport;
  var h = vv ? vv.height : window.innerHeight;
  var off = vv ? (vv.offsetTop || 0) : 0;
  var kb = Math.max(0, Math.round(window.innerHeight - h - off));
  document.documentElement.style.setProperty('--kb', kb + 'px');
  document.documentElement.style.setProperty('--vv', Math.round(h) + 'px');
}
if(window.visualViewport){
  window.visualViewport.addEventListener('resize', syncKb);
  window.visualViewport.addEventListener('scroll', syncKb);
}
window.addEventListener('resize', syncKb);
window.addEventListener('orientationchange', syncKb);
syncKb();

function keepFieldVisible(el){
  if(!el) return;
  var box = el.closest('.panel') || el.closest('.gym-body') || el.closest('.list');
  if(!box) return;
  var r = el.getBoundingClientRect(), br = box.getBoundingClientRect();
  var topPad = box.classList.contains('panel') ? 64 : 18;
  if(r.bottom > br.bottom - 16) box.scrollTop += (r.bottom - br.bottom) + 24;
  else if(r.top < br.top + topPad) box.scrollTop -= (br.top + topPad) - r.top;
}
document.addEventListener('focusin', function(e){
  var t = e.target;
  if(!t || !t.matches || !t.matches('input, textarea, select')) return;
  syncKb();
  setTimeout(function(){ syncKb(); keepFieldVisible(t); }, 120);
  setTimeout(function(){ keepFieldVisible(t); }, 380);
});
document.addEventListener('focusout', function(){ setTimeout(syncKb, 120); });
document.addEventListener('keydown', function(e){ if(e.key === 'Escape' && sheetOpen) closeSheet(); });

/* ================= views ================= */
var viewStack = [], listOnly = false;
function setView(v, opts){
  opts = opts || {};
  var prev = view;
  if(!opts.noPush && prev !== v){
    viewStack.push({v:prev, listOnly:listOnly});
    if(viewStack.length > 24) viewStack.shift();
  }
  if(opts.listOnly !== undefined) listOnly = !!opts.listOnly;
  view = v;
  var all = ['tasks','focus','habits','gym','money','diary','search','stats','archive','projects','templates','settings'];
  for(var i=0;i<all.length;i++){
    var el = document.getElementById('v-' + all[i]);
    if(el) el.classList.toggle('on', all[i] === v);
  }
  var tabView;
  if(v === 'gym') tabView = 'home';
  else if(v === 'money') tabView = 'money';
  else if(v === 'diary') tabView = 'diary';
  else if(v === 'search') tabView = 'home';
  else if(v === 'settings') tabView = 'settings';
  else if(v === 'tasks') tabView = listOnly ? 'tasks' : 'home';
  else tabView = 'settings';
  var tabs = $tabs.querySelectorAll('.tab');
  for(var j=0;j<tabs.length;j++) tabs[j].classList.toggle('on', tabs[j].getAttribute('data-view') === tabView);
  if(v === 'focus'){ renderFocus(); if(S.timer && !S.timer.paused) startTick(); }
  if(v === 'habits') renderHabits();
  if(v === 'stats') renderStats();
  if(v === 'archive') renderArchive();
  if(v === 'projects') renderProjects();
  if(v === 'templates') renderTemplates();
  if(v === 'settings') renderSettings();
  if(v === 'search'){ renderSearch(); setTimeout(function(){ var i = document.getElementById('gsInput'); if(i) i.focus(); }, 120); }
  if(v === 'tasks'){ renderList(); renderHomeStats(); renderBanner(); }
  document.body.classList.toggle('list-only', v === 'tasks' && listOnly);
  document.body.classList.toggle('home-mode', v === 'tasks' && !listOnly);
  document.body.classList.toggle('money-mode', v === 'money');
  document.body.classList.toggle('has-fab', v === 'tasks' || v === 'money');
  document.dispatchEvent(new CustomEvent('viewchange', {detail:{view:v}}));
  var list = document.querySelector('#v-' + v + ' .list');
  if(list) list.scrollTop = 0;
  var vEl = document.getElementById('v-' + v);
  if(vEl) vEl.scrollTop = 0;
  if(v === 'gym' && window.GYM && window.GYM.top) window.GYM.top();
}
function goBack(){
  var st = viewStack.pop();
  if(st){ setView(st.v, {noPush:true, listOnly:st.listOnly}); return; }
  setView('tasks', {noPush:true, listOnly:false});
}


/* ================= بحث شامل ================= */
var gsQuery = '', gsFilter = 'all';
function gsChips(){
  var opts = [['all','الكل'],['tasks','مهام'],['projects','مشاريع'],['templates','قوالب'],['money','مصاريف'],['gym','جيم'],['diary','يوميات']];
  var h = '';
  for(var i=0;i<opts.length;i++){
    h += '<button type="button" class="chip' + (gsFilter===opts[i][0]?' on':'') + '" data-gsf="' + opts[i][0] + '">' + opts[i][1] + '</button>';
  }
  return h;
}
function gsMoney(q){
  var out = [];
  var m = null;
  try{ m = JSON.parse(localStorage.getItem('money.v1') || 'null'); }catch(e){}
  if(!m) return out;
  (m.expenses || []).forEach(function(e){
    var hay = String(e.note || '') + ' ' + String(e.cat || '') + ' ' + String(e.amount || '');
    if(hay.indexOf(q) >= 0) out.push(e);
  });
  return out.sort(function(a,b){ return (b.at||0)-(a.at||0); }).slice(0, 12);
}
function renderSearch(){
  var $c = document.getElementById('gsChips'), $l = document.getElementById('gsList');
  if(!$c || !$l) return;
  $c.innerHTML = gsChips();
  var q = gsQuery.trim();
  if(!q){
    $l.innerHTML = '<div class="empty"><h3>دوّر على أي حاجة</h3><p>اكتب اسم مهمة، أو حاجة صرفتها، أو تمرين، أو كلمة من يومياتك.</p></div>';
    return;
  }
  var groups = [];
  if(gsFilter === 'all' || gsFilter === 'tasks'){
    var tk = [];
    S.tasks.forEach(function(t){
      if((t.title||'').indexOf(q) >= 0) tk.push(t);
    });
    if(tk.length) groups.push({k:'tasks', label:'مهام', items:tk.slice(0,8).map(function(t){
      return {id:t.id, t1:t.title, t2:(CATS[t.cat]||CATS.work).name + (isDone(t.id,t.date)?' · خلصت':' · '+fullDateLabel(t.date))};
    })});
  }
  if(gsFilter === 'all' || gsFilter === 'projects'){
    var px = [];
    S.projects.forEach(function(pr){
      var hay = (pr.name || '') + ' ' + (pr.note || '');
      if(hay.indexOf(q) >= 0) px.push(pr);
    });
    if(px.length) groups.push({k:'projects', label:'مشاريع', items:px.slice(0,8).map(function(pr){
      var n = 0, done = 0;
      S.tasks.forEach(function(t){ if(t.projectId === pr.id){ n++; if(isDone(t.id, t.date)) done++; } });
      return {id:pr.id, t1:pr.name, t2:ar(done) + ' من ' + ar(n) + ' مهمة'};
    })});
  }
  if(gsFilter === 'all' || gsFilter === 'templates'){
    var tx = [];
    S.templates.forEach(function(tp){
      var hay = (tp.name || '') + ' ' + (tp.items || []).map(function(it){ return it && it.title ? it.title : ''; }).join(' ');
      if(hay.indexOf(q) >= 0) tx.push(tp);
    });
    if(tx.length) groups.push({k:'templates', label:'قوالب', items:tx.slice(0,8).map(function(tp){
      return {id:tp.id, t1:tp.name, t2:ar((tp.items || []).length) + ' مهمة جاهزة'};
    })});
  }
  if(gsFilter === 'all' || gsFilter === 'money'){
    var mx = gsMoney(q);
    if(mx.length) groups.push({k:'money', label:'مصاريف', items:mx.map(function(e){
      var ed = e.date && /^\d{4}-\d{2}-\d{2}$/.test(e.date) ? dOf(e.date) : new Date();
      return {id:e.id, t1:(e.note || e.cat || 'مصروف'), t2:(e.cat||'غير مصنف') + ' · ' + ar(Math.round(e.amount)) + ' ج.م · ' + ar(ed.getDate()) + ' ' + MONTHS[ed.getMonth()]};
    })});
  }
  if((gsFilter === 'all' || gsFilter === 'gym') && window.GYM && window.GYM.search){
    var gx = window.GYM.search(q) || [];
    if(gx.length) groups.push({k:'gym', label:'جيم', items:gx.slice(0,8).map(function(s){
      var d = new Date(s.at || Date.now());
      return {id:s.id, t1:s.name, t2:ar(s.sets) + ' سِت · ' + ar(d.getDate()) + ' ' + MONTHS[d.getMonth()] + (s.ex && s.ex.length ? ' · ' + s.ex.join('، ') : '')};
    })});
  }
  if((gsFilter === 'all' || gsFilter === 'diary') && window.DIARY && window.DIARY.search){
    var dx = window.DIARY.search(q) || [];
    if(dx.length) groups.push({k:'diary', label:'يوميات', items:dx.slice(0,8).map(function(d){
      return {id:d.date, t1:snippet2(d.text || 'يوم فيفوريت', 70), t2:fullDateLabel(d.date) + (d.photos ? ' · ' + ar(d.photos) + ' صورة' : '')};
    })});
  }
  if(!groups.length){
    $l.innerHTML = '<div class="empty"><h3>مفيش نتيجة</h3><p>جرّب كلمة أقصر أو غيّر الفلتر.</p></div>';
    return;
  }
  var html = '';
  for(var g=0;g<groups.length;g++){
    var gr = groups[g];
    html += '<div class="ghead"><span>' + gr.label + '</span><b>' + ar(gr.items.length) + '</b></div><div class="group">';
    for(var i=0;i<gr.items.length;i++){
      var it = gr.items[i];
      html += '<button type="button" class="row gs-row" data-gs="' + gr.k + '|' + esc(it.id) + '">'
        + '<div class="t"><div class="x">' + esc(it.t1) + '</div><div class="s">' + esc(it.t2) + '</div></div>'
        + '</button>';
    }
    html += '</div>';
  }
  $l.innerHTML = html;
}
function snippet2(t, n){ t = String(t||'').replace(/\s+/g,' ').trim(); return t.length > n ? t.slice(0,n) + '…' : t; }
document.getElementById('searchPill').addEventListener('click', function(){ setView('search'); });
document.getElementById('gsInput').addEventListener('input', function(){ gsQuery = this.value; renderSearch(); });
document.getElementById('gsChips').addEventListener('click', function(e){
  var b = e.target.closest('[data-gsf]'); if(!b) return;
  gsFilter = b.getAttribute('data-gsf');
  renderSearch();
});
document.getElementById('gsList').addEventListener('click', function(e){
  var b = e.target.closest('[data-gs]'); if(!b) return;
  var parts = b.getAttribute('data-gs').split('|');
  var kind = parts[0], id = parts.slice(1).join('|');
  if(kind === 'tasks'){ var t = findTask(id); if(t) openAdd(t); return; }
  if(kind === 'projects'){ setView('projects'); return; }
  if(kind === 'templates'){ setView('templates'); return; }
  if(kind === 'money'){ if(window.MONEY && window.MONEY.openExpense) window.MONEY.openExpense(id); return; }
  if(kind === 'diary'){ if(window.DIARY && window.DIARY.openDay) window.DIARY.openDay(id); return; }
  if(kind === 'gym'){ openGymSession(id); return; }
});
function openGymSession(id){
  var g = null;
  try{ g = JSON.parse(localStorage.getItem('gym.v1') || 'null'); }catch(e){}
  if(!g || !g.sessions) return;
  var s = null;
  g.sessions.forEach(function(x){ if(x.id === id) s = x; });
  if(!s) return;
  var d = new Date(s.startedAt || Date.now());
  var rows = '';
  (s.entries || []).forEach(function(e){
    var sets = (e.sets||[]).map(function(x){ return ar(x.w || '٠') + '×' + ar(x.r || '٠'); }).join(' · ');
    rows += '<div class="hist-row"><b>' + sets + '</b><span>' + esc(e.exId || '') + '</span></div>';
  });
  $panel.innerHTML = '<div class="grab"></div>'
    + '<div class="shead"><h2>' + esc(s.name || 'تمرين') + '</h2><button type="button" class="x-btn" data-close>إغلاق</button></div>'
    + '<div class="gcard"><h3>' + ar(d.getDate()) + ' ' + MONTHS[d.getMonth()] + '</h3><p>' + ar((s.entries||[]).length) + ' تمرين في الجلسة</p>' + rows + '</div>'
    + '<button type="button" class="primary" data-gymgo>افتح الجيم</button>';
  $panel.querySelector('[data-gymgo]').addEventListener('click', function(){ closeSheet(); setTimeout(function(){ setView('gym'); }, 200); });
  openSheet();
}

/* ================= starter data ================= */
function dayK(n){ var d = new Date(); return kOf(new Date(d.getFullYear(), d.getMonth(), d.getDate()+n)); }
function monthK(n){
  var d = new Date(), m = new Date(d.getFullYear(), d.getMonth()+n, 1);
  return m.getFullYear()+'-'+((m.getMonth()+1)<10?'0':'')+(m.getMonth()+1);
}
function hasAnyData(){
  if(S.tasks.length || S.log.length || S.projects.length || S.templates.length) return true;
  try{ var m = JSON.parse(localStorage.getItem('money.v1')||'null');
    if(m){
      if((m.expenses||[]).length) return true;
      var cs = m.commits||[];
      for(var i=0;i<cs.length;i++){ if(!/^c[1-4]$/.test(String(cs[i].id||''))) return true; }
    }
  }catch(e){}
  try{ var g = JSON.parse(localStorage.getItem('gym.v1')||'null');
    if(g && ((g.sessions||[]).length)) return true; }catch(e){}
  return false;
}
function buildStarter(){
  var tk = dayK(0), tm = dayK(1), yd = dayK(-1), now = Date.now();
  var tasks = [
    {id:'st1', title:'تسليم تقرير المشروع', cat:'work', time:'14:00', repeat:null, date:tk, habit:false, start:tk, createdAt:now-9000, best:0, projectId:'sp1',
      sub:[{id:'st1a', title:'راجع الأرقام مع المحاسب', done:true},
           {id:'st1b', title:'اكتب الملخص التنفيذي', done:false},
           {id:'st1c', title:'ابعته على إيميل الإدارة', done:false}]},
    {id:'st2', title:'اجتماع مع فريق التصميم', cat:'work', time:'10:30', repeat:null, date:tm, habit:false, start:tm, createdAt:now-8000, best:0, projectId:'sp1', sub:[]},
    {id:'st3', title:'دفع فاتورة النت', cat:'work', time:'18:00', repeat:null, date:yd, habit:false, start:yd, createdAt:now-7000, best:0, projectId:null, sub:[]},
    {id:'st4', title:'كلم صاحب الشقة عن التسريب', cat:'personal', time:'19:00', repeat:null, date:tm, habit:false, start:tm, createdAt:now-6000, best:0, projectId:'sp2', sub:[]},
    {id:'st5', title:'جيم — دفع', cat:'health', time:'07:00', repeat:{type:'weekly', days:[1,3,5]}, date:tk, habit:true, habitMode:'week', perWeek:3, start:tk, createdAt:now-5000, best:0, projectId:null, sub:[]},
    {id:'st6', title:'قراءة ٢٠ صفحة', cat:'learn', time:'22:00', repeat:{type:'daily'}, date:tk, habit:true, habitMode:'daily', perWeek:3, start:tk, createdAt:now-4000, best:0, projectId:null, sub:[]},
    {id:'st7', title:'مفيش سجاير', cat:'health', time:null, repeat:{type:'daily'}, date:tk, habit:true, habitMode:'quit', perWeek:3, start:tk, createdAt:now-3000, best:0, projectId:null, sub:[]}
  ];
  var log = [];
  var past = [
    [-1, 'مراجعة الكود مع يوسف', 'work', 10],
    [-1, 'تمرين صدر', 'health', 19],
    [-1, 'قراءة ٢٠ صفحة', 'learn', 22],
    [-2, 'اجتماع أسبوعي', 'work', 11],
    [-2, 'قراءة ٢٠ صفحة', 'learn', 22],
    [-3, 'دفع فاتورة الكهربا', 'work', 9],
    [-3, 'قراءة ٢٠ صفحة', 'learn', 22],
    [-4, 'تمرين ظهر', 'health', 19],
    [-4, 'قراءة ٢٠ صفحة', 'learn', 22],
    [-5, 'قراءة ٢٠ صفحة', 'learn', 22]
  ];
  for(var i=0;i<past.length;i++){
    var d = past[i][0], hour = past[i][3];
    log.push({tid:'sh'+i, date:dayK(d), at:new Date(Date.now()+d*864e5).setHours(hour, 20, 0, 0), cat:past[i][2], title:past[i][1]});
  }
  var focusLog = [
    {at:Date.now()-864e5, mins:25, tid:'st1', date:tk},
    {at:Date.now()-2*864e5, mins:45},
    {at:Date.now()-3*864e5, mins:25},
    {at:Date.now()-4*864e5, mins:50},
    {at:Date.now()-5*864e5, mins:25}
  ];
  var appData = {
    tasks: tasks, log: log,
    projects: [{id:'sp1', name:'شغل', createdAt:now-20000}, {id:'sp2', name:'بيت', createdAt:now-19000}],
    templates: [{id:'stp1', name:'صبح المنصورة', items:[{title:'مراجعة الإيميلات', cat:'work', time:null}, {title:'٢٠ دقيقة قراءة', cat:'learn', time:null}, {title:'مكالمة مع البيت', cat:'personal', time:null}]}],
    focusLog: focusLog,
    settings: {lastCat:'work', lastSummary:null, reviewDone:null, weekGoal:{type:'tasks', value:10}, dur:25},
    timer: null
  };
  var curMonth = monthK(0);
  var exp = [
    [2, 'سوبر ماركت', 840, 'أكل'], [3, 'بنزين', 420, 'مواصلات'], [5, 'كافيه مع أحمد', 130, 'خروج'],
    [6, 'فاتورة الكهربا', 310, 'فواتير'], [8, 'فراخ وخضار', 265, 'أكل'], [9, 'أوبر', 95, 'مواصلات'],
    [11, 'صيدلية', 180, 'صحة'], [12, 'مطعم كشري', 120, 'أكل'], [13, 'مكمل بروتين', 520, 'جيم'],
    [15, 'قهوة الصبح', 45, 'أكل'], [17, 'حلاق', 80, ''], [18, 'سينما', 160, 'خروج'],
    [20, 'بقالة', 390, 'أكل'], [22, 'شحن الموبايل', 100, 'فواتير'], [25, 'هدية لأمي', 650, 'تاني'],
    [27, 'تاكسي', 70, 'مواصلات'], [29, 'عشاء بره', 240, 'أكل']
  ];
  var expenses = [];
  for(var j=0;j<exp.length;j++){
    var mday = exp[j][0];
    if(mday > new Date().getDate()) continue;
    var dd = new Date(); dd.setDate(mday);
    expenses.push({id:'sx'+j, amount:exp[j][2], cat:exp[j][3], note:exp[j][1], date:kOf(dd), at:dd.getTime(), source:'manual'});
  }
  var moneyData = {
    salary: 18000,
    save: {monthly: 2500, goal: 20000, saved: 9500, deadline: monthK(8)+'-28'},
    commits: [
      {id:'sc1', name:'إيجار الشقة', amount:4500, day:1, paidMonth:curMonth, jam3eya:false, payout:0, payoutMonth:'', months:0, receivedAt:null},
      {id:'sc2', name:'نت البيت', amount:350, day:13, paidMonth:null, jam3eya:false, payout:0, payoutMonth:'', months:0, receivedAt:null},
      {id:'sc3', name:'اشتراك الجيم', amount:400, day:5, paidMonth:curMonth, jam3eya:false, payout:0, payoutMonth:'', months:0, receivedAt:null},
      {id:'sc4', name:'جمعية الشغل', amount:1000, day:5, paidMonth:null, jam3eya:true, payout:12000, payoutMonth:monthK(5), months:10, receivedAt:null}
    ],
    expenses: expenses,
    defaultAdd: 'ask'
  };
  var d3 = Date.now()-3*864e5, d1 = Date.now()-864e5;
  var gymData = {
    exercises: [],
    templates: [
      {id:'sgt1', name:'دفع', ex:['ex0','ex1','ex3']},
      {id:'sgt2', name:'سحب', ex:['ex5','ex6','ex9']}
    ],
    sessions: [
      {id:'sgs1', name:'دفع', startedAt:d3, endedAt:d3+55*60000, entries:[
        {exId:'ex0', sets:[{w:'60', r:'10', done:true}, {w:'65', r:'8', done:true}, {w:'65', r:'7', done:true}]},
        {exId:'ex1', sets:[{w:'40', r:'12', done:true}, {w:'45', r:'10', done:true}]},
        {exId:'ex3', sets:[{w:'20', r:'12', done:true}, {w:'22', r:'10', done:true}]}
      ]},
      {id:'sgs2', name:'سحب', startedAt:d1, endedAt:d1+50*60000, entries:[
        {exId:'ex5', sets:[{w:'0', r:'8', done:true}, {w:'0', r:'7', done:true}]},
        {exId:'ex6', sets:[{w:'45', r:'12', done:true}, {w:'50', r:'10', done:true}]},
        {exId:'ex9', sets:[{w:'25', r:'12', done:true}, {w:'27', r:'10', done:true}]}
      ]}
    ],
    body: [], active: null, rest: 90
  };
  return {app:appData, money:moneyData, gym:gymData};
}
function openStarter(){
  var busy = hasAnyData();
  $panel.innerHTML = '<div class="grab"></div>'
    + '<div class="shead"><h2>بيانات جاهزة</h2><button type="button" class="x-btn" data-close>إلغاء</button></div>'
    + '<div class="acts" style="border:0;padding:0">'
    +   '<div class="subempty" style="padding:0 2px 12px;text-align:right;line-height:1.9">هيتحط في التطبيق: ٤ مهام منهم واحدة بثلاث خطوات، ٣ عادات (واحدة أسبوعية وواحدة بتبطلها)، روتين جيم بتمرينين متسجلين، مصاريف الشهر كلها ببند واحد من غير تصنيف، وإعدادات المرتب والتحويش والجمعية.</div>'
    +   (busy ? '<div class="subempty" style="padding:0 2px 12px;text-align:right;color:#c2410c">عندك بيانات بالفعل — البيانات الجاهزة هتستبدلها.</div>' : '')
    +   '<button type="button" class="primary" data-starter-go>' + (busy ? 'استبدل بياناتي' : 'املا التطبيق') + '</button>'
    + '</div>';
  $panel.querySelector('[data-starter-go]').addEventListener('click', function(){
    var d = buildStarter();
    try{
      localStorage.setItem('tasks.v2', JSON.stringify(d.app));
      localStorage.setItem('money.v1', JSON.stringify(d.money));
      var g = d.gym;
      try{
        var old = JSON.parse(localStorage.getItem('gym.v1')||'null');
        if(old && Array.isArray(old.exercises) && old.exercises.length) g.exercises = old.exercises;
      }catch(e){}
      localStorage.setItem('gym.v1', JSON.stringify(g));
    }catch(e){}
    closeSheet();
    location.reload();
  });
  openSheet();
}
function openWipe(){
  $panel.innerHTML = '<div class="grab"></div>'
    + '<div class="shead"><h2>امسح كل البيانات</h2><button type="button" class="x-btn" data-close>إلغاء</button></div>'
    + '<div class="subempty" style="padding:0 2px 12px;text-align:right;line-height:1.9">هتمسح كل المهام والإنجاز والمشاريع والقوالب والمصاريف والجيم واليوميات بصورها وكل الريكابات المحفوظة من الجهاز. مفيش رجوع بعد كده.</div>'
    + '<button type="button" class="danger" data-wipe-go>امسح كل حاجة</button>';
  $panel.querySelector('[data-wipe-go]').addEventListener('click', function(){
    try{
      localStorage.setItem('tasks.v2', JSON.stringify({tasks:[], log:[], projects:[], templates:[], focusLog:[], settings:{lastCat:'work', lastSummary:null, reviewDone:null, weekGoal:{type:'tasks', value:10}, dur:25}, timer:null}));
      localStorage.setItem('money.v1', JSON.stringify({salary:0, save:{monthly:0, goal:0, saved:0, deadline:''}, commits:[], expenses:[], defaultAdd:'ask'}));
      localStorage.setItem('diary.v1', JSON.stringify({entries:{}, recaps:{}, filter:null, weekSeen:null}));
      var g = null;
      try{ g = JSON.parse(localStorage.getItem('gym.v1')||'null'); }catch(e){}
      localStorage.setItem('gym.v1', JSON.stringify({exercises:(g&&g.exercises)||[], templates:(g&&g.templates)||[], sessions:[], body:[], active:null, rest:90}));
    }catch(e){}
    var done = function(){ closeSheet(); location.reload(); };
    try{
      if(window.DIARY && window.DIARY.clearAll){ window.DIARY.clearAll().then(done).catch(done); return; }
    }catch(e){}
    done();
  });
  openSheet();
}

function renderSettings(){
  var rows = [
    ['stats','الإحصائيات','نسبة الإنجاز وأحسن وقت وتركيز كل مشروع'],
    ['habits','العادات','سلسلتك وهدف الأسبوع'],
    ['focus','التركيز','جلسة مربوطة بمهمة ومؤقت'],
    ['projects','المشاريع','كل مشروع ونسبة إنجازه'],
    ['templates','القوالب','مجموعة مهام بضغطة'],
    ['archive','البحث والأرشيف','كل حاجة خلصتها أو لسه']
  ];
  var tools = [
    ['backup','نسخة احتياطية','تصدير كل حاجة أو استيرادها'],
    ['moneyset','إعدادات المصاريف','المرتب وهدف التحويش وزرار +'],
    ['goal','هدف الأسبوع','مهام أو ساعات تركيز']
  ];
  var html = '<div class="set-sec"><div class="slabel" style="margin-top:0">المتابعة</div>';
  for(var i=0;i<rows.length;i++){
    html += '<button type="button" class="set-row" data-set="' + rows[i][0] + '"><span class="sr-t">' + rows[i][1] + '</span><span class="sr-s">' + rows[i][2] + '</span></button>';
  }
  html += '</div><div class="set-sec"><div class="slabel" style="margin-top:0">البيانات والتفضيلات</div>';
  for(var j=0;j<tools.length;j++){
    html += '<button type="button" class="set-row" data-set="' + tools[j][0] + '"><span class="sr-t">' + tools[j][1] + '</span><span class="sr-s">' + tools[j][2] + '</span></button>';
  }
  html += '</div><div class="set-sec"><div class="slabel" style="margin-top:0">التنبيهات</div>'
    + '<button type="button" class="set-row" data-set="push"><span class="sr-t">تنبيهات المواعيد</span><span class="sr-s">' + (window.PUSH ? PUSH.label() : 'مقفولة') + '</span></button>'
    + '</div><div class="set-sec"><div class="slabel" style="margin-top:0">البيانات</div>'
    + '<button type="button" class="set-row" data-set="starter"><span class="sr-t">ابدأ ببيانات جاهزة</span><span class="sr-s">مهام وعادات ومصاريف وجيم تقدر تعدّلهم</span></button>'
    + '<button type="button" class="set-row" data-set="wipe"><span class="sr-t">امسح كل البيانات</span><span class="sr-s">يرجّع التطبيق فاضي</span></button>'
    + '</div><div class="set-sec"><div class="slabel" style="margin-top:0">عن التطبيق</div>'
    + '<div class="set-note">مهامي · نسخة ٤ · شغال من غير إنترنت وبيحفظ على الجهاز.</div></div>';
  $setList.innerHTML = html;
}

window.APP = {
  refresh: function(){ renderAll(); },
  refreshLater: refreshLater,
  dateLabel: function(k){ return dateLabel(k); },
  data: function(){ return {tasks:S.tasks, log:S.log}; },
  scheduled: function(t,k){ return isScheduled(t,k); },
  banner: function(){ renderBanner(); },
  openSheet: openSheet,
  review: openReview,
  closeSheet: closeSheet,
  showToast: showToast,
  panel: $panel,
  ar: ar,
  esc: esc,
  setView: setView
};

/* ================= boot ================= */
load();
buildDoneSet();
if(trimmedOnLoad){ trimmedOnLoad = false; try{ save(); }catch(e){} }
var recoveredFocus = 0;
if(S.timer && !S.timer.paused && S.timer.endsAt <= Date.now()){
  var rmins = Math.round(S.timer.dur || S.settings.dur || 25);
  if(rmins > 0){ logFocus(rmins, S.timer.tid, S.timer.date); recoveredFocus = rmins; }
  S.timer = null;
  save();
}
renderTasks();
setView('tasks');
if(recoveredFocus){
  setTimeout(function(){
    showToast('اتسجلت جلسة تركيز ' + ar(recoveredFocus) + ' دقيقة', 'كانت خلصت والتطبيق مقفول', null, 4200);
  }, 800);
}

if('serviceWorker' in navigator){
  window.addEventListener('load', function(){
    navigator.serviceWorker.register('sw.js').catch(function(){});
  });
}
/* ===== تنبيهات المواعيد: Cloudflare Worker + Web Push ===== */
var PUSHAPI = 'https://tasks-reminders.fathy196tasks.workers.dev';
var PUSHKEY = 'BImqdutfdQLhQn8TzLTE_swC3zBLM6L-yWUWPkGsfnMWv8K_dqfX2tc-M4aT4lDtGWmXX302CtYn_WNky7Hs2Xw';
var PUSH = (function(){
  var _t = null;
  function b64u(str){
    str = String(str).replace(/-/g, '+').replace(/_/g, '/');
    while(str.length % 4) str += '=';
    var bin = atob(str), out = new Uint8Array(bin.length);
    for(var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function supported(){
    return !!(navigator.serviceWorker && window.PushManager && window.Notification);
  }
  function standalone(){
    return (navigator.standalone === true) || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  }
  function isOn(){
    return !!(S.settings && S.settings.push) && supported() && Notification.permission === 'granted';
  }
  function label(){
    if(!supported()) return 'المتصفح ده مش بيدعم الإشعارات';
    if(S.settings && S.settings.push && Notification.permission === 'denied') return 'مرفوضة من إعدادات الآيفون';
    if(isOn()) return 'مفعّلة · تنبيه على وقت كل مهمة';
    return 'مقفولة · اضغط للتفعيل';
  }
  var VER = 'v52';
  function items(){
    var out = [], now = Date.now(), max = now + 14 * 86400000, grace = now - 30 * 60000;
    var today = kOf(new Date());
    for(var i = 0; i < S.tasks.length; i++){
      var t = S.tasks[i];
      if(t.done || !t.time) continue;
      var parts = String(t.time).split(':'), hh = +parts[0] || 0, mm = +parts[1] || 0;
      if(!t.repeat){
        var d = dOf(t.date); if(!d) continue;
        var ts = d.getTime() + hh * 3600000 + mm * 60000;
        if(ts > grace && ts < max) out.push({id: t.id, title: t.title, due: ts});
      } else {
        for(var j = 0; j <= 14; j++){
          var k = kOf(addD(dOf(today), j));
          if(!isScheduled(t, k)) continue;
          var ts2 = dOf(k).getTime() + hh * 3600000 + mm * 60000;
          if(ts2 > grace && ts2 < max){ out.push({id: t.id + ':' + k, title: t.title, due: ts2}); }
          break;
        }
      }
      if(out.length >= 400) break;
    }
    return out;
  }
  function sync(){
    if(!isOn()) return Promise.resolve(false);
    var body = {items: items(), tz: 'Africa/Cairo', v: VER};
    return fetch(PUSHAPI + '/sync', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(body)})
      .then(function(r){ return r.ok; }).catch(function(){ return false; });
  }
  function touch(){
    if(!isOn()) return;
    clearTimeout(_t);
    _t = setTimeout(function(){ sync(); }, 800);
  }
  /* لما التطبيق يتقفل أو يروح للخلفية: نبعت المواعيد على طول قبل ما يتوقف */
  function flush(){
    if(!isOn()) return;
    try{
      var body = JSON.stringify({items: items(), tz: 'Africa/Cairo', v: VER});
      fetch(PUSHAPI + '/sync', {method: 'POST', headers: {'content-type': 'application/json'}, body: body, keepalive: true}).catch(function(){});
    }catch(e){}
  }
  function deviceId(){
    if(!S.settings.deviceId){
      S.settings.deviceId = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      try{ save(); }catch(e){}
    }
    return S.settings.deviceId;
  }
  function regReady(){
    return navigator.serviceWorker.getRegistration().then(function(r){
      if(r) return r;
      return navigator.serviceWorker.ready;
    });
  }
  function subscribe(){
    if(!supported()) return Promise.resolve({ok: false, msg: 'المتصفح ده مش بيدعم الإشعارات'});
    if(!standalone()) return Promise.resolve({ok: false, msg: 'ضيف التطبيق على الشاشة الرئيسية الأول. الإشعارات على الآيفون بتشتغل من التطبيق المتثبت بس'});
    var perm = Notification.permission === 'granted' ? Promise.resolve('granted') : Notification.requestPermission();
    return perm.then(function(p){
      if(p !== 'granted') return {ok: false, msg: 'لازم توافق على الإشعارات من النافذة اللي هتظهر'};
      return regReady().then(function(reg){
        return reg.pushManager.getSubscription().then(function(sub){
          if(sub) return sub;
          return reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: b64u(PUSHKEY)});
        }).then(function(sub){
          var sj = sub.toJSON();
          sj.device = deviceId();
          return fetch(PUSHAPI + '/subscribe', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(sj)})
            .then(function(r){
              if(!r.ok) throw new Error('sub ' + r.status);
              S.settings.push = true; save();
              return sync().then(function(){ return {ok: true}; });
            });
        });
      });
    }).catch(function(e){ return {ok: false, msg: 'مش عرفت أفعّل التنبيهات. جرّب تاني'}; });
  }
  function unsubscribe(){
    return regReady().then(function(reg){ return reg.pushManager.getSubscription(); }).then(function(sub){
      if(sub) return sub.unsubscribe();
    }).then(function(){
      S.settings.push = false; save();
      return fetch(PUSHAPI + '/sync', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({items: [], tz: 'Africa/Cairo'})});
    }).catch(function(){ S.settings.push = false; save(); });
  }
  document.addEventListener('visibilitychange', function(){ if(document.visibilityState === 'hidden') flush(); });
  window.addEventListener('pagehide', flush);
  function refreshSub(){
    if(!isOn()) return;
    regReady().then(function(reg){ return reg.pushManager.getSubscription(); }).then(function(sub){
      if(!sub) return;
      var sj = sub.toJSON(); sj.device = deviceId();
      return fetch(PUSHAPI + '/subscribe', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(sj)})
        .then(function(){ return sync(); });
    }).catch(function(){});
  }
  setTimeout(function(){ try{ refreshSub(); }catch(e){} }, 4000);
  return {supported: supported, isOn: isOn, label: label, subscribe: subscribe, unsubscribe: unsubscribe, sync: sync, touch: touch, flush: flush, items: items};
})();
window.PUSH = PUSH;

/* تحديث النسخة: بنسأل السيرفر عن sw جديد كل ما التطبيق يفتح، وبعمل reload لما ياخد مكانه */
(function swUpdates(){
  if(!('serviceWorker' in navigator)) return;
  var reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', function(){
    if(reloading) return;
    reloading = true;
    try{ location.reload(); }catch(e){}
  });
  function check(){
    try{
      navigator.serviceWorker.getRegistration().then(function(r){ if(r && r.update) r.update(); }).catch(function(){});
    }catch(e){}
  }
  check();
  document.addEventListener('visibilitychange', function(){ if(document.visibilityState === 'visible') check(); });
  setInterval(check, 30 * 60 * 1000);
})();
})();
