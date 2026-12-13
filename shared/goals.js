/* 목표 트래커 계산 (화면과 알림이 같이 써요). cal.js 다음에 불러오세요.
   목표 goal = { id, title, p:'w'|'m'|'y', type:'check'|'num', target, unit, repeat, since, owner:'both'|'0'|'1', active }
   기록 log  = { goalId, date, amount, by, at }   (체크형은 하루 1번씩, 수치형은 입력한 양)
   주는 월요일부터 시작해요. */
(function(){
const {ymd,addDays,dayNum,dow}=Cal;
const PN={w:'주간',m:'월간',y:'연간'};
const PNOW={w:'이번 주',m:'이번 달',y:'올해'};
const UNIT={w:'주',m:'개월',y:'년'};
/* 마감 며칠 전에 알림을 줄지 (0 = 마감 당일) */
const REMIND={w:[1,0],m:[3,0],y:[30,7,0]};
function range(p,date){
  const [y,m]=date.split('-').map(Number);
  if(p==='w'){const s=addDays(date,-((dow(date)+6)%7));return{start:s,end:addDays(s,6)}}
  if(p==='m')return{start:ymd(y,m,1),end:ymd(y,m,new Date(y,m,0).getDate())};
  return{start:ymd(y,1,1),end:ymd(y,12,31)};
}
const prev=(p,start)=>range(p,addDays(start,-1));
const daysLeft=(P,today)=>dayNum(P.end)-dayNum(today);
function isActive(g,P){
  if(!g||!g.title||g.active===false)return false;
  return g.repeat?P.start>=(g.since||'0000'):P.start===g.since;
}
function logsIn(g,P,logs){return(logs||[]).filter(l=>l.goalId===g.id&&l.date>=P.start&&l.date<=P.end)}
function progress(g,P,logs){
  const target=Math.max(+g.target||1,0.0001),val=logsIn(g,P,logs).reduce((s,l)=>s+(+l.amount||1),0);
  return{val,target,frac:Math.min(1,val/target),done:val>=target-1e-9};
}
/* 반복 목표의 연속 달성 기간 수 (지금 기간이 아직 진행 중이면 끊기지 않아요) */
function streak(g,today,logs){
  if(!g.repeat)return 0;
  let P=range(g.p,today),n=progress(g,P,logs).done?1:0;
  P=prev(g.p,P.start);
  for(let i=0;i<520&&P.start>=(g.since||'0000');i++){
    if(!progress(g,P,logs).done)break;
    n++;P=prev(g.p,P.start);
  }
  return n;
}
function summary(goals,logs,p,today){
  const P=range(p,today),list=(goals||[]).filter(g=>g.p===p&&isActive(g,P)),prog=list.map(g=>progress(g,P,logs));
  const done=prog.filter(x=>x.done).length;
  return{P,list,prog,done,total:list.length,pct:list.length?prog.reduce((s,x)=>s+x.frac,0)/list.length:0,left:daysLeft(P,today)};
}
/* 마감이 가까운데 아직 못 끝낸 목표들 (알림용) */
function remaining(goals,logs,today){
  const out=[];
  for(const p of['w','m','y']){
    const s=summary(goals,logs,p,today);
    if(!REMIND[p].includes(s.left))continue;
    const rest=s.list.map((g,i)=>({g,pr:s.prog[i]})).filter(x=>!x.pr.done);
    if(rest.length)out.push({p,left:s.left,rest});
  }
  return out;
}
const fmt=n=>Number.isInteger(n)?String(n):String(Math.round(n*100)/100);
window.Goals={PN,PNOW,UNIT,REMIND,range,prev,daysLeft,isActive,logsIn,progress,streak,summary,remaining,fmt};
})();
