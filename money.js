(function(){
'use strict';

var KEY = 'money.v1';
var M = null;
var ui = {view:'expenses', cat:null};

var ARD = ['٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];
function ar(v){ return String(v).replace(/[0-9]/g, function(d){ return ARD[+d]; }); }
function p2(n){ return (n<10?'0':'')+n; }
function esc(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function uid(){ return 'm'+Date.now().toString(36)+Math.random().toString(36).slice(2,5); }
function kOf(d){ return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate()); }
function monthKey(d){ return d.getFullYear()+'-'+p2(d.getMonth()+1); }
var MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
function num(v){ return ar(Math.round(v).toLocaleString('en-US').replace(/,/g,'٬')); }
function money(v){ return num(v) + ' ج.م'; }
function APP(){ return window.APP || {}; }
function toast(t){ if(APP().showToast) APP().showToast(t, '', null, 2400); }

var CATS = ['أكل','مواصلات','خروج','فواتير','تحويش','جيم','صحة','تاني'];
var SUGGEST = [
  [['كشري','مطعم','كافيه','قهوة','غدا','فطار','عشاء','سوبر','بقالة','خضار','لحمة','فراخ'],'أكل'],
  [['أوبر','كريم','مترو','تاكسي','بنزين','ميكروباص','أتوبيس'],'مواصلات'],
  [['سينما','قهوة','خروجة','مول','حفلة','بلايستيشن'],'خروج'],
  [['فاتورة','كهربا','غاز','نت','اشتراك','انترنت','موبايل'],'فواتير'],
  [['جيم','نادي','تمرين'],'جيم'],
  [['دوا','صيدلية','دكتور','تحاليل'],'صحة']
];

function defaults(){
  return {
    salary: 0,
    save: {monthly: 0, goal: 0, saved: 0, deadline: ''},
    commits: [],
    recurs: [],
    savings: [],
    goldPrice: 0,
    recSkip: {},
    expenses: [],
    defaultAdd: 'ask'
  };
}
function load(){
  var raw = null;
  try{ raw = localStorage.getItem(KEY); }catch(e){}
  if(!raw){ M = defaults(); save(); return; }
  try{
    var o = JSON.parse(raw);
    var d = defaults();
    M = {
      salary: (o.salary === 0 || o.salary === '0') ? 0 : (+o.salary || d.salary),
      save: (function(){
        var sv = Object.assign({}, d.save, o.save || {});
        sv.monthly = +sv.monthly || 0;
        sv.goal = +sv.goal || 0;
        sv.saved = +sv.saved || 0;
        return sv;
      })(),
      commits: Array.isArray(o.commits) ? o.commits.map(function(c){ return {id:c.id||('c'+Math.random().toString(36).slice(2,6)), name:String(c.name||''), amount:(+c.amount||0), day:(+c.day||1), paid:(function(){ var pm = {}; if(c && c.paid && typeof c.paid === 'object'){ Object.keys(c.paid).forEach(function(k){ if(/^\d{4}-\d{2}$/.test(k) && c.paid[k]) pm[k] = true; }); } else if(c && /^\d{4}-\d{2}$/.test(String(c.paidMonth || ''))){ pm[String(c.paidMonth)] = true; } return pm; })(), kind:(c && (c.kind === 'saving' || c.kind === 'jam3eya')) ? c.kind : (c && c.jam3eya ? 'jam3eya' : 'expense'), fromMonthly:!!(c && c.fromMonthly), jam3eya:!!c.jam3eya, payout:(+c.payout||0), payoutMonth:(/^\d{4}-\d{2}$/.test(String(c.payoutMonth||'')) ? c.payoutMonth : ''), startMonth:(/^\d{4}-\d{2}$/.test(String(c.startMonth||'')) ? c.startMonth : ''), months:(+c.months||0), receivedAt:(c.receivedAt||null)}; }) : d.commits,
      recurs: Array.isArray(o.recurs) ? o.recurs.map(normalizeRec).filter(Boolean) : d.recurs,
      savings: Array.isArray(o.savings) ? o.savings.map(normalizeSaving).filter(Boolean) : d.savings,
      goldPrice: +o.goldPrice || 0,
      recSkip: (o.recSkip && typeof o.recSkip === 'object' && !Array.isArray(o.recSkip)) ? o.recSkip : {},
      expenses: Array.isArray(o.expenses) ? o.expenses : [],
      defaultAdd: (o.defaultAdd === 'expense' || o.defaultAdd === 'task') ? o.defaultAdd : 'ask'
    };
  }catch(e){ M = defaults(); }
  if((+M.save.saved || 0) > 0){
    M.savings.push({id:'mig' + Date.now().toString(36), type:'cash', amount:+M.save.saved, date:kOf(new Date()), note:'المتحوّش اللي كان في الإعدادات'});
    M.save.saved = 0;
  }
  if((+M.save.monthly || 0) > 0){
    var hadM = false;
    M.commits.forEach(function(c){ if(c.fromMonthly) hadM = true; });
    if(!hadM){
      M.commits.push({id:'mon' + Date.now().toString(36), name:'تحويش شهري', amount:+M.save.monthly, day:1, paid:{}, kind:'saving', fromMonthly:true, jam3eya:false, payout:0, payoutMonth:'', startMonth:'', months:0, receivedAt:null});
    }
    M.save.monthly = 0;
  }
  runRecurring();
  save();
}
function save(){ try{ localStorage.setItem(KEY, JSON.stringify(M)); }catch(e){} if(window.APP && window.APP.refreshLater) window.APP.refreshLater(); }

/* ---------- recurring expenses ---------- */
var DAY_SHORT = ['س','ح','ن','ث','ر','خ','ج'];
function normalizeRec(r){
  if(!r || typeof r !== 'object') return null;
  var days = Array.isArray(r.days) ? r.days.map(function(x){ return +x; }).filter(function(x){ return x >= 0 && x <= 6; }) : [];
  days = days.filter(function(x, i){ return days.indexOf(x) === i; }).sort(function(a, b){ return a - b; });
  return {
    id: r.id || ('r' + Math.random().toString(36).slice(2, 7)),
    name: String(r.name || 'مصروف متكرر'),
    amount: +r.amount || 0,
    cat: CATS.indexOf(r.cat) >= 0 ? r.cat : '',
    days: days.length ? days : [0, 1, 2, 3, 4],
    startDate: /^\d{4}-\d{2}-\d{2}$/.test(r.startDate || '') ? r.startDate : kOf(new Date()),
    active: r.active !== false
  };
}
function daysSummary(days){
  if(!days || !days.length) return 'مفيش أيام';
  if(days.length === 7) return 'كل يوم';
  var sorted = days.slice().sort(function(a, b){ return a - b; });
  var runs = [], run = [sorted[0]];
  for(var i = 1; i < sorted.length; i++){
    if(sorted[i] === sorted[i - 1] + 1) run.push(sorted[i]);
    else { runs.push(run); run = [sorted[i]]; }
  }
  runs.push(run);
  return runs.map(function(g){
    if(g.length === 1) return DAY_SHORT[g[0]];
    if(g.length === 2) return DAY_SHORT[g[0]] + ' و' + DAY_SHORT[g[1]];
    return DAY_SHORT[g[0]] + '–' + DAY_SHORT[g[g.length - 1]];
  }).join('، ');
}
function recLogged(recId, k){
  for(var i = 0; i < M.expenses.length; i++){
    var e = M.expenses[i];
    if(e && e.recId === recId && e.date === k) return e;
  }
  return null;
}
function runRecurring(){
  if(!M || !Array.isArray(M.recurs) || !M.recurs.length) return 0;
  var today = kOf(new Date());
  var made = 0;
  M.recurs.forEach(function(r){
    if(!r || r.active === false || !r.days || !r.days.length) return;
    var start = r.startDate || today;
    if(start > today) return;
    var cur = new Date(start + 'T00:00:00');
    var end = new Date(today + 'T00:00:00');
    var guard = 0;
    while(cur <= end && guard++ < 200){
      var k = kOf(cur);
      if(r.days.indexOf(cur.getDay()) >= 0 && !recLogged(r.id, k) && !(M.recSkip && M.recSkip[r.id + '|' + k])){
        M.expenses.push({id:uid(), amount:+r.amount || 0, cat:r.cat || '', note:r.name || '', date:k,
          at:new Date(k + 'T12:00:00').getTime(), source:'rec', recId:r.id});
        made++;
      }
      cur.setDate(cur.getDate() + 1);
    }
  });
  if(made) save();
  return made;
}
function moveCommit(id, to){
  var from = -1;
  for(var i=0;i<M.commits.length;i++){ if(M.commits[i].id === id) from = i; }
  if(from < 0) return false;
  to = Math.max(0, Math.min(M.commits.length - 1, to));
  if(to === from) return false;
  var c = M.commits.splice(from, 1)[0];
  M.commits.splice(to, 0, c);
  save(); render();
  if(window.APP && window.APP.refresh) window.APP.refresh();
  return true;
}
var dragMoved = 0;
function startCommitDrag(ev, id){
  var row = ev.target.closest('[data-commit]');
  if(!row) return;
  var list = row.parentNode;
  var rows = [].slice.call(list.querySelectorAll('[data-commit]'));
  var idx = rows.indexOf(row);
  if(idx < 0) return;
  var startY = ev.clientY;
  var h = row.getBoundingClientRect().height || 60;
  var rect = row.getBoundingClientRect();
  var ghost = row.cloneNode(true);
  ghost.className = row.className + ' drag-ghost';
  ghost.style.cssText = 'position:fixed;left:' + rect.left + 'px;top:' + rect.top + 'px;width:' + rect.width + 'px;z-index:9999;pointer-events:none;margin:0';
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
    dragMoved = Date.now();
    if(target !== idx) moveCommit(id, target);
  }
  document.addEventListener('pointermove', onMove);
  document.addEventListener('pointerup', onUp);
  document.addEventListener('pointercancel', onUp);
  if(ev.preventDefault) ev.preventDefault();
}
function openRecSheet(id){
  var A = APP(); if(!A.openSheet) return;
  var r = null;
  for(var i = 0; i < (M.recurs || []).length; i++){ if(M.recurs[i].id === id) r = M.recurs[i]; }
  var isNew = !r;
  var catSel = r ? r.cat : '';
  var days = r ? r.days.slice() : [0, 1, 2, 3, 4];
  var catChips = '', dayChips = '';
  for(var c = 0; c < CATS.length; c++){
    catChips += '<button type="button" class="cat money-cat' + (CATS[c] === catSel ? ' on' : '') + '" data-rcat="' + CATS[c] + '">' + CATS[c] + '</button>';
  }
  for(var d = 0; d < 7; d++){
    dayChips += '<button type="button" class="cat money-cat' + (days.indexOf(d) >= 0 ? ' on' : '') + '" data-rday="' + d + '">' + DAY_SHORT[d] + '</button>';
  }
  A.panel.innerHTML = '<div class="grab"></div>'
    + '<div class="shead"><h2>' + (isNew ? 'مصروف متكرر' : 'المصروف المتكرر') + '</h2><button type="button" class="x-btn" data-close>إلغاء</button></div>'
    + '<div class="slabel" style="margin-top:0">الاسم</div>'
    + '<input class="inp" id="rName" type="text" placeholder="مثلاً مواصلات الشغل" value="' + (r ? esc(r.name) : '') + '">'
    + '<div class="slabel">المبلغ الافتراضي</div>'
    + '<input class="inp" id="rAmt" type="text" inputmode="decimal" placeholder="المبلغ بالجنيه" value="' + (r && r.amount ? r.amount : '') + '">'
    + '<div class="slabel">البند</div>'
    + '<div class="money-cats" id="rCats">' + catChips + '</div>'
    + '<div class="slabel">الأيام</div>'
    + '<div class="reps" id="rPresets" style="margin-bottom:8px">'
    +   '<button type="button" class="rep" data-rpreset="work">أيام الشغل</button>'
    +   '<button type="button" class="rep" data-rpreset="all">كل يوم</button>'
    +   '<button type="button" class="rep" data-rpreset="weekend">الويكند</button>'
    + '</div>'
    + '<div class="money-cats" id="rDays">' + dayChips + '</div>'
    + '<div class="slabel" id="rDaysNote">بيتسجل: ' + daysSummary(days) + '</div>'
    + '<div class="mrow" style="margin-top:14px"><span class="ml">شغال</span><span class="sw"><input type="checkbox" id="rActive"' + ((!r || r.active !== false) ? ' checked' : '') + '><i></i></span></div>'
    + '<div class="slabel">بيتسجل لوحده في الأيام دي، وبتحسب في الشهر مرة واحدة</div>'
    + '<button type="button" class="primary" id="rSave">حفظ</button>'
    + (isNew ? '' : '<button type="button" class="addrow-btn" id="rOneDay">+ سجّل مصروف في يوم معين</button>')
    + (isNew ? '' : '<button type="button" class="danger" id="rDel">حذف القاعدة</button>');
  A.panel.querySelector('#rCats').addEventListener('click', function(ev){
    var b = ev.target.closest('[data-rcat]'); if(!b) return;
    catSel = b.getAttribute('data-rcat');
    var all = A.panel.querySelectorAll('#rCats .cat');
    for(var j = 0; j < all.length; j++) all[j].classList.toggle('on', all[j] === b);
  });
  var daysNote = A.panel.querySelector('#rDaysNote');
  function paintDays(){
    var chips = A.panel.querySelectorAll('#rDays [data-rday]');
    for(var q = 0; q < chips.length; q++){ chips[q].classList.toggle('on', days.indexOf(+chips[q].getAttribute('data-rday')) >= 0); }
    if(daysNote) daysNote.textContent = 'بيتسجل: ' + daysSummary(days);
  }
  A.panel.querySelector('#rDays').addEventListener('click', function(ev){
    var b = ev.target.closest('[data-rday]'); if(!b) return;
    var dv = +b.getAttribute('data-rday');
    var at = days.indexOf(dv);
    if(at >= 0){
      if(days.length === 1){ b.classList.add('shake'); setTimeout(function(){ b.classList.remove('shake'); }, 420); return; }
      days.splice(at, 1);
    } else { days.push(dv); }
    paintDays();
  });
  A.panel.querySelector('#rPresets').addEventListener('click', function(ev){
    var b = ev.target.closest('[data-rpreset]'); if(!b) return;
    var kind = b.getAttribute('data-rpreset');
    days = kind === 'work' ? [0,1,2,3,4] : (kind === 'weekend' ? [5,6] : [0,1,2,3,4,5,6]);
    var all = A.panel.querySelectorAll('#rPresets .rep');
    for(var q2 = 0; q2 < all.length; q2++) all[q2].classList.toggle('on', all[q2] === b);
    paintDays();
  });
  A.panel.querySelector('#rSave').addEventListener('click', function(){
    var nm = A.panel.querySelector('#rName').value.trim();
    if(!nm){ A.panel.querySelector('#rName').classList.add('shake'); return; }
    var av = moneyNum(A.panel.querySelector('#rAmt').value);
    if(!av.ok){ moneyWarn('المبلغ مش مفهوم — اكتب رقم بس'); A.panel.querySelector('#rAmt').classList.add('shake'); return; }
    if(av.value <= 0){ moneyWarn('المبلغ لازم يكون أكبر من صفر'); return; }
    var act = A.panel.querySelector('#rActive').checked;
    days = days.slice().sort(function(a, b){ return a - b; });
    if(isNew){
      M.recurs = M.recurs || [];
      M.recurs.push(normalizeRec({id:'r' + Date.now().toString(36), name:nm, amount:av.value, cat:catSel, days:days,
        startDate:kOf(new Date()), active:act}));
    } else {
      var daysChanged = days.join(',') !== r.days.join(',');
      r.name = nm; r.amount = av.value; r.cat = catSel; r.days = days; r.active = act;
      if(daysChanged){
        r.startDate = kOf(new Date());
        M.recSkip = M.recSkip || {};
        Object.keys(M.recSkip).forEach(function(key){ if(key.indexOf(r.id + '|') === 0) delete M.recSkip[key]; });
      }
    }
    runRecurring();
    save(); A.closeSheet(); render();
    if(window.APP && window.APP.refresh) window.APP.refresh();
    toast(isNew ? 'اتضاف المصروف المتكرر' : 'اتحفظ');
  });
  if(!isNew){
    A.panel.querySelector('#rOneDay').addEventListener('click', function(){ openRecDay(r.id); });
    A.panel.querySelector('#rDel').addEventListener('click', function(){
      M.recurs = (M.recurs || []).filter(function(x){ return x.id !== r.id; });
      save(); A.closeSheet(); render();
      if(window.APP && window.APP.refresh) window.APP.refresh();
      toast('اتشالت القاعدة، والمصاريف اللي اتسجلت فضلت');
    });
  }
  A.openSheet();
}
function openRecDay(recId){
  var A = APP(); if(!A.openSheet) return;
  var r = null;
  for(var i = 0; i < (M.recurs || []).length; i++){ if(M.recurs[i].id === recId) r = M.recurs[i]; }
  if(!r) return;
  var today = kOf(new Date());
  A.panel.innerHTML = '<div class="grab"></div>'
    + '<div class="shead"><h2>مصروف في يوم معين</h2><button type="button" class="x-btn" data-close>إلغاء</button></div>'
    + '<div class="slabel" style="margin-top:0">' + esc(r.name) + '</div>'
    + '<label class="field set"><span id="rdLabel">النهارده</span><input type="date" id="rdDate" value="' + today + '"></label>'
    + '<div class="slabel">المبلغ في اليوم ده</div>'
    + '<input class="inp" id="rdAmt" type="text" inputmode="decimal" value="' + (r.amount || '') + '">'
    + '<button type="button" class="primary" id="rdSave">سجّل</button>';
  var dEl = A.panel.querySelector('#rdDate');
  var lab = A.panel.querySelector('#rdLabel');
  dEl.addEventListener('change', function(){ lab.textContent = dEl.value ? arDateLabel(dEl.value) : 'اختار اليوم'; });
  A.panel.querySelector('#rdSave').addEventListener('click', function(){
    var k = dEl.value;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(k)){ toast('اختار اليوم'); return; }
    var av = moneyNum(A.panel.querySelector('#rdAmt').value);
    if(!av.ok || av.value <= 0){ moneyWarn('المبلغ مش مفهوم — اكتب رقم بس'); A.panel.querySelector('#rdAmt').classList.add('shake'); return; }
    var ex = recLogged(r.id, k);
    if(ex){ ex.amount = av.value; ex.cat = r.cat || ex.cat; ex.note = r.name; }
    else {
      M.expenses.push({id:uid(), amount:av.value, cat:r.cat || '', note:r.name, date:k,
        at:new Date(k + 'T12:00:00').getTime(), source:'rec', recId:r.id});
    }
    save(); A.closeSheet(); render();
    if(window.APP && window.APP.refresh) window.APP.refresh();
    toast(ex ? 'اتعدّل مبلغ اليوم ده' : 'اتسجل المصروف');
  });
  A.openSheet();
}

/* ---------- arithmetic ---------- */
var viewMon = monthKey(new Date());
function isCurMon(){ return viewMon === monthKey(new Date()); }
function shiftMon(n){
  var y = +viewMon.slice(0,4), m = (+viewMon.slice(5,7) - 1) + n;
  y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
  var k = y + '-' + ((m+1) < 10 ? '0' : '') + (m+1);
  if(k > monthKey(new Date())) return false;
  viewMon = k;
  return true;
}
function monLabel(k){ return MONTHS[(+String(k).slice(5,7) || 1) - 1] + ' ' + ar(String(k).slice(0,4)); }
function monthExpenses(){
  var mk = viewMon;
  return M.expenses.filter(function(e){ return (e.date||'').slice(0,7) === mk; });
}
function spentMonth(){
  var s = 0;
  monthExpenses().forEach(function(e){ s += +e.amount || 0; });
  return s;
}
function spentToday(){
  var t = kOf(new Date()), s = 0;
  M.expenses.forEach(function(e){ if(e.date === t) s += +e.amount || 0; });
  return s;
}
function moneyNum(str){
  var raw = String(str == null ? '' : str).trim();
  if(!raw) return {ok:false, why:'empty'};
  var t = asciiDigits(raw)
    .replace(/[٬,\s]/g, '')
    .replace(/٫/g, '.')
    .replace(/(جنيه|جنية|ج\.م|EGP|LE)/gi, '');
  if(!/^\d+(\.\d{1,2})?$/.test(t)) return {ok:false, why:'format'};
  var v = parseFloat(t);
  if(!isFinite(v)) return {ok:false, why:'format'};
  return {ok:true, value:v};
}
function moneyWarn(msg){
  var A = APP();
  if(A.showToast) A.showToast(msg, '', null, 3400);
}
function arDateLabel(k){
  var p = String(k).split('-');
  if(p.length < 3) return '';
  return ar(p[2]) + ' ' + MONTHS[(+p[1] || 1) - 1] + ' ' + ar(p[0]);
}
function moneySanity(){
  var sal = +M.salary || 0, goal = +M.save.goal || 0, saved = +M.save.saved || 0;
  if(goal > 0 && sal > 0 && goal > sal * 12) return 'هدف التحويش أكبر من مرتب سنة كاملة، الرقم شكله غلط';
  if(goal > 0 && saved > goal) return 'المتحوّش أكبر من الهدف، الأرقام شكلها غلط';
  if(goal <= 0 && (sal > 0 || saved > 0)) return 'هدف التحويش مش متظبط';
  return '';
}
function commitsTotal(){
  var s = 0;
  M.commits.forEach(function(c){ if(c.receivedAt) return; s += +c.amount || 0; });
  return s;
}
function spendable(){ return Math.max(0, (+M.salary || 0) - commitsTotal()); }
function remaining(){ return spendable() - spentMonth(); }
function daysLeft(){
  var n = new Date();
  var last = new Date(n.getFullYear(), n.getMonth()+1, 0).getDate();
  return Math.max(1, last - n.getDate() + 1);
}
function perDay(){ return Math.max(0, Math.round(remaining() / daysLeft())); }
function isPaid(c){ return !!(c.paid && c.paid[viewMon]); }
function monthsBetween(fromKey, toKey){
  var a = String(fromKey).split('-'), b = String(toKey).split('-');
  if(a.length < 2 || b.length < 2) return null;
  return (+b[0] - +a[0]) * 12 + (+b[1] - +a[1]);
}
function jamDue(c){
  if(!c.jam3eya || !c.payoutMonth) return false;
  var diff = monthsBetween(monthKey(new Date()), c.payoutMonth);
  return diff !== null && diff <= 0 && !c.receivedAt;
}
function jamLeft(c){
  if(!c.payoutMonth) return null;
  var diff = monthsBetween(monthKey(new Date()), c.payoutMonth);
  return diff === null ? null : diff;
}
function jamMonthLabel(k){
  if(!/^\d{4}-\d{2}$/.test(String(k || ''))) return '';
  var p = String(k).split('-');
  return MONTHS[(+p[1] || 1) - 1] + ' ' + ar(p[0]);
}
function addMonthsKey(k, n){
  if(!/^\d{4}-\d{2}$/.test(String(k || ''))) return '';
  var y = +String(k).slice(0, 4), m = (+String(k).slice(5, 7) - 1) + (+n || 0);
  y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
  return y + '-' + ((m + 1) < 10 ? '0' : '') + (m + 1);
}
function jamEnd(c){
  if(!c || !c.startMonth || !(+c.months)) return '';
  return addMonthsKey(c.startMonth, +c.months - 1);
}
function jamPos(c){
  if(!c || !c.startMonth) return null;
  var d = monthsBetween(c.startMonth, monthKey(new Date()));
  return d === null ? null : d + 1;
}
function jamCycleText(c){
  if(!c || !c.jam3eya) return '';
  var end = jamEnd(c);
  if(!end) return '';
  var pos = jamPos(c), total = +c.months || 0;
  if(pos === null) return '';
  if(pos > total) return 'خلصت في ' + jamMonthLabel(end);
  return 'شهر ' + ar(Math.max(1, pos)) + ' من ' + ar(total) + ' · بتخلص ' + jamMonthLabel(end);
}
function receivedPayouts(){
  var s = 0;
  M.commits.forEach(function(c){ if(c.receivedAt) s += +c.payout || 0; });
  return s;
}
function jamLine(c){
  if(!c.jam3eya) return '';
  var bits = [];
  if(c.receivedAt){
    bits.push('استلمت ' + num(+c.payout || 0) + ' ج.م' + (c.payoutMonth ? ' في ' + jamMonthLabel(c.payoutMonth) : ''));
  } else {
    var left = jamLeft(c);
    if(left !== null && left > 0) bits.push('فاضل ' + ar(left) + (left === 1 ? ' شهر' : ' شهور'));
    if(left !== null && left <= 0) bits.push('دورك خلاص');
    if(+c.payout) bits.push('هتقبض ' + num(+c.payout) + (c.payoutMonth ? ' في ' + jamMonthLabel(c.payoutMonth) : ''));
  }
  var cyc = jamCycleText(c);
  if(cyc) bits.push(cyc);
  return bits.join(' · ');
}
function commitsPaidTotal(){
  var s = 0;
  M.commits.forEach(function(c){ if(c.receivedAt) return; if(isPaid(c)) s += +c.amount || 0; });
  return s;
}
function dueText(c){
  var n = new Date();
  var last = new Date(n.getFullYear(), n.getMonth()+1, 0).getDate();
  var day = Math.min(+c.day || 1, last);
  var diff = day - n.getDate();
  if(diff === 0) return 'النهارده';
  if(diff > 0) return 'بعد ' + ar(diff) + ' أيام';
  return 'فات ' + ar(-diff) + ' أيام';
}
function savingsThisMonth(){
  var mk = monthKey(new Date()), total = 0;
  (M.savings || []).forEach(function(x){
    if((x.date || '').slice(0, 7) !== mk) return;
    total += x.type === 'gold' ? goldEntryValue(x) : (+x.amount || 0);
  });
  return total;
}
function savingCommitsPaid(mk){
  var s = 0;
  (M.commits || []).forEach(function(c){
    if(c.kind !== 'saving') return;
    var p = c.paid || {};
    if(mk){ if(p[mk]) s += +c.amount || 0; }
    else { Object.keys(p).forEach(function(k){ if(p[k]) s += +c.amount || 0; }); }
  });
  return s;
}
function savedThisMonth(){ return savingsThisMonth() + savingCommitsPaid(monthKey(new Date())); }
function normalizeSaving(x){
  if(!x || typeof x !== 'object') return null;
  var type = x.type === 'gold' ? 'gold' : 'cash';
  return {
    id: x.id || ('sv' + Math.random().toString(36).slice(2, 7)),
    type: type,
    amount: +x.amount || 0,
    grams: type === 'gold' ? (+x.grams || 0) : 0,
    gramPrice: type === 'gold' ? (+x.gramPrice || (x.grams > 0 ? Math.round((+x.amount || 0) / (+x.grams) * 100) / 100 : 0)) : 0,
    karat: type === 'gold' ? (+x.karat || 21) : 0,
    date: /^\d{4}-\d{2}-\d{2}$/.test(x.date || '') ? x.date : kOf(new Date()),
    note: String(x.note || '')
  };
}
function savingsCash(){
  return (M.savings || []).reduce(function(a, x){ return a + (x.type === 'cash' ? (+x.amount || 0) : 0); }, 0);
}
function goldTotals(){
  var byK = {};
  (M.savings || []).forEach(function(x){
    if(x.type !== 'gold') return;
    var k = +x.karat || 21;
    byK[k] = (byK[k] || 0) + (+x.grams || 0);
  });
  return byK;
}
function goldGrams(){ var g = 0; (M.savings || []).forEach(function(x){ if(x.type === 'gold') g += +x.grams || 0; }); return g; }
function goldValue(){
  var p = +M.goldPrice || 0;
  var total = 0;
  (M.savings || []).forEach(function(x){
    if(x.type !== 'gold') return;
    var per = p > 0 ? p * ((+x.karat || 21) / 21) : (+x.gramPrice || 0);
    total += (+x.grams || 0) * per;
  });
  return Math.round(total);
}
function goldPaid(){
  var s = 0;
  (M.savings || []).forEach(function(x){ if(x.type === 'gold') s += +x.amount || 0; });
  return s;
}
function goldEntryValue(x){
  var p = +M.goldPrice || 0;
  var per = p > 0 ? p * ((+x.karat || 21) / 21) : (+x.gramPrice || 0);
  return Math.round((+x.grams || 0) * per);
}
function savedTotal(){ return (+M.save.saved || 0) + savingsCash() + goldValue() + savingCommitsPaid(); }
function goalPct(){
  var g = +M.save.goal || 1;
  return Math.min(100, Math.round(savedTotal() / g * 100));
}
function deadlineText(){
  var d = M.save.deadline;
  if(!d) return '';
  var p = String(d).split('-');
  return 'لحد ' + MONTHS[+p[1]-1] + ' ' + ar(p[0]);
}

/* ---------- home card ---------- */
function cardHTML(){
  if(!M) load();
  return '<button class="money-card" data-money>'
    + '<span class="mc-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'
    + '<rect x="3" y="6.2" width="18" height="12.6" rx="3.4"/><path d="M3 10.4h18"/><circle cx="17" cy="14.6" r="1.3"/></svg></span>'
    + '<div class="mc-r"><div class="k">معاك النهارده</div><div class="v">' + money(perDay()) + '</div></div>'
    + '<div class="mc-l"><div class="k">صرفت النهارده</div><div class="v">' + num(spentToday()) + '</div></div>'
    + '</button>';
}

/* ---------- expenses screen ---------- */
function catOf(e){ return e.cat || ''; }
function suggestFor(e){
  var txt = ((e.note || '') + ' ' + (e.cat || '')).toLowerCase();
  for(var i=0;i<SUGGEST.length;i++){
    for(var j=0;j<SUGGEST[i][0].length;j++){
      if(txt.indexOf(SUGGEST[i][0][j]) >= 0) return SUGGEST[i][1];
    }
  }
  return 'أكل';
}
function dayLabel(e){
  var t = kOf(new Date());
  var d = e.date || '';
  var dd = d.split('-');
  var txt = dd.length === 3 ? (ar(+dd[2]) + ' ' + MONTHS[+dd[1]-1]) : '';
  return (d === t ? 'النهارده' : txt);
}
var TABS = [['ov','نظرة'],['com','التزامات'],['sav','تحويش'],['exp','مصاريف']];
var curTab = 'ov';
function tabBarHTML(){
  var n = {com: M.commits.length, sav: isCurMon() ? (M.savings || []).length : 0, exp: monthExpenses().length};
  var out = '<div class="mseg">';
  for(var i=0;i<TABS.length;i++){
    var k = TABS[i][0], c = n[k] || 0;
    out += '<button type="button" class="' + (curTab === k ? 'on' : '') + '" data-mtab="' + k + '">'
      + TABS[i][1] + (c ? '<span class="c">' + ar(c) + '</span>' : '') + '</button>';
  }
  return out + '</div>';
}
function goalCardHTML(){
  return '<div class="goal-card" data-goalcard>'
    + '<div class="gc-top"><span class="k">هدف التحويش</span><span class="v">' + num(savedTotal()) + ' من ' + num(M.save.goal) + '</span></div>'
    + '<div class="sbar"><i style="width:' + goalPct() + '%"></i></div>'
    + '<div class="gc-row"><span>باقي ' + money(Math.max(0, (+M.save.goal||0) - savedTotal())) + '</span><span>' + deadlineText() + '</span></div>'
    + '<div class="gc-break">اتحوش الشهر ده ' + num(savedThisMonth()) + ' = تحويش مسجل ' + num(savingsThisMonth()) + ' + التزامات تحويش ' + num(savingCommitsPaid(monthKey(new Date()))) + ' · المصروف والجمعية مابيزودوش الهدف'
    + '</div></div>';
}
function commitsHTML(){
  var h = '<div class="ghead"><span>التزامات الشهر</span><b>إجمالي ' + num(commitsTotal()) + '</b></div>';
  if(!M.commits.length){
    h += '<div class="empty" style="padding:30px 16px"><h3>مفيش التزامات</h3><p>زوّد اللي بتدفعه كل شهر</p></div>';
    return h + '<button type="button" class="addrow-btn" data-cedit="new">+ التزام جديد</button>';
  }
  h += '<div class="group">';
  for(var i=0;i<M.commits.length;i++){
    var c = M.commits[i], paid = isPaid(c);
    h += '<div class="row money-row' + (paid ? ' done' : '') + '" data-commit="' + c.id + '">'
      + '<span class="cb" data-cpaid="' + c.id + '">' + '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 12.5l5 5L19.5 6.8"/></svg>' + '</span>'
      + '<div class="t"><div class="x">' + esc(c.name) + (c.kind === 'saving' ? ' <i class="tag">تحويش</i>' : (c.kind === 'jam3eya' ? ' <i class="tag">جمعية</i>' : '')) + '</div>'
      + '<div class="s">' + (paid ? 'اتدفع ' + monLabel(viewMon) : (isCurMon() ? dueText(c) : 'متدفعش')) + '</div>'
      + (jamDue(c) ? '<div class="s jam-due">دورك النهارده · ' + (c.payout ? 'هتقبض ' + num(+c.payout) + ' ج.م · ' : '') + 'دوس استلمت لما تقبض</div>' : (jamLine(c) ? '<div class="s jam">' + jamLine(c) + '</div>' : ''))
      + (jamDue(c) ? '<div class="jam-act"><button type="button" class="mini go jam-take" data-jamtake="' + c.id + '">استلمت</button></div>' : '')
      + (c.jam3eya && c.receivedAt ? '<button type="button" class="mini jam-undo" data-jamundo="' + c.id + '">رجوع عن الاستلام</button>' : '')
      + '</div>'
      + '<span class="m">' + num(c.amount) + '</span>'
      + '<span class="drag-h" data-drag="' + c.id + '" aria-label="اسحب للترتيب">⋮⋮</span></div>';
  }
  h += '</div>';
  return h + '<button type="button" class="addrow-btn" data-cedit="new">+ التزام جديد</button>';
}
function savingsHTML(){
  if(!isCurMon()){
    return '<div class="money-note">التحويش والهدف بيتسجلو في الشهر الحالي. ارجع ليه من السهم اللي فوق.</div>';
  }
  var h = goalCardHTML();
  var gVal = goldValue();
  var svs = (M.savings || []).slice().sort(function(a,b){ return (b.date||'') < (a.date||'') ? -1 : 1; });
  if(gVal > 0){
    h += '<div class="sav-gold-note">منها دهب ' + num(gVal) + ' ج.م' + (M.goldPrice > 0 ? '' : ' (بسعر الشراء)') + ' · الدهب شكل تاني للتحويش مش زيادة عليه</div>';
  }
  h += '<button type="button" class="addrow-btn gold-price-btn" data-goldprice="1">'
    + (M.goldPrice > 0 ? 'سعر الجرام النهارده ' + num(M.goldPrice) + ' ج.م · تعديل' : '+ حدد سعر الجرام النهارده')
    + '</button>';
  if(svs.length){
    h += '<div class="ghead"><span>التحويش المسجل</span><b>' + num(savingsCash() + gVal) + ' ج.م</b></div><div class="group">';
    for(var si2 = 0; si2 < svs.length; si2++){
      var sv = svs[si2], isGold = sv.type === 'gold';
      var sub;
      if(isGold){
        var now = goldEntryValue(sv), diff = now - (+sv.amount || 0);
        sub = ar(Math.round((+sv.grams || 0) * 10) / 10) + ' جرام · عيار ' + ar(+sv.karat || 21)
          + ' · دفعت ' + num(+sv.amount || 0)
          + (M.goldPrice > 0 ? ' · قيمته النهارده ' + num(now) + ' · ' + (diff >= 0 ? 'ربح +' : 'خسارة −') + num(Math.abs(diff)) : '');
      } else {
        sub = arDateLabel(sv.date);
      }
      h += '<div class="row money-row" data-saving="' + sv.id + '">'
        + '<div class="t"><div class="x">' + (isGold ? 'دهب' : 'تحويش') + (sv.note ? ' · ' + esc(sv.note) : '') + '</div>'
        + '<div class="s">' + sub + '</div></div>'
        + '<span class="m">' + num(isGold && M.goldPrice > 0 ? goldEntryValue(sv) : sv.amount) + '</span></div>';
    }
    h += '</div>';
  } else {
    h += '<div class="empty" style="padding:30px 16px"><h3>مفيش تحويش مسجل</h3><p>سجّل أول مبلغ عزلته</p></div>';
  }
  return h + '<div class="sav-gold-note" style="text-align:right;padding:2px 4px 0">التحويش المنتظم بيتسجل من الالتزامات — سجّل هنا الزيادة بس</div>'
    + '<button type="button" class="addrow-btn" data-svadd="1">+ تحويش زيادة</button>';
}
function expensesHTML(limit){
  var all = monthExpenses().slice().sort(function(a,b){ return (b.at||0) - (a.at||0); });
  var mcount = all.length;
  var list = limit ? all.slice(0, limit) : all;
  var h = '<div class="ghead"><span>' + (isCurMon() ? (limit ? 'آخر المصاريف' : 'مصاريف الشهر') : 'مصاريف ' + monLabel(viewMon)) + '</span>' + (mcount ? '<b>' + ar(mcount) + '</b>' : '') + '</div>';
  if(!list.length){
    h += '<div class="empty" style="padding:34px 16px"><h3>مفيش مصاريف في ' + monLabel(viewMon) + '</h3><p>' + (isCurMon() ? 'دوس + وسجّل أول مصروف' : 'الشهر ده فاضي') + '</p></div>';
    return h;
  }
  h += '<div class="group">';
  for(var j=0;j<list.length;j++){
    var e = list[j], unc = !catOf(e);
    h += '<div class="row money-row' + (unc ? ' unc' : '') + '" data-exp="' + e.id + '">'
      + '<div class="t"><div class="x">' + (unc ? 'غير مصنف' : esc(catOf(e))) + (unc ? ' <i class="tag warn">حدد البند</i>' : '') + '</div>'
      + '<div class="s">' + (e.source === 'bank' ? 'من رسالة البنك · ' : (e.source === 'rec' ? 'متكرر · ' : '')) + dayLabel(e) + (e.note ? ' · ' + esc(e.note) : '') + '</div></div>'
      + '<span class="m amt">' + num(e.amount) + '</span></div>';
  }
  return h + '</div>';
}
function recurringHTML(){
  if(!isCurMon()) return '';
  var recs = M.recurs || [];
  var h = '<div class="ghead"><span>مصاريف متكررة</span>' + (recs.length ? '<b>' + ar(recs.length) + '</b>' : '') + '</div>';
  if(recs.length){
    h += '<div class="group">';
    for(var rr = 0; rr < recs.length; rr++){
      var rg = recs[rr];
      h += '<div class="row money-row" data-rec="' + rg.id + '">'
        + '<div class="t"><div class="x">' + esc(rg.name) + '</div>'
        + '<div class="s">' + daysSummary(rg.days) + ' · ' + (rg.active === false ? 'واقف' : 'بيتسجل لوحده') + '</div></div>'
        + '<span class="m">' + num(rg.amount) + '</span></div>';
    }
    h += '</div>';
  }
  return h + '<button type="button" class="addrow-btn" data-rcedit="new">+ مصروف متكرر</button>';
}

/* ================= حركات من البنك ================= */
var BANKAPI = 'https://tasks-reminders.fathy196tasks.workers.dev';
var BKEY = 'bank.v1';
var bankState = {items: [], loading: false, err: ''};
function bankCfg(){
  var c = null;
  try{ c = JSON.parse(localStorage.getItem(BKEY) || 'null'); }catch(e){}
  if(!c || typeof c !== 'object') c = {key: ''};
  return c;
}
function bankSave(cfg){ try{ localStorage.setItem(BKEY, JSON.stringify(cfg)); }catch(e){} }
function bankMakeKey(){
  return fetch(BANKAPI + '/key', {method: 'POST'}).then(function(r){ return r.json(); }).then(function(d){
    if(!d || !d.key) throw new Error('no key');
    var c = bankCfg(); c.key = d.key; bankSave(c);
    return d.key;
  });
}
function bankLoad(){
  var c = bankCfg();
  if(!c.key) return Promise.resolve(false);
  bankState.loading = true;
  return fetch(BANKAPI + '/inbox?key=' + encodeURIComponent(c.key))
    .then(function(r){ return r.json(); })
    .then(function(d){
      bankState.loading = false;
      bankState.err = '';
      bankState.items = (d && d.items) || [];
      return true;
    })
    .catch(function(){ bankState.loading = false; bankState.err = 'مش عرفت أجيب الحركات'; return false; });
}
function bankMark(id, action){
  var c = bankCfg();
  return fetch(BANKAPI + '/inbox', {method: 'POST', headers: {'content-type': 'application/json', 'x-key': c.key}, body: JSON.stringify({id: id, action: action})})
    .then(function(){ return bankLoad(); }).then(function(){ render(); });
}
function bankCard(){
  var c = bankCfg();
  if(!c.key) return '';
  var items = bankState.items || [];
  if(!items.length) return '';
  var h = '<div class="gym-card bank-card" style="margin-top:12px">'
    + '<div class="gym-card-h"><h3>حركات من البنك</h3><span class="badge">' + ar(items.length) + '</span></div>';
  items.forEach(function(it){
    var needs = it.status === 'needs';
    var kindLbl = it.kind === 'credit' ? 'إيداع' : (it.kind === 'debit' ? 'خصم' : 'مش واضح');
    h += '<div class="bank-row" data-bankrow="' + it.id + '">'
      + '<div class="bk-t"><b>' + (it.amount ? ar(Math.round(it.amount)) + ' ج.م' : 'مبلغ غير واضح') + '</b>'
      + '<span>' + (it.merchant ? esc(it.merchant) : (kindLbl)) + (it.date ? ' · ' + it.date : '') + '</span></div>'
      + (needs
          ? '<div class="bk-note">الرسالة مش واضحة (' + kindLbl + ') — راجعها قبل ما تضيفها</div>'
          : '')
      + '<div class="bk-btns">'
      + (it.kind === 'credit'
          ? '<span class="bk-credit">إيداع — مش مصروف</span><button type="button" class="mini" data-bankignore="' + it.id + '">تجاهل</button>'
          : '<button type="button" class="mini go" data-bankadd="' + it.id + '">أضف مصروف</button><button type="button" class="mini" data-bankignore="' + it.id + '">تجاهل</button>')
      + '</div></div>';
  });
  h += '</div>';
  return h;
}
function bankAddExpense(id){
  var it = null;
  (bankState.items || []).forEach(function(x){ if(x.id === id) it = x; });
  if(!it) return;
  var cat = '';
  try{ cat = suggestCat(it.raw || '', it.merchant || ''); }catch(e){ cat = ''; }
  var e = {id: uid(), amount: it.amount || 0, cat: cat || '', note: it.merchant || '', date: it.date || kOf(new Date()), at: Date.now(), source: 'bank'};
  M.expenses.push(e);
  save(); render();
  if(window.APP && window.APP.refresh) window.APP.refresh();
  bankMark(id, 'added');
  toast('اتضاف مصروف ' + num(e.amount));
  if(!cat) setTimeout(function(){ openCategorise(e.id); }, 250);
}

function render(){
  var root = document.getElementById('moneyRoot');
  if(!root) return;
  if(!M) load();
  if(!M.commits) M.commits = [];
  var spent = spentMonth(), sp = spendable(), rem = remaining();
  var pct = sp ? Math.min(100, Math.round(spent / sp * 100)) : 0;
  var html = '<div class="gym-head"><h1>المصاريف</h1>'
    + '<span class="badge mon-nav"><button type="button" class="mon-ar" data-mprev aria-label="الشهر اللي فات">‹</button>'
    + MONTHS[(+viewMon.slice(5,7) || 1) - 1] + ' ' + ar(viewMon.slice(2,4))
    + '<button type="button" class="mon-ar" data-mnext aria-label="الشهر اللي بعده">›</button></span>'
    + '<button class="paste-pill" data-mpaste>لصق</button>'
    + '<button class="icon-btn" data-madd aria-label="مصروف جديد"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></button>'
    + '<button class="icon-btn back" data-mback aria-label="رجوع"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.4 5.6 15.8 12l-6.4 6.4"/></svg></button></div><div class="gym-body">';

  html += bankCard();
  var warn = moneySanity();
  if(warn && isCurMon()) html += '<button type="button" class="money-warn" data-mset>' + warn + ' · اضغط تصحيح</button>';

  if(isCurMon()){
    html += '<div class="money-hero">'
      + '<div class="mh-top"><span class="k">فاضل من الشهر</span><span class="v">' + money(rem) + '</span></div>'
      + '<div class="mh-row"><span>صرفت ' + num(spent) + ' من ' + num(sp) + '</span><span class="today">' + (daysLeft() === 1 ? 'فاضل لك النهارده ' : 'معاك النهارده ') + num(perDay()) + '</span></div>'
      + '<div class="sbar"><i style="width:' + pct + '%"></i></div>'
      + '<button type="button" class="mh-line mh-edit" data-mset>المرتب ' + num(M.salary) + ' • التزامات ' + num(commitsTotal()) + ' · تعديل</button>'
      + '</div>';
  } else {
    var paidCount = 0;
    M.commits.forEach(function(c){ if(isPaid(c)) paidCount++; });
    html += '<div class="money-hero">'
      + '<div class="mh-top"><span class="k">صرفت في ' + monLabel(viewMon) + '</span><span class="v">' + money(spent) + '</span></div>'
      + '<div class="mh-row"><span>' + ar(monthExpenses().length) + ' مصروف</span><span class="today">التزامات اتدفعت ' + ar(paidCount) + ' من ' + ar(M.commits.length) + '</span></div>'
      + '</div>';
  }

  html += tabBarHTML();
  if(curTab === 'com') html += commitsHTML();
  else if(curTab === 'sav') html += savingsHTML();
  else if(curTab === 'exp'){
    html += expensesHTML(0);
    html += recurringHTML();
    html += '<div class="money-note">المصروف بيتسجل لوحده من رسالة البنك، وانت تحدد البند بس.</div>';
  } else {
    if(isCurMon()) html += goalCardHTML();
    html += expensesHTML(3);
  }
  html += '</div>';
  root.innerHTML = html;
}


/* ---------- paste a bank message ---------- */
function asciiDigits(s){
  return window.toAsciiDigits ? window.toAsciiDigits(s) : String(s);
}
var CUR_RE = /(جنيه|جنية|جنيهات|ج\.م|EGP|LE|L\.E|pounds)/i;
var BAL_RE = /(رصيد|الرصيد|balance|متاح|المتاح|available|remaining|حد الائتمان)/i;
function suggestCat(text, merchant){
  var t = String(text || '') + ' ' + String(merchant || '');
  if(/صيدلي|فارماسي|pharmacy|دواء|معمل|تحاليل|دكتور|عيادة|clinic|hospital/i.test(t)) return 'صحة';
  if(/uber|أوبر|اوبر|careem|كريم|تاكسي|taxi|مواصلات|مترو|بنزين|وقود|بترول|fuel|petrol|gas station/i.test(t)) return 'مواصلات';
  if(/مطعم|كافيه|كافي|cafe|coffee|restaurant|أكل|اكل|فود|food|بقالة|سوبر ماركت|market|hyper/i.test(t)) return 'أكل';
  if(/سينما|cinema|خروج|مول|mall|games|بلايستيشن/i.test(t)) return 'خروج';
  if(/فاتورة|كهربا|كهرباء|غاز|نت|انترنت|إنترنت|internet|water|مياه|موبايل|phone|اشتراك|subscription/i.test(t)) return 'فواتير';
  if(/جيم|gym|fitness|رياضة/i.test(t)) return 'جيم';
  return '';
}
function parseBank(raw){
  var src = String(raw || '');
  if(!src.trim()) return null;
  var t = asciiDigits(src).replace(/[٬,]/g, '').replace(/٫/g, '.');
  var re = /(\d+(?:\.\d{1,2})?)/g, m, cands = [];
  while((m = re.exec(t))){
    var val = parseFloat(m[1]);
    if(!(val > 0)) continue;
    var before = t.slice(Math.max(0, m.index - 22), m.index);
    var after = t.slice(m.index + m[0].length, m.index + m[0].length + 22);
    cands.push({
      val: val,
      cur: CUR_RE.test(before) || CUR_RE.test(after),
      bal: BAL_RE.test(before) || /^\s*(رصيد|balance)/i.test(after),
      idx: m.index
    });
  }
  if(!cands.length) return null;
  var pick = null;
  for(var i=0;i<cands.length;i++){ if(cands[i].cur && !cands[i].bal){ pick = cands[i]; break; } }
  if(!pick){ for(var j=0;j<cands.length;j++){ if(!cands[j].bal){ pick = cands[j]; break; } } }
  if(!pick) return null;
  var note = '';
  var en = src.match(/\bat\s+([A-Za-z][A-Za-z0-9&'\-.]*(?:\s+[A-Za-z][A-Za-z0-9&'\-.]*){0,3})/i);
  if(en) note = en[1].replace(/\s+(on|card|with|using)$/i, '').trim();
  if(!note){
    var ar = src.match(/(?:لدى|عند|من متجر)\s+([^\d\n،,.]{2,30})/);
    if(ar) note = ar[1].replace(/\s+/g, ' ').trim();
    if(!note){
      var shop = src.match(/(صيدلية|صيدليه|مطعم|كافيه|كافي|محل|متجر|بنزينه|بنزينة)\s+([^\d\n،,.]{2,25})/);
      if(shop) note = (shop[1] + ' ' + shop[2]).replace(/\s+/g, ' ').trim();
    }
    if(note && /^(حسابك|حساب|بطاقتك|بطاقة|محفظتك|رصيد|الرصيد)/.test(note)) note = '';
  }
  if(!note && /instapay/i.test(src)) note = 'InstaPay';
  if(!note && /vodafone\s*cash|فودافون كاش/i.test(src)) note = 'فودافون كاش';
  if(!note && /(خصم|شراء|سحب|دفع|purchase|payment|debit)/i.test(src)){
    var w = src.match(/(?:خصم|شراء|سحب|دفع|purchase|payment|debit)[^\d\n]{0,18}/i);
    if(w) note = '';
  }
  return {amount: pick.val, note: note, cat: suggestCat(src, note)};
}
function logExpenseFrom(parsed, source){
  var e = {id:uid(), amount: parsed.amount, cat: parsed.cat || '', note: parsed.note || '', date:kOf(new Date()), at:Date.now(), source: source || 'paste'};
  M.expenses.push(e);
  save(); render();
  if(window.APP && window.APP.refresh) window.APP.refresh();
  openCategorise(e.id);
  return e;
}
function pasteSheetEmpty(){
  var A = APP(); if(!A.openSheet) return;
  A.panel.innerHTML = '<div class="grab"></div>'
    + '<div class="shead"><h2>لصق مصروف</h2><button type="button" class="x-btn" data-close>إغلاق</button></div>'
    + '<div class="cat-note" style="margin-top:4px">مفيش مبلغ في الحافظة. انسخ رسالة البنك الأول وبعدين اضغط لصق تاني.</div>'
    + '<button type="button" class="primary" id="pstManual">اكتبه بإيدك</button>';
  A.panel.querySelector('#pstManual').addEventListener('click', function(){ A.closeSheet(); setTimeout(openAddExpense, 160); });
  A.openSheet();
}
function logFromText(text){
  var parsed = parseBank(text);
  if(!parsed){ pasteSheetEmpty(); return null; }
  return logExpenseFrom(parsed, 'paste');
}
function pasteLog(){
  if(!(navigator.clipboard && navigator.clipboard.readText)){ pasteSheetEmpty(); return; }
  navigator.clipboard.readText().then(function(text){
    logFromText(text);
  }).catch(function(){ pasteSheetEmpty(); });
}


