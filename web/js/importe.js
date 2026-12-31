// BMA Servicebuch – Importe: Melderlisten und Ereignisspeicher der Zentralen (Esser, Hekatron, Hertek, Notifier)
// Die Leser für Excel (.xlsx), CSV, PDF-Ausdrucke und die Herstellerformate laufen
// ohne Verbindung im Browser. Notifier-Datenbanken (.mdb), Notifier-Ausdrucke und Hekatron-Revisionslisten liest der Server.
import { UI, $, $$, esc, de, jetztIso, dialog, frage, toast, mehrzahl, bereiche } from './kern.js';
import { hol, liste, speichere, api } from './speicher.js';
import * as F from './fach.js';
import * as ENT from './entwurf.js';
import * as MIM from './melderimport.js';
import * as NE from './neuerkennung.js';
import * as SI from './steuerimport.js';
import { beginne } from './importverlauf.js';
import * as SG from './steuergruppen.js';
import * as DC from './datacenter.js';
import * as IX from './integralxml.js';
import * as EB from './esserbericht.js';
import * as IZ from './importzusammen.js';
import * as ZA from './zentralenausbau.js';
import { anleitungFuer, anleitungLink } from './wiki.js';
import { verweiseAnpassen, teilnehmerMitFeldern } from './blockschaltbild.js';
import * as SMX from './steuermatrix.js';

const pad = n => String(n).padStart(2, '0');
/* ===================== Leser für Tabellen, PDF-Ausdrucke und Herstellerformate ===================== */
const BJMIN=1970,bjJahr=()=>new Date().getFullYear();
/* Melderalter der Melder (auch mit Monat): gespeichert als Jahr (Zahl, wenn nur das Jahr bekannt ist) oder als "JJJJ-MM";
   eingegeben und angezeigt als MM.JJ (z. B. 05.19; auch 5/19, 05.2019, 0519), weiterhin auch als Jahr (JJJJ) oder als Alter in Jahren.
   bjP: {y, m} (m null = nur Jahr), bjK: gespeicherte Form, bjT: Anzeige, bjGl: gleiches Melderalter. Gleiche Regeln in app.py (_baujahr). */
function bjP(v){if(v==null||v==="")return null;if(typeof v=="number")return Number.isInteger(v)?{y:v,m:null}:null;
 const t=String(v).trim();let x;
 if((x=t.match(/^(\d{4})-(\d{1,2})$/)))return {y:+x[1],m:+x[2]};
 if((x=t.match(/^(\d{4})$/))){if(+x[1]>=BJMIN)return {y:+x[1],m:null};const mo=+t.slice(0,2);if(mo>=1&&mo<=12){const j=+t.slice(2);return {y:j+(j>bjJahr()%100?1900:2000),m:mo};}return {y:+x[1],m:null};}
 if((x=t.match(/^(\d{1,2})\s*[.\/\-]\s*(\d{4}|\d{2})$/))){let y=+x[2];if(y<100)y+=y>bjJahr()%100?1900:2000;return {y,m:+x[1]};}
 return null;}
const bjOk=v=>{const p=bjP(v);if(!p||p.y<BJMIN||(p.m!=null&&(p.m<1||p.m>12)))return false;const d=new Date(),cy=d.getFullYear();return p.y<cy||(p.y==cy&&(p.m==null||p.m<=d.getMonth()+1));};
const xk=v=>String(v??"").toLowerCase().replace(/[\s.\-_]/g,"");
const xAm=v=>{const m=xk(v).match(/^(?:analog\/?)?(n?am)$/);return m?m[1]:"";};
const xZahl=(v,re)=>{const m=String(v??"").trim().match(re);return m?+m[1]:NaN;};
const xMg=v=>xZahl(v,/^(?:mg|meldegruppe|gruppe|gr\.?)?\s*[-:]?\s*(\d{1,4})(?:[.,]0+)?$/i),xAnz=v=>xZahl(v,/^(\d{1,3})(?:[.,]0+)?\s*(?:stk\.?|stück|melder|x)?$/i);
async function xInfl(u8){const s=new Blob([u8]).stream().pipeThrough(new DecompressionStream("deflate-raw"));return new Uint8Array(await new Response(s).arrayBuffer());}
function xZip(buf){const u8=new Uint8Array(buf),dv=new DataView(buf);let e=-1;
 for(let i=u8.length-22;i>=Math.max(0,u8.length-65558);i--)if(dv.getUint32(i,true)==0x06054b50){e=i;break;}
 if(e<0)throw new Error("Das ist keine .xlsx-Datei.");
 const n=dv.getUint16(e+10,true);let p=dv.getUint32(e+16,true);const F={};
 for(let k=0;k<n&&dv.getUint32(p,true)==0x02014b50;k++){const nl=dv.getUint16(p+28,true),el=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true);
  F[new TextDecoder().decode(u8.subarray(p+46,p+46+nl))]={m:dv.getUint16(p+10,true),cs:dv.getUint32(p+20,true),us:dv.getUint32(p+24,true),o:dv.getUint32(p+42,true)};p+=46+nl+el+cl;}
 return async name=>{const f=F[name];if(!f)return null;if(f.us>3e7)throw new Error("Die Datei ist zu groß.");
  const o=f.o,d=u8.subarray(o+30+dv.getUint16(o+26,true)+dv.getUint16(o+28,true),o+30+dv.getUint16(o+26,true)+dv.getUint16(o+28,true)+f.cs);
  return new TextDecoder().decode(f.m==0?d:await xInfl(d));};}
