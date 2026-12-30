// Sichert Spielstand und Termin zusätzlich im Handy-Speicher der App. iOS darf den Browser-Speicher sonst aufräumen.
import {Capacitor} from '@capacitor/core';import {Preferences} from '@capacitor/preferences';
const K=['lativ-salon-boss-2','lfc-termin','lfc-kunde','lfc-warte'],nativ=Capacitor.isNativePlatform(),alt={};
export async function sichern(){if(!nativ)return;for(const k of K){const w=localStorage.getItem(k);if(alt[k]===w)continue;alt[k]=w;try{w==null?await Preferences.remove({key:k}):await Preferences.set({key:k,value:w})}catch(e){alt[k]=undefined}}}
export async function holen(){if(!nativ)return;for(const k of K){try{if(localStorage.getItem(k)==null){const{value}=await Preferences.get({key:k});if(value!=null)localStorage.setItem(k,value)}}catch(e){}}}
export function wachen(s){if(!nativ)return;setInterval(sichern,s*1000);document.addEventListener('visibilitychange',()=>{if(document.hidden)sichern()});addEventListener('pagehide',sichern)}