/* ---------- edit one expense ---------- */
function openExpenseSheet(id){
  var A = APP(); if(!A.openSheet) return;
  var e = null;
  for(var i=0;i<M.expenses.length;i++){ if(M.expenses[i].id === id) e = M.expenses[i]; }
  if(!e) return;
  var chips = '';
  for(var c=0;c<CATS.length;c++){
    chips += '<button type="button" class="cat money-cat' + (CATS[c] === (e.cat || '') ? ' on' : '') + '" data-ecat="' + CATS[c] + '">' + CATS[c] + '</button>';
  }
  A.panel.innerHTML = '<div class="grab"></div>'
    + '<div class="shead"><h2>تعديل المصروف</h2><button type="button" class="x-btn" data-close>إلغاء</button></div>'
    + '<div class="slabel" style="margin-top:0">المبلغ</div>'
    + '<input class="inp" id="xAmt" type="text" inputmode="decimal" value="' + e.amount + '">'
    + '<div class="slabel">البند</div>'
    + '<div class="money-cats" id="xCats">' + chips + '</div>'
    + '<div class="slabel">ملاحظة</div>'
    + '<input class="inp" id="xNote" type="text" placeholder="اسم التاجر أو أي تفصيل" value="' + esc(e.note || '') + '">'
    + '<div class="slabel">التاريخ</div>'
    + '<label class="field set"><span id="xDlLabel">' + arDateLabel(e.date) + '</span><input type="date" id="xDate" value="' + (e.date || kOf(new Date())) + '"></label>'
    + '<button type="button" class="primary" id="xSave">حفظ</button>'
    + '<button type="button" class="danger" id="xDel">حذف المصروف</button>';
  var cat = e.cat || '';
  A.panel.querySelector('#xCats').addEventListener('click', function(ev){
    var b = ev.target.closest('[data-ecat]'); if(!b) return;
    cat = b.getAttribute('data-ecat');
    var all = A.panel.querySelectorAll('#xCats .cat');
    for(var k=0;k<all.length;k++) all[k].classList.toggle('on', all[k] === b);
  });
  A.panel.querySelector('#xSave').addEventListener('click', function(){
    var amt = moneyNum(A.panel.querySelector('#xAmt').value);
    if(!amt.ok || amt.value <= 0){ A.panel.querySelector('#xAmt').classList.add('shake'); moneyWarn('المبلغ مش مفهوم — اكتب رقم بس'); return; }
    var note = A.panel.querySelector('#xNote').value.trim();
    var dt = A.panel.querySelector('#xDate').value || e.date;
    if(e.recId && dt !== e.date){ M.recSkip = M.recSkip || {}; M.recSkip[e.recId + '|' + e.date] = 1; }
    e.amount = amt.value;
    e.cat = cat;
    e.note = note;
    e.date = dt;
    save(); A.closeSheet(); render();
    if(window.APP && window.APP.refresh) window.APP.refresh();
    toast('اتحفظ المصروف');
  });
  A.panel.querySelector('#xDel').addEventListener('click', function(){
    A.panel.innerHTML = '<div class="grab"></div>'
      + '<div class="shead"><h2>متأكد؟</h2><button type="button" class="x-btn" data-close>إلغاء</button></div>'
      + '<div class="cat-note" style="margin-top:2px">هيتشال "' + esc(e.note || catOf(e) || 'المصروف') + '" بمبلغ ' + num(e.amount) + ' ج.م.</div>'
      + '<button type="button" class="danger" id="xDelYes">أيوه، احذفه</button>'
      + '<button type="button" class="primary" id="xDelNo">لا، رجّعني</button>';
    A.panel.querySelector('#xDelYes').addEventListener('click', function(){
      if(e.recId){ M.recSkip = M.recSkip || {}; M.recSkip[e.recId + '|' + e.date] = 1; }
      M.expenses = M.expenses.filter(function(x){ return x.id !== e.id; });
      save(); A.closeSheet(); render();
      if(window.APP && window.APP.refresh) window.APP.refresh();
      toast('اتشال المصروف');
    });
    A.panel.querySelector('#xDelNo').addEventListener('click', function(){ openExpenseSheet(id); });
  });
  A.openSheet();
}

