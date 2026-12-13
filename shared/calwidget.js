/* 달력 위젯 공용 코드 — 대시보드 홈과 캘린더 페이지가 같이 써요.
   S = { ym:'2026-12', sel:'2026-12-13', filters:{bill,trip,book,item,own}, bills,trips,items,books,own, db, email } */
(function(){
const {pad,ymd,todayS,dayNum,addDays,dow,DOW,billDates,ownDates,tr,money}=Cal;
const REP={w:'매주',m:'매월',y:'매년'};
function el(t,a={},...k){const e=document.createElement(t);for(const[x,v]of Object.entries(a)){if(v==null||v===false)continue;if(x==='class')e.className=v;else if(x==='text')e.textContent=v;else if(x.startsWith('on'))e[x]=v;else e.setAttribute(x,v===true?'':v)}for(const c of k.flat())if(c!=null&&c!==false)e.append(c);return e}
const KINDS={bill:{ic:'💳',label:'정기 결제',c:'var(--acc)'},trip:{ic:'✈️',label:'여행',c:'var(--s1)'},book:{ic:'🎫',label:'예약',c:'var(--s2)'},item:{ic:'📍',label:'여행 일정',c:'var(--s3)'},own:{ic:'📌',label:'내 일정',c:'var(--sub)'},todo:{ic:'☑️',label:'할 일',c:'var(--s4)'}};
const BK={flight:'항공',stay:'숙소',transport:'교통',ticket:'티켓',food:'식당',other:'예약'};
const mdLabel=s=>{const[,m,d]=s.split('-').map(Number);return `${m}/${d}(${DOW[dow(s)]})`};
const newState=()=>({ym:todayS().slice(0,7),sel:todayS(),filters:{bill:1,trip:1,book:1,item:1,own:1,todo:1},bills:[],trips:[],items:[],books:[],own:[],todos:[],members:['진우','유정'],db:null,email:''});
const tripById=(S,id)=>S.trips.find(t=>t.id===id);

function eventsBetween(S,from,to){
  const out=[],push=e=>{if(S.filters[e.kind])out.push(e)},base=window.CALW_BASE||'';
  for(const {date,bill} of billDates(S.bills,from,to))
    push({kind:'bill',date,time:'',title:bill.name,sub:money(bill.amount,bill.currency)+(bill.cycle==='y'?' · 매년':''),href:base+'budget/'});
  for(const t of S.trips){
    if(!t.start||!t.end)continue;
    if(t.start>=from&&t.start<=to)push({kind:'trip',date:t.start,time:'',title:t.name+' 출발',sub:t.dest||'',href:`${base}travel/#t/${t.id}/plan`});
  }
  for(const b of S.books){
    const t=tripById(S,b.tripId);if(!t||!b.date)continue;
    const href=`${base}travel/#t/${t.id}/book`,k=BK[b.kind]||'예약';
    if(b.kind==='stay'){
      if(b.date>=from&&b.date<=to)push({kind:'book',date:b.date,time:b.time||'',title:b.title+' 체크인',sub:k+(b.conf?' · '+b.conf:''),href});
      if(b.endDate&&b.endDate>=from&&b.endDate<=to)push({kind:'book',date:b.endDate,time:b.endTime||'',title:b.title+' 체크아웃',sub:k,href});
    }else if(b.date>=from&&b.date<=to)push({kind:'book',date:b.date,time:b.time||'',endTime:(!b.endDate||b.endDate===b.date)?(b.endTime||''):'',title:b.title,sub:k+(b.conf?' · '+b.conf:''),href});
  }
  for(const i of S.items){
    const t=tripById(S,i.tripId);if(!t||!i.date||i.date<from||i.date>to)continue;
    push({kind:'item',date:i.date,time:i.time||'',endTime:i.endTime||'',title:i.title,sub:t.name+(i.place?' · '+i.place:''),href:`${base}travel/#t/${t.id}/plan`});
  }
  for(const {date,event:o} of ownDates(S.own,from,to)){
    const bd=o.kind==='bday';
    push({kind:'own',date,time:o.time||'',endTime:o.endTime||'',title:bd&&!/생일$/.test(o.title)?o.title+' 생일':o.title,icon:bd?'🎂':'',sub:[bd?'':REP[o.repeat]||'',o.note||''].filter(Boolean).join(' · '),own:o});
  }
  for(const t of S.todos||[]){if(t&&t.title&&t.date&&t.date>=from&&t.date<=to)push({kind:'todo',date:t.date,time:t.time||'',title:t.title,sub:'',todo:t,done:!!t.done})}
  const ord={bill:0,trip:1,book:2,item:3,own:4,todo:5};
  return out.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:(a.time||'')<(b.time||'')?-1:(a.time||'')>(b.time||'')?1:ord[a.kind]-ord[b.kind]);
}
const tripsOn=(S,date)=>S.filters.trip?S.trips.filter(t=>t.start&&t.end&&t.start<=date&&date<=t.end):[];
function gridRange(S){
  const [y,m]=S.ym.split('-').map(Number),first=ymd(y,m,1),start=addDays(first,-dow(first)),dim=new Date(y,m,0).getDate(),rows=Math.ceil((dow(first)+dim)/7);
  return {start,end:addDays(start,rows*7-1),rows,y,m};
}
/* ui: {grid, dow, mt} 요소들, rerender: 선택/달 이동 후 다시 그릴 함수 */
function renderGrid(S,ui,rerender){
  S.rerender=rerender;const g=gridRange(S);ui.mt.textContent=`${g.y}년 ${g.m}월`;
  ui.dow.replaceChildren(...[...DOW].map(c=>el('div',{text:c})));
  const evs=eventsBetween(S,g.start,g.end),by={};evs.forEach(e=>(by[e.date]=by[e.date]||[]).push(e));
  const t0=todayS(),cells=[];
  for(let i=0;i<g.rows*7;i++){
    const date=addDays(g.start,i),d=+date.slice(8),inM=date.slice(0,7)===S.ym,list=(by[date]||[]).filter(e=>e.kind!=='trip'),w=dow(date);
    const bands=tripsOn(S,date).map(t=>{const st=t.start===date,en=t.end===date;return el('div',{class:'band'+(st?' st':'')+(en?' en':''),text:(st||w===0)?'✈ '+t.name:' ',title:t.name})});
    cells.push(el('button',{class:['cell',inM?'':'out',date===t0?'today':'',date===S.sel?'sel':'',w===0?'sun':'',w===6?'sat':''].filter(Boolean).join(' '),'aria-label':`${mdLabel(date)} 일정 ${list.length}개`,onclick:()=>{S.sel=date;if(!inM)S.ym=date.slice(0,7);rerender()}},
      el('span',{class:'dn',text:String(d)}),bands,
      list.slice(0,3).map(e=>el('div',{class:'chip'+(e.done?' done':''),style:`--c:${KINDS[e.kind].c}`,text:(e.kind==='todo'?(e.done?'✓ ':'☐ '):e.icon?e.icon+' ':'')+(e.time?e.time+' ':'')+e.title})),
      list.length>3?el('div',{class:'more',text:`+${list.length-3}`}):null,
      el('div',{class:'dots'},list.slice(0,6).map(e=>el('i',{style:`--c:${KINDS[e.kind].c}`})))));
  }
  ui.grid.replaceChildren(...cells);
}
function evRow(e){
  return el(e.href?'a':'div',{class:'erow'+(e.done?' done':''),href:e.href},el('div',{class:'ic',text:e.kind==='todo'?(e.done?'✅':'⬜'):e.icon||KINDS[e.kind].ic}),
    el('div',{class:'bd'},el('div',{},(e.time?el('span',{class:'tm',text:tr(e.time,e.endTime)+' '}):null),e.title),e.sub?el('div',{class:'tm',text:e.sub}):null));
}
function renderDet(S,box,toast){
  const d=S.sel,[,m,dd]=d.split('-').map(Number),evs=eventsBetween(S,d,d),base=window.CALW_BASE||'';
  const kids=[el('h2',{text:`${m}월 ${dd}일 (${DOW[dow(d)]})${d===todayS()?' · 오늘':''}`})];
  for(const t of tripsOn(S,d)){const n=dayNum(d)-dayNum(t.start)+1,total=dayNum(t.end)-dayNum(t.start)+1;
    kids.push(el('div',{class:'tripline'},'✈️ ',el('a',{href:`${base}travel/#t/${t.id}/plan`,text:t.name}),` · ${n}/${total}일째`))}
  if(!evs.length)kids.push(el('div',{class:'empty',text:'이 날은 일정이 없어요.'}));
  for(const e of evs){
    if(e.todo){const t=e.todo;
      kids.push(el('div',{class:'erow'+(t.done?' done':'')},el('button',{class:'tck'+(t.done?' on':''),type:'button','aria-pressed':String(!!t.done),'aria-label':t.done?`${t.title} 완료 취소`:`${t.title} 완료로 표시`,text:t.done?'✓':'',
        onclick:()=>S.db.doc('todos/'+t.id).update({done:!t.done,doneAt:t.done?0:Date.now(),doneBy:t.done?'':S.email}).catch(x=>toast('저장 실패: '+(x.code||x.message)))}),
        el('div',{class:'bd'},el('div',{},(e.time?el('span',{class:'tm',text:e.time+' '}):null),t.title),el('div',{class:'tm',text:'할 일'+(t.owner==='0'||t.owner==='1'?' · '+((S.members||[])[+t.owner]||''):'')})),
        el('button',{class:'ghost ybtn',text:'삭제',onclick:ev=>{const b=ev.currentTarget;if(b.dataset.y!=='1'){b.dataset.y='1';b.textContent='정말?';b.classList.add('danger');setTimeout(()=>{b.dataset.y='';b.textContent='삭제';b.classList.remove('danger')},3000);return}
          S.db.doc('todos/'+t.id).delete().catch(x=>toast('삭제 실패: '+(x.code||x.message)))}})));continue}
    const row=evRow(e);
    if(e.own)row.append(el('button',{class:'ghost ybtn',text:'삭제',onclick:ev=>{const b=ev.currentTarget;if(b.dataset.y!=='1'){b.dataset.y='1';b.textContent='정말?';b.classList.add('danger');setTimeout(()=>{b.dataset.y='';b.textContent='삭제';b.classList.remove('danger')},3000);return}
      S.db.doc('calEvents/'+e.own.id).delete().catch(x=>toast('삭제 실패: '+(x.code||x.message)))}}));
    kids.push(row);
  }
  const fld=(label,node,full)=>el('label',{class:full?'full':''},el('span',{text:label}),node);
  const title=el('input',{name:'title',placeholder:'예: 치과, 지원 생일, 쓰레기 버리기',maxlength:'60'}),
    date=el('input',{name:'date',type:'date',value:d}),
    rep=el('select',{name:'repeat'},el('option',{value:'',text:'반복 안 함'}),el('option',{value:'w',text:'매주'}),el('option',{value:'m',text:'매월'}),el('option',{value:'y',text:'매년'})),
    t1=el('input',{name:'time',type:'time'}),t2=el('input',{name:'endTime',type:'time'}),
    bday=el('input',{name:'bday',type:'checkbox'});
  bday.onchange=()=>{rep.disabled=bday.checked;if(bday.checked)rep.value='y'};
  const f=el('form',{class:'addf',onsubmit:async ev=>{ev.preventDefault();
    const name=title.value.trim().slice(0,60);if(!name)return;if(!S.db){toast('저장소에 연결되어 있지 않아요.');return}
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date.value)){toast('날짜를 확인해 주세요.');return}
    if(t2.value&&!t1.value){toast('종료 시간만 넣을 수는 없어요.');return}
    if(t1.value&&t2.value&&t2.value<t1.value){toast('종료 시간이 시작 시간보다 빨라요.');return}
    try{await S.db.collection('calEvents').add({date:date.value,time:t1.value||'',endTime:t2.value||'',title:name,note:'',repeat:bday.checked?'y':rep.value,kind:bday.checked?'bday':'',createdAt:Date.now()});
      title.value='';t1.value='';t2.value='';bday.checked=false;rep.disabled=false;rep.value='';
      if(date.value!==S.sel){S.sel=date.value;S.ym=date.value.slice(0,7);if(S.rerender)S.rerender()}}
    catch(x){toast('저장 실패: '+(x.code||x.message))}}},
    fld('일정 추가',title,true),fld('날짜',date),fld('반복',rep),fld('시작 시간',t1),fld('종료 시간',t2),
    el('label',{class:'full chk'},bday,'🎂 생일 (매년 반복)'),
    el('button',{class:'primary full',type:'submit',text:'추가'}));
  kids.push(f);box.replaceChildren(...kids);
}
function shiftMonth(S,delta){const[y,m]=S.ym.split('-').map(Number),t=y*12+(m-1)+delta;S.ym=`${Math.floor(t/12)}-${pad(t%12+1)}`}
window.CalW={tr,el,KINDS,BK,mdLabel,newState,eventsBetween,tripsOn,gridRange,renderGrid,evRow,renderDet,shiftMonth};
})();
