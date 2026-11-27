chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
 if(msg.type!=='textred-api')return;
 (async()=>{
 const {text,mode}=msg;
 if(typeof text!=='string'||text.length>180000||!['yandex','lt'].includes(mode))throw Error('Недопустимый запрос');
 const y=mode==='yandex', limit=y?9500:5000, hits=[];
 for(let offset=0;offset<text.length;){
 let end=Math.min(text.length,offset+limit);if(end<text.length){const n=text.lastIndexOf(' ',end);if(n>offset+limit/2)end=n+1;}
 const chunk=text.slice(offset,end), controller=new AbortController(), timer=setTimeout(()=>controller.abort(),15000);
 try{
 const res=await fetch(y?'https://speller.yandex.net/services/spellservice.json/checkText':'https://api.languagetool.org/v2/check',{method:'POST',body:new URLSearchParams(y?{text:chunk,lang:'ru',options:'5',format:'plain'}:{text:chunk,language:'ru-RU',enabledOnly:'false'}),signal:controller.signal});
 if(!res.ok)throw Error('Сервис вернул HTTP '+res.status);
 const data=await res.json();const items=y?data:data.matches;if(!Array.isArray(items))throw Error('Некорректный ответ сервиса');
 for(const m of items){const start=offset+Number(y?m.pos:m.offset),len=Number(y?(m.len||m.word?.length):m.length);hits.push({start,end:start+len,text:text.slice(start,start+len),categories:[y?'spelling':'style'],message:y?'Орфографическая ошибка. Проверьте написание.':m.message,suggest:y?(m.s||[]).join(', '):(m.replacements||[]).slice(0,3).map(r=>r.value).join(', ')});}
 }finally{clearTimeout(timer);}offset=end;
 }return {hits};
 })().then(reply).catch(e=>reply({error:e.message}));return true;
});