/* ---------- sheets ---------- */
function openCategorise(id){
  var A = APP(); if(!A.openSheet) return;
  var e = null;
  for(var i=0;i<M.expenses.length;i++){ if(M.expenses[i].id === id) e = M.expenses[i]; }
  if(!e) return;
  var sug = e.cat || suggestFor(e);
  var chips = '';
  for(var c=0;c<CATS.length;c++){
    var on = CATS[c] === sug;
    chips += '<button type="button" class="cat money-cat' + (on ? ' on' : '') + '" data-cat="' + CATS[c] + '">' + CATS[c]
      + (on ? '<i class="sug-tag">مقترح</i>' : '') + '</button>';
  }
  A.panel.innerHTML = '<div class="grab"></div>'
    + '<div class="cat-head"><div class="ch-k">حدد المصروف</div>'
    + '<div class="ch-v">' + num(e.amount) + ' <span>ج.م</span></div>'
    + '<div class="ch-s">' + (e.source === 'bank' ? 'وصل من رسالة البنك · ' : '') + (e.note ? esc(e.note) + ' · ' : '') + dayLabel(e) + '</div></div>'
    + '<div class="slabel">اختار بند</div>'
    + '<div class="money-cats">' + chips + '</div>'
    + '<div class="cat-note">دوسة واحدة ويتسجل، مفيش زرار تأكيد</div>';
  A.panel.querySelector('.money-cats').addEventListener('click', function(ev){
    var b = ev.target.closest('[data-cat]'); if(!b) return;
    e.cat = b.getAttribute('data-cat');
    save(); A.closeSheet(); render();
    toast('اتسجل في ' + e.cat);
  });
  A.openSheet();
}
function openAddExpense(){
  var A = APP(); if(!A.openSheet) return;
  var chips = '';
  for(var c=0;c<CATS.length;c++){ chips += '<button type="button" class="cat money-cat" data-cat="' + CATS[c] + '">' + CATS[c] + '</button>'; }
  A.panel.innerHTML = '<div class="grab"></div>'
    + '<div class="shead"><h2>مصروف جديد</h2><button type="button" class="x-btn" data-close>إلغاء</button></div>'
    + '<input class="inp amt-inp" id="eAmt" type="text" inputmode="decimal" placeholder="المبلغ بالجنيه" autocomplete="off">'
    + '<input class="inp" id="eNote" type="text" placeholder="ملاحظة (اختياري)" autocomplete="off" style="margin-top:9px">'
    + '<div class="slabel">البند</div>'
    + '<div class="money-cats" id="eCats">' + chips + '</div>'
    + '<button type="button" class="primary" id="eSave">سجّل المصروف</button>';
  var cat = '';
  A.panel.querySelector('#eCats').addEventListener('click', function(ev){
    var b = ev.target.closest('[data-cat]'); if(!b) return;
    cat = b.getAttribute('data-cat');
    var all = A.panel.querySelectorAll('#eCats .cat');
    for(var i=0;i<all.length;i++) all[i].classList.toggle('on', all[i] === b);
  });
  A.panel.querySelector('#eSave').addEventListener('click', function(){
    var amtEl = A.panel.querySelector('#eAmt');
    var amt = window.numOf ? window.numOf(amtEl.value) : parseFloat(String(amtEl.value).replace(',', '.'));
    if(amt === null || !isFinite(amt) || amt <= 0){
      amtEl.classList.add('shake');
      if(A.showToast) A.showToast('اكتب المبلغ بأرقام', 'مثلاً ٢٥ أو 25', null, 3000);
      setTimeout(function(){ amtEl.classList.remove('shake'); }, 600);
      return;
    }
    var note = A.panel.querySelector('#eNote').value.trim();
    M.expenses.push({id:uid(), amount:amt, cat:cat, note:note, date:kOf(new Date()), at:Date.now(), source:'manual'});
    save(); A.closeSheet(); render();
    if(window.APP && window.APP.refresh) window.APP.refresh();
    toast('اتسجل المصروف');
  });
  A.openSheet();
  setTimeout(function(){ var el = A.panel.querySelector('#eAmt'); if(el) el.focus(); }, 100);
}

