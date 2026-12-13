/* 대시보드 상단의 목표 트래커 + 할 일 위젯.  cal.js, calwidget.js, goals.js 다음에 불러오세요.
   S = GoalW.newState() → { db, email, goals, logs, todos, members, p, edit, numOpen, showDone, more, draft } */
(function(){
const {el}=CalW,{PN,PNOW,UNIT,fmt}=Goals,{todayS,addDays,dow,DOW}=Cal;
const NS='http://www.w3.org/2000/svg';
const svgEl=(t,a)=>{const e=document.createElementNS(NS,t);for(const[k,v]of Object.entries(a))e.setAttribute(k,v);return e};
const COL={w:'var(--acc)',m:'var(--s3)',y:'var(--s4)',c:'var(--s1)'};
const REP={w:'매주',m:'매월',y:'매년'};
const md=s=>{const[,m,d]=s.split('-').map(Number);return `${m}/${d}`};
const mdw=s=>`${md(s)}(${DOW[dow(s)]})`;
const newState=()=>({db:null,email:'',goals:[],logs:[],todos:[],members:['진우','유정'],p:'w',off:0,view:'main',closed:{},newParent:null,refDate:'',edit:null,numOpen:null,showDone:false,more:false,draft:{title:'',date:'',time:'',owner:'both'},dateInit:false});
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
const ICONS=['🎯','💪','🏃','📚','💰','✈️','🍽','🧘','💤','🧹','❤️','🌱','🎵','💻','🛒','🏠','🐶','🦷'];
const TYPES=[['check','횟수 (몇 번 했는지)'],['num','수치 (얼마나 모았는지)'],['limit','줄이기 (이 이하로 유지)'],['steps','단계 (체크리스트)'],['once','한 번 하고 끝'],['group','묶음 (하위 목표를 모아서 보기)']];
const PERS=[['w','주간'],['w2','격주'],['m','월간'],['y','연간'],['c','기간 직접 지정']];
const TYPE_N=Object.fromEntries(TYPES.map(([k,v])=>[k,v.split(' ')[0]]));
const dowOf=i=>(i+1)%7; // 월=1 … 일=0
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
  if(p==='c')return PNOW.c;
  if(off===0)return PNOW[p];
  const N={w:['지난 주','다음 주'],m:['지난 달','다음 달'],y:['작년','내년']}[p];
  return off===-1?N[0]:off===1?N[1]:off>0?`${off}${UNIT[p]} 뒤`:`${-off}${UNIT[p]} 전`;
}
const inP=(P,d)=>d>=P.start&&d<=P.end;
const gIcon=g=>g.icon||(g.type==='group'?'📁':'🎯');
const addLog=(S,g,date,extra,toast)=>S.db.collection('goalLogs').add({goalId:g.id,date,amount:1,by:S.email,at:Date.now(),...extra}).catch(x=>fail(toast,x));
const delDoc=(S,path,toast)=>S.db.doc(path).delete().catch(x=>fail(toast,x));

function ring(S,p,rr){
  const t0=todayS(),s=Goals.summary(S.goals,S.logs,p,t0,t0),R=26,C=2*Math.PI*R,pc=Math.round(s.pct*100);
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
function perLabel(g,P){
  if(g.p==='c')return `${md(P.start)} – ${md(P.end)}`;
  let b=g.repeat?(+g.ev===2?'격주 반복':REP[g.p]+' 반복'):(+g.ev===2?'2주만':'이 기간만');
  if(+g.ev===2)b+=` (${md(P.start)} – ${md(P.end)})`;
  if(g.days&&g.days.length&&g.days.length<7)b+=' · '+[...g.days].sort((a,b)=>((a+6)%7)-((b+6)%7)).map(d=>DOW[d]).join('·');
  return b;
}
function progText(g,pr){
  const u=Goals.unitOf(g);
  if(g.type==='once')return pr.done?'':'아직';
  if(g.type==='steps')return `${pr.val}/${pr.target}개`;
  if(g.type==='limit')return `${fmt(pr.val)}/${fmt(pr.target)}${u} 이하`;
  return `${fmt(pr.val)}/${fmt(pr.target)}${u}`;
}
function goalRow(S,it,rr,toast,nested){
  const {g,P,pr}=it,t0=todayS(),cur=inP(P,t0),par=g.parent&&S.goals.find(x=>x.id===g.parent),streak=Goals.streak(g,t0,S.logs);
  const lim=g.type==='limit',isAmt=g.type==='num'||(lim&&g.unit);
  const sub=[par&&!nested?`↳ ${par.title}`:'',perLabel(g,P),progText(g,pr),pr.skipped?'건너뜀':lim?(pr.over?'초과':''):pr.done?'달성':''].filter(Boolean).join(' · ');
  const head=el('div',{class:'gh'},
    el('div',{class:'gi',text:gIcon(g),'aria-hidden':'true'}),
    el('div',{class:'gt'},el('div',{class:'gname',text:g.title}),el('div',{class:'gsub'+(lim?(pr.over?' bad':''):pr.done?' ok':''),text:sub})),
    el('div',{class:'gr'},(pr.done&&!lim&&!pr.skipped)?el('span',{class:'donechip',text:'✓ 달성'}):null,streak>=2?el('span',{class:'streak',text:`🔥 ${streak}${UNIT[g.p]} 연속`}):null,ownerChip(S,g),
      el('button',{class:'ghost gedit',type:'button','aria-label':'목표 편집',text:'⋯',onclick:()=>{S.edit=g.id;S.numOpen=null;rr()}})));
  let body;
  if(pr.skipped){
    body=el('div',{class:'gbody'},el('button',{type:'button',text:'건너뜀 되돌리기',onclick:()=>S.db.doc('goals/'+g.id).update({skips:(g.skips||[]).filter(x=>x!==P.start)}).catch(x=>fail(toast,x))}));
  }else if(g.type==='once'){
    const log=Goals.logsIn(g,P,S.logs)[0];
    body=el('div',{class:'gbody'},el('button',{type:'button',class:log?'':'primary',disabled:!cur&&!log,text:log?'✓ 달성함 (취소)':'달성했어요',onclick:()=>log?delDoc(S,'goalLogs/'+log.id,toast):addLog(S,g,t0,{},toast)}));
  }else if(g.type==='steps'){
    const logs=Goals.logsIn(g,P,S.logs);
    body=el('div',{class:'steps'},(g.steps||[]).map(s=>{const log=logs.find(l=>l.stepId===s.id);
      return el('button',{type:'button',class:'stp'+(log?' on':''),disabled:!cur&&!log,'aria-pressed':String(!!log),onclick:()=>log?delDoc(S,'goalLogs/'+log.id,toast):addLog(S,g,t0,{stepId:s.id},toast)},el('span',{class:'tk',text:log?'✓':''}),s.text)}),
      el('div',{class:'gbar'},el('i',{style:`width:${Math.round(pr.frac*100)}%;background:${pr.done?'var(--inc)':COL[g.p]}`})));
  }else if(g.type==='check'&&Goals.lenOf(P)<=14){ // 요일 칸
    const logs=Goals.logsIn(g,P,S.logs),n=Goals.lenOf(P),color=pr.done?'var(--inc)':COL[g.p];
    body=el('div',{class:'days'},Array.from({length:n},(_,i)=>{
      const date=addDays(P.start,i),log=logs.find(l=>l.date===date),future=date>t0,offDay=g.days&&g.days.length&&!g.days.includes(dow(date));
      return el('button',{type:'button',class:'dcell'+(log?' on':'')+(date===t0?' today':'')+(offDay?' offday':''),style:`--c:${color}`,disabled:future||(offDay&&!log),'aria-pressed':String(!!log),'aria-label':`${mdw(date)} ${log?'완료':'아직'}`,
        onclick:()=>log?delDoc(S,'goalLogs/'+log.id,toast):addLog(S,g,date,{},toast)},DOW[dow(date)])}));
  }else{
    const open=S.numOpen===g.id,last=lastLog(g,P,S.logs),frac=lim?(pr.target>0?Math.min(1,pr.val/pr.target):(pr.val>0?1:0)):pr.frac;
    const bcol=lim?(pr.over?'var(--acc)':frac>=0.8?'var(--warn)':'var(--inc)'):(pr.done?'var(--inc)':COL[g.p]);
    const bar=el('div',{class:'gbar',role:'img','aria-label':`${Math.round(frac*100)}퍼센트`},el('i',{style:`width:${Math.round(frac*100)}%;background:${bcol}`}));
    const acts=el('div',{class:'gact'},
      last?el('button',{class:'ghost',type:'button',text:'− 취소','aria-label':'마지막 기록 취소',onclick:()=>delDoc(S,'goalLogs/'+last.id,toast)}):null,
      isAmt?el('button',{type:'button',text:open?'닫기':'+ 기록',onclick:()=>{S.numOpen=open?null:g.id;rr()}})
           :el('button',{type:'button',class:lim?'':'primary',text:lim?'+1 썼어요':'+1 오늘 했어요',onclick:()=>addLog(S,g,t0,{},toast)}));
    body=el('div',{class:'gbody'},bar,cur?acts:null);
    if(isAmt&&open&&cur){
      const u=Goals.unitOf(g),inp=el('input',{type:'number',inputmode:'decimal',step:'any',min:'0',placeholder:`얼마나? ${u}`,'aria-label':'기록할 양'});
      body.append(el('form',{class:'numf',onsubmit:ev=>{ev.preventDefault();const v=parseFloat(inp.value);if(!(v>0)){toast&&toast('0보다 큰 숫자를 넣어 주세요.');return}
        S.db.collection('goalLogs').add({goalId:g.id,date:t0,amount:v,by:S.email,at:Date.now()}).then(()=>{S.numOpen=null;rr()}).catch(x=>fail(toast,x))}},inp,el('button',{class:'primary',type:'submit',text:'기록'})));
      setTimeout(()=>inp.focus(),0);
    }
  }
  return el('div',{class:'grow'+(nested?' nested':'')+(pr.skipped?' skipped':'')+(pr.done&&!lim?' done':'')},head,body);
}
function groupBlock(S,it,rr,toast){
  const g=it.g,gp=Goals.groupProgress(g,S.goals,S.logs,S.kidRef),open=!S.closed[g.id],pc=Math.round(gp.frac*100);
  const kids=open?gp.kids.map(k=>itemNode(S,k,rr,toast,true)):[];
  return el('div',{class:'grow grp'},
    el('div',{class:'gh'},
      el('button',{class:'ghost gtog',type:'button','aria-expanded':String(open),'aria-label':open?'접기':'펼치기',text:open?'▾':'▸',onclick:()=>{S.closed[g.id]=open;rr()}}),
      el('div',{class:'gi',text:gIcon(g),'aria-hidden':'true'}),
      el('div',{class:'gt'},el('div',{class:'gname',text:g.title}),el('div',{class:'gsub'+(gp.total&&gp.done===gp.total?' ok':''),text:[perLabel(g,it.P),gp.kids.length?`하위 ${gp.kids.length}개`+(gp.total?` · ${gp.done}/${gp.total} 달성 · ${pc}%`:''):'하위 목표 없음'].join(' · ')})),
      el('div',{class:'gr'},(gp.total&&gp.done===gp.total)?el('span',{class:'donechip',text:'✓ 모두 달성'}):null,ownerChip(S,g),el('button',{class:'ghost gedit',type:'button','aria-label':'묶음 편집',text:'⋯',onclick:()=>{S.edit=g.id;rr()}}))),
    el('div',{class:'gbody'},el('div',{class:'gbar'},el('i',{style:`width:${pc}%;background:${gp.total&&gp.done===gp.total?'var(--inc)':COL[g.p]}`}))),
    open?el('div',{class:'kids'},kids,el('button',{class:'ghost more',type:'button',text:'+ 하위 목표 추가',onclick:()=>{S.edit='new';S.newParent=g.id;rr()}})):null);
}
function itemNode(S,it,rr,toast,nested){
  if(S.edit===it.g.id)return goalForm(S,it.g,rr,toast,it.P);
  return it.g.type==='group'?groupBlock(S,it,rr,toast):goalRow(S,it,rr,toast,nested);
}

function goalForm(S,g,rr,toast,viewP){
  const t0=todayS(),I=g||{},groups=S.goals.filter(x=>x.type==='group'&&!Goals.isOff(x)&&(!g||x.id!==g.id));
  const title=el('input',{name:'title',placeholder:'예: 운동, 책 읽기, 저축, 이사 준비',maxlength:'40',value:I.title||''});
  const icon=el('input',{name:'icon',class:'iconin',maxlength:'4',value:I.icon||(g?'':'🎯'),'aria-label':'아이콘 (이모지)',placeholder:'🎯'});
  const picks=el('div',{class:'picks'},ICONS.map(ic=>el('button',{type:'button',class:'pick',text:ic,'aria-label':'아이콘 '+ic,onclick:()=>{icon.value=ic}})));
  const type=el('select',{name:'type'},TYPES.map(([k,v])=>el('option',{value:k,text:v,selected:(I.type||'check')===k})));
  const per=el('select',{name:'per'},PERS.map(([k,v])=>el('option',{value:k,text:v,selected:(I.p?(I.p==='w'&&+I.ev===2?'w2':I.p):S.p)===k})));
  const start=el('input',{name:'start',type:'date',value:g&&g.p!=='c'?g.since:(S.p==='c'||(I.p&&I.p!==S.p))?t0:shiftRef(S.p,t0,S.off)}),
    cs=el('input',{name:'cstart',type:'date',value:g&&g.p==='c'?g.start:t0}),ce=el('input',{name:'cend',type:'date',value:g&&g.p==='c'?g.end:addDays(t0,13)});
  const startHint=el('span',{class:'muted'});
  const target=el('input',{name:'target',type:'number',inputmode:'decimal',min:'0',step:'any',value:g&&g.target!=null?g.target:'3'}),
    unit=el('input',{name:'unit',placeholder:'권, km, AU$ … (줄이기는 비우면 "번")',maxlength:'8',value:I.unit||''}),
    steps=el('textarea',{name:'steps',rows:'4',placeholder:'한 줄에 하나씩 적어요\n예) 집 계약서 확인\n짐 박스 구하기\n주소 변경',maxlength:'600'}),
    rep=el('input',{name:'repeat',type:'checkbox'}),
    parent=el('select',{name:'parent'},el('option',{value:'',text:'없음 (최상위)'}),...groups.map(x=>el('option',{value:x.id,text:gIcon(x)+' '+x.title}))),
    owner=el('select',{name:'owner'},el('option',{value:'both',text:'함께'}),...S.members.slice(0,2).map((n,i)=>el('option',{value:String(i),text:n})));
  steps.value=(I.steps||[]).map(s=>s.text).join('\n');
  rep.checked=g?!!g.repeat:true;owner.value=I.owner||'both';parent.value=g?(g.parent||''):(S.newParent||'');
  let days=new Set(I.days||[]);
  const dayBtns=[0,1,2,3,4,5,6].map(i=>el('button',{type:'button',class:'wd'+(days.has(dowOf(i))?' on':''),text:'월화수목금토일'[i],'aria-pressed':String(days.has(dowOf(i))),onclick:ev=>{const d=dowOf(i),b=ev.currentTarget;days.has(d)?days.delete(d):days.add(d);b.classList.toggle('on',days.has(d));b.setAttribute('aria-pressed',String(days.has(d)));sync()}}));
  const F={};
  const fl=(k,label,node,full)=>F[k]=fld(label,node,full);
  const wrap=(k,node)=>F[k]=node;
  const presets=el('div',{class:'cpre full'},el('span',{class:'muted',text:'빠른 선택'}),
    [['이번 분기',()=>{const[y,m]=t0.split('-').map(Number),q=Math.floor((m-1)/3);return[Cal.ymd(y,q*3+1,1),Cal.ymd(y,q*3+3,new Date(y,q*3+3,0).getDate())]}],
     ['다음 분기',()=>{const[y,m]=t0.split('-').map(Number);let q=Math.floor((m-1)/3)+1,yy=y;if(q>3){q=0;yy++}return[Cal.ymd(yy,q*3+1,1),Cal.ymd(yy,q*3+3,new Date(yy,q*3+3,0).getDate())]}],
     ['2주',()=>[t0,addDays(t0,13)]],['한 달',()=>[t0,addDays(t0,29)]]].map(([n,f])=>el('button',{type:'button',text:n,onclick:()=>{const[a,b]=f();cs.value=a;ce.value=b;sync()}})));
  const hintRange=()=>{
    const pv=per.value;
    if(pv==='c'){startHint.textContent=/^\d{4}-\d{2}-\d{2}$/.test(cs.value)&&/^\d{4}-\d{2}-\d{2}$/.test(ce.value)?`→ ${md(cs.value)} – ${md(ce.value)} (${Cal.dayNum(ce.value)-Cal.dayNum(cs.value)+1}일)`:'';return}
    const d=/^\d{4}-\d{2}-\d{2}$/.test(start.value)?start.value:t0,k=pv==='w2'?'w':pv,P=Goals.range(k,d),o=offsetOf(k,d,t0);
    startHint.textContent=pv==='w2'?`→ ${md(P.start)} 주부터 2주 단위`:`→ ${relName(k,o)} (${md(P.start)} – ${md(P.end)})부터`;
  };
  const rows=[];
  const showIf=(node,ok)=>{node.style.display=ok?'':'none'};
  const nodes={
    daysF:el('div',{class:'full'},el('span',{class:'muted',text:'특정 요일만 하나요? (고르면 그 요일 수가 목표 횟수가 돼요)'}),el('div',{class:'wds'},dayBtns)),
    startF:fld('시작 날짜',start),startH:el('div',{class:'full'},startHint),
    csF:fld('시작일',cs),ceF:fld('종료일',ce),presets,
    targetF:fld('목표 (횟수 또는 양)',target),unitF:fld('단위',unit),stepsF:fld('단계 목록',steps,true),
    repF:el('label',{class:'full chk'},rep,'기간이 끝나도 계속 반복 (끄면 이 기간에만 보여요)'),
    parentF:fld('상위 묶음',parent,true),
  };
  function sync(){
    const t=type.value,pv=per.value,isG=t==='group',isC=pv==='c',wk=pv==='w'&&t==='check';
    showIf(nodes.daysF,wk);showIf(nodes.startF,!isC);showIf(nodes.startH,true);
    showIf(nodes.csF,isC);showIf(nodes.ceF,isC);showIf(nodes.presets,isC);
    showIf(nodes.targetF,['check','num','limit'].includes(t)&&!(wk&&days.size));
    showIf(nodes.unitF,t==='num'||t==='limit');showIf(nodes.stepsF,t==='steps');
    showIf(nodes.repF,!isC);showIf(nodes.parentF,!isG&&groups.length>0);
    nodes.targetF.firstChild.textContent=t==='limit'?'상한 (이 이하로)':'목표 (횟수 또는 양)';
    hintRange();
  }
  type.onchange=()=>{if(!g)rep.checked=type.value!=='once';sync()};
  per.onchange=()=>{if(!g&&per.value!=='c'){const k=per.value==='w2'?'w':per.value;start.value=k===S.p?shiftRef(S.p,t0,S.off):t0}sync()};start.onchange=sync;cs.onchange=sync;ce.onchange=sync;
  const f=el('form',{class:'addf gform',onsubmit:async ev=>{ev.preventDefault();
    const name=title.value.trim().slice(0,40),t=type.value,pv=per.value,isC=pv==='c',wk=pv==='w'&&t==='check';
    if(!name){toast('목표 이름을 적어 주세요.');return}
    if(!S.db){toast('저장소에 연결되어 있지 않아요.');return}
    const D=/^\d{4}-\d{2}-\d{2}$/;
    const data={title:name,icon:Array.from(icon.value.trim()).slice(0,2).join(''),type:t,p:isC?'c':pv==='w2'?'w':pv,ev:pv==='w2'?2:1,owner:owner.value,parent:t==='group'?'':parent.value,unit:'',target:1,days:[],steps:[],repeat:false};
    if(isC){
      if(!D.test(cs.value)||!D.test(ce.value)||ce.value<cs.value){toast('시작일과 종료일을 확인해 주세요.');return}
      data.start=cs.value;data.end=ce.value;data.since=cs.value;data.repeat=false;
    }else{
      if(!D.test(start.value)){toast('시작 날짜를 확인해 주세요.');return}
      data.since=Goals.range(pv==='w2'?'w':pv,start.value).start;data.repeat=rep.checked;data.start='';data.end='';
    }
    if(['check','num','limit'].includes(t)){
      const tg=parseFloat(target.value);
      if(wk&&days.size){data.days=[...days].sort((a,b)=>a-b);data.target=days.size}
      else{if(!(tg>0)&&!(t==='limit'&&tg===0)){toast('목표 숫자를 확인해 주세요.');return}data.target=tg}
      if(t==='num'||t==='limit')data.unit=unit.value.trim().slice(0,8);
    }
    if(t==='steps'){
      const old=new Map((I.steps||[]).map(s=>[s.text,s.id])),lines=steps.value.split('\n').map(x=>x.trim()).filter(Boolean).slice(0,20);
      if(!lines.length){toast('단계를 한 줄 이상 적어 주세요.');return}
      data.steps=lines.map((text,i)=>({id:old.get(text)||'s'+Date.now().toString(36)+i,text}));
    }
    try{
      if(!g)await S.db.collection('goals').add({...data,skips:[],active:true,archived:false,createdAt:Date.now()});
      else await S.db.doc('goals/'+g.id).update(data);
      S.p=data.p;S.off=data.p==='c'?0:(data.repeat?Math.max(0,offsetOf(data.p,data.since,t0)):offsetOf(data.p,data.since,t0));S.edit=null;S.newParent=null;rr();
    }catch(x){fail(toast,x)}}},
    el('div',{class:'full ftitle'},el('b',{text:g?(I.type==='group'?'묶음 수정':'목표 수정'):'새 목표'})),
    fld('아이콘',el('div',{class:'iconrow'},icon,picks),true),
    fld('이름',title,true),fld('종류',type),fld('기간',per),
    nodes.daysF,nodes.startF,nodes.startH,nodes.csF,nodes.ceF,nodes.presets,
    nodes.targetF,nodes.unitF,nodes.stepsF,fld('누구의 목표?',owner),nodes.parentF,nodes.repF,
    el('div',{class:'full btns'},
      g?sure('삭제',async()=>{try{for(const l of S.logs.filter(l=>l.goalId===g.id))await S.db.doc('goalLogs/'+l.id).delete();
        for(const k of S.goals.filter(k=>k.parent===g.id))await S.db.doc('goals/'+k.id).update({parent:''});
        await S.db.doc('goals/'+g.id).delete();S.edit=null;rr()}catch(x){fail(toast,x)}}):null,
      g?el('button',{type:'button',class:'ghost',text:'🗄 보관함으로',onclick:async()=>{try{await S.db.doc('goals/'+g.id).update({archived:true,archivedAt:Date.now()});S.edit=null;rr()}catch(x){fail(toast,x)}}}):null,
      g&&g.repeat&&g.p!=='c'&&g.type!=='group'&&viewP?sure('이 기간 건너뛰기',async()=>{try{await S.db.doc('goals/'+g.id).update({skips:[...new Set([...(g.skips||[]),viewP.start])]});S.edit=null;rr()}catch(x){fail(toast,x)}}):null,
      el('span',{class:'sp'}),el('button',{type:'button',text:'취소',onclick:()=>{S.edit=null;S.newParent=null;rr()}}),el('button',{class:'primary',type:'submit',text:'저장'})));
  sync();setTimeout(()=>title.focus(),0);
  return f;
}

/* 보관함: 보관한 목표 + 기간이 끝난 한 번짜리/기간 지정 목표 */
function archiveList(S){
  const t0=todayS(),out=[];
  for(const g of S.goals){
    if(!g||!g.title)continue;
    const arch=!!g.archived||g.active===false;
    const ended=!arch&&g.type!=='group'&&(g.p==='c'?g.end<t0:(!g.repeat&&t0>Goals.periodOf(g,g.since).end));
    if(arch||ended)out.push({g,arch});
  }
  return out;
}
function renderArchive(S,box,rr,toast){
  const t0=todayS(),list=archiveList(S);
  const kids=[el('div',{class:'ghead'},el('h2',{text:'🗄 보관함'}),el('button',{type:'button',text:'← 목표로',onclick:()=>{S.view='main';rr()}}))];
  if(!list.length)kids.push(el('div',{class:'empty',text:'보관한 목표가 아직 없어요. 목표 수정에서 “보관함으로”를 누르면 여기로 와요. 기간이 끝난 한 번짜리·기간 지정 목표도 자동으로 모여요.'}));
  for(const {g,arch} of list){
    const h=Goals.history(g,t0,S.logs),res=g.type==='group'?'묶음':(g.p==='c'||!g.repeat)?(h.done?'달성 ✓':'미달성'):`${h.total}${UNIT[g.p]} 중 ${h.done}${UNIT[g.p]} 달성`;
    const P=g.type==='group'?null:Goals.periodOf(g,g.p==='c'||!g.repeat?g.since:t0);
    kids.push(el('div',{class:'grow arow'},el('div',{class:'gh'},el('div',{class:'gi',text:gIcon(g)}),
      el('div',{class:'gt'},el('div',{class:'gname',text:g.title}),el('div',{class:'gsub'+(res.includes('✓')?' ok':''),text:[arch?'보관함':'지난 목표',(P&&(g.p==='c'||!g.repeat))?`${md(P.start)} – ${md(P.end)}`:perLabel(g,{start:t0,end:t0}),res].filter(Boolean).join(' · ')})),
      el('div',{class:'gr'},ownerChip(S,g),
        arch?el('button',{type:'button',text:'복원',onclick:()=>S.db.doc('goals/'+g.id).update({archived:false,active:true}).catch(x=>fail(toast,x))}):null,
        sure('삭제',async()=>{try{for(const l of S.logs.filter(l=>l.goalId===g.id))await S.db.doc('goalLogs/'+l.id).delete();for(const k of S.goals.filter(k=>k.parent===g.id))await S.db.doc('goals/'+k.id).update({parent:''});await S.db.doc('goals/'+g.id).delete()}catch(x){fail(toast,x)}})))));
  }
  box.replaceChildren(...kids);
}
function renderGoals(S,box,toast){
  const rr=()=>renderGoals(S,box,toast),today=todayS();
  if(S.view==='arch'){renderArchive(S,box,rr,toast);return}
  S.refDate=S.p==='c'?today:shiftRef(S.p,today,S.off);
  const sm=Goals.summary(S.goals,S.logs,S.p,S.refDate,today);
  S.kidRef=(S.p==='c'||inP(sm.P,today))?today:S.refDate;
  const nArch=archiveList(S).length;
  const nav=S.p==='c'
    ?el('div',{class:'pnav'},el('div',{class:'pcap'},el('b',{text:'기간 직접 지정'}),' · 진행 중·예정인 기간 목표'))
    :el('div',{class:'pnav'},el('button',{class:'ghost',type:'button','aria-label':'이전 기간',text:'‹',onclick:()=>{S.off--;S.edit=null;S.numOpen=null;rr()}}),
      el('div',{class:'pcap'},el('b',{text:relName(S.p,S.off)}),` · ${md(sm.P.start)} – ${md(sm.P.end)}`+(S.off===0?` · ${sm.left===0?'오늘 마감':sm.left+'일 남음'}`:S.off>0?' · 미리 세우는 목표':'')),
      el('button',{class:'ghost',type:'button','aria-label':'다음 기간',text:'›',onclick:()=>{S.off++;S.edit=null;S.numOpen=null;rr()}}),
      S.off!==0?el('button',{class:'ghost',type:'button',text:'지금으로',onclick:()=>{S.off=0;rr()}}):null);
  const kids=[el('div',{class:'ghead'},el('h2',{text:'🎯 우리 목표'}),el('div',{class:'hbtns'},
      el('button',{class:'ghost',type:'button',text:`🗄 보관함${nArch?' '+nArch:''}`,onclick:()=>{S.view='arch';S.edit=null;rr()}}),
      el('button',{class:S.edit==='new'?'':'primary',type:'button',text:S.edit==='new'?'닫기':'+ 목표 추가',onclick:()=>{S.edit=S.edit==='new'?null:'new';S.newParent=null;S.numOpen=null;rr()}}))),
    el('div',{class:'rings'},['w','m','y','c'].map(p=>ring(S,p,rr))),nav];
  const grpIds=new Set(sm.items.filter(i=>i.g.type==='group').map(i=>i.g.id)); // 묶음이 같은 탭에 있으면 하위 목표는 묶음 안에서만 보여요
  sm.items.forEach(it=>{if(it.g.parent&&grpIds.has(it.g.parent))return;kids.push(itemNode(S,it,rr,toast,false))});
  if(!sm.items.length&&S.edit!=='new')kids.push(el('div',{class:'empty',text:`${relName(S.p,S.off)} 목표가 아직 없어요. “+ 목표 추가”로 시작해 보세요.`}));
  if(S.edit==='new')kids.push(goalForm(S,null,rr,toast,null));
  if(S.edit&&S.edit!=='new'){ // 수정 중인 목표를 이 화면에서 못 찾으면 폼을 닫아요 (하위 목표는 묶음 안에서도 찾아요)
    const shown=sm.items.some(it=>it.g.id===S.edit)||sm.items.some(it=>it.g.type==='group'&&Goals.groupProgress(it.g,S.goals,S.logs,S.kidRef).kids.some(k=>k.g.id===S.edit));
    if(!shown)S.edit=null;
  }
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
