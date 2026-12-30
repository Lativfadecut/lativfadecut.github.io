// Nur Web-Version (lativfadecut.de/app): auf den Startbildschirm legen, ohne Internet starten, Zurück-Taste
export const WEB=!!window.LFC_WEB;
const ua=navigator.userAgent,android=/android/i.test(ua),drin=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
// Instagram, TikTok und Co. öffnen Links in einem eigenen Fenster, das nichts installieren kann
const fremd=android&&(/; wv\)|FBAN|FBAV|Instagram|musical_ly|Bytedance|TikTok|Snapchat/i.test(ua));
export function installieren({el,frage,stups}){if(!WEB)return;if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
 const weg=()=>{const h=document.getElementById('hol');if(h)h.remove()},zeig=(klein,tun)=>{weg();if(drin())return;document.getElementById('naechster').before(el('button',{class:'warte',id:'hol',onclick:()=>{stups();tun()}},el('i',{class:'glocke'}),el('span',{},el('b',{},'App auf dein Handy holen'),el('small',{},klein)),el('i',{class:'pf'})));document.querySelector('#hol .glocke').innerHTML='<svg viewBox="0 0 24 24"><path d="M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14"/></svg>'};
 let da=0;const prompt=()=>{da=1;zeig('Kostenlos, mit einem Tipp installiert',async()=>{const e=window.lfcBip;if(!e)return hilfe();window.lfcBip=null;e.prompt();const w=await e.userChoice.catch(()=>({}));if(w.outcome!='accepted')zeig('Kostenlos, geht jederzeit',hilfe)})};
 const hilfe=()=>frage('So holst du dir die App','Tipp oben rechts oder unten im Browser auf das Menü und dann auf „App installieren“ oder „Zum Startbildschirm hinzufügen“.',['Okay']);
 if(fremd)return zeig('Dafür kurz in Chrome öffnen',()=>{location.href='intent://'+location.host+location.pathname+'#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url='+encodeURIComponent(location.origin+location.pathname)+';end'});
 addEventListener('lfcbip',prompt);if(window.lfcBip)prompt();else if(android)setTimeout(()=>{if(!da&&!document.getElementById('hol'))zeig('Kostenlos, ohne Play Store',hilfe)},4000);
 addEventListener('appinstalled',()=>{weg();frage('Fertig!','Die App liegt jetzt auf deinem Startbildschirm. Ab jetzt kannst du sie dort öffnen.',['Super'])})}
// Zurück-Taste: erst Fenster schließen, dann zur Startseite, dann aus der App. tun() sagt, ob es noch etwas zu schließen gab
export function zurueckTaste(tun){if(!WEB)return;let an=false;const scharf=()=>{if(!an){an=true;history.pushState({lfc:1},'')}};document.addEventListener('click',scharf);addEventListener('popstate',()=>{an=false;if(tun())scharf();else history.back()})}
export const imKalender=(t,titel)=>{const z=d=>new Date(d).toISOString().replace(/[-:]|\.\d+/g,''),s=Date.parse(t.start);return'https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text:titel,dates:z(s)+'/'+z(t.ende||s+30*6e4),location:'Lativ Fade Cut, Georgenstraße 3, 86152 Augsburg',details:'Bitte mit frisch gewaschenen Haaren kommen.'})};
