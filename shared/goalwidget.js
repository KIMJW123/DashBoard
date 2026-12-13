/* 대시보드 상단의 목표 트래커 + 할 일 위젯.  cal.js, calwidget.js, goals.js 다음에 불러오세요.
   S = GoalW.newState() → { db, email, goals, logs, todos, members, p, edit, numOpen, showDone, more, draft } */
(function(){
const {el}=CalW,{PN,PNOW,UNIT,fmt}=Goals,{todayS,addDays,dow,DOW}=Cal;
const NS='http://www.w3.org/2000/svg';
const svgEl=(t,a)=>{const e=document.createElementNS(NS,t);for(const[k,v]of Object.entries(a))e.setAttribute(k,v);return e};
const COL={w:'var(--acc)',m:'var(--s3)',y:'var(--s4)'};
const REP={w:'매주',m:'매월',y:'매년'};
const md=s=>{const[,m,d]=s.split('-').map(Number);return `${m}/${d}`};
const mdw=s=>`${md(s)}(${DOW[dow(s)]})`;
const newState=()=>({db:null,email:'',goals:[],logs:[],todos:[],members:['진우','유정'],p:'w',off:0,edit:null,numOpen:null,showDone:false,more:false,draft:{title:'',date:'',time:'',owner:'both'},dateInit:false});
const fail=(toast,x)=>toast&&toast('저장 실패: '+(x&&(x.code||x.message)||x));
const fld=(label,node,full)=>el('label',{class:full?'full':''},el('span',{text:label}),node);
/* 두 번 눌러야 지워지는 버튼 */
function sure(label,fn,cls){
  return el('button',{class:'ghost ybtn '+(cls||''),type:'button',text:label,onclick:ev=>{const b=ev.currentTarget;
    if(b.dataset.y!=='1'){b.dataset.y='1';b.textContent='정말?';b.classList.add('danger');setTimeout(()=>{b.dataset.y='';b.textContent=label;b.classList.remove('danger')},3000);return}
    fn()}});
}
const typing=box=>box.contains(document.activeElement)&&/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName);
/* 데이터가 바뀌어서 다시 그릴 때, 입력 중이면 끝날 때까지 미뤄요 */
function refresh(S,box,render){
  if(typing(box)){S['stale_'+box.id]=true;
    if(!box._fo){box._fo=1;box.addEventListener('focusout',()=>setTimeout(()=>{if(S['stale_'+box.id]&&!typing(box)){S['stale_'+box.id]=false;render()}},0))}
    return}
  render();
}

/* ───────── 목표 ───────── */
function shiftRef(p,today,off){
  const [y,m]=today.split('-').map(Number);
  if(p==='w')return addDays(today,7*off);
  if(p==='m'){const t=y*12+m-1+off;return Cal.ymd(Math.floor(t/12),t%12+1,1)}
  return Cal.ymd(y+off,1,1);
}
function offsetOf(p,date,today){
  const a=Goals.range(p,date).start,b=Goals.range(p,today).start;
  if(p==='w')return Math.round((Cal.dayNum(a)-Cal.dayNum(b))/7);
  const [y1,m1]=a.split('-').map(Number),[y2,m2]=b.split('-').map(Number);
  return p==='m'?(y1*12+m1)-(y2*12+m2):y1-y2;
}
function relName(p,off){
  if(off===0)return PNOW[p];
  const N={w:['지난 주','다음 주'],m:['지난 달','다음 달'],y:['작년','내년']}[p];
  return off===-1?N[0]:off===1?N[1]:off>0?`${off}${UNIT[p]} 뒤`:`${-off}${UNIT[p]} 전`;
}
function ring(S,p,rr){
  const s=Goals.summary(S.goals,S.logs,p,todayS()),R=26,C=2*Math.PI*R,pc=Math.round(s.pct*100);
  const svg=svgEl('svg',{width:46,height:46,viewBox:'0 0 64 64','aria-hidden':'true'});
  svg.append(svgEl('circle',{cx:32,cy:32,r:R,fill:'none',stroke:'var(--line)','stroke-width':8}));
  if(s.pct>0)svg.append(svgEl('circle',{cx:32,cy:32,r:R,fill:'none',stroke:s.pct>=1?'var(--inc)':COL[p],'stroke-width':8,'stroke-linecap':'round','stroke-dasharray':`${s.pct*C} ${C}`,transform:'rotate(-90 32 32)'}));
  return el('button',{class:'ring'+(S.p===p?' on':''),style:`--c:${COL[p]}`,'aria-pressed':String(S.p===p),'aria-label':`${PNOW[p]} 목표 ${s.total?pc+'퍼센트':'없음'}`,onclick:()=>{S.p=p;S.off=0;S.edit=null;S.numOpen=null;rr()}},
    svg,el('div',{class:'rt'},el('b',{text:PNOW[p]}),el('span',{text:s.total?`${pc}% · ${s.done}/${s.total}`:'목표 없음'})));
}
function ownerChip(S,g){
  const o=g.owner||'both';
  return o==='both'?el('span',{class:'own both',text:'함께',title:'둘이 같이'}):el('span',{class:'own o'+o,text:(S.members[+o]||'?').slice(0,1),title:S.members[+o]||''});
}
const lastLog=(g,P,logs)=>Goals.logsIn(g,P,logs).sort((a,b)=>(b.at||0)-(a.at||0))[0];
function goalRow(S,g,P,pr,rr,toast){
  const cur=S.off===0,t0=todayS(),isNum=g.type==='num',unit=isNum?(g.unit||''):'번',streak=Goals.streak(g,t0,S.logs);
  const sub=[g.repeat?REP[g.p]+' 반복':'이 기간만',`${fmt(pr.val)}/${fmt(pr.target)}${unit}`,pr.done?'달성':''].filter(Boolean).join(' · ');
  const head=el('div',{class:'gh'},
    el('div',{class:'gt'},el('div',{class:'gname',text:g.title}),el('div',{class:'gsub'+(pr.done?' ok':''),text:sub})),
    el('div',{class:'gr'},streak>=2?el('span',{class:'streak',text:`🔥 ${streak}${UNIT[g.p]} 연속`}):null,ownerChip(S,g),
      el('button',{class:'ghost gedit',type:'button','aria-label':'목표 편집',text:'⋯',onclick:()=>{S.edit=g.id;S.numOpen=null;rr()}})));
  let body;
  if(g.p==='w'&&!isNum){ // 요일 칸
    const logs=Goals.logsIn(g,P,S.logs);
    body=el('div',{class:'days'},[0,1,2,3,4,5,6].map(i=>{
      const date=addDays(P.start,i),log=logs.find(l=>l.date===date),future=date>t0;
      return el('button',{type:'button',class:'dcell'+(log?' on':'')+(date===t0?' today':''),style:`--c:${pr.done?'var(--inc)':COL.w}`,disabled:future,'aria-pressed':String(!!log),'aria-label':`${mdw(date)} ${log?'완료':'아직'}`,
        onclick:()=>{(log?S.db.doc('goalLogs/'+log.id).delete():S.db.collection('goalLogs').add({goalId:g.id,date,amount:1,by:S.email,at:Date.now()})).catch(x=>fail(toast,x))}},DOW[dow(date)])}));
  }else{
    const open=S.numOpen===g.id,last=lastLog(g,P,S.logs);
    const bar=el('div',{class:'gbar',role:'img','aria-label':`${Math.round(pr.frac*100)}퍼센트`},el('i',{style:`width:${Math.round(pr.frac*100)}%;background:${pr.done?'var(--inc)':COL[g.p]}`}));
    const acts=el('div',{class:'gact'},
      last?el('button',{class:'ghost',type:'button',text:'− 취소','aria-label':'마지막 기록 취소',onclick:()=>S.db.doc('goalLogs/'+last.id).delete().catch(x=>fail(toast,x))}):null,
      isNum?el('button',{type:'button',text:open?'닫기':'+ 기록',onclick:()=>{S.numOpen=open?null:g.id;rr()}})
           :el('button',{type:'button',class:'primary',text:'+1 오늘 했어요',onclick:()=>S.db.collection('goalLogs').add({goalId:g.id,date:t0,amount:1,by:S.email,at:Date.now()}).catch(x=>fail(toast,x))}));
    body=el('div',{class:'gbody'},bar,cur?acts:null);
    if(isNum&&open){
      const inp=el('input',{type:'number',inputmode:'decimal',step:'any',min:'0',placeholder:`얼마나? ${unit}`,'aria-label':'기록할 양'});
      const f=el('form',{class:'numf',onsubmit:ev=>{ev.preventDefault();const v=parseFloat(inp.value);if(!(v>0)){toast&&toast('0보다 큰 숫자를 넣어 주세요.');return}
        S.db.collection('goalLogs').add({goalId:g.id,date:t0,amount:v,by:S.email,at:Date.now()}).then(()=>{S.numOpen=null;rr()}).catch(x=>fail(toast,x))}},inp,el('button',{class:'primary',type:'submit',text:'기록'}));
      body.append(f);setTimeout(()=>inp.focus(),0);
    }
  }
  return el('div',{class:'grow'+(pr.done?' done':'')},head,body);
}
function goalForm(S,g,rr,toast){
  const t0=todayS(),title=el('input',{name:'title',placeholder:'예: 운동 3번, 책 읽기, 저축',maxlength:'40',value:g?g.title:''}),
    p=el('select',{name:'p'},['w','m','y'].map(k=>el('option',{value:k,text:PN[k]+' ('+PNOW[k]+')',selected:(g?g.p:S.p)===k}))),
    type=el('select',{name:'type'},el('option',{value:'check',text:'횟수 (몇 번 했는지)',selected:!g||g.type!=='num'}),el('option',{value:'num',text:'수치 (얼마나 모았는지)',selected:!!g&&g.type==='num'})),
    target=el('input',{name:'target',type:'number',inputmode:'decimal',min:'0',step:'any',value:g?g.target:'3'}),
    unit=el('input',{name:'unit',placeholder:'권, km, AU$ …',maxlength:'8',value:g&&g.unit||''}),
    start=el('input',{name:'start',type:'date',value:g?g.since:shiftRef(S.p,t0,S.off)}),
    startHint=el('span',{class:'muted'}),
    rep=el('input',{name:'repeat',type:'checkbox'}),
    owner=el('select',{name:'owner'},el('option',{value:'both',text:'함께'}),...S.members.slice(0,2).map((n,i)=>el('option',{value:String(i),text:n})));
  rep.checked=g?!!g.repeat:true;owner.value=g?(g.owner||'both'):'both';
  const hint=()=>{const d=/^\d{4}-\d{2}-\d{2}$/.test(start.value)?start.value:t0,P=Goals.range(p.value,d),o=offsetOf(p.value,d,t0);startHint.textContent=`→ ${relName(p.value,o)} (${md(P.start)} – ${md(P.end)})부터`};
  start.onchange=hint;p.onchange=hint;hint();
  const unitF=fld('단위',unit),syncT=()=>{unitF.style.display=type.value==='num'?'':'none'};type.onchange=syncT;syncT();
  const f=el('form',{class:'addf gform',onsubmit:async ev=>{ev.preventDefault();
    const name=title.value.trim().slice(0,40),tg=parseFloat(target.value);
    if(!name){toast('목표 이름을 적어 주세요.');return}
    if(!(tg>0)){toast('목표 숫자는 0보다 커야 해요.');return}
    if(!S.db){toast('저장소에 연결되어 있지 않아요.');return}
    if(!/^\d{4}-\d{2}-\d{2}$/.test(start.value)){toast('시작 날짜를 확인해 주세요.');return}
    const data={title:name,p:p.value,type:type.value,target:tg,unit:type.value==='num'?unit.value.trim().slice(0,8):'',repeat:rep.checked,owner:owner.value,since:Goals.range(p.value,start.value).start};
    try{
      if(!g){await S.db.collection('goals').add({...data,active:true,createdAt:Date.now()})}
      else{await S.db.doc('goals/'+g.id).update(data)}
      S.p=data.p;S.off=offsetOf(data.p,data.since,t0);S.edit=null;rr();
    }catch(x){fail(toast,x)}}},
    fld(g?'목표 수정':'새 목표',title,true),fld('기간',p),fld('시작 날짜',start),el('div',{class:'full'},startHint),fld('종류',type),fld('목표 (횟수 또는 양)',target),unitF,fld('누구의 목표?',owner,true),
    el('label',{class:'full chk'},rep,'기간이 끝나도 계속 반복 (끄면 이 기간에만 보여요)'),
    el('div',{class:'full btns'},
      g?sure('삭제',async()=>{try{for(const l of S.logs.filter(l=>l.goalId===g.id))await S.db.doc('goalLogs/'+l.id).delete();await S.db.doc('goals/'+g.id).delete();S.edit=null;rr()}catch(x){fail(toast,x)}}):null,
      g&&g.repeat?sure('반복 끝내기',async()=>{try{await S.db.doc('goals/'+g.id).update({active:false});S.edit=null;rr()}catch(x){fail(toast,x)}}):null,
      el('span',{class:'sp'}),el('button',{type:'button',text:'취소',onclick:()=>{S.edit=null;rr()}}),el('button',{class:'primary',type:'submit',text:'저장'})));
  setTimeout(()=>title.focus(),0);
  return f;
}
function renderGoals(S,box,toast){
  const rr=()=>renderGoals(S,box,toast),today=todayS(),sm=Goals.summary(S.goals,S.logs,S.p,shiftRef(S.p,today,S.off)),left=Goals.daysLeft(sm.P,today);
  const kids=[el('div',{class:'ghead'},el('h2',{text:'🎯 우리 목표'}),el('button',{class:S.edit==='new'?'':'primary',type:'button',text:S.edit==='new'?'닫기':'+ 목표 추가',onclick:()=>{S.edit=S.edit==='new'?null:'new';S.numOpen=null;rr()}})),
    el('div',{class:'rings'},['w','m','y'].map(p=>ring(S,p,rr))),
    el('div',{class:'pnav'},el('button',{class:'ghost',type:'button','aria-label':'이전 기간',text:'‹',onclick:()=>{S.off--;S.edit=null;S.numOpen=null;rr()}}),
      el('div',{class:'pcap'},el('b',{text:relName(S.p,S.off)}),` · ${md(sm.P.start)} – ${md(sm.P.end)}`+(S.off===0?` · ${left===0?'오늘 마감':left+'일 남음'}`:S.off>0?' · 미리 세우는 목표':'')),
      el('button',{class:'ghost',type:'button','aria-label':'다음 기간',text:'›',onclick:()=>{S.off++;S.edit=null;S.numOpen=null;rr()}}),
      S.off!==0?el('button',{class:'ghost',type:'button',text:'지금으로',onclick:()=>{S.off=0;rr()}}):null)];
  sm.list.forEach((g,i)=>kids.push(S.edit===g.id?goalForm(S,g,rr,toast):goalRow(S,g,sm.P,sm.prog[i],rr,toast)));
  if(!sm.list.length&&S.edit!=='new')kids.push(el('div',{class:'empty',text:`${relName(S.p,S.off)} 목표가 아직 없어요. “+ 목표 추가”로 시작해 보세요.`}));
  if(S.edit==='new')kids.push(goalForm(S,null,rr,toast));
  // 수정 중인 목표가 이 기간 목록에 없으면(기간을 바꾼 직후 등) 폼을 닫아요
  if(S.edit&&S.edit!=='new'&&!sm.list.some(g=>g.id===S.edit))S.edit=null;
  box.replaceChildren(...kids);
}

/* ───────── 할 일 ───────── */
function dLabel(date){const t0=todayS();return date===t0?'오늘':date===addDays(t0,1)?'내일':mdw(date)}
function todoSort(a,b){const da=a.date||'9999-99-99',db=b.date||'9999-99-99';return da<db?-1:da>db?1:(a.time||'99:99')<(b.time||'99:99')?-1:(a.time||'99:99')>(b.time||'99:99')?1:(a.createdAt||0)-(b.createdAt||0)}
function renderTodos(S,box,toast){
  const rr=()=>renderTodos(S,box,toast),t0=todayS(),D=S.draft;
  if(!S.dateInit){D.date=t0;S.dateInit=true}
  const open=S.todos.filter(t=>!t.done).sort(todoSort),done=S.todos.filter(t=>t.done).sort((a,b)=>(b.doneAt||0)-(a.doneAt||0));
  const title=el('input',{placeholder:'할 일을 적어 보세요 (예: 치과 예약 전화)',maxlength:'80',value:D.title,'aria-label':'할 일',oninput:e=>{D.title=e.target.value}}),
    date=el('input',{type:'date',value:D.date,'aria-label':'날짜',onchange:e=>{D.date=e.target.value}}),
    time=el('input',{type:'time',value:D.time,'aria-label':'시간',onchange:e=>{D.time=e.target.value}}),
    who=el('select',{'aria-label':'누가 할 일?',onchange:e=>{D.owner=e.target.value}},el('option',{value:'both',text:'함께'}),...S.members.slice(0,2).map((n,i)=>el('option',{value:String(i),text:n})));
  who.value=D.owner;
  const form=el('form',{class:'tform',onsubmit:async ev=>{ev.preventDefault();
    const name=title.value.trim().slice(0,80);if(!name)return;if(!S.db){toast('저장소에 연결되어 있지 않아요.');return}
    if(time.value&&!date.value){toast('시간을 넣으려면 날짜도 필요해요.');return}
    try{await S.db.collection('todos').add({title:name,date:date.value||'',time:time.value||'',done:false,doneAt:0,doneBy:'',owner:who.value,by:S.email,createdAt:Date.now()});
      D.title='';D.time='';D.date=t0;rr();setTimeout(()=>{const i=box.querySelector('.tform input');i&&i.focus()},0)}catch(x){fail(toast,x)}}},
    el('div',{class:'trow1'},title,el('button',{class:'primary',type:'submit',text:'추가'})),
    el('div',{class:'trow2'},who,date,time,el('span',{class:'muted',text:'날짜를 비우면 캘린더엔 안 나와요'})));
  const row=t=>{
    const over=!t.done&&t.date&&t.date<t0,meta=[t.date?(over?'지남 · ':'')+dLabel(t.date):'날짜 없음',t.time||''].filter(Boolean).join(' ');
    return el('div',{class:'trow'+(t.done?' done':'')},
      el('button',{class:'tck'+(t.done?' on':''),type:'button','aria-pressed':String(!!t.done),'aria-label':t.done?`${t.title} 완료 취소`:`${t.title} 완료로 표시`,text:t.done?'✓':'',
        onclick:()=>S.db.doc('todos/'+t.id).update({done:!t.done,doneAt:t.done?0:Date.now(),doneBy:t.done?'':S.email}).catch(x=>fail(toast,x))}),
      el('div',{class:'tbd'},el('div',{class:'tt',text:t.title}),el('div',{class:'tm'+(over?' over':''),text:meta})),
      ownerChip(S,t),
      sure('삭제',()=>S.db.doc('todos/'+t.id).delete().catch(x=>fail(toast,x))));
  };
  const LIM=8,shown=S.more?open:open.slice(0,LIM);
  const kids=[el('div',{class:'ghead'},el('h2',{text:'☑️ 할 일'}),open.length?el('span',{class:'pill',text:`남은 ${open.length}개`}):null),form];
  kids.push(...shown.map(row));
  if(!open.length)kids.push(el('div',{class:'empty',text:done.length?'다 끝냈어요! 🎉':'할 일을 적으면 캘린더에도 같이 올라가요.'}));
  if(open.length>LIM)kids.push(el('button',{class:'ghost more',type:'button',text:S.more?'접기':`+${open.length-LIM}개 더 보기`,onclick:()=>{S.more=!S.more;rr()}}));
  if(done.length){
    kids.push(el('button',{class:'ghost more',type:'button','aria-expanded':String(S.showDone),text:S.showDone?'완료한 일 숨기기':`완료한 일 ${done.length}개 보기`,onclick:()=>{S.showDone=!S.showDone;rr()}}));
    if(S.showDone)kids.push(...done.slice(0,10).map(row));
  }
  box.replaceChildren(...kids);
}
window.GoalW={newState,refresh,renderGoals,renderTodos};
})();
