/* مهامي — الكتابة بالكلام (SpeechRecognition) */
(function(){
'use strict';

var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
if(!SR) return; /* المتصفح مش داعم: مفيش زرار خالص */

var MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3.2" width="6" height="11" rx="3"/><path d="M5.6 11.4a6.4 6.4 0 0 0 12.8 0M12 17.8V21"/></svg>';

function isCandidate(el){
  if(!el || !el.tagName) return false;
  if(el.__mic || el.disabled || el.readOnly) return false;
  if(el.tagName === 'TEXTAREA') return el.classList.contains('inp') || el.classList.contains('area');
  if(el.tagName === 'INPUT'){
    if((el.type || 'text') !== 'text') return false;
    if(el.getAttribute('inputmode') === 'numeric' || el.getAttribute('inputmode') === 'decimal') return false;
    if(el.getAttribute('inputmode') === 'tel' || el.getAttribute('inputmode') === 'email') return false;
    if(el.classList.contains('num') || el.classList.contains('amt-inp')) return false;
    var max = parseInt(el.getAttribute('maxlength') || '0', 10);
    if(max && max < 30) return false;
    return true;
  }
  return false;
}

function toast(t){ if(window.APP && window.APP.showToast) window.APP.showToast(t, '', null, 2400); }

function makeButton(field){
  var b = document.createElement('button');
  b.type = 'button';
  b.className = 'mic-btn';
  b.setAttribute('aria-label', 'اتكلم بدل ما تكتب');
  b.innerHTML = MIC;
  b.addEventListener('click', function(ev){
    ev.preventDefault(); ev.stopPropagation();
    listen(field, b);
  });
  return b;
}

function listen(field, btn){
  if(btn.__rec){
    try{ btn.__rec.stop(); }catch(e){}
    return;
  }
  var rec;
  try{ rec = new SR(); }catch(e){ return; }
  rec.lang = 'ar-EG';
  rec.continuous = false;
  rec.interimResults = true;
  rec.maxAlternatives = 1;
  var base = field.value || '';
  var sep = base && !/\s$/.test(base) ? ' ' : '';
  var finalText = '';
  var stopped = false;

  function paint(interim){
    var txt = (base + sep + finalText + interim).replace(/\s+/g, ' ').trim();
    if(!txt) return;
    field.value = txt;
    field.dispatchEvent(new Event('input', {bubbles:true}));
    try{ field.setSelectionRange(field.value.length, field.value.length); }catch(e){}
  }

  rec.onresult = function(e){
    var interim = '';
    for(var i=e.resultIndex;i<e.results.length;i++){
      var r = e.results[i];
      if(r.isFinal) finalText += (finalText ? ' ' : '') + r[0].transcript;
      else interim += r[0].transcript;
    }
    paint(interim);
  };
  rec.onerror = function(e){
    stopped = true;
    btn.classList.remove('rec');
    btn.__rec = null;
    var err = e && e.error;
    if(err === 'not-allowed' || err === 'service-not-allowed') toast('لازم تسمح للميكروفون من إعدادات المتصفح');
    else if(err === 'no-speech') toast('مسمعتش حاجة، جرّب تاني');
    else if(err === 'audio-capture') toast('مفيش ميكروفون متاح');
  };
  rec.onend = function(){
    btn.classList.remove('rec');
    btn.__rec = null;
    if(finalText) field.dispatchEvent(new Event('change', {bubbles:true}));
    if(!stopped){ /* خلص الكلام */ }
  };

  btn.__rec = rec;
  btn.classList.add('rec');
  try{ rec.start(); }
  catch(e){ btn.classList.remove('rec'); btn.__rec = null; }
}

function attach(field){
  if(!isCandidate(field)) return;
  field.__mic = true;
  var btn = makeButton(field);
  var parent = field.parentNode;
  if(!parent) return;
  var disp = '';
  try{ disp = getComputedStyle(parent).display || ''; }catch(e){}
  if(disp.indexOf('flex') >= 0){
    parent.insertBefore(btn, field.nextSibling);
    if(!btn.parentNode) parent.appendChild(btn);
  } else {
    var wrap = document.createElement('div');
    wrap.className = 'mic-wrap';
    parent.insertBefore(wrap, field);
    wrap.appendChild(field);
    wrap.appendChild(btn);
  }
}

function scan(root){
  if(!root || root.nodeType !== 1) return;
  if(isCandidate(root)) attach(root);
  var list = root.querySelectorAll ? root.querySelectorAll('input.inp, textarea.inp, textarea.area') : [];
  for(var i=0;i<list.length;i++) attach(list[i]);
}

document.addEventListener('DOMContentLoaded', function(){ scan(document.body); });
if(document.readyState !== 'loading') scan(document.body);

var mo = new MutationObserver(function(muts){
  for(var i=0;i<muts.length;i++){
    var added = muts[i].addedNodes;
    for(var j=0;j<added.length;j++) scan(added[j]);
  }
});
mo.observe(document.documentElement, {childList:true, subtree:true});

window.MIC = { attach: attach, scan: function(){ scan(document.body); }, supported: true };
})();
