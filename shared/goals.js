/* 목표 트래커 계산 (화면과 알림이 같이 써요). cal.js 다음에 불러오세요.
   goal = { id, title, icon, type, p, ev, since, start, end, days, target, unit, steps, repeat, owner, parent, skips, archived, active }
     type  : check(횟수) | num(수치) | limit(줄이기: 이 이하) | steps(단계 체크리스트) | once(한 번 하고 끝) | group(묶음)
     p     : w(주간) m(월간) y(연간) c(직접 정한 기간: start~end)      ev: 2 이면 격주 (since 부터 2주 단위)
     days  : 주간 횟수 목표에서 "월·수·금"처럼 정한 요일 (0=일 … 6=토)
     parent: 묶음 목표의 id       skips: 건너뛴 기간의 시작일들      archived: 보관함으로 보냄
   log = { goalId, date, amount, stepId?, by, at }
   주는 월요일부터 시작해요. */
(function(){
const {ymd,addDays,dayNum,dow}=Cal;
const PN={w:'주간',m:'월간',y:'연간',c:'기간 지정'};
const PNOW={w:'이번 주',m:'이번 달',y:'올해',c:'기간 지정'};
const UNIT={w:'주',m:'개월',y:'년',c:'번'};
/* 마감 며칠 전에 알림을 줄지 (0 = 마감 당일) */
const REMIND={w:[1,0],m:[3,0],y:[30,7,0],c:[3,0]};
function range(p,date){
  const [y,m]=date.split('-').map(Number);
  if(p==='w'){const s=addDays(date,-((dow(date)+6)%7));return{start:s,end:addDays(s,6)}}
  if(p==='m')return{start:ymd(y,m,1),end:ymd(y,m,new Date(y,m,0).getDate())};
  return{start:ymd(y,1,1),end:ymd(y,12,31)};
}
/* 이 목표의 기간 중 date 가 들어 있는 기간 */
function periodOf(g,date){
  if(g.p==='c')return{start:g.start,end:g.end};
  if(g.p==='w'&&+g.ev===2&&g.since){const k=Math.floor((dayNum(date)-dayNum(g.since))/14),s=addDays(g.since,14*k);return{start:s,end:addDays(s,13)}}
  return range(g.p,date);
}
const daysLeft=(P,today)=>dayNum(P.end)-dayNum(today);
const lenOf=P=>dayNum(P.end)-dayNum(P.start)+1;
const isOff=g=>!g||!g.title||g.archived||g.active===false;
/* date 가 속한 기간에 이 목표가 살아 있나 */
function activeOn(g,date){
  if(isOff(g))return false;
  if(g.p==='c')return !!g.start&&date>=g.start&&date<=g.end;
  const P=periodOf(g,date);
  if(P.start<(g.since||'0000'))return false;
  return g.repeat?true:P.start===g.since;
}
function logsIn(g,P,logs){return(logs||[]).filter(l=>l.goalId===g.id&&l.date>=P.start&&l.date<=P.end)}
function progress(g,P,logs){
  const L=logsIn(g,P,logs),skipped=(g.skips||[]).includes(P.start);
  if(g.type==='steps'){
    const ids=new Set((g.steps||[]).map(s=>s.id)),got=new Set(L.map(l=>l.stepId).filter(id=>ids.has(id))),n=ids.size,val=got.size;
    return{val,target:Math.max(n,1),frac:n?Math.min(1,val/n):0,done:n>0&&val>=n,skipped};
  }
  const target=g.type==='once'?1:(g.type==='limit'?Math.max(+g.target||0,0):Math.max(+g.target||1,1e-4));
  const val=L.reduce((s,l)=>s+(+l.amount||1),0);
  if(g.type==='limit')return{val,target,frac:target>0?Math.min(1,val/target):(val>0?1:0),done:val<=target+1e-9,over:val>target+1e-9,skipped};
  return{val,target,frac:Math.min(1,val/target),done:val>=target-1e-9,skipped};
}
/* 반복 목표의 연속 달성 기간 수. 건너뛴 기간은 끊지도 세지도 않아요. */
function streak(g,today,logs){
  if(!g.repeat||g.p==='c'||g.type==='group')return 0;
  let P=periodOf(g,today),n=0;
  const cur=progress(g,P,logs);
  if(!cur.skipped&&cur.done&&g.type!=='limit')n++;
  for(let i=0;i<520;i++){
    P=periodOf(g,addDays(P.start,-1));
    if(P.start<(g.since||'0000'))break;
    const pr=progress(g,P,logs);
    if(pr.skipped)continue;
    if(!pr.done)break;
    n++;
  }
  return n;
}
/* 묶음 목표: 하위 목표들의 date 시점 진행 평균 */
function groupProgress(group,goals,logs,date){
  const kids=(goals||[]).filter(k=>k&&k.parent===group.id&&k.type!=='group'&&activeOn(k,date)).map(k=>({g:k,P:periodOf(k,date),pr:progress(k,periodOf(k,date),logs)}));
  const cnt=kids.filter(x=>x.g.type!=='limit'&&!x.pr.skipped);
  const done=cnt.filter(x=>x.pr.done).length;
  return{kids,total:cnt.length,done,frac:cnt.length?cnt.reduce((s,x)=>s+x.pr.frac,0)/cnt.length:0};
}
/* 한 탭(주/월/연/기간지정)에 보여줄 목표들과 링 계산. ref = 보고 있는 기간에 속한 날짜 */
function summary(goals,logs,p,ref,today){
  const P=p==='c'?null:range(p,ref),items=[];
  for(const g of goals||[]){
    if(isOff(g)||g.p!==p)continue;
    if(p==='c'){if(g.end<today)continue}
    else if(!activeOn(g,ref))continue;
    const per=p==='c'?periodOf(g,today):periodOf(g,ref);
    items.push({g,P:per,pr:g.type==='group'?null:progress(g,per,logs)});
  }
  items.sort((a,b)=>(a.g.type==='group'?0:1)-(b.g.type==='group'?0:1));
  const cnt=items.filter(i=>i.g.type!=='group'&&i.g.type!=='limit'&&!i.pr.skipped&&(p!=='c'||i.P.start<=today));
  return{P,items,total:cnt.length,done:cnt.filter(i=>i.pr.done).length,pct:cnt.length?cnt.reduce((s,i)=>s+i.pr.frac,0)/cnt.length:0,left:P?daysLeft(P,today):0};
}
/* 마감이 가까운데 아직 못 끝낸 목표들 (알림용). 줄이기·묶음은 제외 */
function remaining(goals,logs,today){
  const by={};
  for(const g of goals||[]){
    if(isOff(g)||g.type==='group'||g.type==='limit'||!activeOn(g,today))continue;
    const P=periodOf(g,today),pr=progress(g,P,logs),left=daysLeft(P,today);
    if(pr.skipped||pr.done||!(REMIND[g.p]||[]).includes(left))continue;
    const k=g.p+'|'+left;(by[k]=by[k]||{p:g.p,left,rest:[]}).rest.push({g,pr});
  }
  return Object.values(by).sort((a,b)=>a.left-b.left);
}
/* 보관함용: 지금까지 달성한 기간 수 */
function history(g,today,logs){
  if(g.type==='group')return{done:0,total:0};
  if(g.p==='c'){const pr=progress(g,periodOf(g,today),logs);return{done:pr.done?1:0,total:1}}
  if(!g.repeat){const pr=progress(g,periodOf(g,g.since),logs);return{done:pr.done?1:0,total:1}}
  let P=periodOf(g,today),done=0,total=0;
  for(let i=0;i<520&&P.start>=(g.since||'0000');i++){
    const pr=progress(g,P,logs);
    if(!pr.skipped&&(P.end<today||pr.done)){total++;if(pr.done)done++}
    P=periodOf(g,addDays(P.start,-1));
  }
  return{done,total};
}
const unitOf=g=>g.type==='steps'?'개':g.type==='once'?'':(g.type==='check'?'번':(g.unit||(g.type==='limit'?'번':'')));
const fmt=n=>Number.isInteger(n)?String(n):String(Math.round(n*100)/100);
window.Goals={PN,PNOW,UNIT,REMIND,range,periodOf,lenOf,daysLeft,isOff,activeOn,logsIn,progress,streak,groupProgress,summary,remaining,history,unitOf,fmt};
})();
