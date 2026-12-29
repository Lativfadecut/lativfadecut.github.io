// Verbindet das Spiel mit der App: zurück zur App, Teilen, Vibration, Links
import {Capacitor} from '@capacitor/core';import {App} from '@capacitor/app';import {Share} from '@capacitor/share';import {Haptics} from '@capacitor/haptics';
import {sichern,wachen} from './sicher.js';
const nativ=Capacitor.isNativePlatform(),heim=(h='start')=>{sichern().finally(()=>location.href='../index.html#'+h)};
if(nativ){const teil=async d=>{const o={title:d.title,text:d.text,url:d.url,dialogTitle:'Teilen'};try{await Share.share(o)}catch(e){const x=new Error('Abgebrochen');x.name='AbortError';throw x}};try{Object.defineProperty(navigator,'share',{value:teil,configurable:true});Object.defineProperty(navigator,'canShare',{value:d=>!(d&&d.files),configurable:true});Object.defineProperty(navigator,'vibrate',{value:m=>{Haptics.vibrate({duration:Array.isArray(m)?m[0]:m}).catch(()=>{});return true},configurable:true})}catch(e){}}
const b=document.createElement('button');b.id='zurApp';b.className='bl';b.textContent='Zur App';b.onclick=()=>heim();const k=document.getElementById('mpk');if(k&&k.children.length>1)k.insertBefore(b,k.children[1]);
document.addEventListener('click',e=>{const a=e.target.closest('a[href]');if(!a)return;const u=a.getAttribute('href');if(/datenschutz/.test(u)){e.preventDefault();heim('datenschutz')}else if(/impressum/.test(u)){e.preventDefault();heim('impressum')}else if(u=='../'||/cal\.eu|lativfadecut\.de\/?$/.test(u)){e.preventDefault();heim('termin')}},true);
App.addListener('backButton',()=>{const d=document.querySelector('#dlg:not([hidden]) [data-do=weiter]'),r=document.querySelector('#renn:not([hidden]) #rpa');if(d)return d.click();if(r&&r.offsetParent)return r.click();heim()});
setTimeout(sichern,4000);wachen(20);