const xXml=t=>new DOMParser().parseFromString(t,"application/xml");
const xTxt=el=>[...el.getElementsByTagName("t")].filter(t=>!t.closest("rPh")).map(t=>t.textContent).join("");
async function xXlsx(buf){
 if(typeof DecompressionStream=="undefined")throw new Error("Dieser Browser kann .xlsx nicht lesen. Bitte die Liste als CSV speichern oder die Zellen einfügen.");
 const get=xZip(buf),wb=await get("xl/workbook.xml");if(!wb)throw new Error("Das ist keine Excel-Arbeitsmappe (.xlsx).");
 const rel={};xXml(await get("xl/_rels/workbook.xml.rels")||"<x/>").querySelectorAll("Relationship").forEach(r=>{const t=r.getAttribute("Target")||"";rel[r.getAttribute("Id")]=t.startsWith("/")?t.slice(1):"xl/"+t;});
 const sst=[];const ss=await get("xl/sharedStrings.xml");if(ss)[...xXml(ss).getElementsByTagName("si")].forEach(si=>sst.push(xTxt(si)));
 const out=[];
 for(const sh of [...xXml(wb).getElementsByTagName("sheet")]){const f=rel[sh.getAttribute("r:id")]||rel[sh.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships","id")];const x=f&&await get(f);if(!x)continue;
  const rows=[];
  for(const r of [...xXml(x).getElementsByTagName("row")].slice(0,5000)){const z=[];
   for(const c of [...r.getElementsByTagName("c")]){const ref=(c.getAttribute("r")||"").match(/^([A-Z]+)/),t=c.getAttribute("t"),v=c.getElementsByTagName("v")[0];
    let col=z.length;if(ref){col=0;for(const ch of ref[1])col=col*26+ch.charCodeAt(0)-64;col--;}
    let val="";if(t=="s")val=sst[+(v&&v.textContent)]??"";else if(t=="inlineStr")val=xTxt(c);else if(t=="e")val="";else if(v){val=v.textContent;
     if(!t||t=="n"){const n=Number(val);if(isFinite(n)&&Math.abs(n-Math.round(n))<1e-9)val=String(Math.round(n));}}
    while(z.length<col)z.push("");z[col]=String(val).trim();}
   rows.push(z);}
  out.push({name:sh.getAttribute("name")||"Blatt",rows});}
 if(!out.length)throw new Error("Die Arbeitsmappe enthält keine lesbaren Tabellenblätter.");return out;}
function xCsv(t){t=String(t).replace(/^﻿/,"");const l=t.split(/\r?\n/).slice(0,5).join("\n"),c=n=>l.split(n).length-1,
  d=c("\t")?"\t":c(";")>=c(",")?";":",",rows=[];let z=[],f="",q=false;
 for(let i=0;i<t.length;i++){const ch=t[i];
  if(q){if(ch=='"'){if(t[i+1]=='"'){f+='"';i++;}else q=false;}else f+=ch;}
  else if(ch=='"'&&!f)q=true;else if(ch==d){z.push(f.trim());f="";}
  else if(ch=="\n"||ch=="\r"){if(ch=="\r"&&t[i+1]=="\n")i++;z.push(f.trim());f="";rows.push(z);z=[];}else f+=ch;}
 if(f||z.length){z.push(f.trim());rows.push(z);}return rows;}
/* --- Spalten erkennen und Zeilen prüfen --- */
const xLeer=r=>!r||r.every(c=>String(c??"").trim()==="");
const HVK_E=["MG","Melder-Nr.","Meldertyp","Text","Primärleitung","Melderalter"],HVK_G=["MG","Anzahl","Meldertyp","Text","Primärleitung"];
const hvZeilen=t=>String(t||"").replace(/^﻿/,"").split(/\r\n|\r|\n/);
const hvSplit=(z,d)=>{const o=[];let f="",q=false;for(let i=0;i<z.length;i++){const c=z[i];if(q){if(c=='"'){if(z[i+1]=='"'){f+='"';i++;}else q=false;}else f+=c;}else if(c=='"'&&!f.trim())q=true;else if(c==d){o.push(f.trim());f="";}else f+=c;}o.push(f.trim());return o;};
const hvMgTxt=L=>bereiche([...new Set(L)].sort((a,b)=>a-b));
function hvAdd(P,mg,art,t){const x=P.mg[mg]=P.mg[mg]||{h:[],kr:[]};if(!x[art].includes(t))x[art].push(t);}
function hvSkip(P,grund,mg){let s=P.skip.find(x=>x.t==grund);if(!s)P.skip.push(s={t:grund,mg:[],n:0});s.n++;if(mg!=null&&!s.mg.includes(mg))s.mg.push(mg);}
function hvTypEsser(t,text){const x=String(t||"").toUpperCase().replace(/\s+/g,"");
 if(/FSE|FREISCHALT/.test(x)||/\bFSE\b|freischalt/i.test(text||""))return "FSE";
 if(/^IQ8\/SO|^SO$|SIGNAL|SIRENE|BLITZ|^ALARM\.?$|KOPPLER|^\d+GR\/\d+REL|^FUNK$|RELAIS|TRANSPONDER/.test(x))return "-";
 if(/^O2?T|^OTBLUE|^OTI|^O2TI|^OTG/.test(x))return "O/T";
 if(/^O(\/|$)|^O\/SO|^ORM|^OPT/.test(x))return "ORM";
 if(/^TDIFF|^TD/.test(x))return "TDM";if(/^TMAX|^TM$|^T$/.test(x))return "TMM";
 if(/^DKM|^HFM|^HAND|^IQ8MCP/.test(x))return "DKM";if(/^RAS|^ASD|^LRS|ANSAUG/.test(x))return "RAS";
 if(/^CO/.test(x))return "CO";if(/^FLAMM|^UV|^IR/.test(x))return "FM";return "";}
function hvTypHekatron(t){const x=String(t||"").toUpperCase();
 if(/^MTD|^MULTI/.test(x))return "O/T";if(/^ORS|^ORM|^OR\s|^ORF/.test(x))return "ORM";if(/^TDS/.test(x))return "TDM";if(/^TMS/.test(x))return "TMM";
 if(/^MCP|^HFM|^DKM|^HM\s/.test(x))return "DKM";if(/^ASD|^RAS/.test(x))return "RAS";if(/^FSE|FREISCHALT/.test(x))return "FSE";if(/^IRX|^FMX|^UV/.test(x))return "FM";
 if(/^COS|^CO\s/.test(x))return "CO";return "";}
function hvTypHertek(t){const x=String(t||"").toLowerCase().replace(/[\s\-_]/g,"");
 if(/multi/.test(x))return "O/T";if(/hand|druckknopf|dkm/.test(x))return "DKM";if(/optisch|rauch/.test(x))return "ORM";if(/^ion/.test(x))return "ORM";
 if(/wärme|waerme|temperatur|thermo/.test(x))return "T";if(/signal|relais|schalter|spannung|strom|überwachung|ueberwachung|i\/omodul|iomodul|modul|grenzwert|ausgang/.test(x))return "-";
 if(/fse|freischalt/.test(x))return "FSE";return "";}
const HVMON={jan:1,feb:2,"mär":3,mar:3,apr:4,mai:5,may:5,jun:6,jul:7,aug:8,sep:9,okt:10,oct:10,nov:11,dez:12,dec:12};
/* „April 2034“ / „04.2034“ → {y, m} */
const hvMonJahr=t=>{const s=String(t||"").trim().toLowerCase();let m=s.match(/^([a-zäöü]{3})[a-zäöü.]*\s+(\d{4})$/);if(m&&HVMON[m[1]])return {y:+m[2],m:HVMON[m[1]]};
 m=s.match(/^(\d{1,2})[.\/](\d{4})$/);return m&&+m[1]>=1&&+m[1]<=12?{y:+m[2],m:+m[1]}:null;};
function hvEsserCsv(text){const Z=hvZeilen(text),k=Z.findIndex(z=>/^Nr\.?;Zusatztext;Installationsort;Gruppentyp;/i.test(z));if(k<0)return null;
 const K=hvSplit(Z[k],";").map(x=>xk(x)),ix=n=>K.findIndex(c=>c.startsWith(n)),P={fmt:"Esser – Übersicht der Meldergruppen (CSV)",rows:[HVK_G],einz:false,skip:[],mg:{},hin:[]};
 const iNr=ix("nr"),iTx=ix("zusatztext"),iOrt=ix("installationsort"),iTyp=ix("gruppentyp"),iTech=ix("meldertechnik"),iAnz=ix("anzmelder");
 Z.slice(k+1).forEach(z=>{if(!z.trim())return;const c=hvSplit(z,";"),mg=xMg(c[iNr]);if(isNaN(mg))return;const tx=(c[iTx]||"").trim(),gt=c[iTyp]||"",te=c[iTech]||"";
  if(!/feuer|brand|techn/i.test(gt)){hvSkip(P,`kein Brandmelder (${gt||"?"}${/koppler/i.test(te)?", Koppler":/signal/i.test(te)?", Signalgeber":""})`,mg);return;}
  let typ=hvTypEsser("",tx);const am=xAm(te.replace(/^(analog|funk|standard)\s*\//i,"analog/"));
  if(!typ){if(/techn/i.test(gt))typ="TM";else if(am=="nam")typ="DKM";else if(am=="am"){typ="O/T";hvAdd(P,mg,"h",`„${te}“ = automatischer Melder – vorläufig als O/T übernommen (genauer: Melderdaten-Ausdruck als PDF importieren)`);}
   else if(/koppler|signal/i.test(te)){hvSkip(P,`kein Brandmelder (${te})`,mg);return;}}
  if(/^funk/i.test(te))hvAdd(P,mg,"h","Funkmelder");
  if(typ=="FSE")hvAdd(P,mg,"h","Freischaltelement – wird beim Speichern auch unter Feuerwehrperipherie angelegt");
  const pl=((c[iOrt]||"").match(/\d+/)||[""])[0];P.rows.push([String(mg),c[iAnz]||"",typ||te,tx,pl]);});
 return P.rows.length>1?P:null;}
/* --- Esser: Melderdaten / Zentralen-Ausdruck (PDF) – Abschnitt „Übersicht der Meldergruppen“ --- */
function hvEsserPdf(lines){if(!lines||!lines.some(l=>/Installationsort:/.test(l)))return null;const G=[];let ab=false,g=null;
 lines.forEach(l0=>{const l=l0.trim();if(/^Übersicht der Meldergruppen/i.test(l)){ab=true;return;}if(/^Übersicht der /i.test(l)||/^Busteilnehmer der /i.test(l)){ab=false;g=null;return;}if(!ab)return;
  let m=l.match(/^(\d{1,4})\s*;\s*(.*?)\s*Installationsort:\s*(.*)$/);if(m){g={mg:+m[1],text:m[2].trim(),ort:m[3].trim(),konf:"",art:"",mel:[]};G.push(g);return;}if(!g)return;
  if((m=l.match(/^Konfiguration:\s*(.*)$/))){g.konf=m[1];return;}if((m=l.match(/^Melderart:\s*(.*)$/))){g.art=m[1];return;}
  if((m=l.match(/^Melder\s+(\d{1,3})\s*;\s*(.*?)\s*;\s*(.*)$/))){const t=m[3].match(/^(.*?)\s*(?:mit\s+Trenner|SN\s*:|Lautst|;|$)/);g.mel.push({n:+m[1],zus:m[2],typR:(t?t[1]:m[3]).trim()});}});
 if(!G.length)return null;const P={fmt:"Esser – Melderdaten (PDF-Ausdruck der Zentrale)",rows:[HVK_E],einz:true,skip:[],mg:{},hin:[]};
 G.forEach(g=>{const pl=(g.ort.match(/\d+/)||[""])[0];
  if(!/feuer|brand|techn/i.test(g.konf)){hvSkip(P,`kein Brandmelder (${(g.art.match(/^[^(]+/)||["?"])[0].trim()||g.konf.split(";")[0]})`,g.mg);return;}
  if(!g.mel.length){const typ=hvTypEsser("",g.text)||(/techn/i.test(g.konf)?"TM":"");
   if(!typ){hvAdd(P,g.mg,"h",`Melderart „${g.art||"?"}“ ohne einzelne Melder – Meldertyp bitte wählen`);}
   hvAdd(P,g.mg,"kr","keine einzelnen Melder im Ausdruck → 1 Melder angenommen");if(typ=="FSE")hvAdd(P,g.mg,"h","Freischaltelement – wird beim Speichern auch unter Feuerwehrperipherie angelegt");
   P.rows.push([String(g.mg),"1",typ,g.text,pl,""]);return;}
  let n0=0;g.mel.forEach(x=>{let typ=hvTypEsser(x.typR,"");if(typ=="-"){hvSkip(P,`kein Melder (${x.typR})`,g.mg);return;}
   if(!typ&&/\bFSE\b|freischalt/i.test(g.text))typ="FSE";n0++;P.rows.push([String(g.mg),String(x.n),typ||x.typR,g.text,pl,""]);});
  if(!n0)hvSkip(P,"ohne Brandmelder",g.mg);});
 return P.rows.length>1?P:null;}
/* --- Hekatron: Subscriber data (CSV) --- */
/* Betriebszeit der Subscriber data („3,5 Monate“, „30 Tage“; auch Jahre, Wochen und Kombinationen wie „1 Jahr 2 Monate“) → Tage; unbekannte Form → null */
function hvBetrieb(t){const s=String(t||"").trim().toLowerCase(),re=/(\d+(?:[.,]\d+)?)\s*(jahre?|j\.?|monate?|mon\.?|wochen?|tage?|t\.?)(?=\s|$|,|;)/g,F={j:365.25,m:30.4375,w:7,t:1};let m,sum=0,n=0,rest=s;
 while((m=re.exec(s))){const x=m[2][0];sum+=parseFloat(m[1].replace(",","."))*F[x=="j"?"j":x=="m"?"m":x=="w"?"w":"t"];n++;rest=rest.replace(m[0],"");}
 return n&&!rest.replace(/[\s,;und]/g,"")?sum:null;}
/* Lastenheft 16.12.2026 (A3): Spalten, die kein eigenes Feld haben, als Zusatzinfo „Bezeichnung: Wert“ (höchstens 500 Zeichen; wie infoZusammen in blockschaltbild.js) */
function hvInfo(K,c,ohne){return K.map((h,j)=>[String(h||"").replace(/\*+$/,"").trim(),String(c[j]??"").trim()]).filter(([h,v],j)=>h&&v&&!/^[-–?.\s"]+$/.test(v)&&!ohne.includes(j)).map(([h,v])=>h+": "+v).join("\n").slice(0,500);}
function hvHekatron(text,wr){const Z=hvZeilen(text),k=Z.findIndex(z=>/^"?Nummer"?;"?Typ"?;/i.test(z)&&/TZ\/Ring\/Pos/i.test(z));if(k<0)return null;
 const K=hvSplit(Z[k],";"),ix=re=>K.findIndex(c=>re.test(c)),iN=ix(/^nummer$/i),iT=ix(/^typ$/i),iR=ix(/tz\/ring/i),iB=ix(/^betriebszeit$/i);
 const P={fmt:"Hekatron – Subscriber data (CSV)",rows:[HVK_E],einz:true,skip:[],mg:{},hin:[]};let wrN=0,bzLeer=0;const bzBad=new Set();
 P.teilnehmer=[];
 Z.slice(k+1).forEach(z=>{if(!z.trim()||/^"?Nummer"?;/i.test(z))return;const c=hvSplit(z,";"),m=String(c[iN]||"").match(/^Gruppe\s+(\d{1,4})\s*\/\s*(\d{1,3})/i);
  {const t=String(c[iR]||"").split("/");if(t.length>=3&&+t[1]===0&&!m){const iS=ix(/^seriennummer$/i),iA=ix(/^artikel/i),iSW=ix(/^sw/i),sn=String(c[iS]||"").trim(),zn=String(+t[0]);   /* Import & Zentrale (20.12.2026): TZ/00000 = Baugruppe der Zentrale */
   P.baugruppen=P.baugruppen||[];P.zentralen=P.zentralen||[];const ty=String(c[iT]||"").replace(/^\(\d+\)\s*/,"").trim();
   P.baugruppen.push({znr:zn,marke:"Hekatron",typ:ty,artnr:String(c[iA]||"").trim(),sn:/^[0?\-]*$/.test(sn)?"":sn,steckplatz:+t[2]?String(+t[2])+(t[3]?"."+(+t[3]):""):"",sw:String(c[iSW]||"").trim(),prod:"",bez:""});
   let zz=P.zentralen.find(x=>x.nr===zn);if(!zz)P.zentralen.push(zz={nr:zn,marke:"Hekatron",typ:"",bez:"",sn:""});if(/MCU|BCU|CPU/i.test(ty)&&!zz.sn)zz.sn=/^[0?\-]*$/.test(sn)?"":sn;}
   if(t.length>=3&&+t[1]>0){const nm=String(c[iN]||""),ty=String(c[iT]||"").trim(),rolle=m?"melder":/^steuerung/i.test(nm)?"steuerung":/signal|sirene|blitz|^sg/i.test(nm+" "+ty)?"signalgeber":"modul";   /* 1.7.0: Teilnehmer mit Topologie (TZ/Ring/Pos) */
   const info=hvInfo(K,c,[iN,iT,iR]);P.teilnehmer.push({zentrale:String(+t[0]),ring:String(+t[1]),pos:+t[2],top:+t[2],adresse:String(+t[2])+(t[3]&&t[3]!=="1"?"."+t[3]:""),rolle,typ:ty,...(m?{mg:+m[1],nr:+m[2]}:{}),ort:nm,topologieSicher:true,...(info?{info}:{})});}}
  if(!m){const a=String(c[iN]||"").match(/^[A-Za-zÄÖÜäöü]+/);hvSkip(P,a?`${a[0]} (kein Melder)`:"Zentrale/Module",null);return;}
  const mg=+m[1],typ=hvTypHekatron(c[iT]);if(typ=="-"){hvSkip(P,`kein Melder (${c[iT]})`,mg);return;}
  const ring=String(c[iR]||"").split("/"),pl=ring.length>1&&/^\d+$/.test(ring[1])?String(+ring[1]):"";let bj="";
  if(wr&&iB>=0){const bz=String(c[iB]||"").trim();if(!bz)bzLeer++;else{const t=hvBetrieb(bz);if(t==null)bzBad.add(bz);else{const d=new Date(wr.getTime()-t*864e5),y=d.getFullYear(),mo=d.getMonth()+1;if(bjOk(`${mo}.${y}`)){bj=`${pad(mo)}.${pad(y%100)}`;wrN++;}else bzBad.add(bz);}}}
  P.rows.push([String(mg),m[2],typ||String(c[iT]||""),"",pl,bj]);});
 if(wr&&iB<0)P.hin.push("Die Datei hat keine Spalte „Betriebszeit“ – das Melderalter wird nicht berechnet.");
 if(wr&&wrN)P.hin.push(`Melderalter bei ${wrN} Meldern aus der Betriebszeit berechnet (Stand der Auslesung ${wr.toLocaleDateString("de-DE")} minus Betriebszeit).`);
 if(wr&&bzLeer)P.hin.push(`${bzLeer} Melder ohne Angabe in „Betriebszeit“ – ohne Melderalter übernommen.`);
 if(wr&&bzBad.size)P.hin.push(`Betriebszeit nicht lesbar oder ergibt ein ungültiges Datum („${[...bzBad].slice(0,4).join("“, „")}“) – ohne Melderalter übernommen.`);
 if(P.rows.length>1)P.hin.push("Die Datei enthält keine Gruppentexte – Texte bei Bedarf danach in der Matrix ergänzen.");
 P.teilnehmer.sort((a,b)=>+a.zentrale-+b.zentrale||+a.ring-+b.ring||a.pos-b.pos);
 return P.rows.length>1?P:null;}
/* 29.12.2026: Relais- und Ausgangsmodule sind Steuerungen, Eingangsmodule Eingänge; Module mit beidem und Koppler bleiben „Modul“ */
const hertekRolle=tt=>/signal|sirene|blitz|akust/i.test(tt)?"signalgeber":/ein-?\s*[\/&+-]|ein.*ausgang|e\/a/i.test(tt)?"modul":/relais|ausgang/i.test(tt)?"steuerung":/eingang/i.test(tt)?"eingang":/modul|koppler/i.test(tt)?"modul":"melder";
/* --- Hertek: Teilnehmer-Info (CSV, durch Komma getrennt, mit Abschnitt „MG-Text“) --- */
function hvHertekCsv(text){const Z=hvZeilen(text),k=Z.findIndex(z=>/Knoten,\s*Loop,\s*Adresse,\s*MG-?Nr/i.test(z));if(k<0)return null;
 const T={};{const t=Z.findIndex(z=>/^;?\s*Meldegruppe,\s*Beschreibung/i.test(z));if(t>=0)for(const z of Z.slice(t+1)){if(!z.trim()||/:-\s*$/.test(z))break;if(/^;/.test(z))continue;const c=z.split(",");if(/^\d+$/.test(c[0].trim()))T[+c[0]]=c.slice(1).join(",").trim();}}
 const P={fmt:"Hertek – Teilnehmer-Info (CSV)",rows:[HVK_E],einz:true,skip:[],mg:{},hin:[]};
 for(const z of Z.slice(k+1)){if(/^;/.test(z))continue;if(!z.trim()||/:-\s*$/.test(z))break;const c=z.split(",").map(x=>x.trim());if(c.length<8)continue;
  const mg=+c[3],nr=+c[c.length-1],tt=c[c.length-3],tx=c.slice(4,c.length-3).join(","),ro=hertekRolle(tt);
  if(ro==="steuerung"||ro==="signalgeber")P.steuerungen=[...(P.steuerungen||[]),{zentrale:c[0],nr:"",ring:c[1],adresse:c[2],typ:tt,rolle:ro,text:(ro==="signalgeber"&&T[mg])||tx||"",...(ro==="signalgeber"&&mg>=1?{zone:`Gruppe ${mg}`}:{})}];   /* 29.12.2026 */
  if(!Number.isInteger(mg)||mg<1)continue;
  const typ=hvTypHertek(tt);if(typ=="-"||!(nr>=1)){hvSkip(P,`kein Melder (${tt})`,mg);continue;}
  if(typ=="T")hvAdd(P,mg,"h",`„${tt}“: TDM oder TMM nicht angegeben – als T (kombiniert) übernommen`);
  P.rows.push([String(mg),String(nr),typ||tt,T[mg]||tx,c[1],""]);}
 return P.rows.length>1?P:null;}
/* --- Hertek: Teilnehmer-Info mit Semikolon (Knoten;Loop;Adresse;MG-Nr.;…), seit 1.7.0 mit Teilnehmern. Die Topologie lässt sich nicht
   ermitteln: die Adressreihenfolge gilt als Topologie (topologieSicher=false); Sub-Adressen wie 74.1 bleiben als Text erhalten --- */
function hvHertekSemikolon(text){const Z=hvZeilen(text),k=Z.findIndex(z=>/^"?Knoten"?;"?Loop"?;"?Adresse"?;"?MG-?Nr/i.test(z));if(k<0)return null;
 const K=hvSplit(Z[k],";").map(x=>xk(x)),ix=n=>K.findIndex(c=>c.startsWith(n)),iK=0,iL=1,iA=2,iM=3,iTx=ix("teilnehmertext"),iT=ix("teilnehmertyp"),iN=ix("meldernr");
 const P={fmt:"Hertek – Teilnehmer (CSV)",rows:[HVK_E],einz:true,skip:[],mg:{},hin:["Hertek: Die Reihenfolge am Ring folgt den Adressen – die tatsächliche Topologie ist nicht bekannt (bitte vor Ort prüfen)."],teilnehmer:[]};   /* 16.12.2026 (4.4 F3) */
 for(const z of Z.slice(k+1)){if(!z.trim())continue;const c=hvSplit(z,";").map(x=>String(x).trim());if(!c[iK]||!c[iL]||!c[iA])continue;
  const mg=+c[iM],nr=+c[iN],tt=c[iT]||"",typ=hvTypHertek(tt),rolle=hertekRolle(tt);
  const info=hvInfo(hvSplit(Z[k],";"),c,[iK,iL,iA,iM,iTx,iT,iN]);P.teilnehmer.push({zentrale:c[iK],ring:c[iL],pos:0,adresse:c[iA],rolle,typ:tt,...(mg>=1?{mg}:{}),...(rolle==="melder"&&nr>=1?{nr}:{}),ort:c[iTx]||"",topologieSicher:false,...(info?{info}:{})});
  if(rolle!=="melder"||typ=="-"||!(nr>=1)||!(mg>=1)){hvSkip(P,`kein Melder (${tt||"?"})`,mg>=1?mg:null);continue;}
  P.rows.push([String(mg),String(nr),typ||tt,c[iTx]||"",c[iL],""]);}
 const je={};for(const t of P.teilnehmer)(je[t.zentrale+"|"+t.ring]=je[t.zentrale+"|"+t.ring]||[]).push(t);
 for(const L of Object.values(je)){L.sort((a,b)=>{const x=String(a.adresse).split(".").map(Number),y=String(b.adresse).split(".").map(Number);return x[0]-y[0]||(x[1]||0)-(y[1]||0);});L.forEach((t,i)=>t.pos=i+1);}
 P.teilnehmer.sort((a,b)=>+a.zentrale-+b.zentrale||+a.ring-+b.ring||a.pos-b.pos);
 if(P.teilnehmer.length)P.hin.push("Hertek: Die Reihenfolge im Ring ist nicht bekannt – die Adressreihenfolge gilt als Topologie.");
 return P.rows.length>1||P.teilnehmer.length?P:null;}
/* --- Esser: Anlagenreport (PDF, tools 8000) – Import & Zentrale 20.12.2026: Zentralen, Baugruppen, Busteilnehmer, Steuergruppen (esserbericht.js); Meldertypen wie Esser-CSV --- */
function hvEsserBericht(lines){const P=EB.esserBerichtLesen(lines);if(!P)return null;const R=[P.rows[0]];
 for(const r of P.rows.slice(1)){const typ=hvTypEsser(r[2],r[3]);if(typ==="-"){hvSkip(P,`kein Melder (${r[2]})`,+r[0]);continue;}R.push([r[0],r[1],typ||r[2],r[3],r[4],r[5]]);}
 P.rows=R;return P;}
/* --- Esser: Melderservice (CSV: Ltg.;KA;Seriennummer;Typ;Gr/Mel;…), seit 1.7.0 – je Teilnehmer Leitung und Kanaladresse (Topologie) --- */
function hvEsserMelderservice(text){const Z=hvZeilen(text),k=Z.findIndex(z=>/^"?Ltg\.?:?"?;"?KA"?;/i.test(z.replace(/^\uFEFF/,"")));if(k<0)return null;
 const K=hvSplit(Z[k].replace(/^\uFEFF/,""),";").map(x=>xk(x)),ix=n=>K.findIndex(c=>c.startsWith(n)),iL=0,iKA=1,iT=ix("typ"),iG=K.findIndex(c=>c.replace("/","")==="grmel"),iD=ix("proddatum");
 const P={fmt:"Esser – Melderservice (CSV)",rows:[HVK_E],einz:true,skip:[],mg:{},hin:[],teilnehmer:[]};
 for(const z of Z.slice(k+1)){if(!z.trim())continue;const c=hvSplit(z,";").map(x=>String(x).trim()),ka=+c[iKA];if(!c[iL]||!(ka>=1))continue;
  const tt=c[iT]||"",g=String(c[iG]||"").match(/^(\d{1,4})\s*\/\s*(\d{1,3})$/),rolle=/^alarm|signal|sirene|blitz/i.test(tt)?"signalgeber":/rel|gruppe|\dgr|fct|koppler|modul|^tal$/i.test(tt)||!g?"modul":"melder";
  const info=hvInfo(hvSplit(Z[k].replace(/^\uFEFF/,""),";"),c,[iL,iKA,iT,iG]);P.teilnehmer.push({zentrale:String(c[iL]).slice(0,1),ring:String(c[iL]),pos:ka,kurz:ka,adresse:String(ka),rolle,typ:tt,...(g?{mg:+g[1],nr:+g[2]}:{}),ort:"",topologieSicher:true,...(info?{info}:{})});
  if(rolle!=="melder"){hvSkip(P,`kein Melder (${tt||"?"})`,g?+g[1]:null);continue;}
  const typ=hvTypEsser(tt,"")||tt,pd=String(c[iD]||"").match(/^(\d\d)\.(\d\d)\.(\d{4})$/);P.rows.push([g[1],g[2],typ,"",String(c[iL]),pd?`${pd[2]}.${pd[3].slice(2)}`:""]);}
 P.teilnehmer.sort((a,b)=>+a.ring-+b.ring||a.pos-b.pos);
 if(P.teilnehmer.some(t=>t.rolle!=="melder"))P.hin.push("Steuergruppen stehen nicht in dieser Datei. Der Anlagenreport (PDF aus tools 8000) enthält sie mit Nummer, Kontaktart und Auslösung.");
 return P.rows.length>1||P.teilnehmer.length?P:null;}
/* --- Hertek: Ereignisspeicher-Export (Excel) – Abschnitt „Teilnehmer aktuell“ --- */
function hvHertekXlsx(rows){const k=rows.findIndex(r=>{const L=r.map(x=>xk(x));return L.includes("mg")&&L.includes("meldernummer")&&L.includes("teilnehmertyp");});if(k<0)return null;
 const K=rows[k].map(x=>xk(x)),i=n=>K.indexOf(n),iMg=i("mg"),iNr=i("meldernummer"),iTx=i("beschreibung"),iT=i("teilnehmertyp"),iL=i("loop");
 const P={fmt:"Hertek – Ereignisspeicher-Export (Excel, Teilnehmer aktuell)",rows:[HVK_E],einz:true,skip:[],mg:{},hin:[]},T={};
 for(const r of rows.slice(k+1)){const v=r.filter(x=>String(x).trim()!=="");if(!v.length)continue;if(v.length==1&&/[a-zäöü]{4}/i.test(v[0]))break;   /* nächster Abschnitt */
  const mg=+r[iMg],nr=+r[iNr],tt=r[iT]||"",typ=hvTypHertek(tt);if(!Number.isInteger(mg)||mg<1)continue;
  if(typ=="-"||!(nr>=1)||!/^\d+$/.test(String(r[iL]||""))){hvSkip(P,`kein Melder (${tt||"Zentrale"})`,mg);continue;}
  if(typ=="T")hvAdd(P,mg,"h",`„${tt}“: TDM oder TMM nicht angegeben – als T (kombiniert) übernommen`);
  if(T[mg]==null)T[mg]=r[iTx]||"";P.rows.push([String(mg),String(nr),typ||tt,T[mg],String(r[iL]),""]);}
 return P.rows.length>1?P:null;}
/* Vorlage auf die geladene Datei anwenden: wahl = gewählter Hersteller ("" = alle versuchen) */
async function pdfZeilen(buf){const u8=new Uint8Array(buf),s=new TextDecoder("latin1").decode(u8),W=new TextDecoder("windows-1252"),O=new Map(),P=[];const re=/(\d+)\s+(\d+)\s+obj\b/g;let m;
 while((m=re.exec(s)))P.push({id:+m[1],a:re.lastIndex,i:m.index});
 P.forEach((p,k)=>{const e=s.indexOf("endobj",p.a);O.set(p.id,{a:p.a,b:e<0?(k+1<P.length?P[k+1].i:s.length):e});});
 const kopf=id=>{const o=O.get(id);if(!o)return "";const t=s.slice(o.a,o.b),k=t.search(/\bstream\r?\n/);return k<0?t:t.slice(0,k);};
 const strom=async id=>{const o=O.get(id);if(!o)return "";const t=s.slice(o.a,o.b),k=t.search(/\bstream\r?\n/);if(k<0)return "";const h=t.slice(0,k);
  let a=o.a+k+t.slice(k).match(/^stream\r?\n/)[0].length,lm=h.match(/\/Length\s+(\d+)(?:\s+(\d+)\s+R)?/),len=-1;
  if(lm)len=lm[2]!=null?+((kopf(+lm[1]).match(/\d+/)||[-1])[0]):+lm[1];if(!(len>0)||a+len>u8.length){const e=s.indexOf("endstream",a);len=e-a;}
  let b=u8.subarray(a,a+len);if(/\/Filter/.test(h)){if(!/\/FlateDecode/.test(h))return "";b=new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer());}
  return new TextDecoder("latin1").decode(b);};
 const kids=(id,t=0)=>{if(t>50)return [];const d=kopf(id);if(/\/Type\s*\/Pages\b/.test(d)){const km=d.match(/\/Kids\s*\[([^\]]*)\]/);return km?[...km[1].matchAll(/(\d+)\s+\d+\s+R/g)].flatMap(x=>kids(+x[1],t+1)):[];}return /\/Type\s*\/Page\b/.test(d)?[id]:[];};
 let S=[];const rt=[...s.matchAll(/\/Root\s+(\d+)\s+\d+\s+R/g)].pop();if(rt){const pm=kopf(+rt[1]).match(/\/Pages\s+(\d+)\s+\d+\s+R/);if(pm)S=kids(+pm[1]);}
 if(!S.length)S=[...O.keys()].filter(id=>/\/Type\s*\/Page\b/.test(kopf(id)));if(!S.length)throw new Error("Die PDF-Datei enthält keine lesbaren Seiten.");
 const Z=[];for(const id of S){const d=kopf(id),cm=d.match(/\/Contents\s*(?:(\d+)\s+\d+\s+R|\[([^\]]*)\])/);if(!cm)continue;
  const ids=cm[1]?[+cm[1]]:[...cm[2].matchAll(/(\d+)\s+\d+\s+R/g)].map(x=>+x[1]);let c="";for(const x of ids)c+=await strom(x)+"\n";pdfText(c,W).forEach(z=>Z.push(z));}
 if(!Z.length)throw new Error("Aus dieser PDF-Datei lässt sich kein Text lesen (z. B. eingescannt oder mit eingebetteten Sonderschriften).");return Z;}
function pdfText(c,W){const Z=[],n=c.length;let st=[],i=0,fs=10,lx=0,ly=0,TL=0,cur="",cy=null,px=0,pl=0;
 const dec=t=>W.decode(Uint8Array.from(t,ch=>ch.charCodeAt(0)&255));
 const zeige=t=>{t=dec(t);if(cy==null||Math.abs(ly-cy)>Math.max(1,fs*.4)){if(cur.trim())Z.push(cur.replace(/\s+/g," ").trim());cur="";cy=ly;}
  else if(lx-px>pl*fs*.6+fs*.25&&!/\s$/.test(cur)&&!/^\s/.test(t))cur+=" ";cur+=t;px=lx;pl=t.length;};
 const num=k=>{const x=st[st.length-k];return x&&x.v!=null?x.v:0;};
 while(i<n){const ch=c[i];
  if(ch=="("){let d=1,o="";i++;while(i<n&&d>0){const x=c[i];if(x=="\\"){const y=c[i+1];if(y=="n")o+="\n";else if(y=="r")o+="\r";else if(y=="t")o+="\t";else if(/[0-7]/.test(y)){let oc=y,j=i+2;while(j<i+4&&/[0-7]/.test(c[j]))oc+=c[j++];o+=String.fromCharCode(parseInt(oc,8)&255);i=j;continue;}else if(y!="\n"&&y!="\r")o+=y;i+=2;continue;}
    if(x=="(")d++;else if(x==")"){d--;if(!d){i++;break;}}o+=x;i++;}st.push({s:o});continue;}
  if(ch=="<"&&c[i+1]=="<"||ch==">"&&c[i+1]==">"){i+=2;continue;}
  if(ch=="<"){const e=c.indexOf(">",i),hx=c.slice(i+1,e<0?n:e).replace(/\s/g,"");let o="";for(let k=0;k<hx.length;k+=2)o+=String.fromCharCode(parseInt(hx.substr(k,2).padEnd(2,"0"),16));st.push({s:o});i=e<0?n:e+1;continue;}
  if(ch=="["){st.push({a:1});i++;continue;}
  if(ch=="]"){const a=[];while(st.length&&!st[st.length-1].a)a.unshift(st.pop());st.pop();st.push({arr:a});i++;continue;}
  if(ch=="%"){while(i<n&&c[i]!="\n"&&c[i]!="\r")i++;continue;}
  if(/\s/.test(ch)){i++;continue;}
  let j=i+1;while(j<n&&!/[\s()<>\[\]\/%]/.test(c[j]))j++;const t=c.slice(i,j);i=j;
  if(ch=="/"){st.push({nm:t});continue;}if(/^[-+]?(\d+\.?\d*|\.\d+)$/.test(t)){st.push({v:+t});continue;}
  switch(t){case "BT":lx=ly=0;break;case "Tf":fs=Math.abs(num(1))||fs;break;case "TL":TL=num(1);break;
   case "Td":lx+=num(2);ly+=num(1);break;case "TD":TL=-num(1);lx+=num(2);ly+=num(1);break;case "Tm":lx=num(2);ly=num(1);break;case "T*":ly-=TL;break;
   case "Tj":{const x=st[st.length-1];if(x&&x.s!=null)zeige(x.s);break;}
   case "'":case '"':{ly-=TL;const x=st[st.length-1];if(x&&x.s!=null)zeige(x.s);break;}
   case "TJ":{const x=st[st.length-1];if(x&&x.arr)zeige(x.arr.map(e=>e.s!=null?e.s:e.v!=null&&e.v<-250?" ":"").join(""));break;}
   case "BI":{const e=c.indexOf("EI",i);i=e<0?n:e+2;break;}}
  st=[];}
 if(cur.trim())Z.push(cur.replace(/\s+/g," ").trim());return Z;}
const LG_ST=/(?<![a-zäöüß])(?:revisions?[-\s]?|test[-\s]?)?(?:feuer|alarm)|brand(?:alarm|meldung)|ausgel(?:ö|oe|o)st|ausl(?:ö|oe)sung/i,
 LG_NEIN=/zur(?:ü|ue)ckgesetzt|r(?:ü|ue)ckstell|reset|wieder\s*normal|\bgehend|\bende\b|st(?:ö|oe)rung|abgeschaltet|abschaltung|quittier|simulier/i,
 LG_MG=/(?:meldegruppe|gruppe|grp|mg)(?![a-zäöüß])\.?\s*[:=]?\s*0*(\d{1,4})(?!\d)/i,
 LG_NR=/(?:melder|mld|mel|nr|adr|adresse|teilnehmer|tln|m)(?![a-zäöüß])\.?\s*[:=]?\s*0*(\d{1,3})(?!\d)/i,
 LG_DAT=[/(?<![\d.])(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})(?![\d.])/,/(?<!\d)(\d{4})[-.](\d{2})[-.](\d{2})(?!\d)/,/(?<!\d)(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})(?!\d)/,
  /(?<![\d.])(\d{1,2})\.(\d{1,2})\.(?![\d.])/];   /* auch JJJJ.MM.TT (Hekatron) und TT.MM. ohne Jahr (Esser) */
/* Jahr fehlt (TT.MM.): das letzte Vorkommen bis heute */
const lgJahr=(mo,t)=>{const h=new Date();return mo-1>h.getMonth()||(mo-1==h.getMonth()&&t>h.getDate())?h.getFullYear()-1:h.getFullYear();};
function lgZeit(z){  /* → {ts:"JJJJ-MM-TT HH:MM:SS"|"", rest: Zeile ohne Datum und Uhrzeit} */
 let rest=z,d=null;
 for(let k=0;k<LG_DAT.length&&!d;k++){const m=z.match(LG_DAT[k]);if(!m)continue;
  let [j,mo,t]=k==1?[+m[1],+m[2],+m[3]]:k==3?[lgJahr(+m[2],+m[1]),+m[2],+m[1]]:[+m[3],+m[2],+m[1]];if(j<100)j+=2000;
  const x=new Date(j,mo-1,t);if(x.getFullYear()==j&&x.getMonth()==mo-1&&x.getDate()==t){d=`${j}-${pad(mo)}-${pad(t)}`;rest=z.replace(m[0]," ");}}
 const tm=rest.match(/(?<![\d:])(\d{1,2}):(\d{2})(?::(\d{2}))?(?![\d:])/);
 if(tm&&+tm[1]<24&&+tm[2]<60&&(tm[3]==null||+tm[3]<60)){rest=rest.replace(tm[0]," ");
  return {ts:d?`${d} ${pad(+tm[1])}:${tm[2]}:${tm[3]||"00"}`:"",rest};}
 return {ts:d?`${d} 00:00:00`:"",rest,nurTag:!!d};}
function lgOrt(r){  /* → {mg,nr} oder null */
 const g=r.match(LG_MG);
 if(g){const nach=r.slice(g.index+g[0].length),k=nach.match(/^\s*[\/\-.:,;]\s*0*(\d{1,3})(?!\d)/)||nach.match(LG_NR)||r.slice(0,g.index).match(LG_NR);
  return k&&+g[1]>=1&&+k[1]>=1?{mg:+g[1],nr:+k[1]}:null;}
 const c=r.match(/(?<![\d.:])0*(\d{1,4})\s*[\/\-.]\s*0*(\d{1,3})(?![\d.:])/);
 return c&&+c[1]>=1&&+c[2]>=1?{mg:+c[1],nr:+c[2]}:null;}
/* ===== Ereignisspeicher der Hersteller – erkannt am Inhalt =====
   Esser: Ereignisspeicher (CSV: Nr.;Datum;Uhrzeit;Ereignis;Objekt 1;Objekt 2 …, Datum ohne Jahr)
   Hekatron: EventBuffer (CSV: "Lfd. Nr.";"Element";"Elementinfo";"Nummer";"Zustand";…;"Datum" JJJJ.MM.TT)
   Hertek: Ereignisspeicher-Export (Excel, Abschnitt mit Datum, Zeit, MG, Meldernummer, Teilnehmerstatus)
   Melder ohne Nummer (z. B. FSE „99“) zählen, wenn die Gruppe genau einen Melder hat. Sonst: allgemeine Zeilenauswertung (lgParse). */
const lgSt=t=>{const s=String(t||"");return LG_ST.test(s)&&!LG_NEIN.test(s)||/test-?alarm/i.test(s)&&!LG_NEIN.test(s);};
function lgCsvH(text,bezug){const Z=hvZeilen(text),R={zeilen:0,status:0,ohneOrt:0,ohneZeit:0,ev:[],fmt:""};
 let k=Z.findIndex(z=>/^"?Lfd\.? ?Nr\.?"?;"?Element"?;/i.test(z));
 if(k>=0){R.fmt="Hekatron EventBuffer";const K=hvSplit(Z[k],";"),ix=re=>K.findIndex(c=>re.test(c)),iE=ix(/^element$/i),iN=ix(/^nummer$/i),iZ=ix(/^zustand$/i),iD=ix(/^datum/i);
  Z.slice(k+1).forEach(z=>{if(!z.trim())return;R.zeilen++;const c=hvSplit(z,";");if(!/meldergruppe|melder/i.test(c[iE]||""))return;if(!lgSt(c[iZ]))return;R.status++;
   const m=String(c[iN]||"").trim().match(/^0*(\d{1,4})(?:\s*\/\s*0*(\d{1,3}))?$/);if(!m){R.ohneOrt++;return;}
   const ts=lgZeit(String(c[iD]||"")).ts;if(!ts)R.ohneZeit++;R.ev.push({ts,mg:+m[1],nr:m[2]?+m[2]:null,st:c[iZ],zeile:z.slice(0,200)});});return R;}
 k=Z.findIndex(z=>/^Nr\.?;Datum;Uhrzeit;Ereignis;Objekt/i.test(z));
 if(k>=0){R.fmt="Esser Ereignisspeicher";const K=hvSplit(Z[k],";"),ix=re=>K.findIndex(c=>re.test(c)),iD=ix(/^datum$/i),iU=ix(/^uhrzeit$/i),iE=ix(/^ereignis$/i),i1=ix(/objekt\s*1/i),i2=ix(/objekt\s*2/i);
  Z.slice(k+1).forEach(z=>{if(!z.trim())return;R.zeilen++;const c=hvSplit(z,";");if(!lgSt(c[iE]))return;R.status++;
   const g=String(c[i1]||"").match(/gruppe\s*:?\s*0*(\d{1,4})/i),n=String(c[i2]||"").match(/melder\s*:?\s*0*(\d{1,3})/i)||String(c[i1]||"").match(/melder\s*:?\s*0*(\d{1,3})/i);
   if(!g){R.ohneOrt++;return;}const ts=lgZeit(`${c[iD]||""} ${c[iU]||""}`).ts;if(!ts)R.ohneZeit++;
   R.ev.push({ts,mg:+g[1],nr:n?+n[1]:null,st:c[iE],zeile:z.slice(0,200)});});
  lgJahrFolge(R.ev,bezug);return R;}
 return null;}
/* Datum ohne Jahr (Esser): Der Speicher deckt höchstens ein Jahr ab. Die größte Lücke im Kalender trennt Ende und Anfang;
   das Ende liegt nicht nach heute. So bekommen Einträge vor und nach dem Jahreswechsel das richtige Jahr. */
function lgJahrFolge(E,bezug){const T=[...new Set(E.filter(e=>e.ts).map(e=>+e.ts.slice(5,7)*32+ +e.ts.slice(8,10)))].sort((a,b)=>a-b);if(!T.length)return;
 let gi=T.length-1,gap=T[0]+12*32-T[T.length-1];for(let i=0;i<T.length-1;i++)if(T[i+1]-T[i]>gap){gap=T[i+1]-T[i];gi=i;}
 const ende=T[gi],start=T[(gi+1)%T.length],h=bezug&&typeof bezug.getFullYear==='function'?bezug:new Date(),heute=(h.getMonth()+1)*32+h.getDate(),jEnde=ende<=heute?h.getFullYear():h.getFullYear()-1;
 E.forEach(e=>{if(!e.ts)return;const v=+e.ts.slice(5,7)*32+ +e.ts.slice(8,10),j=start<=ende?jEnde:(v>=start?jEnde-1:jEnde);e.ts=j+e.ts.slice(4);});}
function lgXlsx(blaetter){for(const b of blaetter){const rows=b.rows||[];const k=rows.findIndex(r=>{const L=r.map(x=>xk(x));return L.includes("datum")&&L.includes("mg")&&(L.includes("meldernummer")||L.includes("melder"))&&(L.includes("teilnehmerstatus")||L.includes("status")||L.includes("ereignis"));});
 if(k<0)continue;const K=rows[k].map(x=>xk(x)),i=n=>K.indexOf(n),iD=i("datum"),iZ=i("zeit")>=0?i("zeit"):i("uhrzeit"),iM=i("mg"),iN=i("meldernummer")>=0?i("meldernummer"):i("melder"),
  iS=["teilnehmerstatus","status","ereignis"].map(i).find(x=>x>=0),R={zeilen:0,status:0,ohneOrt:0,ohneZeit:0,ev:[],fmt:"Hertek Ereignisspeicher (Excel)"};
 for(const r of rows.slice(k+1)){const v=r.filter(x=>String(x).trim()!=="");if(!v.length)continue;if(v.length==1&&/[a-zäöü]{4}/i.test(v[0]))break;R.zeilen++;
  if(!lgSt(r[iS]))continue;R.status++;const mg=+r[iM],nr=+r[iN];if(!(mg>=1)){R.ohneOrt++;continue;}
  let d=String(r[iD]??"").trim();if(/^\d{5}(\.\d+)?$/.test(d)){const x=new Date(Date.UTC(1899,11,30)+(+d)*864e5);d=`${pad(x.getUTCDate())}.${pad(x.getUTCMonth()+1)}.${x.getUTCFullYear()}`;}
  let t=String(r[iZ]??"").trim();if(/^0?\.\d+$/.test(t)){const s=Math.round(+t*86400);t=`${pad(Math.floor(s/3600))}:${pad(Math.floor(s/60)%60)}:${pad(s%60)}`;}
  const ts=lgZeit(`${d} ${t}`).ts;if(!ts)R.ohneZeit++;R.ev.push({ts,mg,nr:nr>=1?nr:null,st:String(r[iS]),zeile:v.join(" ").slice(0,200)});}
 return R;}
 return null;}
/* Eine Datei auswerten: Text oder Excel; Vorlage des Herstellers, sonst allgemein */
const lgServerFmt=t=>{const k=String(t||"").slice(0,4000);return /^\s*<\?xml|<RevisionList|<Revision/i.test(k)||(/Lfd\.? ?Nr\.?"?;"?Element"?;/i.test(k)&&/\d+x\s*gepr|zu pr/i.test(String(t).slice(0,60000)))||/^\s*\d{3,6}\s*:\s*Mit\s+\d{1,2}-[A-Za-zÄÖÜäöü]{3}-\d{2,4}\s/m.test(String(t).slice(0,60000));};
function lgParse(text){const ev=[],R={zeilen:0,status:0,ohneOrt:0,ohneZeit:0,ev};
 String(text||"").split(/\r\n|\r|\n/).forEach(z=>{if(!z.trim())return;R.zeilen++;
  const s=z.match(LG_ST);if(!s||LG_NEIN.test(z))return;R.status++;
  const {ts,rest}=lgZeit(z),o=lgOrt(rest.replace(s[0]," "));
  if(!o){R.ohneOrt++;return;}
  if(!ts)R.ohneZeit++;
  ev.push({ts,mg:o.mg,nr:o.nr,st:s[0].trim(),zeile:z.trim().slice(0,200)});});
 return R;}
/* Zeitfenster als Liste [von,bis] (Zeichenketten JJJJ-MM-TT HH:MM:SS, vergleichbar); null = gesamtes Log.
   X: {zt:[{start,ende}] der aktuellen Prüfung, datum, vor:[{datum,zeiten}] frühere Prüfungen der Anlage, jetzt, von, bis} */
async function lgLesen(f){const b=await f.arrayBuffer(),u=new Uint8Array(b);
 if(u[0]==0xFF&&u[1]==0xFE)return new TextDecoder("utf-16le").decode(b);if(u[0]==0xFE&&u[1]==0xFF)return new TextDecoder("utf-16be").decode(b);
 try{return new TextDecoder("utf-8",{fatal:true}).decode(b);}catch{return new TextDecoder("windows-1252").decode(b);}}
/* ===== Erkennung toleranter (P3.2, Spec P3 „Erkennung toleranter machen“) =====
   hvTab: Kopfzeile (erste Zeile mit Tabulator und ohne „;“, Titelzeilen davor sind erlaubt) → Tabulatoren durch „;“ ersetzt, sonst null. Felder mit „;“ kommen in
   Anführungszeichen, damit hvSplit sie ganz lässt. Wird vor den Herstellerprüfungen versucht (Hekatron und Hertek mit Tabulator). */
function hvTab(text){const Z=hvZeilen(text),k=Z.findIndex(z=>z.includes("\t")&&!z.includes(";"));if(k<0)return null;
 return Z.map((z,i)=>i<k?z:z.split("\t").map(f=>f.includes(";")&&!/^\s*"/.test(f)?'"'+f.replace(/"/g,'""')+'"':f).join(";")).join("\n");}   /* K3.1: erst ab der Kopfzeile */
/* hvTabFmt: Ergebnis eines Herstellerlesers aus der Tabulator-Fassung – die Vorschau nennt „(Tabulator)“ statt „(CSV)“ (K3.1) */
function hvTabFmt(P){if(!P)return P;const f=String(P.fmt||"");return {...P,fmt:/\((CSV|Text)\)$/.test(f)?f.replace(/\((CSV|Text)\)$/,"(Tabulator)"):f+" (Tabulator)"};}
/* importHinweis: Meldung für eine nicht erkannte Datei. Spuren in Dateiname und den ersten 4000 Zeichen nennen den erwarteten Export
   des Herstellers; ohne Spur eine Kurzliste aller unterstützten Exporte. Verweise auf die Wiki-Artikel „Anlagendaten importieren“. */
/* K3.1: einzelne allgemeine Wörter („Knoten“, „Integral“) reichen nicht – erst zusammen mit einem Fachbegriff des Herstellerexports */
const HV_SPUR=[[/Integral\s*(Analysis|Data\s*Center|Application)|Integral[\s\S]{0,4000}(Teilnehmer|Meldergruppe|Melder|Subscriber|Hekatron)|(Teilnehmer|Meldergruppe|Melder|Subscriber|Hekatron)[\s\S]{0,4000}Integral|TZ\/Ring/i,"Die Datei sieht nach Hekatron aus, ist aber keine Teilnehmerliste. Erwartet: Integral Analysis › Teilnehmerdaten › als CSV speichern. Anleitung: Wiki › Import: Hekatron."],
 [/tools\s*8000/i,"Die Datei sieht nach Esser aus, ist aber keine bekannte Liste. Erwartet: tools 8000 › Meldergruppen als CSV exportieren oder Übersicht Teilnehmer › Datei › Export › .csv. Anleitung: Wiki › Import: Esser."],
 [/Penta|Knoten[\s\S]{0,200}(Loop|Adresse|Teilnehmer|MG)/i,"Die Datei sieht nach Hertek aus, ist aber keine Teilnehmerliste. Erwartet: Penta ConfigTool › Datei › Exportieren › Teilnehmer Info (.txt, unverändert). Anleitung: Wiki › Import: Hertek."],
 [/INSPIRE/i,"Die Datei sieht nach Notifier INSPIRE aus. Erwartet: der Inspire-Export als Zip-Datei, unverändert und nicht entpackt. Anleitung: Wiki › Import: Notifier INSPIRE."],
 [/NF5000/i,"Die Datei sieht nach einer Notifier-NF-Zentrale aus. Erwartet: die Datenbank (.mdb) oder der Export-Text aus NF5000-PK, unverändert. Anleitung: Wiki › Import: Notifier NF-Zentralen."]];
function importHinweis(text,name){const k=String(name||"")+"\n"+String(text||"").slice(0,4000),s=HV_SPUR.find(([re])=>re.test(k));if(s)return s[1];
 return "Das Format wurde nicht erkannt. Unterstützt: Esser (tools 8000: Meldergruppen-CSV, Melderservice-CSV, Melderdaten-PDF), Hekatron (Integral: Teilnehmerdaten-CSV), Hertek (Penta: Teilnehmer- und MG-Infos, Ereignisspeicher-Excel), Notifier NF (Datenbank .mdb, Export-Text), Notifier INSPIRE (Export .zip), Tabellen und Word-Verzeichnisse mit Spalte MG. Anleitung: Wiki › Anlagendaten importieren.";}
/* lgAccess: Kopf einer Access-Datenbank (.mdb, „Standard Jet DB“) – im Ereignisspeicher-Dialog gibt es dafür eine eigene Meldung */
const lgAccess=u=>!!u&&u.length>=19&&u[0]===0&&u[1]===1&&u[2]===0&&u[3]===0&&String.fromCharCode(...u.subarray(4,19))==="Standard Jet DB";
/* ===================== Ende der übernommenen Leser ===================== */
export { hvTab, hvTabFmt, importHinweis };

// ---------- Datei lesen: Text mit passender Zeichenkodierung
async function textVon(buf) {
  const u = new Uint8Array(buf);
  if (u[0] === 0xFF && u[1] === 0xFE) return new TextDecoder('utf-16le').decode(buf);
  if (u[0] === 0xFE && u[1] === 0xFF) return new TextDecoder('utf-16be').decode(buf);
  if (u.length > 3 && u[0] && !u[1] && u[2] && !u[3]) return new TextDecoder('utf-16le').decode(buf);   // DataCenter speichert „Text“ als UTF-16 ohne Kennung am Anfang
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { return new TextDecoder('windows-1252').decode(buf); }
}
async function serverLesen(pfad, datei) {
  return api(pfad, { methode: 'POST', roh: datei, kopf: { 'Content-Type': 'application/octet-stream', 'X-Dateiname': encodeURIComponent(datei.name) } });
}

// ---------- allgemeine Tabelle (eine Zeile je Melder oder je Gruppe), Spalten an der Überschrift erkannt
const SPALTEN = { mg: ['mg', 'mgnr', 'mgnummer', 'meldegruppe', 'meldegruppen', 'meldegruppennr', 'meldegruppennummer', 'gruppe', 'gruppennr', 'gruppennummer', 'grp', 'gr', 'mgnrmelder'],
  nr: ['melder', 'meldernr', 'meldernummer', 'nr', 'adresse', 'teilnehmer', 'teilnehmernr', 'melderadresse'], anz: ['anzahl', 'anz', 'anzahlmelder', 'anzmelder', 'melderanzahl', 'stück', 'stk', 'menge'],
  typ: ['typ', 'meldertyp', 'teilnehmertyp', 'meldertypen', 'kürzel', 'typmelder'], art: ['art', 'melderart'], text: ['text', 'gruppentext', 'bereich', 'meldebereich', 'zusatztext', 'beschreibung', 'einbauort', 'ort', 'melderort', 'standort', 'raum', 'lage', 'bezeichnung'],
  ring: ['ring', 'loop', 'pl', 'primärleitung', 'primaerleitung', 'schleife', 'linie'], alter: ['melderalter', 'baujahr', 'bj', 'alter', 'einbau', 'einbaujahr', 'alterjahre', 'jahr'], etage: ['etage', 'geschoss', 'stockwerk', 'ebene'] };
export const SPALTEN_NAMEN = { mg: 'Meldegruppe', nr: 'Melder-Nr.', anz: 'Anzahl Melder', typ: 'Meldertyp', art: 'Melderart', text: 'Text', ring: 'Primärleitung/Ring', alter: 'Melderalter', etage: 'Etage' };
const RE_MGNR = /^(?:mg|meldegruppe|gruppe|gr\.?)?\s*(\d{1,4})\s*[\/\-:.]\s*(?:nr\.?|melder|mld\.?|m)?\s*(\d{1,3})$/i;
/** Excel-Datumszahl oder Text → Melderalter „MM.JJJJ“ bzw. Jahr */
const alterText = v => { const t = String(v ?? '').trim(); if (/^\d{5}(\.\d+)?$/.test(t) && +t > 25569 && +t < 80000) { const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(+t) * 864e5); return `${String(d.getUTCMonth() + 1).padStart(2, '0')}.${d.getUTCFullYear()}`; } return t.replace(/^(\d{4})-(\d{2})-\d{2}.*$/, '$2.$1'); };
/** Spalten einer Tabelle zuordnen: an den Überschriften, ohne Überschrift durch Raten am Inhalt; map kann vorgegeben werden (Auswahl im Dialog) */
export function tabelleSpalten(rows) {
  const k = rows.findIndex(r => !xLeer(r)); if (k < 0) return null;
  const kopf = rows[k].some(c => Object.values(SPALTEN).some(l => l.includes(xk(c))));
  const map = { mg: -1, nr: -1, anz: -1, typ: -1, art: -1, text: -1, ring: -1, alter: -1, etage: -1 };
  if (kopf) rows[k].forEach((c, i) => { for (const f of Object.keys(SPALTEN)) if (map[f] < 0 && !Object.values(map).includes(i) && SPALTEN[f].includes(xk(c))) { map[f] = i; break; } });
  const S = rows.slice(kopf ? k + 1 : k, (kopf ? k + 1 : k) + 60).filter(r => !xLeer(r)), n = Math.max(0, ...rows.map(r => r.length));
  const anteil = (i, f) => { const c = S.map(r => String(r[i] ?? '').trim()).filter(Boolean); return c.length ? c.filter(f).length / c.length : 0; };
  const frei = () => Array.from({ length: n }, (_, i) => i).filter(i => !Object.values(map).includes(i));
  if (map.mg < 0) { const i = frei().find(i => anteil(i, v => RE_MGNR.test(v)) >= 0.8); if (i !== undefined) { map.mg = i; map.kombi = true; } }
  if (map.mg < 0) { const i = frei().find(i => anteil(i, v => !isNaN(xMg(v))) >= 0.8); if (i !== undefined) map.mg = i; }
  if (map.mg >= 0 && !map.kombi && anteil(map.mg, v => RE_MGNR.test(v)) >= 0.8) map.kombi = true;
  if (map.typ < 0) { const i = frei().find(i => anteil(i, v => !!typNorm(v)) >= 0.6); if (i !== undefined) map.typ = i; }
  if (map.text < 0 && !kopf) { const i = frei().find(i => anteil(i, v => isNaN(xMg(v))) >= 0.8); if (i !== undefined) map.text = i; }
  return { k, kopf, map, n };
}
function tabelleAllgemein(rows, vorgabe = null, modus = null) {
  const T = tabelleSpalten(rows); if (!T) return null;
  const map = vorgabe ? { ...T.map, ...vorgabe } : T.map; if (map.mg < 0) return null;
  const start = T.kopf ? T.k + 1 : T.k, g = (r, f) => map[f] >= 0 ? String(r[map[f]] ?? '').trim() : '';
  const daten = rows.slice(start).filter(r => !xLeer(r));
  let einz = modus === 'einzeln' ? true : modus === 'gruppen' ? false : !!map.kombi || (map.nr >= 0 && (map.anz < 0 || new Set(daten.map(r => xMg(g(r, 'mg')))).size < daten.length));
  const P = { fmt: `Tabelle (${T.kopf ? 'Spalten an der Überschrift erkannt' : 'ohne Überschrift, Spalten geraten'})`, rows: [einz ? HVK_E : HVK_G], einz, skip: [], mg: {}, hin: [], tab: { rows, map, kopf: T.kopf, k: T.k, n: T.n, modus } };
  for (const r of daten) {
    let mg = xMg(g(r, 'mg')), nr = g(r, 'nr');
    if (map.kombi) { const m = g(r, 'mg').match(RE_MGNR); if (!m) { hvSkip(P, 'Zeile ohne MG/Melder', null); continue; } mg = +m[1]; nr = m[2]; }
    if (isNaN(mg) || mg < 1) { hvSkip(P, 'Zeile ohne gültige Meldegruppe', null); continue; }
    const text = [g(r, 'etage'), g(r, 'text')].filter(Boolean).join(' – '), ty = typNorm(g(r, 'typ')) ? g(r, 'typ') : (typNorm(g(r, 'art')) ? g(r, 'art') : g(r, 'typ') || g(r, 'art'));
    if (einz) { if (!/^\d{1,3}$/.test(String(nr))) { hvSkip(P, 'Zeile ohne Melder-Nr.', mg); continue; } P.rows.push([String(mg), String(+nr), ty, text, g(r, 'ring'), alterText(g(r, 'alter'))]); }
    else P.rows.push([String(mg), String(xAnz(g(r, 'anz')) || (map.anz >= 0 ? g(r, 'anz') : '1')), ty, text, g(r, 'ring'), alterText(g(r, 'alter'))]);
  }
  if (map.anz < 0 && !einz) P.hin.push('Keine Spalte „Anzahl“ – je Zeile 1 Melder angenommen.');
  return P.rows.length > 1 ? P : null;
}
const TYPMAP = { 'O': 'ORM', 'OPT': 'ORM', 'RM': 'ORM', 'MULTI': 'O/T', 'OT': 'O/T', 'O2T': 'O/T', 'HFM': 'DKM', 'HAND': 'DKM', 'DKM': 'DKM', 'NAM': 'DKM', 'TD': 'TDM', 'TM': 'TMM', 'WM': 'T', 'TDIFF': 'TDM', 'TMAX': 'TMM' };
// Begriffe des Dokumentimports (Melder-Art bzw. Melder-Typ → Meldertyp)
const BEGRIFFE = [['-', /signalgeber|koppler|sirene|blitz|reserve|modul|ein-?\/?ausgang/], ['FSE', /freischalt|^fse/], ['DKM', /handfeuer|nicht ?automatisch|druckknopf|^dkm|^hfm|^nam$/], ['RAS', /ansaug|^ras/],
  ['LWM', /linien\w* ?w(ä|ae)rme|linear\w* ?w(ä|ae)rme/], ['LRM', /linear|linienf(ö|oe)rmig/], ['O/T', /multi|mehrkriterien|o2t|^ot$|\/ot|o\/t/], ['TDM', /differen[zt]ial|tdiff/], ['TMM', /maximal|tmax/],
  ['T', /w(ä|ae)rme|thermo|^t$/], ['CO', /^co|co-melder/], ['FM', /flamme/], ['ORM', /rauch|optisch|^opt|^o$|o\/so/], ['TM', /sprinkler|str(ö|oe)mung|druck(?!knopf)|technisch/]];
const typNorm = t => { const x = String(t || '').toUpperCase().replace(/\s+/g, ''); if (!x) return ''; const ev = (typeof hol === 'function' && hol('importvorlagen')?.melder) || {}; for (const [c, l] of Object.entries(ev)) if ((l || []).some(w => w && String(t).toLowerCase().includes(String(w).toLowerCase()))) return c; if (F.MELDERTYPEN.some(m => m[0] === x)) return x; if (TYPMAP[x]) return TYPMAP[x]; const l = String(t).toLowerCase().trim(); for (const [c, re] of BEGRIFFE) if (re.test(l)) return c === '-' ? '' : c; return ''; };

/** Melderliste aus Text (Datei oder eingefügte Zellen, P3.2): Herstellerformate – zuerst die Tabulator-Fassung (hvTab) –, sonst allgemeine Tabelle.
 *  Tabelle mit Spur „Integral“ (Meldergruppen-Export des IntegralDataCenter) bekommt einen Hinweis. null = nicht erkannt (Meldung: importHinweis) */
function melderAusText(t, wr = null) {
  if (/^\s*(?:\uFEFF)?\s*<(\?xml|SlaveeepromDataModel)/.test(t)) { const x = IX.integralLesen(t); if (x) { for (const r of x.rows.slice(1)) r[2] = hvTypHekatron(r[2]) || r[2]; return x; } }   // 16.12.2026 (4.2): Integral-Teilnehmerdaten (XML)
  const dc = DC.datacenterLesen(DC.zeilenAusText(t)); if (dc) { if (dc.fehler) throw new Error(dc.fehler); return dc; }   // 16.12.2026 (4.1): DataCenter BMZ-Elemente (CSV oder Tabulator)
  const her = x => hvEsserCsv(x) || hvEsserMelderservice(x) || hvHekatron(x, wr) || hvHertekCsv(x) || hvHertekSemikolon(x);
  const tt = hvTab(t), HT = tt && her(tt); if (HT) return hvTabFmt(HT);   // K3.1: Vorschau nennt „(Tabulator)“
  const H = her(t); if (H) return H;
  const P = tabelleAllgemein(xCsv(t));
  if (P && /Integral/i.test(String(t).slice(0, 4000))) P.hin.push('Hekatron-Meldergruppenexport: Spalten bitte prüfen');
  return P;
}

// ---------- Melder importieren (Anlagentechnik › Meldegruppen)
/** Auswahl in der Vorschau und was daraus folgt – eine Rechnung für Vorschau und Übernahme (30.12.2026): { std, aus, ersetzen, zeilen, ausgelassen, gruppen, U, abw } */
function auswahl(d, P) {
  const gleich = d._auswahlZu === P, W = f => new Set(gleich ? $$(`[data-${f}]`, d).filter(c => f === 'miaus' ? !c.checked : c.checked).map(c => +c.dataset[f]) : []);   // neue Datei: Auswahl beginnt neu
  const std = (gleich && $('#mi-std', d)?.value) || (P.nurMelder ? '?' : '-'), aus = W('miaus');
  const gruppen = d._pid ? Object.values(ENT.entwurfMitBestand(hol(d._pid), hol(d._aid)?.gruppen).gruppen) : hol(d._aid)?.gruppen || [], da = MIM.vorhandeneMelder(gruppen);
  const { zeilen, ausgelassen } = MIM.importZeilen(P, { typ: typNorm, std, da, aus }), U = MIM.unterschiede(gruppen, MIM.importZeilen(P, { typ: typNorm, std, da }).zeilen);
  // Im Vorgang zählen nur Text und Ring: Melder, die fehlen, stehen dort als „entfällt“
  const abw = new Set(Object.keys(U).map(Number).filter(mg => U[mg].some(u => !u.leer && (!d._pid || u.feld === 'text' || u.feld === 'ring'))));
  return { std, aus, zeilen, ausgelassen, gruppen, U, abw, ersetzen: new Set([...W('miab')].filter(mg => abw.has(mg))), ...(d._pid ? neuesIm(d, P, zeilen, W('mineu')) : {}) };
}
/** Was an bekannter Stelle neu ist (Vorgabe Timon 30.12.2026, neuerkennung.js): erkannt über Seriennummer, Alter und Bestand vor Beginn des Auftrags, dazu die
 *  Gruppen mit Haken „als neu holen“ (wahl) → { neuHier, unklar, je: { mg: { neu, rest, unklar } }, wahl }. Die Anlagenänderung prüft keine Melder: dort bleibt alles Bestand. */
function neuesIm(d, P, zeilen, wahl) {
  const p = hol(d._pid), a = hol(d._aid), je = {}; if (p.art === F.AENDERUNG) return { neuHier: new Set(), unklar: new Set(), je, wahl: new Set() };
  const seit = NE.auftragsBeginn(hol(p.auftrag), p), w = ENT.entwurfMitBestand(p, a?.gruppen), { neu, unklar } = NE.einstufen(w, zeilen, { einz: !!P.einz, beginn: p.datum, sn: NE.seriennummern(P.teilnehmer),
    snAlt: NE.seriennummern(NE.ringlisteVor(a, seit)), dazu: NE.seitBeginn(a, seit).melder });
  const neuHier = new Set(neu), rest = [];
  for (const z of zeilen) {
    const k = ENT.schluessel(z.mg, z.nr), m = w.gruppen[String(+z.mg)]?.melder[String(+z.nr)]; if (!m || (m.status !== 'bestand' && m.status !== 'entfaellt')) continue;
    const g = je[z.mg] = je[z.mg] || { neu: 0, rest: 0, unklar: 0 }; if (neu.has(k)) { g.neu++; continue; }
    g.rest++; if (unklar.has(k)) g.unklar++; rest.push([+z.mg, k]);
  }
  if (d._auswahlZu === P && $('#mi-neu', d)?.checked) for (const [mg, g] of Object.entries(je)) if (g.unklar && !$(`[data-mineu="${mg}"]`, d)) wahl.add(+mg);   // Gruppen, die die Tabelle nicht mehr zeigt
  for (const [mg, k] of rest) if (wahl.has(mg)) neuHier.add(k);
  return { neuHier, unklar, je, wahl };
}
/** Ab wann ein als neu erkannter Melder neu ist: erster Tag des Vorgangs, sonst verfielen Auslösungen von vor dem Import */
const beginnTag = p => [...(p.tage || []), p.datum].filter(Boolean).map(String).sort()[0] || jetztIso();
/** Vorgaben für importAbgleichen aus der Auswahl – dieselben für Vorschau und Übernahme */
const abgleichWahl = (d, P, W) => ({ ausgenommen: [...W.aus], ersetzen: W.ersetzen, neuHier: W.neuHier, als: hol(d._pid).art === 'Meldertausch' ? 'getauscht' : 'neu', ts: beginnTag(hol(d._pid)), einz: !!P.einz });
/** Zahlen des Abgleichs: Neues an bekannter Stelle heißt im Meldertausch „getauscht“ */
const abgleichZahlen = (d, r) => { const mt = hol(d._pid).art === 'Meldertausch', e = r.ersetzt.length; return [[r.bestand.length, 'Bestand'], [r.neu.length - (mt ? e : 0), 'neu', !mt && e ? `davon ${e} an bekannter Stelle` : ''], ...(mt && e ? [[e, 'getauscht']] : []), [r.entfaellt.length, 'entfällt']]; };
/** Vorschlag aus einem Import (Liste 14.12.2026, E4; Abschluss E6): Steuergruppen aus Steuerungen/Signalgebern und Geräte aus Steckplätzen/Akkus.
 *  Feld sgv der Prüfung: { gruppen, tn (nur Steuerungen/Signalgeber, Grundlage der Schlüssel für die Freigabe), geraete, fmt, zeit } – null, wenn der Import nichts vorschlägt.
 *  o: { geraeteDa, mitGruppen, steuer } wie steuergruppen.js › importVorschlag (bereits Übernommenes bzw. Freigegebenes nicht erneut vorschlagen) */
export function vorschlagVon(P, o = {}) {
  // P2.3: „ignorieren“ merkt die Teilnehmerschlüssel (sgi) – sie werden nicht erneut vorgeschlagen; die Zuordnung je Gruppe ist vorbelegt (sgv.zuordnung)
  const ign = new Set((Array.isArray(o.sgi) ? o.sgi : []).map(String)), v0 = SG.importVorschlag(P, { ...zentralenNetz(P), ...o });
  const v = v0 && ign.size ? { ...v0, gruppen: v0.gruppen.map(g => ({ ...g, mitglieder: g.mitglieder.filter(k => !ign.has(k)) })).filter(g => g.mitglieder.length) } : v0;
  if (!v || (!v.gruppen.length && !v.geraete.length)) return null;
  return { ...v, ...(v.gruppen.length ? { zuordnung: SG.gegenueberstellung(v.gruppen, o.steuer || [], v.tn).zuordnung } : {}), zeit: jetztIso() };
}
/** P2.3: Steuergruppen in Anlage und Entwurf – Bestand mit Ergänzung (ez_steuer_<id>) und Entwurfsfelder el_steuer_<id> (ohne entfernte) */
export const steuerVorhanden = (p, a) => [...(a?.steuer || []).map(x => SG.ergaenzungAnwenden(x, p?.[`ez_steuer_${x?.id}`])),
  ...Object.entries(p || {}).filter(([k, v]) => k.startsWith('el_steuer_') && v && !v.weg).map(([, v]) => v)];
/** Bezeichnungen der Geräte und Netzteile in Anlage und Entwurf („geraeteliste|bez“, „netz|ort“, klein) */
const vorhandeneGeraete = (p, a) => new Set([...(a?.geraeteliste || []).map(g => `geraeteliste|${g.bez}`), ...(a?.netz || []).map(n => `netz|${n.ort}`),
  ...Object.entries(p || {}).filter(([k, v]) => v && !v.weg && /^el_(geraeteliste|netz)_/.test(k)).map(([k, v]) => k.startsWith('el_netz_') ? `netz|${v.ort}` : `geraeteliste|${v.bez}`)].map(x => String(x).toLowerCase()));
/** Vorschlag nach dem Import an der Prüfung bzw. (P2.4) an der Anlage merken (E6): ein offener, abweichender (z. B. bearbeiteter) Gruppen-Vorschlag wird nur nach Rückfrage ersetzt;
 *  „Behalten“ lässt die alten Gruppen stehen und ergänzt nur die Geräte des neuen Imports. ziel: { art: 'pruefung'|'anlage', id } */
async function vorschlagSpeichern(ziel, { sgv, mitGruppen, text }) {
  const alt = hol(ziel.id)?.sgv;   // schlägt der neue Import nichts vor, bleibt ein offener Vorschlag unberührt
  sgv = SI.handUebernehmen(alt, sgv); let v = sgv;
  if (sgv && SG.ersetzenFragen(alt, sgv) && !await frage('Steuergruppen-Vorschlag', ['Zu dieser Anlage gibt es schon einen offenen Vorschlag für Steuergruppen.', ['anders', 'Ersetzen', 'Neuer Vorschlag aus dem Import', 'eigene Namen und Arten bleiben, zusammengelegte oder aufgeteilte Gruppen nicht'], ['bleibt', 'Behalten', 'Der bisherige Vorschlag bleibt', 'nur Geräte aus dem Import kommen dazu']], 'Ersetzen', 'Behalten')) v = SG.vorschlagBehalten(alt, sgv);
  if (v) speichere(ziel.art, ziel.id, { sgv: v });
  const teile = v ? [mitGruppen && v.gruppen.length ? mehrzahl(v.gruppen.length, 'Steuergruppe', 'Steuergruppen') : '', v.geraete.length ? mehrzahl(v.geraete.length, 'Gerät', 'Geräte') : ''].filter(Boolean) : [];
  toast(`${text}${teile.length ? ` · Vorschlag: ${teile.join(', ')} (Reiter ${mitGruppen ? 'Steuergruppen' : 'Ringe'})` : ''}`);
}
const dateinamen = d => d._dateien || [...($('#mi-datei', d)?.files || [])].map(f => f.name);
/** Melder importieren; mit pid (seit 1.7.0) in den Entwurf der Inbetriebnahme: Vorschau „Bestand · neu · entfällt“, nie direkt in die Anlage */
export async function melderImportDialog(aid, pid = '', P0 = null, dateien = null) {   // P0: schon gelesene Datei (Unterreiter „Import & Zentrale“) – Vorschau sofort, dateien dann ihre Namen; ohne P0 sind dateien die schon gewählten Dateien (Anhang im Auftrag) · → true, wenn übernommen
  const a = hol(aid); setTimeout(() => { const d = $('dialog[open]'); if (d) { d._aid = aid; d._pid = pid; d._dateien = dateien?.map(f => f.name ?? f); if (P0) vorschau(d, P0); else if (dateien) { for (const x of $$('#mi-datei, #mi-text', d)) x.hidden = true; dateienZeigen(d, dateien); } } });
  if (pid) {
    let nachher = null;
    const ok = await dialog('Melder in den Entwurf importieren', `${anleitungLink(anleitungFuer(a.hersteller, a.modell))}<p class="mut">${P0 || dateien?.length ? '' : 'Datei der Zentrale wählen oder Zellen einfügen. '}Die Melder kommen in den Entwurf dieser Inbetriebnahme.</p>
      <div id="mi-quelle" ${P0 ? 'hidden' : ''}><p><input type="file" id="mi-datei" aria-label="Dateien der Zentrale wählen" multiple accept=".csv,.txt,.xlsx,.xml,.docx,.pdf,.mdb,.zip,.xls"> <label class="check"><input type="checkbox" id="mi-wr" checked> Melderalter aus der Betriebszeit berechnen</label></p>
      <textarea id="mi-text" rows="3" class="voll" placeholder="… oder hier Zellen einfügen (Strg+V)" aria-label="Zellen einfügen"></textarea></div><div id="mi-vorschau"></div>`, {
      breit: true, okText: 'In den Entwurf übernehmen', beiOk: async d => {
        const P = d._P; if (!P?.rows) throw new Error('Bitte zuerst eine Datei wählen oder Zellen einfügen.');
        const M = beginne(pid), W = auswahl(d, P), vorher = ENT.entwurfMitBestand(hol(pid), hol(aid).gruppen), r = ENT.importAbgleichen(vorher, W.zeilen, abgleichWahl(d, P, W));
        const f = ENT.geaenderteFelder(vorher, r.entwurf); if (Object.keys(f).length) speichere('pruefung', pid, f);
        const AF = SMX.ausloeserFelder(P.ausloeser, 'el_aus_'); if (Object.keys(AF).length) speichere('pruefung', pid, AF);   // 4.5: Auslöser für die Steuermatrix (Übernahme beim Abschluss)
        const RT = SG.ringTeilnehmer(P.teilnehmer);   // Final-Review Paket E: nur mit Meldern als Teilnehmer und nur mit Ring (NF: Ringliste bleibt aus den Meldegruppen); Vorschlag nutzt alle
        if (RT.length) { const b = (await import('./bsbeditor.js')).teilnehmerSpeichern(pid, RT); if (b.length) toast(`Ringliste von Hand bearbeitet und nicht ersetzt: ${b.length} ${b.length === 1 ? 'Ring' : 'Ringe'}.`); }   // Ringliste für das Blockschaltbild
        // Liste 14.12.2026 (E4/E6): Vorschlag Steuergruppen und Geräte – erst die Freigabe legt etwas an; Freigegebenes und Übernommenes nicht erneut
        const p = hol(pid), a = hol(aid), mitGruppen = !!F.typInfo(a.typ).steuer;
        nachher = { sgv: vorschlagVon(P, { mitGruppen, geraeteDa: vorhandeneGeraete(p, a), steuer: mitGruppen ? steuerVorhanden(p, a) : [], sgi: p.sgi }), mitGruppen,
          text: `${abgleichZahlen(d, r).map(([n, t]) => `${n} ${t}`).join(' · ')}${RT.length ? ` · ${RT.length} Teilnehmer in der Ringliste` : ''}` };
        if (nachher.sgv) nachher.sgv.dateien = dateinamen(d);
        M.ende({ art: 'pruefung', dateien: dateinamen(d), was: `Melder: ${nachher.text}` });
        return 'ok';
      }
    });
    if (ok && nachher) await vorschlagSpeichern({ art: 'pruefung', id: pid }, nachher);
    if (ok) UI.neuZeichnen();
    return !!ok;
  }
  let nachher = null;
  const ok = await dialog('Melder importieren', `${anleitungLink(anleitungFuer(a.hersteller, a.modell))}
    <div id="mi-quelle" ${P0 ? 'hidden' : ''}><p class="mut">Datei der Zentrale wählen oder Zellen aus Excel einfügen. Welche Datei je Hersteller passt, steht in der Hilfe.</p><p><input type="file" id="mi-datei" aria-label="Dateien der Zentrale wählen" multiple accept=".csv,.txt,.xlsx,.xml,.docx,.pdf,.mdb,.zip,.xls"> <label class="check"><input type="checkbox" id="mi-wr" checked> Melderalter aus der Betriebszeit berechnen</label></p>
    <textarea id="mi-text" rows="4" class="voll" placeholder="… oder hier Zellen einfügen (Strg+V)" aria-label="Zellen einfügen"></textarea></div>
    <div id="mi-vorschau"></div>`, {
    breit: true, okText: 'Übernehmen', beiOk: d => {
      const P = d._P; if (!P?.rows) throw new Error('Bitte zuerst eine Datei wählen oder Zellen einfügen.');
      const M = beginne(aid), W = auswahl(d, P), nurDatei = !!$('#mi-ersetzen', d)?.checked;
      const { gruppen, neuG, neuM } = MIM.gruppenAbgleichen(hol(aid).gruppen || [], W.zeilen, { ersetzen: W.ersetzen, nurDatei, einz: !!P.einz });
      // Ringliste (Ring, Adresse, Reihenfolge) auch an der Anlage behalten – Grundlage für das Blockschaltbild Ringe ohne Inbetriebnahme (13.12.2026)
      const RT = SG.ringTeilnehmer(P.teilnehmer);   // wie in der IBN: NF-Importe lassen die Ringliste unberührt, Kanäle der Zentrale (ohne Ring) gehören nicht hinein
      // P1.11 (Spec P1.6.4): Verweise Netzteil → Modul, die sich mit der neuen Ringliste nicht mehr auflösen, still anpassen (nur eindeutige Fälle)
      // Review P1.11: Ringe, die es an der Anlage schon gab, behalten ihren Namen (_feld am Teilnehmer, wie die Felder tn_* in der IBN)
      const RTF = RT.length ? teilnehmerMitFeldern(RT, hol(aid).teilnehmer || []) : RT;
      const VA = RT.length ? verweiseAnpassen(hol(aid).netz || [], RTF) : { geaendert: 0 };
      speichere('anlage', aid, { gruppen, ...(RT.length ? { teilnehmer: RTF } : {}), ...(VA.geaendert ? { netz: VA.liste } : {}), ...SMX.ausloeserFelder(P.ausloeser) });
      const text = `${mehrzahl(neuG, 'neue Gruppe', 'neue Gruppen')}, ${mehrzahl(neuM, 'neuer Melder', 'neue Melder')} übernommen.${RT.length ? ` Ringliste mit ${RT.length} Teilnehmern für das Blockschaltbild.` : ''}`;
      M.ende({ art: 'anlage', dateien: dateinamen(d), was: text });
      // P2.4 (Spec P2): Steuergruppen-Vorschlag auch hier (a.sgv, Karte in Anlagentechnik › Steuergruppen), wenn der Anlagentyp Steuergruppen hat.
      // Nur Gruppen (Geräte-Vorschläge gibt es nur in der IBN); vorhandene Gruppen (tnk/Orte) und ignorierte Teilnehmer (a.sgi) nicht erneut.
      const an = hol(aid), sv = F.typInfo(an.typ).steuer ? vorschlagVon(P, { mitGruppen: true, steuer: an.steuer || [], sgi: an.sgi }) : null;
      if (sv?.gruppen.length) nachher = { sgv: { ...sv, geraete: [], dateien: dateinamen(d) }, mitGruppen: true, text }; else toast(text);
    }
  });
  if (ok && nachher) await vorschlagSpeichern({ art: 'anlage', id: aid }, nachher);
  if (ok) UI.neuZeichnen();
}
function vorschau(d, P, fehler) {
  const v = $('#mi-vorschau', d), nurDatei = !!$('#mi-ersetzen', d)?.checked && d._auswahlZu === P; d._P = P;
  if (!P) { v.innerHTML = `<p class="fehler">${esc(fehler || importHinweis('', ''))}</p>`; return; }
  const W = auswahl(d, P);
  const gr = new Map(); for (const r of P.rows.slice(1)) { const mg = +r[0]; if (!gr.has(mg)) gr.set(mg, { n: 0, nrs: [], typen: new Set(), text: r[3], ring: r[4] }); const g = gr.get(mg); g.n += P.einz ? 1 : (+r[1] || 1); if (P.einz) g.nrs.push(+r[1]); if (r[2]) g.typen.add(String(r[2])); }
  const unbekannt = [...new Set(P.rows.slice(1).map(r => String(r[2] || '')).filter(t => !typNorm(t)))], alt = new Set(W.gruppen.map(g => +g.mg));
  const FN = { melder: 'Melder', art: 'Typ', text: 'Text', ring: 'Ring' }, uText = U => U.map(u => `${FN[u.feld]} ${u.alt || '–'} → ${u.neu}`).join(', ');
  const holen = mg => { const g = W.je?.[mg]; if (!g) return ''; const als = hol(d._pid).art === 'Meldertausch' ? 'getauscht' : 'neu';
    return `${g.neu ? `<span class="marke blau">${g.neu} ${als}</span> ` : ''}${g.rest ? `<label class="check klein"><input type="checkbox" data-mineu="${mg}" ${W.wahl.has(mg) ? 'checked' : ''} aria-label="MG ${mg}: ${g.rest} Melder aus dem Bestand als ${als} holen"> ${g.rest} aus dem Bestand als ${als} holen</label>` : ''}`; };
  const bestand = mg => { if (!alt.has(mg)) return '<span class="marke blau">neu</span>'; const U = W.U[mg] || [], ab = W.abw.has(mg), offen = ab ? U.filter(u => !u.leer) : [], dazu = U.filter(u => u.leer);
    return `${dazu.length ? `<small class="mut">wird ergänzt: ${esc(uText(dazu))}</small>` : ''}${offen.length ? `<label class="check klein"><input type="checkbox" data-miab="${mg}" ${W.ersetzen.has(mg) ? 'checked' : ''}> aus der Datei: ${esc(uText(offen))}</label>` : ''}${holen(mg)}` || '<span class="marke grau">gleich</span>'; };
  const T = P.tab, spaltenWahl = T ? Object.keys(SPALTEN_NAMEN).map(f => `<label class="feld"><span>${SPALTEN_NAMEN[f]}</span><select data-mimap="${f}"><option value="-1">– keine –</option>${Array.from({ length: T.n }, (_, i) => `<option value="${i}" ${T.map[f] === i ? 'selected' : ''}>Spalte ${String.fromCharCode(65 + i % 26)}${T.kopf ? ': ' + esc(String(T.rows[T.k][i] ?? '').slice(0, 24)) : ': ' + esc(String((T.rows[T.k] || [])[i] ?? '').slice(0, 18))}</option>`).join('')}</select></label>`).join('') : '';
  const nGeaendert = W.abw.size;
  let ibn = '';
  if (d._pid) {
    const r = ENT.importAbgleichen(ENT.entwurfMitBestand(hol(d._pid), hol(d._aid)?.gruppen), W.zeilen, abgleichWahl(d, P, W)), GU = Object.entries(W.je).filter(([, g]) => g.unklar).map(([mg]) => +mg), nU = Object.values(W.je).reduce((s, g) => s + g.unklar, 0), als = hol(d._pid).art === 'Meldertausch' ? 'getauscht' : 'neu';
    ibn = `<p class="kennzahlen" id="mi-ibn">${abgleichZahlen(d, r).map(([n, t, zu]) => `<span class="${t === 'entfällt' && n ? 'rot' : ''}"><b>${n}</b> ${t}${zu ? ` <small class="mut">(${zu})</small>` : ''}</span>`).join(' · ')}${r.schon.length ? ` · <span><b>${r.schon.length}</b> schon im Entwurf</span>` : ''}</p>
      ${GU.length ? `<label class="check"><input type="checkbox" id="mi-neu" ${GU.every(mg => W.wahl.has(mg)) ? 'checked' : ''}> ${nU} Melder ohne Vergleich als ${als} in den Vorgang holen</label><p class="mut klein" id="mi-neu-hilfe">Die Datei nennt für sie weder Alter noch bekannte Seriennummer. Ohne Haken bleiben sie Bestand. Einzelne Gruppen wählst du in der Tabelle.</p>` : ''}
      ${r.entfaellt.length ? `<p class="mut klein">Entfällt: ${esc(r.entfaellt.slice(0, 40).join(', '))}${r.entfaellt.length > 40 ? ' …' : ''} – im Bestand, nicht in der Datei. Ob sie entfernt werden, entscheidest du beim Abschluss.</p>` : ''}`;
  }
  v.innerHTML = `<h3>${esc(P.fmt)}</h3>${ibn}${(P.hin || []).map(h => `<p class="hinweis">${esc(h)}</p>`).join('')}
    ${T ? `<details ${T.kopf ? '' : 'open'}><summary>Spalten zuordnen${T.map.kombi ? ' (MG und Melder in einer Spalte, z. B. „3/12“)' : ''}</summary><div class="raster">${spaltenWahl}<label class="feld"><span>Eine Zeile ist</span><select data-mimap="modus"><option value="">automatisch</option><option value="einzeln" ${T.modus === 'einzeln' ? 'selected' : ''}>ein Melder</option><option value="gruppen" ${T.modus === 'gruppen' ? 'selected' : ''}>eine Meldegruppe</option></select></label></div></details>` : ''}
    ${P.skip?.length ? `<p class="mut">Nicht übernommen: ${P.skip.map(s => `${esc(s.t)} (${s.n}${s.mg.length ? ', MG ' + esc(bereiche(s.mg)) : ''})`).join('; ')}</p>` : ''}
    ${unbekannt.length ? `<label class="feld"><span>Neue Melder mit unbekanntem Typ (${esc(unbekannt.slice(0, 6).join(', ') || 'ohne Angabe')})</span><select id="mi-std">${[['-', 'nicht übernehmen (z. B. Signalgeber, Module)'], ['?', 'ohne Typ übernehmen'], ...F.MELDERTYPEN.map(([k, n]) => [k, `${k} – ${n}`])].map(([k, n]) => `<option value="${k}" ${W.std === k ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>${W.ausgelassen ? `<p class="hinweis" id="mi-ausgelassen">${mehrzahl(W.ausgelassen, 'neuer Melder wird', 'neue Melder werden')} nicht übernommen.</p>` : ''}` : ''}
    ${d._pid ? '' : `<label class="check"><input type="checkbox" id="mi-ersetzen" ${nurDatei ? 'checked' : ''}> Meldegruppen entfernen, die nicht in der Datei stehen</label>`}
    ${nGeaendert ? `<label class="check"><input type="checkbox" id="mi-aendern" ${W.ersetzen.size === nGeaendert ? 'checked' : ''}> ${mehrzahl(nGeaendert, 'Gruppe weicht', 'Gruppen weichen')} ab: überall die Angaben der Datei übernehmen</label><p class="mut klein">Ohne Haken bleiben deine Angaben. Einbauorte bleiben immer.</p>` : ''}
    <p>${mehrzahl(gr.size, 'Gruppe', 'Gruppen')}, ${[...gr.values()].reduce((s, g) => s + g.n, 0)} Melder</p>
    <div class="tabelle-rahmen klein"><table class="liste eng" id="mi-tabelle"><thead><tr><th><span class="nur-vorlesen">Übernehmen</span></th><th>MG</th><th>Melder</th><th>Typ</th><th>Text</th><th>Ring</th><th>Bestand</th></tr></thead><tbody>
    ${[...gr.entries()].sort((x, y) => x[0] - y[0]).slice(0, 600).map(([mg, g]) => `<tr><td><input type="checkbox" data-miaus="${mg}" ${W.aus.has(mg) ? '' : 'checked'} aria-label="MG ${mg} übernehmen"></td><td>${mg}</td><td>${g.n}${P.einz ? `<br><small class="mut">${esc(bereiche(g.nrs))}</small>` : ''}</td><td>${esc([...g.typen].map(t => typNorm(t) || t + ' (?)').join(', '))}</td><td>${esc(g.text || '')}</td><td>${esc(g.ring || '')}</td>
      <td>${bestand(mg)}</td></tr>`).join('')}</tbody></table></div>`;
  d._auswahlZu = P;
}
document.addEventListener('change', e => {
  const c = e.target.closest?.('[data-miaus], [data-miab], [data-mineu], #mi-std, #mi-aendern, #mi-neu'), d = c?.closest('dialog'); if (!c || !d?._P?.rows) return;
  if (c.id === 'mi-aendern') $$('[data-miab]', d).forEach(x => { x.checked = c.checked; });
  if (c.id === 'mi-neu') { const je = auswahl(d, d._P).je; $$('[data-mineu]', d).forEach(x => { if (je[x.dataset.mineu]?.unklar) x.checked = c.checked; }); }
  const feld = ['miaus', 'miab', 'mineu'].find(f => c.dataset[f]), sel = c.id ? `#${c.id}` : `[data-${feld}="${c.dataset[feld]}"]`, y = $('#mi-vorschau .tabelle-rahmen', d)?.scrollTop;
  vorschau(d, d._P); const R = $('#mi-vorschau .tabelle-rahmen', d); if (R && y) R.scrollTop = y; $(sel, d)?.focus({ preventScroll: true });
});
document.addEventListener('change', e => {
  const el = e.target.closest?.('[data-mimap]'); if (!el) return;
  const d = el.closest('dialog'), T = d._P?.tab; if (!T) return;
  const map = { ...T.map }; let modus = T.modus;
  if (el.dataset.mimap === 'modus') modus = el.value || null; else { map[el.dataset.mimap] = +el.value; if (el.dataset.mimap === 'mg') map.kombi = false; }
  vorschau(d, tabelleAllgemein(T.rows, map, modus), 'Mit dieser Zuordnung wurden keine Meldegruppen gefunden.');
  if (!d._P) d._P = { tab: { ...T, map, modus } };
});
/** eine Datei des Melder-Imports → P (wirft bei unbekanntem Format) */
async function pAusDatei(f, d) {
  const buf = await f.arrayBuffer(), u = new Uint8Array(buf.slice(0, 4));
    const wr = $('#mi-wr', d)?.checked !== false ? new Date(f.lastModified || Date.now()) : null;
    let P = null;
    if (u[0] === 0x50 && u[1] === 0x4B && /\.docx$/i.test(f.name)) {   // Word: Meldegruppenverzeichnis (Servex-Vorlage oder beliebige Tabelle)
      const r = await (await import('./word.js')).wordLesen(buf);
      P = r.rows?.length ? tabelleAllgemein(r.rows) : null;
      if (P) { P.fmt = r.art === 'mgverz' ? 'Meldegruppenverzeichnis (Word)' : 'Tabelle aus Word'; const a_ = hol(d._aid); if (r.kopf.anr && a_?.anr && r.kopf.anr !== a_.anr) P.hin.push(`Das Dokument gehört zu Anlagennummer ${r.kopf.anr}, diese Anlage hat ${a_.anr}.`); }
      else throw new Error('In diesem Word-Dokument wurde keine Tabelle mit Meldegruppen gefunden.');
    }
    else if (u[0] === 0x50 && u[1] === 0x4B && /\.zip$/i.test(f.name)) P = await serverLesen('melderquelle', f);   // Notifier-Inspire-Export (Zip mit configuration.xml, Liste 14.12.2026)
    else if (u[0] === 0x50 && u[1] === 0x4B) { const B = await xXlsx(buf); for (const b of B) { const dc = DC.datacenterLesen(b.rows); if (dc?.fehler) throw new Error(dc.fehler); P = dc || hvHertekXlsx(b.rows) || tabelleAllgemein(b.rows); if (P) break; }
      if (!P) throw new Error(importHinweis(B.map(b => b.rows.slice(0, 60).map(r => r.join('\t')).join('\n')).join('\n'), f.name)); }
    else if (u[0] === 0x25 && u[1] === 0x50 && u[2] === 0x44 && u[3] === 0x46) { const L = await pdfZeilen(buf); P = hvEsserBericht(L) || hvEsserPdf(L); }
    else if (u[0] === 0 && u[1] === 1 && u[2] === 0 && u[3] === 0) P = await serverLesen('melderquelle', f);
    else if (u[0] === 0xD0 && u[1] === 0xCF) throw new Error('Alte Excel-Datei (.xls): bitte in Excel als .xlsx speichern.');
    else {
      const t = await textVon(buf);
      if (/<RevisionEntry\b/.test(t.slice(0, 4000))) throw new Error('Das ist eine Hekatron-Revisionsliste – sie nennt geprüfte Melder, keine Anlagendaten. Bitte unter „Ereignisse“ einlesen.');
      if (/^"?Adresse:"?\t[^\n]*"?Gruppennummer:"?/m.test(t.slice(0, 4000))) P = await serverLesen('melderquelle', f);
      else if (!(P = melderAusText(t, wr))) throw new Error(importHinweis(t, f.name));   // P3.2: Meldung nennt den erwarteten Export
    }
  return P;
}
/** Import & Zentrale (20.12.2026): Netzgeräte der Zentrale (Baugruppen mit Rolle netzgeraet) und Akkugröße der jeweiligen Zentrale aus dem Katalog
 *  → { netzgeraete: [{ typ, znr, sn, steckplatz, hersteller, akku? }], akkuStd } für steuergruppen.js › geraeteVorschlag */
export function zentralenNetz(P) {
  const K = F.GERAETETYPEN, zu = e => F.artikelZuordnen(e), Z = Array.isArray(P?.zentralen) ? P.zentralen : [], B = Array.isArray(P?.baugruppen) ? P.baugruppen : [];
  const akkuVon = znr => { const z = Z.find(x => String(x.nr ?? '1') === String(znr ?? '1')) || Z[0]; return (z && ZA.akkuVorbelegung(z.typ, K)) || ZA.zentraleAusBaugruppen(B.filter(b => String(b.znr ?? '1') === String(znr ?? '1')), K, zu)?.akku || null; };
  const netzgeraete = B.map(b => [b, zu({ marke: b.marke, typ: b.typ, artnr: b.artnr }).treffer]).filter(([, t]) => t?.rolle === 'netzgeraet')
    .map(([b, t]) => ({ typ: t.typ, znr: String(b.znr ?? '1'), sn: b.sn || '', steckplatz: b.steckplatz ?? '', hersteller: t.marke || b.marke || '', akku: akkuVon(b.znr) }));
  return { netzgeraete };
}
/** Import & Zentrale: Hinweis auf Koppler mit Fremdversorgung ohne Netzteil am Modul (P.hinweise.netzteil, Text in P.hin) */
export function zentraleHinweise(P, netz = []) {
  if (!P) return P;
  const marke = (P.zentralen || [])[0]?.marke || '', B = ZA.netzteilBedarf(P.teilnehmer, marke, e => F.artikelZuordnen(e), netz);
  P.hinweise = { ...(P.hinweise || {}), netzteil: B };
  if (B.length) (P.hin = P.hin || []).push(`${mehrzahl(B.length, 'Koppler braucht', 'Koppler brauchen')} eine Fremdversorgung (${B.slice(0, 4).map(x => `${x.typ} ${x.ring ? 'Ring ' + x.ring + '/' : ''}${x.adresse}`).join(', ')}${B.length > 4 ? ' …' : ''}) – Netzteil unter „Netzteile und Akkus“ am Modul anlegen.`);
  return P;
}
/** Dateien lesen und zusammenführen (mehrere Dateien: über Zentrale, Ring und Adresse) → P mit Hinweisen zur Zentrale */
export async function dateienLesen(files, d, netz = []) {
  const L = []; for (const f of files) L.push(await pAusDatei(f, d));
  return zentraleHinweise(L.length > 1 ? IZ.importeZusammen(L).P : L[0], netz);
}
document.addEventListener('change', async e => {
  if (e.target.id !== 'mi-datei') return;
  const F_ = [...e.target.files]; if (F_.length) dateienZeigen(e.target.closest('dialog'), F_);
});
async function dateienZeigen(d, F_) {
  try {
    // Lastenheft 16.12.2026 (4.2): mehrere Dateien in einem Schritt (z. B. DataCenter-Export und Integral-Teilnehmerdaten) – zusammengeführt über Zentrale, Ring und Top-Adresse
    vorschau(d, await dateienLesen(F_, d));
  } catch (err) { vorschau(d, null, err.message); }
}
document.addEventListener('input', e => {
  if (e.target.id !== 'mi-text') return;
  const d = e.target.closest('dialog'), t = e.target.value;
  clearTimeout(d._t); d._t = setTimeout(() => { if (!t.trim()) return; let P; try { P = melderAusText(t); } catch (err) { vorschau(d, null, err.message); return; } vorschau(d, P, 'Keine Spalte „MG“ erkannt. Die erste Zeile braucht Überschriften wie MG, Melder, Anzahl, Typ, Text.'); }, 300);
});

// ---------- Ereignisspeicher importieren (Anlage › Ereignisse oder in der Prüfung: geprüfte Melder)
async function logLesen(f) {
  const b = await f.arrayBuffer(), u = new Uint8Array(b);
  // Review P3.1: eine .mdb hier nicht zeilenweise auswerten, sondern sagen, wohin sie gehört (gleiche Meldung wie lib/importe.py › ereignislog)
  if (lgAccess(u)) throw new Error('Das ist eine Access-Datenbank (Notifier-Datenbank) – sie liefert Melder, keine Ereignisse. Bitte im Melder-Import verwenden.');
  if (u[0] === 0x50 && u[1] === 0x4B) { const R = lgXlsx(await xXlsx(b)); if (R) return R; throw new Error('In dieser Excel-Datei wurde kein Ereignisspeicher (Datum, MG, Meldernummer, Status) gefunden.'); }
  const t = await textVon(b);
  if (lgServerFmt(t)) {
    const R = await serverLesen('ereignislog', f);
    const E = R.ereignisse || [];
    return { fmt: R.fmt, zeilen: R.stat?.zeilen || E.length, status: E.filter(e => e.relevant).length, ohneOrt: E.filter(e => e.relevant && (e.mg == null || e.nr == null)).length, ohneZeit: E.filter(e => !e.ts).length,
      ev: E.filter(e => e.relevant && e.mg != null).map(e => ({ ts: e.ts, mg: e.mg, nr: e.nr, st: e.typ, zeile: String(e.roh || e.text || '').slice(0, 200), pruef: true })), hin: R.hinweise };
  }
  const R = lgCsvH(t) || { ...lgParse(t), fmt: 'Allgemeine Zeilenauswertung' };
  R.ev.forEach(e => { e.pruef = true; });
  return R;
}
export async function ereignisImportDialog(aid, pid, { nurSpeichern = false } = {}) {
  const p = pid && hol(pid), a = hol(aid);
  const ok = await dialog(pid ? 'Geprüfte Melder aus dem Ereignisspeicher' : 'Ereignisspeicher importieren', `${anleitungLink(anleitungFuer(a.hersteller, a.modell))}<p class="mut">Ereignisspeicher der Zentrale wählen. Gezählt werden Feuer-, Test- und Revisionsalarme je Melder.</p>
    <p><input type="file" id="ei-datei" accept=".csv,.txt,.log,.xlsx,.xml,.mdb"></p><div id="ei-info"></div>
    ${pid && !nurSpeichern ? `<fieldset class="feld"><legend>Zeitraum</legend><label class="radio"><input type="radio" name="eiz" value="tage" checked> nur Wartungstage dieser Prüfung (${esc((p.tage || []).map(de).join(', '))})</label><label class="radio"><input type="radio" name="eiz" value="alle"> gesamter Ereignisspeicher</label></fieldset>` : ''}`, {
    breit: true, okText: pid ? 'Melder übernehmen' : 'Importieren', beiOk: d => {
      const R = d._R; if (!R) throw new Error('Bitte zuerst eine Datei wählen.');
      const rid = speichere('ereignisse', null, { anlage: aid, pruefung: pid || null, quelle: 'Ereignisspeicher', fmt: R.fmt || '', datei: d._name, zeit: jetztIso(), ev: R.ev.slice(0, 20000) });
      if (!pid || nurSpeichern) { toast(`${R.ev.length} Ereignisse gespeichert.`); return rid; }
      const alle = $('input[name=eiz]:checked', d)?.value === 'alle', tage = new Set(p.tage || []);
      const G = new Map((a.gruppen || []).map(g => [g.mg, g]));
      let n = 0, unbekannt = 0, gruppe = 0, ausser = 0;
      return import('./pruefung.js').then(m => {
        // je Melder zählt nur die erste Auslösung (seit 1.7.0); Ereignisse in zeitlicher Reihenfolge, damit die Prüfreihenfolge stimmt
        const fruehe = new Map(); for (const e of R.ev) { const k = `${e.mg}/${e.nr}`; if (e.nr == null || !fruehe.has(k) || String(e.ts) < String(fruehe.get(k).ts)) fruehe.set(e.nr == null ? k + '#' + fruehe.size : k, e); }
        for (const e of [...fruehe.values()].sort((x, y) => String(x.ts).localeCompare(String(y.ts)))) {
          if (!alle && !tage.has(String(e.ts).slice(0, 10))) { ausser++; continue; }
          const g = G.get(e.mg); let nr = e.nr;
          if (nr == null && g && (g.melder || []).length === 1) nr = g.melder[0].nr; else if (nr == null) { gruppe++; continue; }
          if (!g || !(g.melder || []).some(x => x.nr === nr)) { unbekannt++; continue; }
          const pp = hol(pid); if (pp[`m_${e.mg}`]?.[nr]?.e) continue;
          m.melderSetzen(pid, `${e.mg}/${nr}`, 'ok', { ts: e.ts || jetztIso(), quelle: 'Ereignisspeicher' }); n++;
        }
        toast(`${mehrzahl(n, 'Melder', 'Melder')} als geprüft übernommen.${unbekannt ? ` ${unbekannt} Meldungen zu nicht erfassten Meldern.` : ''}${gruppe ? ` ${gruppe} Gruppenmeldungen ohne Melder.` : ''}${ausser ? ` ${ausser} außerhalb der Wartungstage.` : ''}`);
        return rid;
      });
    }
  });
  if (ok) UI.neuZeichnen();
}
document.addEventListener('change', async e => {
  if (e.target.id !== 'ei-datei') return;
  const d = e.target.closest('dialog'), f = e.target.files[0], info = $('#ei-info', d); if (!f) return;
  info.innerHTML = '<p class="mut">Lese …</p>';
  try {
    const R = await logLesen(f); d._R = R; d._name = f.name;
    const ts = R.ev.map(x => x.ts).filter(Boolean).sort();
    info.innerHTML = `<p><b>${esc(R.fmt || 'Unbekanntes Format')}</b>: ${R.zeilen} Zeilen, ${R.ev.length} Alarme mit Gruppe${R.ohneOrt ? `, ${R.ohneOrt} ohne Gruppe/Melder` : ''}${R.ohneZeit ? `, ${R.ohneZeit} ohne Zeit` : ''}.
      ${ts.length ? `Zeitraum ${esc(ts[0])} bis ${esc(ts[ts.length - 1])}.` : ''}</p>${(R.hin || []).map(h => `<p class="mut klein">${esc(h)}</p>`).join('')}
      ${ts.length && ts.every(x => x.startsWith('2000')) ? '<p class="hinweis">Alle Zeiten liegen im Jahr 2000 – die Uhr der Zentrale war wohl nicht gestellt. Bitte „gesamter Ereignisspeicher“ wählen.</p>' : ''}`;
    if (ts.length && ts.every(x => x.startsWith('2000'))) { const r = $('input[name=eiz][value=alle]', d); if (r) r.checked = true; }
  } catch (err) { d._R = null; info.innerHTML = `<p class="fehler">${esc(err.message)}</p>`; }
});

// ---------- Tabelle aus Excel (.xlsx) oder CSV lesen (für Kundenliste und Dokumentimport)
/** Blätter einer Excel-Datei (seit 1.7.0 auch für Dokumentvorlagen) */
export const xlsxBlaetter = buf => xXlsx(buf);
export async function tabelleLesen(f) {
  const buf = await f.arrayBuffer(), u = new Uint8Array(buf.slice(0, 4));
  if (u[0] === 0x50 && u[1] === 0x4B) return xXlsx(buf);
  if (u[0] === 0xD0 && u[1] === 0xCF) throw new Error('Das ist eine alte Excel-Datei (.xls). Bitte in Excel als .xlsx oder CSV speichern.');
  return [{ name: f.name, rows: xCsv(await textVon(buf)) }];
}