/* ---------- edit a commitment ---------- */
function openGoldPriceSheet(){
  var A = APP(); if(!A.openSheet) return;
  A.panel.innerHTML = '<div class="grab"></div>'
    + '<div class="shead"><h2>سعر جرام الذهب النهارده</h2><button type="button" class="x-btn" data-close>إلغاء</button></div>'
    + '<div class="slabel" style="margin-top:0">سعر الجرام (عيار ٢١)</div>'
    + '<input class="inp" id="gpVal" type="text" inputmode="decimal" placeholder="مثلاً ٣٥٠٠" value="' + (M.goldPrice > 0 ? M.goldPrice : '') + '">'
    + '<div class="slabel">بيتحسب على الوزن والعيار، ولو مش محدد بنحسب بسعر الشراء</div>'
    + '<button type="button" class="primary" id="gpSave">حفظ</button>'
    + (M.goldPrice > 0 ? '<button type="button" class="danger" id="gpClear">امسح السعر</button>' : '');
  A.panel.querySelector('#gpSave').addEventListener('click', function(){
    var v = moneyNum(A.panel.querySelector('#gpVal').value);
    if(!v.ok || v.value <= 0){ moneyWarn('اكتب سعر الجرام'); A.panel.querySelector('#gpVal').classList.add('shake'); return; }
    M.goldPrice = v.value;
    save(); A.closeSheet(); render();
    if(window.APP && window.APP.refresh) window.APP.refresh();
    toast('اتحفظ سعر الجرام');
  });
  var clr = A.panel.querySelector('#gpClear');
  if(clr) clr.addEventListener('click', function(){
    M.goldPrice = 0;
    save(); A.closeSheet(); render();
    if(window.APP && window.APP.refresh) window.APP.refresh();
    toast('اتمسح السعر، والدهب رجع بسعر الشراء');
  });
  A.openSheet();
}
function openSavingSheet(id){
  var A = APP(); if(!A.openSheet) return;
  var sv = null;
  for(var i = 0; i < (M.savings || []).length; i++){ if(M.savings[i].id === id) sv = M.savings[i]; }
  var isNew = !sv;
  var type = sv ? sv.type : 'cash';
  var karat = sv ? (+sv.karat || 21) : 21;
  var typeChips = '<button type="button" class="cat money-cat' + (type === 'cash' ? ' on' : '') + '" data-svtype="cash">فلوس</button>'
    + '<button type="button" class="cat money-cat' + (type === 'gold' ? ' on' : '') + '" data-svtype="gold">دهب</button>';
  var kChips = '';
  [21, 18, 24].forEach(function(k){
    kChips += '<button type="button" class="cat money-cat' + (k === karat ? ' on' : '') + '" data-svkarat="' + k + '">' + ar(k) + '</button>';
  });
  A.panel.innerHTML = '<div class="grab"></div>'
    + '<div class="shead"><h2>' + (isNew ? 'تحويش جديد' : 'تعديل التحويش') + '</h2><button type="button" class="x-btn" data-close>إلغاء</button></div>'
    + '<div class="slabel" style="margin-top:0">النوع</div>'
    + '<div class="money-cats" id="svType">' + typeChips + '</div>'
    + '<div class="slabel">المبلغ</div>'
    + '<input class="inp" id="svAmt" type="text" inputmode="decimal" placeholder="المبلغ بالجنيه" value="' + (sv && sv.amount ? sv.amount : '') + '">'
    + '<div id="svGoldBox"' + (type === 'gold' ? '' : ' hidden') + '>'
    +   '<div class="slabel">الوزن بالجرام</div>'
    +   '<input class="inp" id="svGrams" type="text" inputmode="decimal" placeholder="مثلاً ٥" value="' + (sv && sv.grams ? sv.grams : '') + '">'
    +   '<div class="slabel">العيار</div>'
    +   '<div class="money-cats" id="svKarat">' + kChips + '</div>'
    +   '<div class="slabel">سعر الجرام وقت الشراء</div>'
    +   '<input class="inp" id="svGramPrice" type="text" inputmode="decimal" placeholder="بيتحسب من المبلغ ÷ الوزن" value="' + (sv && sv.gramPrice ? sv.gramPrice : '') + '">'
    + '</div>'
    + '<div class="slabel">التاريخ</div>'
    + '<label class="field set"><span>' + (sv ? arDateLabel(sv.date) : 'النهارده') + '</span><input type="date" id="svDate" value="' + (sv ? sv.date : kOf(new Date())) + '"></label>'
    + '<div class="slabel">ملاحظة (اختياري)</div>'
    + '<input class="inp" id="svNote" type="text" placeholder="مثلاً سبيكة من محل كذا" value="' + (sv ? esc(sv.note) : '') + '">'
    + '<button type="button" class="primary" id="svSave">حفظ</button>'
    + (isNew ? '' : '<button type="button" class="danger" id="svDel">حذف</button>');
  var box = A.panel.querySelector('#svGoldBox');
  var gpEl = A.panel.querySelector('#svGramPrice'), gpTouched = !!(sv && sv.gramPrice);
  function autoGramPrice(){
    if(gpTouched || !gpEl) return;
    var a = moneyNum(A.panel.querySelector('#svAmt').value), g = moneyNum(A.panel.querySelector('#svGrams').value);
    if(a.ok && g.ok && g.value > 0) gpEl.value = Math.round(a.value / g.value * 100) / 100;
  }
  gpEl.addEventListener('input', function(){ gpTouched = true; });
  A.panel.querySelector('#svAmt').addEventListener('input', autoGramPrice);
  A.panel.querySelector('#svGrams').addEventListener('input', autoGramPrice);
  A.panel.querySelector('#svType').addEventListener('click', function(ev){
    var b = ev.target.closest('[data-svtype]'); if(!b) return;
    type = b.getAttribute('data-svtype');
    var all = A.panel.querySelectorAll('#svType .cat');
    for(var j = 0; j < all.length; j++) all[j].classList.toggle('on', all[j] === b);
    box.hidden = type !== 'gold';
  });
  A.panel.querySelector('#svKarat').addEventListener('click', function(ev){
    var b = ev.target.closest('[data-svkarat]'); if(!b) return;
    karat = +b.getAttribute('data-svkarat');
    var all = A.panel.querySelectorAll('#svKarat .cat');
    for(var j = 0; j < all.length; j++) all[j].classList.toggle('on', all[j] === b);
  });
  A.panel.querySelector('#svSave').addEventListener('click', function(){
    var amt = moneyNum(A.panel.querySelector('#svAmt').value);
    if(!amt.ok || amt.value <= 0){ moneyWarn('المبلغ مش مفهوم — اكتب رقم بس'); A.panel.querySelector('#svAmt').classList.add('shake'); return; }
    var grams = 0, gramPrice = 0;
    if(type === 'gold'){
      var gv = moneyNum(A.panel.querySelector('#svGrams').value);
      if(!gv.ok || gv.value <= 0){ moneyWarn('اكتب الوزن بالجرام'); A.panel.querySelector('#svGrams').classList.add('shake'); return; }
      grams = gv.value;
      var gp = moneyNum(A.panel.querySelector('#svGramPrice').value);
      gramPrice = (gp.ok && gp.value > 0) ? gp.value : Math.round(amt.value / grams * 100) / 100;
    }
    var dEl = A.panel.querySelector('#svDate');
    var dt = (dEl && /^\d{4}-\d{2}-\d{2}$/.test(dEl.value)) ? dEl.value : kOf(new Date());
    var note = A.panel.querySelector('#svNote').value.trim();
    if(isNew){
      M.savings = M.savings || [];
      M.savings.push(normalizeSaving({id:'sv' + Date.now().toString(36), type:type, amount:amt.value, grams:grams, gramPrice:gramPrice, karat:type === 'gold' ? karat : 0, date:dt, note:note}));
    } else {
      sv.type = type; sv.amount = amt.value; sv.grams = grams; sv.gramPrice = gramPrice; sv.karat = type === 'gold' ? karat : 0; sv.date = dt; sv.note = note;
    }
    save(); A.closeSheet(); render();
    if(window.APP && window.APP.refresh) window.APP.refresh();
    toast(isNew ? 'اتضاف التحويش' : 'اتحفظ');
  });
  if(!isNew){
    A.panel.querySelector('#svDel').addEventListener('click', function(){
      M.savings = (M.savings || []).filter(function(x){ return x.id !== sv.id; });
      save(); A.closeSheet(); render();
      if(window.APP && window.APP.refresh) window.APP.refresh();
      toast('اتشال التحويش');
    });
  }
  A.openSheet();
}

