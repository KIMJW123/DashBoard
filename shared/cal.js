/* 대시보드 공용 날짜·정기결제 계산 (가계부 앱의 billsFor 와 같은 규칙) */
(function(){
const pad=n=>String(n).padStart(2,'0');
const ymd=(y,m,d)=>`${y}-${pad(m)}-${pad(d)}`;
const todayS=()=>{const d=new Date();return ymd(d.getFullYear(),d.getMonth()+1,d.getDate())};
const dayNum=s=>{const[y,m,d]=s.split('-').map(Number);return Math.round(Date.UTC(y,m-1,d)/864e5)};
const addDays=(s,n)=>{const[y,m,d]=s.split('-').map(Number),t=new Date(Date.UTC(y,m-1,d+n));return ymd(t.getUTCFullYear(),t.getUTCMonth()+1,t.getUTCDate())};
const DOW='일월화수목금토';
const dow=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(Date.UTC(y,m-1,d)).getUTCDay()};
function billDates(bills,from,to){
  const out=[],[fy,fm]=from.split('-').map(Number),[ty,tm]=to.split('-').map(Number);
  let y=fy,m=fm;
  while(y<ty||(y===ty&&m<=tm)){
    const dim=new Date(y,m,0).getDate();
    for(const b of bills||[]){
      if(!b||!b.name||b.active===false||b.cycle==='w')continue;
      if(b.cycle==='y'&&+b.month!==m)continue;
      const date=ymd(y,m,Math.min(Math.max(1,+b.day||1),dim));
      if(date>=from&&date<=to)out.push({date,bill:b});
    }
    m++;if(m>12){m=1;y++}
  }
  for(const b of bills||[]){ // 매주: 정한 요일마다
    if(!b||!b.name||b.active===false||b.cycle!=='w')continue;
    for(let d=from;d<=to;d=addDays(d,1))if(dow(d)===(+b.wd||0))out.push({date:d,bill:b});
  }
  return out.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);
}
/* 내 일정(반복 포함) 전개: repeat '' | 'w'(매주) | 'm'(매월) | 'y'(매년). 시작일 이후부터 반복돼요. */
function ownDates(list,from,to){
  const out=[];
  for(const e of list||[]){
    if(!e||!e.date||!e.title)continue;
    const r=e.repeat||'';
    if(!r){if(e.date>=from&&e.date<=to)out.push({date:e.date,event:e});continue}
    const [,em,ed]=e.date.split('-').map(Number),ewd=dow(e.date);
    for(let d=from<e.date?e.date:from;d<=to;d=addDays(d,1)){
      const [y,dm,dd]=d.split('-').map(Number),dim=new Date(y,dm,0).getDate();
      const ok=r==='w'?dow(d)===ewd:r==='m'?dd===Math.min(ed,dim):r==='y'?(dm===em&&dd===Math.min(ed,dim)):false;
      if(ok)out.push({date:d,event:e});
    }
  }
  return out;
}
const tr=(a,b)=>a?(b?a+'–'+b:a):'';
function money(n,cur){
  n=+n||0;cur=cur||'KRW';
  try{return new Intl.NumberFormat('ko-KR',{style:'currency',currency:cur,maximumFractionDigits:/^(KRW|JPY)$/.test(cur)?0:2}).format(n)}
  catch{return n.toLocaleString()+' '+cur}
}
window.Cal={pad,ymd,todayS,dayNum,addDays,dow,DOW,billDates,ownDates,tr,money};
})();
