// Warteliste direkt in der App. Einträge gehen an dieselbe Stelle wie auf der Webseite, bestätigt wird per E-Mail
import {Capacitor,CapacitorHttp} from '@capacitor/core';
const nativ=Capacitor.isNativePlatform(),API='https://script.google.com/macros/s/AKfycbzhqdbuZ_WHA-ia3UhERp0ZnDhvDpTGMLtz26oZFNQm3BFzF5FX7A1kn9uYUomJoFCReQ/exec',TAGE=[['Di','Dienstag'],['Mi','Mittwoch'],['Do','Donnerstag'],['Fr','Freitag'],['Sa','Samstag']];
const mailOk=s=>/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);let W=null;
// Doppelt schicken ist hier harmlos: Steht die E-Mail schon drin, sagt die Liste nur „schon eingetragen“
async function schicken(k){const body=JSON.stringify({action:'wl_join',vorname:k.name,email:k.mail,tage:k.tage,einwilligung:true,website:''}),c=new AbortController(),t=setTimeout(()=>c.abort(),25000);
 try{const r=await fetch(window.__wlApi||API,{method:'POST',body,signal:c.signal});return await r.json()}catch(x){if(!nativ)throw x}finally{clearTimeout(t)}
 const r=await CapacitorHttp.request({method:'POST',url:API,headers:{'Content-Type':'text/plain'},data:body,connectTimeout:20000,readTimeout:25000});return typeof r.data=='string'?JSON.parse(r.data):r.data}
export function warteliste(P,{el,stups,lies,merk,zuDaten,fertig}){const K=lies('lfc-kunde')||{};W=W||{name:(K.name||'').split(' ')[0],mail:K.mail||'',tage:[],ok:false};P.textContent='';
 const err=el('p',{class:'kmeld',role:'alert'}),go=el('button',{class:'knopf',type:'submit'},'Auf die Warteliste');err.hidden=true;
 const name=el('input',{id:'wName',autocomplete:'given-name',maxlength:'30',autocapitalize:'words',enterkeyhint:'next'}),mail=el('input',{id:'wMail',type:'email',inputmode:'email',autocomplete:'email',maxlength:'120',autocapitalize:'none',autocorrect:'off',spellcheck:'false',enterkeyhint:'done'}),ok=el('input',{type:'checkbox',id:'wOk'});
 name.value=W.name;mail.value=W.mail;ok.checked=W.ok;name.oninput=()=>{W.name=name.value};mail.oninput=()=>{W.mail=mail.value};ok.onchange=()=>{W.ok=ok.checked};
 const tage=el('div',{class:'wtage',role:'group','aria-label':'Welche Tage passen dir?'},...TAGE.map(([k,n])=>el('button',{type:'button','aria-label':n,'aria-pressed':String(W.tage.includes(k)),onclick:e=>{stups();W.tage=W.tage.includes(k)?W.tage.filter(x=>x!=k):[...W.tage,k];e.currentTarget.setAttribute('aria-pressed',String(W.tage.includes(k)))}},k)));
 const sag=(t,f)=>{err.textContent=t;err.hidden=!t;for(const i of[name,mail])i.removeAttribute('aria-invalid');if(t){if(f){f.setAttribute('aria-invalid','true');f.focus()}err.scrollIntoView({block:'nearest'})}};
 P.append(el('form',{class:'wform',novalidate:'',onsubmit:async e=>{e.preventDefault();if(go.disabled)return;const k={name:name.value.trim(),mail:mail.value.trim(),tage:TAGE.map(t=>t[0]).filter(t=>W.tage.includes(t))};
   if(!k.name)return sag('Wie heißt du? Trag bitte deinen Vornamen ein.',name);if(!mailOk(k.mail))return sag('Prüf bitte deine E-Mail-Adresse.',mail);if(!ok.checked)return sag('Setz bitte das Häkchen, damit wir dir schreiben dürfen.');if(!navigator.onLine)return sag('Du bist gerade offline. Prüf bitte dein Internet.');
   sag('');stups();go.disabled=true;go.textContent='Einen Moment …';let r=null;try{r=await schicken(k)}catch(x){}
   if(r&&r.ok){W=null;merk('lfc-warte',{mail:k.mail,am:Date.now()});fertig();return danke(k.mail,r.schon)}
   go.disabled=false;go.textContent='Auf die Warteliste';sag(!r?'Das hat gerade nicht geklappt. Versuch es bitte gleich nochmal.':r.error=='voll'?'Gerade tragen sich sehr viele ein. Versuch es bitte später nochmal.':'Prüf bitte deine Angaben.')}},
  el('p',{class:'wtext'},'Alles ausgebucht? Trag dich ein. Sagt jemand ab, bekommst du sofort eine E-Mail mit dem freien Termin. Wer zuerst bucht, bekommt ihn.'),err,
  el('label',{class:'kfeld'},el('span',{},'Vorname'),name),el('label',{class:'kfeld'},el('span',{},'E-Mail'),mail),
  el('div',{class:'kfeld'},el('span',{},'Welche Tage passen dir?'),tage,el('small',{},'Nichts ausgewählt heißt: alle Tage')),
  el('label',{class:'kmerk wok'},ok,el('span',{},'Schreibt mir eine E-Mail, wenn ein Termin frei wird. Abmelden geht jederzeit mit einem Klick.')),go,
  el('p',{class:'klein wklein'},'Wir speichern Vorname, E-Mail und Wunschtage höchstens 90 Tage. ',el('button',{type:'button',class:'klink',onclick:()=>{stups();zuDaten()}},'Datenschutz'))));
 function danke(m,schon){P.textContent='';P.scrollTop=0;P.append(el('div',{class:'wdanke',role:'status'},glocke(el),el('b',{},schon?'Du bist schon eingetragen':'Fast geschafft!'),el('p',{},schon?`Unter ${m} stehst du schon auf der Liste. Hast du die E-Mail von uns noch nicht bestätigt, schau bitte in dein Postfach und in den Spam-Ordner.`:`Wir haben dir eine E-Mail an ${m} geschickt. Tipp dort auf „Ja, Warteliste bestätigen“. Schau auch im Spam-Ordner nach.`),el('button',{class:'knopf',onclick:()=>{stups();zuDaten(1)}},'Okay')))}}
export function glocke(el){const s=el('i',{class:'glocke'});s.innerHTML='<svg viewBox="0 0 24 24"><path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 2h-15z"/><path d="M10 21a2.200 2.200 0 0 0 4 0M12 3v2"/></svg>';return s}
// Anmeldung dieses Handys, für die Anzeige auf der Startseite (Einträge löschen sich nach 90 Tagen)
export const eingetragen=lies=>{const w=lies('lfc-warte');return w&&Date.now()-w.am<90*864e5?w:null};