function openCommitSheet(id){
  var A = APP(); if(!A.openSheet) return;
  var c = null;
  for(var i=0;i<M.commits.length;i++){ if(M.commits[i].id === id) c = M.commits[i]; }
  var isNew = !c;
  var name = c ? c.name : '';
  var amount = c ? c.amount : '';
  var day = c ? (c.day || 1) : 1;
  var kind = c ? (c.kind || (c.jam3eya ? 'jam3eya' : 'expense')) : 'expense';
  var jam = kind === 'jam3eya';
  var dayOpts = '';
  for(var d=1;d<=31;d++){ dayOpts += '<option value="' + d + '"' + (d === +day ? ' selected' : '') + '>' + ar(d) + '</option>'; }
  var smKey = (c && /^\d{4}-\d{2}$/.test(String(c.startMonth || ''))) ? c.startMonth : '';
  var smY = smKey ? smKey.slice(0, 4) : '';
  var smM = smKey ? smKey.slice(5, 7) : '';
  var startMonthOpts = '<option value="">مش محدد</option>';
  for(var si=1;si<=12;si++){
    var sv = (si < 10 ? '0' : '') + si;
    startMonthOpts += '<option value="' + sv + '"' + (sv === smM ? ' selected' : '') + '>' + MONTHS[si-1] + '</option>';
  }
  var startYearOpts = '';
  var startNowY = new Date().getFullYear();
  var firstY = Math.min(2026, startNowY);
  for(var sy=firstY;sy<=Math.max(2032, startNowY+5);sy++){
    startYearOpts += '<option value="' + sy + '"' + (String(sy) === (smY || String(startNowY)) ? ' selected' : '') + '>' + ar(sy) + '</option>';
  }
  var pmKey = (c && /^\d{4}-\d{2}$/.test(String(c.payoutMonth || ''))) ? c.payoutMonth : '';
  var pmY = pmKey ? pmKey.slice(0, 4) : '';
  var pmM = pmKey ? pmKey.slice(5, 7) : '';
  var nowY = new Date().getFullYear();
  var monthOpts = '<option value="">مش محدد</option>';
  for(var mi=1;mi<=12;mi++){
    var mv = (mi < 10 ? '0' : '') + mi;
    monthOpts += '<option value="' + mv + '"' + (mv === pmM ? ' selected' : '') + '>' + MONTHS[mi-1] + '</option>';
  }
  var yearOpts = '';
  var firstY2 = Math.min(2026, nowY);
  for(var yi=firstY2;yi<=Math.max(2032, nowY+5);yi++){
    yearOpts += '<option value="' + yi + '"' + (String(yi) === (pmY || String(nowY)) ? ' selected' : '') + '>' + ar(yi) + '</option>';
  }
  A.panel.innerHTML = '<div class="grab"></div>'
    + '<div class="shead"><h2>' + (isNew ? 'التزام جديد' : 'تعديل الالتزام') + '</h2><button type="button" class="x-btn" data-close>إلغاء</button></div>'
    + '<div class="slabel" style="margin-top:0">الاسم</div>'
    + '<input class="inp" id="cName" type="text" placeholder="مثلاً إيجار الشقة" value="' + esc(name) + '">'
    + '<div class="slabel">المبلغ</div>'
    + '<input class="inp" id="cAmt" type="text" inputmode="decimal" placeholder="المبلغ بالجنيه" value="' + (amount === '' ? '' : amount) + '">'
    + '<div class="slabel">يوم الاستحقاق في الشهر</div>'
    + '<div class="mrow"><span class="ml">يوم</span><select id="cDay">' + dayOpts + '</select></div>'
    + '<div class="slabel">النوع</div>'
    + '<div class="money-cats" id="cKind">'
    + '<button type="button" class="cat money-cat' + (kind === 'expense' ? ' on' : '') + '" data-kind="expense">مصروف</button>'
    + '<button type="button" class="cat money-cat' + (kind === 'jam3eya' ? ' on' : '') + '" data-kind="jam3eya">جمعية</button>'
    + '<button type="button" class="cat money-cat' + (kind === 'saving' ? ' on' : '') + '" data-kind="saving">تحويش</button>'
    + '</div>'
    + '<div class="slabel" id="cKindHint" style="font-weight:500;margin-top:2px">' + (kind === 'saving' ? 'لما تعلمه اتدفع: بيتخصم من فاضل الشهر وبيزود الهدف' : (kind === 'jam3eya' ? 'التزام شهري لحد ما تقبضها · مابيلمسش الهدف' : 'مصروف شهري · مابيلمسش الهدف')) + '</div>'
    + '<div id="cJamBox"' + (jam ? '' : ' hidden') + '>'
    +   '<div class="slabel">هتقبض كام</div>'
    +   '<input class="inp" id="cPay" type="text" inputmode="decimal" placeholder="مبلغ القبض (اختياري)" value="' + (c && c.payout ? c.payout : '') + '">'
    +   '<div class="slabel">تاريخ البداية</div>'
    +   '<div class="mrow"><span class="ml">شهر</span><select id="cStartM">' + startMonthOpts + '</select></div>'
    +   '<div class="mrow"><span class="ml">سنة</span><select id="cStartY">' + startYearOpts + '</select></div>'
    +   '<div class="slabel">المدة (شهور)</div>'
    +   '<input class="inp" id="cMonths" type="text" inputmode="numeric" placeholder="مثلاً ١٠" value="' + (c && c.months ? c.months : '') + '">'
    +   '<div class="slabel">شهر القبض</div>'
    +   '<div class="mrow"><span class="ml">شهر</span><select id="cPayM">' + monthOpts + '</select></div>'
    +   '<div class="mrow"><span class="ml">سنة</span><select id="cPayY">' + yearOpts + '</select></div>'
    +   '<div class="slabel" id="cJamEnd">' + (c && jamEnd(c) ? 'بتخلص في ' + jamMonthLabel(jamEnd(c)) : 'حدد البداية والمدة ويحسبلك تاريخ الانتهاء') + '</div>'
    + '</div>'
    + '<button type="button" class="primary" id="cSave">حفظ</button>'
    + (isNew ? '' : '<button type="button" class="danger" id="cDel">حذف الالتزام</button>');
  var kindBox0 = A.panel.querySelector('#cJamBox'), kindHint0 = A.panel.querySelector('#cKindHint');
  A.panel.querySelector('#cKind').addEventListener('click', function(ev){
    var btn = ev.target.closest('[data-kind]'); if(!btn) return;
    kind = btn.getAttribute('data-kind');
    var all = A.panel.querySelectorAll('#cKind .money-cat');
    for(var ki=0;ki<all.length;ki++) all[ki].classList.toggle('on', all[ki] === btn);
    if(kindBox0) kindBox0.hidden = (kind !== 'jam3eya');
    if(kindHint0) kindHint0.textContent = kind === 'saving' ? 'لما تعلمه اتدفع: بيتخصم من فاضل الشهر وبيزود الهدف' : (kind === 'jam3eya' ? 'التزام شهري لحد ما تقبضها · مابيلمسش الهدف' : 'مصروف شهري · مابيلمسش الهدف');
  });
  var payTouched = !!(c && c.payoutMonth);
  var endLab = A.panel.querySelector('#cJamEnd');
  function refreshEnd(){
    var sm = A.panel.querySelector('#cStartM'), sy = A.panel.querySelector('#cStartY');
    var dur = moneyNum(A.panel.querySelector('#cMonths').value);
    var start = (sm && sy && /^\d{2}$/.test(sm.value) && /^\d{4}$/.test(sy.value)) ? (sy.value + '-' + sm.value) : '';
    var months = (dur.ok && dur.value > 0 && dur.value <= 60) ? Math.round(dur.value) : 0;
    var end = (start && months) ? addMonthsKey(start, months - 1) : '';
    if(endLab) endLab.textContent = end ? 'بتخلص في ' + jamMonthLabel(end) : 'حدد البداية والمدة ويحسبلك تاريخ الانتهاء';
    if(end && !payTouched){
      var pm = A.panel.querySelector('#cPayM'), py = A.panel.querySelector('#cPayY');
      if(pm) pm.value = end.slice(5, 7);
      if(py) py.value = end.slice(0, 4);
    }
  }
  ['#cStartM','#cStartY','#cMonths'].forEach(function(sel){
    var el = A.panel.querySelector(sel);
    if(el){ el.addEventListener('change', refreshEnd); el.addEventListener('input', refreshEnd); }
  });
  ['#cPayM','#cPayY'].forEach(function(sel){
    var el = A.panel.querySelector(sel);
    if(el) el.addEventListener('change', function(){ payTouched = true; });
  });
  refreshEnd();
  A.panel.querySelector('#cSave').addEventListener('click', function(){
    var n = A.panel.querySelector('#cName').value.trim();
    var a = moneyNum(A.panel.querySelector('#cAmt').value);
    if(!n){ A.panel.querySelector('#cName').classList.add('shake'); return; }
    if(!a.ok){ A.panel.querySelector('#cAmt').classList.add('shake'); moneyWarn('المبلغ مش مفهوم — اكتب رقم بس'); return; }
    if(a.value <= 0){ moneyWarn('المبلغ لازم يكون أكبر من صفر'); return; }
    if((+M.salary || 0) > 0 && a.value > +M.salary){ moneyWarn('المبلغ أكبر من المرتب الشهري — اتأكد منه'); return; }
    var dy = +A.panel.querySelector('#cDay').value || 1;
    var jm = kind === 'jam3eya';
    var payRaw = A.panel.querySelector('#cPay') ? A.panel.querySelector('#cPay').value : '';
    var pay = 0;
    if(String(payRaw).trim()){
      var pv = moneyNum(payRaw);
      if(!pv.ok){ moneyWarn('مبلغ القبض مش مفهوم — اكتب رقم بس'); return; }
      pay = pv.value;
    }
    var payMonth = '';
    var mSel = A.panel.querySelector('#cPayM'), ySel = A.panel.querySelector('#cPayY');
    if(mSel && ySel && /^\d{2}$/.test(mSel.value) && /^\d{4}$/.test(ySel.value)) payMonth = ySel.value + '-' + mSel.value;
    var sSelM = A.panel.querySelector('#cStartM'), sSelY = A.panel.querySelector('#cStartY');
    var startMonth = (sSelM && sSelY && /^\d{2}$/.test(sSelM.value) && /^\d{4}$/.test(sSelY.value)) ? (sSelY.value + '-' + sSelM.value) : '';
    var monthsRaw = A.panel.querySelector('#cMonths') ? A.panel.querySelector('#cMonths').value : '';
    var monthsN = 0;
    if(String(monthsRaw).trim()){
      var mn = moneyNum(monthsRaw);
      if(!mn.ok || mn.value < 1 || mn.value > 60){ moneyWarn('عدد الشهور لازم رقم من ١ لـ ٦٠'); return; }
      monthsN = Math.round(mn.value);
    }
    if(jm && !payMonth && startMonth && monthsN) payMonth = addMonthsKey(startMonth, monthsN - 1);
    if(isNew){
      M.commits.push({id:'c' + Date.now().toString(36), name:n, amount:a.value, day:dy, paid:{}, kind:kind, jam3eya:jm,
        payout:jm ? pay : 0, payoutMonth:jm ? payMonth : '', startMonth:jm ? startMonth : '', months:jm ? monthsN : 0, receivedAt:null});
    } else {
      c.name = n; c.amount = a.value; c.day = dy; c.kind = kind; c.jam3eya = jm;
      c.payout = jm ? pay : 0;
      c.payoutMonth = jm ? payMonth : '';
      c.startMonth = jm ? startMonth : '';
      c.months = jm ? monthsN : 0;
      if(!jm) c.receivedAt = null;
    }
    save(); A.closeSheet(); render();
    if(window.APP && window.APP.refresh) window.APP.refresh();
    toast(isNew ? 'اتضاف الالتزام' : 'اتحفظ الالتزام');
  });
  if(!isNew){
    A.panel.querySelector('#cDel').addEventListener('click', function(){
      M.commits = M.commits.filter(function(x){ return x.id !== c.id; });
      save(); A.closeSheet(); render();
      if(window.APP && window.APP.refresh) window.APP.refresh();
      toast('اتشال الالتزام');
    });
  }
  A.openSheet();
}

