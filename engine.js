/* Textred rule adapter; source: https://github.com/ipbatman/textred/blob/main/script.js */
 globalThis.TextredEngine = (() => {
 const rules = [
 [/ {2,}/g,'Двойной пробел',' '],
 [/[^\S\r\n]+([,.!?;:])/g,'Пробел перед знаком препинания','$1'],
 [/([,.!?;:])([а-яёa-z])/gi,'Отсутствует пробел после знака препинания','$1 $2']
 ];
 function local(text, dict, excluded=[]) {
 const lower=text.toLowerCase(), hits=[];
 for(const [cat,words] of Object.entries(dict)) {
 if(excluded.includes(cat)) continue;
 const used=new Uint8Array(lower.length);
 for(const word of [...new Set(words.map(w=>w.toLowerCase()))].sort((a,b)=>b.length-a.length)) {
 if(!word) continue;
 for(let i=lower.indexOf(word);i!==-1;i=lower.indexOf(word,i+1)) {
 const end=i+word.length;
 if(/[а-яёa-z0-9]/i.test(lower[i-1]||' ')||/[а-яёa-z0-9]/i.test(lower[end]||' ')||used.subarray(i,end).some(Boolean)) continue;
 used.fill(1,i,end); hits.push({start:i,end,text:text.slice(i,end),categories:[cat]});
 }
 }
 }
 return hits;
 }
 function grammar(text){return rules.flatMap(([rx,message,replacement])=>Array.from(text.matchAll(rx),m=>({start:m.index,end:m.index+m[0].length,text:m[0],categories:['grammar'],message,suggest:m[0].replace(new RegExp(rx.source,rx.flags),replacement)})));}
 // Split overlapping annotations into disjoint display spans, preserving all explanations.
 function combine(text,hits){const valid=hits.filter(h=>h.start>=0&&h.end>h.start&&h.end<=text.length);const points=[...new Set(valid.flatMap(h=>[h.start,h.end]))].sort((a,b)=>a-b);const out=[];for(let i=0;i+1<points.length;i++){const start=points[i],end=points[i+1],matches=valid.filter(h=>h.start<=start&&h.end>=end);if(!matches.length)continue;out.push({start,end,text:text.slice(start,end),categories:[...new Set(matches.flatMap(h=>h.categories))],details:matches});}return out;}
 return {local,grammar,combine};
 })();
