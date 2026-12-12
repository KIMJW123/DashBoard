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
      if(!b||!b.name||b.active===false)continue;
      if(b.cycle==='y'&&+b.month!==m)continue;
      const date=ymd(y,m,Math.min(Math.max(1,+b.day||1),dim));
      if(date>=from&&date<=to)out.push({date,bill:b});
    }
    m++;if(m>12){m=1;y++}
  }
  return out.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);
}
function money(n,cur){
  n=+n||0;cur=cur||'KRW';
  try{return new Intl.NumberFormat('ko-KR',{style:'currency',currency:cur,maximumFractionDigits:/^(KRW|JPY)$/.test(cur)?0:2}).format(n)}
  catch{return n.toLocaleString()+' '+cur}
}
window.Cal={pad,ymd,todayS,dayNum,addDays,dow,DOW,billDates,money};
})();