function openBankSheet(){
  var A = APP(); if(!A.openSheet) return;
  var c = bankCfg();
  A.panel.innerHTML = '<div class="grab"></div>'
    + '<div class="shead"><h2>حركات من البنك</h2><button type="button" class="x-btn" data-close>إغلاق</button></div>'
    + '<div class="slabel" style="margin-top:0">المفتاح</div>'
    + '<div class="gcard"><p id="bkKey" style="word-break:break-all;font-size:13px;font-weight:600;line-height:1.6">' + (c.key ? c.key : 'لسه مفيش مفتاح') + '</p>'
    + '<button type="button" class="primary" id="bkGen" style="margin-top:10px">' + (c.key ? 'اعمل مفتاح جديد' : 'اعمل مفتاح') + '</button>'
    + (c.key ? '<button type="button" class="ghost-btn" id="bkCopy" style="width:100%;margin-top:8px">انسخ المفتاح</button>' : '')
    + '</div>'
    + '<div class="cat-note" style="margin-top:10px;line-height:1.7">حط المفتاح ده في الـShortcut في هيدر اسمه x-key. أي رسالة تتبعت بالمفتاح ده هتظهر في تاب المصاريف تحت «حركات من البنك».</div>';
  var gen = A.panel.querySelector('#bkGen');
  gen.addEventListener('click', function(){
    gen.disabled = true;
    bankMakeKey().then(function(){ openBankSheet(); toast('اتعمل مفتاح جديد'); })
      .catch(function(){ gen.disabled = false; toast('مش عرفت أعمل مفتاح'); });
  });
  var cp = A.panel.querySelector('#bkCopy');
  if(cp) cp.addEventListener('click', function(){
    try{ navigator.clipboard.writeText(c.key); toast('اتنسخ'); }catch(e){ toast('انسخه بإيدك'); }
  });
  A.openSheet();
}
function openMoneySettings(){
  var A = APP(); if(!A.openSheet) return;
  A.panel.innerHTML = '<div class="grab"></div>'
    + '<div class="shead"><h2>إعدادات المصاريف</h2><button type="button" class="x-btn" data-close>إلغاء</button></div>'
    + '<div class="slabel" style="margin-top:0">المرتب الشهري</div>'
    + '<input class="inp" id="mSalary" type="text" inputmode="decimal" value="' + M.salary + '">'
    + '<div class="slabel" style="margin-top:-4px;font-weight:500">التحويش المنتظم بقى التزام من نوع «تحويش» في تاب الالتزامات — لما تعلمه اتدفع بيتخصم من فاضل الشهر وبيزود الهدف.</div>'
    + '<div class="slabel">هدف التحويش</div>'
    + '<input class="inp" id="mGoal" type="text" inputmode="decimal" placeholder="مثلاً ٢٠٠٠٠" value="' + M.save.goal + '">'
    + '<div class="slabel">ميعاد الهدف</div>'
    + '<label class="field set"><span id="mDlLabel">' + (M.save.deadline ? arDateLabel(M.save.deadline) : 'اختار التاريخ') + '</span>'
    + '<input type="date" id="mDeadline" value="' + (M.save.deadline || '') + '"></label>'
    + '<div class="slabel">زرار + الافتراضي</div>'
    + '<div class="reps" id="mDef">'
    + '<button type="button" class="rep' + (M.defaultAdd==='ask'?' on':'') + '" data-def="ask">اسألني</button>'
    + '<button type="button" class="rep' + (M.defaultAdd==='task'?' on':'') + '" data-def="task">مهمة</button>'
    + '<button type="button" class="rep' + (M.defaultAdd==='expense'?' on':'') + '" data-def="expense">مصروف</button>'
    + '</div>'
    + '<div class="slabel">حركات من البنك</div>'
    + '<button type="button" class="set-row" id="mBankRow" style="width:100%"><span class="sr-t">مفتاح الرسايل</span><span class="sr-s">' + (bankCfg().key ? 'متظبط' : 'لسه مفيش مفتاح') + '</span></button>'
    + '<button type="button" class="primary" id="mSaveBtn">حفظ</button>';
  var def = M.defaultAdd;
  A.panel.querySelector('#mDef').addEventListener('click', function(ev){
    var b = ev.target.closest('[data-def]'); if(!b) return;
    def = b.getAttribute('data-def');
    var all = A.panel.querySelectorAll('#mDef .rep');
    for(var i=0;i<all.length;i++) all[i].classList.toggle('on', all[i] === b);
  });
  var bankRow = A.panel.querySelector('#mBankRow');
  if(bankRow) bankRow.addEventListener('click', function(){ openBankSheet(); });
  A.panel.querySelector('#mSaveBtn').addEventListener('click', function(){
    var val = function(id){ var el = A.panel.querySelector(id); return el ? el.value : ''; };
    var q = function(id, cur){
      var raw = val(id);
      if(!String(raw).trim()) return {ok:true, value:cur, kept:true};
      return moneyNum(raw);
    };
    var sal = q('#mSalary', +M.salary || 0);
    var goal = q('#mGoal', +M.save.goal || 0);
    var bad = null;
    if(!sal.ok || sal.value <= 0) bad = {id:'#mSalary', msg:'المرتب لازم يكون رقم أكبر من صفر'};
    else if(!goal.ok || goal.value <= 0) bad = {id:'#mGoal', msg:'هدف التحويش لازم يكون رقم أكبر من صفر'};
    else if(goal.value > sal.value * 12) bad = {id:'#mGoal', msg:'هدف أكبر من مرتب سنة كاملة — اتأكد من الرقم'};
    if(bad){
      var el = A.panel.querySelector(bad.id);
      if(el){ el.classList.add('shake'); el.focus(); }
      moneyWarn(bad.msg);
      return;
    }
    M.salary = sal.value;
    M.save.goal = goal.value;
    var dl = A.panel.querySelector('#mDeadline');
    if(dl && dl.value) M.save.deadline = dl.value;
    M.defaultAdd = def;
    save(); A.closeSheet(); render();
    if(window.APP && window.APP.refresh) window.APP.refresh();
    toast('اتحفظ');
  });
  A.openSheet();
}

