const fs=require('fs');const path=require('path');const zlib=require('zlib');
let CACHE=null;
function parseCSV(text){const rows=[];let row=[],field='',q=false;
 for(let i=0;i<text.length;i++){const c=text[i];
  if(q){if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else q=false;}else field+=c;}
  else if(c==='"')q=true;
  else if(c===','){row.push(field);field='';}
  else if(c==='\n'){row.push(field);rows.push(row);row=[];field='';}
  else if(c!=='\r')field+=c;}
 if(field||row.length){row.push(field);rows.push(row);}return rows;}
function loadLexicon(){if(CACHE)return CACHE;
 const gzPath=path.join(__dirname,'..','data','lexicon-20000.csv.gz');const csvPath=path.join(__dirname,'..','data','lexicon-20000.csv');const text=fs.existsSync(gzPath)?zlib.gunzipSync(fs.readFileSync(gzPath)).toString('utf8'):fs.readFileSync(csvPath,'utf8');const rows=parseCSV(text);
 const head=rows[0];CACHE=new Map();
 for(const r of rows.slice(1)){if(!r[0])continue;const o={};head.forEach((h,i)=>o[h]=r[i]||'');CACHE.set(o.headword.toLowerCase(),o);}
 return CACHE;}
function lookup(word){return loadLexicon().get(String(word||'').trim().toLowerCase())||null;}
function lexiconSize(){return loadLexicon().size;}
function synonymsOf(entry){return entry&&entry.synonyms?entry.synonyms.split(';').map(s=>s.trim()).filter(Boolean):[];}
function tokens(text){return String(text||'').toLowerCase().match(/[a-z][a-z'-]*/g)||[];}
function coverage(text){const lex=loadLexicon();const w=tokens(text);const known=w.filter(x=>lex.has(x));
 return {words:w.length,knownWords:known.length,coverage:w.length?Math.round(known.length/w.length*1000)/1000:0,
 unknownWords:[...new Set(w.filter(x=>!lex.has(x)))].slice(0,50)};}
module.exports={loadLexicon,lookup,lexiconSize,synonymsOf,tokens,coverage};
