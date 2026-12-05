/* ---------- v24g: strict text filter shared by the game and the multiplayer server. Names: 3-16 letters/numbers/_ - . and no slurs, sexual,
   drug or impersonation words (leetspeak, accents and repeated letters are folded first). Chat: up to 120 characters; links, e-mail
   addresses and phone numbers are refused; blocked words are masked, and spelled-out ones ("f u c k", "f.u.c.k") refuse the message. ---------- */
const FILTER24=(()=>{
  const LEET={'0':'o','1':'i','2':'z','3':'e','4':'a','5':'s','6':'g','7':'t','8':'b','9':'g','@':'a','$':'s','!':'i','|':'i','+':'t','\u20ac':'e','\u00a3':'l'};
  const ROOT=['fuck','fuk','fck','fvck','phuck','shit','sht','bitch','biatch','cunt','nigg','niga','nigr','faggot','fagot','pussy','slut','whore','retard','porn','penis','vagin','boob','jizz','dildo',    'bastard','twat','wank','kike','tranny','molest','pedophil','paedo','hitler','nazi','kkk','asshole','arsehole','dumbass','jackass','motherf','cocksuck','blowjob','handjob','rapist','killyourself',    'horny','nude','naked','orgasm','erection','testicle','scrotum','clit','semen','sperm','masturb','hentai','milf','thot','bollock','prick','shag','wetback','beaner','gook','raghead','towelhead',    'heroin','cocaine','dickhead','douche','skank','incest','genital','buttplug','fellat','cumshot','spunk','tits','titties','cameltoe','swastika','hailhitler','siegheil','gestapo'];
  const WORD=new Set(['ass','asses','fag','fags','cock','cocks','dick','dicks','cum','rape','raped','sex','sexy','tit','hoe','hoes','anal','anus','spic','chink','dyke','pedo','kys','meth','weed','heil',    'hell','damn','crap','piss','pissed','butt','poop','nazi','die','kill','suicide','drug','drugs','stoner','vape','booze','beer','shot','gun','guns','murder','admin','moderator','mod','staff','official']);
  const CHAT_ROOT=ROOT.filter(r=>r!=='sht');
  const CHAT_OK=new Set(['admin','moderator','mod','staff','official','shot','die','kill','gun','guns']);
  const norm=s=>String(s||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[0-9@$!|+\u20ac\u00a3]/g,c=>LEET[c]||c);
  const squeeze=s=>s.replace(/(.)\1+/g,'$1');
  const rootIn=(f,L)=>{if(!f)return false;const q=squeeze(f);for(const r of L)if(f.includes(r)||q.includes(r))return true;return false};
  function name(raw){const s=String(raw||'').trim().replace(/\s+/g,' ');
    if(s.length<3)return{ok:false,why:'Use at least 3 characters.'};if(s.length>16)return{ok:false,why:'Use 16 characters or fewer.'};
    if(!/^[A-Za-z0-9 _.\-]+$/.test(s))return{ok:false,why:'Use letters, numbers, spaces, _ - or . only.'};if(!/[A-Za-z]/.test(s))return{ok:false,why:'Include at least one letter.'};
    const n=norm(s),flat=n.replace(/[^a-z]/g,'');if(rootIn(flat,ROOT))return{ok:false,why:'That name isn\'t allowed. Try another.'};
    const words=n.split(/[^a-z]+/).filter(Boolean).concat(s.split(/(?=[A-Z])/).map(w=>norm(w).replace(/[^a-z]/g,'')).filter(Boolean));
    for(const w of words)if(WORD.has(w)||WORD.has(squeeze(w)))return{ok:false,why:'That name isn\'t allowed. Try another.'};
    return{ok:true,name:s}}
  function chat(raw){let s=String(raw||'').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g,'').replace(/\s+/g,' ').trim().slice(0,120);
    if(!s)return{ok:false,why:''};
    if(/(https?:|www\.|\.(com|net|org|gg|io|xyz|ru|ly|me|co|tv|app|link|site)\b|discord|snap(chat)?\b|insta(gram)?\b|tiktok|telegram|onlyfans)/i.test(s))return{ok:false,why:'Links and social handles aren\'t allowed in chat.'};
    if(/[\w.+-]+@[\w-]+\.\w/.test(s)||/\d[\d\s().-]{7,}\d/.test(s))return{ok:false,why:'Don\'t share contact details in chat.'};
    const toks=s.split(/[\s._\-*,]+/);let run='';for(const t of toks.concat(['..'])){if(t.length===1)run+=t;else{if(run.length>=3&&rootIn(norm(run).replace(/[^a-z]/g,''),CHAT_ROOT))return{ok:false,why:'That message isn\'t allowed.'};run=''}}
    if(rootIn(norm(s).replace(/[^a-z]/g,''),['nigg','faggot','killyourself','hailhitler','siegheil','kys']))return{ok:false,why:'That message isn\'t allowed.'};
    let bad=0;const out=s.replace(/[^\s]+/g,w=>{const n=norm(w).replace(/[^a-z]/g,'');if(!n)return w;const q=squeeze(n);
      if(rootIn(n,CHAT_ROOT)||((WORD.has(n)||WORD.has(q))&&!CHAT_OK.has(n)&&!CHAT_OK.has(q))){bad++;return'*'.repeat(Math.min(8,w.length))}return w});
    if(bad>2)return{ok:false,why:'That message isn\'t allowed.'};return{ok:true,text:out}}
  return{name,chat,okName:n=>name(n).ok}})();

export default FILTER24;