/* ---------- bank capture from query params ---------- */
function capture(){
  var q;
  try{ q = new URLSearchParams(location.search); }catch(e){ return; }
  var amt = parseFloat(String(q.get('amount') || '').replace(',', '.'));
  if(!amt || isNaN(amt)) return;
  var note = (q.get('note') || '').slice(0, 120);
  var date = q.get('date') || kOf(new Date());
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)) date = kOf(new Date());
  var last = M.expenses[M.expenses.length-1];
  if(last && last.source === 'bank' && last.amount === amt && last.note === note && last.date === date){
    /* same capture reloaded: do not duplicate */
  } else {
    M.expenses.push({id:uid(), amount:amt, cat:'', note:note, date:date, at:Date.now(), source:'bank'});
    save();
    try{ history.replaceState(null, '', location.pathname); }catch(e){}
  }
}

/* ---------- events ---------- */
document.addEventListener('pointerdown', function(e){
  var h = e.target.closest('[data-drag]');
  if(!h) return;
  startCommitDrag(e, h.getAttribute('data-drag'));
});
document.addEventListener('click', function(e){
  var b;
  if(dragMoved && Date.now() - dragMoved < 400 && e.target.closest('[data-drag],[data-commit]')){ e.stopPropagation(); return; }
  if((b = e.target.closest('[data-money]'))){ if(window.APP && window.APP.setView) window.APP.setView('money'); return; }
  if((b = e.target.closest('[data-cpaid]'))){
    var c = null;
    for(var i=0;i<M.commits.length;i++){ if(M.commits[i].id === b.getAttribute('data-cpaid')) c = M.commits[i]; }
    if(!c) return;
    if(!c.paid) c.paid = {};
    if(c.paid[viewMon]) delete c.paid[viewMon]; else c.paid[viewMon] = true;
    save(); render();
    if(navigator.vibrate){ try{ navigator.vibrate(8); }catch(err){} }
    return;
  }
  if((b = e.target.closest('[data-jamundo]'))){
    for(var u=0;u<M.commits.length;u++){
      if(M.commits[u].id === b.getAttribute('data-jamundo')){ M.commits[u].receivedAt = null; }
    }
    save(); render();
    if(window.APP && window.APP.refresh) window.APP.refresh();
    toast('رجعت عن الاستلام');
    return;
  }
  if((b = e.target.closest('[data-jamtake]'))){
    for(var j=0;j<M.commits.length;j++){
      if(M.commits[j].id === b.getAttribute('data-jamtake')){
        M.commits[j].receivedAt = Date.now();
      }
    }
    save(); render();
    if(window.APP && window.APP.refresh) window.APP.refresh();
    toast('مبروك، القبض اتسجل');
    return;
  }
  if((b = e.target.closest('[data-mtab]'))){ var tb = b.getAttribute('data-mtab'); if(tb !== curTab){ curTab = tb; render(); } return; }
  if(e.target.closest('[data-mprev]')){ if(shiftMon(-1)) render(); return; }
  if(e.target.closest('[data-mnext]')){ if(shiftMon(1)) render(); return; }
  if(e.target.closest('[data-goldprice]')){ openGoldPriceSheet(); return; }
  if(e.target.closest('[data-svadd]')){ openSavingSheet(null); return; }
  if((b = e.target.closest('[data-saving]'))){ openSavingSheet(b.getAttribute('data-saving')); return; }
  if((b = e.target.closest('[data-cedit]'))){ openCommitSheet(b.getAttribute('data-cedit')); return; }
  if((b = e.target.closest('[data-commit]'))){ openCommitSheet(b.getAttribute('data-commit')); return; }
  if((b = e.target.closest('[data-rcedit]'))){ openRecSheet(b.getAttribute('data-rcedit')); return; }
  if((b = e.target.closest('[data-rec]'))){ openRecSheet(b.getAttribute('data-rec')); return; }
  if(e.target.closest('[data-goalcard]') || e.target.closest('[data-mset]')){ openMoneySettings(); return; }
  if(e.target.closest('[data-madd]')){ openAddExpense(); return; }
  var badd = e.target.closest('[data-bankadd]');
  if(badd){ bankAddExpense(badd.getAttribute('data-bankadd')); return; }
  var bign = e.target.closest('[data-bankignore]');
  if(bign){ bankMark(bign.getAttribute('data-bankignore'), 'ignored'); return; }
  if(e.target.closest('[data-mpaste]')){ pasteLog(); return; }
  if((b = e.target.closest('[data-exp]'))){
    var exId = b.getAttribute('data-exp');
    var exObj = null;
    for(var q2=0;q2<M.expenses.length;q2++){ if(M.expenses[q2].id === exId) exObj = M.expenses[q2]; }
    if(exObj && catOf(exObj)) openExpenseSheet(exId);
    else openCategorise(exId);
    return;
  }
});
document.addEventListener('viewchange', function(e){
  var v = e.detail && e.detail.view;
  if(v === 'money'){ if(!M) load(); render(); bankLoad().then(function(){ render(); }); }
});

window.MONEY = {
  load: load,
  openExpense: function(id){ openExpenseSheet(id); },
  card: function(){ if(!M) load(); return cardHTML(); },
  reload: function(){ load(); render(); },
  renderNow: function(){ if(document.getElementById('moneyRoot')) render(); },
  bank: function(){ return {cfg: bankCfg(), state: bankState, make: bankMakeKey, load: bankLoad}; },
  add: openAddExpense,
  runRecurring: runRecurring,
  recurring: function(){ return runRecurring(); },
  settings: openMoneySettings,
  defaultAdd: function(){ return M ? M.defaultAdd : 'task'; },
  paste: pasteLog,
  parse: parseBank,
  logText: logFromText,
  dueJam: function(){
    if(!M) load();
    var out = [];
    M.commits.forEach(function(c){ if(jamDue(c)) out.push({id:c.id, name:c.name, payout:+c.payout || 0, month:c.payoutMonth}); });
    return out;
  },
  takeJam: function(id){
    if(!M) load();
    for(var i=0;i<M.commits.length;i++){
      if(M.commits[i].id === id){ M.commits[i].receivedAt = Date.now(); }
    }
    save(); render();
    if(window.APP && window.APP.refresh) window.APP.refresh();
  },
  capture: capture
};

load();
capture();
if(document.getElementById('moneyRoot')) render();
if(window.APP && window.APP.refresh) window.APP.refresh();
})();
