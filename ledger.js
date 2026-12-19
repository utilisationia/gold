const near=(x)=>Math.abs(x)<1e-8?0:x;
export function derive(state){
 const tasks=new Map(),lots=new Map(),history=state.history.map(h=>({...h}));let cash=0,realized=0,cutGrams=0,initialCutLoss=0,allocated=0,improvement=0;
 for(const e of state.entries){
  if(e.type==='cut'){const net=e.amount-e.fee,loss=e.grams*e.oldUnit-net;tasks.set(e.id,{id:e.id,date:e.date,bank:e.bank,grams:e.grams,net,initialLoss:loss,remaining:loss,received:0,finalGrams:0,active:true});cash+=net;cutGrams+=e.grams;initialCutLoss+=loss;}
  if(e.type==='tbuy'){lots.set(e.id,{id:e.id,date:e.date,bank:e.bank,grams:e.grams,open:e.grams,amount:e.amount,unit:e.unit});cash-=e.amount+e.fee;}
  if(e.type==='tsell'){const lot=lots.get(e.sourceId);if(!lot||e.grams>lot.open+1e-7)throw Error('卖出克数超过对应做T持仓');const cost=lot.amount*e.grams/lot.grams;lot.open=near(lot.open-e.grams);const pnl=e.amount-e.fee-cost;cash+=e.amount-e.fee;realized+=pnl;const active=[...tasks.values()].filter(t=>t.active&&t.remaining>1e-8);const total=active.reduce((s,t)=>s+t.remaining,0);if(total>0){const applied=pnl>0?Math.min(pnl,total):pnl;let left=applied;active.forEach((t,i)=>{const share=i===active.length-1?left:applied*t.remaining/total;t.remaining=near(t.remaining-share);t.received+=share;allocated+=share;left-=share;});}}
  if(e.type==='final'){cash-=e.amount+e.fee;const t=tasks.get(e.taskId);if(t){t.finalGrams+=e.grams;improvement+=(t.net/t.grams-(e.amount+e.fee)/e.grams)*e.grams;}}
  if(e.type==='complete'){const t=tasks.get(e.taskId);if(t&&t.active){const active=[...tasks.values()].filter(x=>x.active);const denom=active.reduce((s,x)=>s+x.net,0);const share=active.length===1?cash:(denom>0?cash*t.net/denom:0);cash=near(cash-share);t.active=false;t.closedCash=share;history.push({id:'H-'+e.id,date:t.date,bank:t.bank,label:t.id+' 换仓完成',loss:Math.max(0,t.remaining),active:false,sourceTaskId:t.id});}}
  if(e.type==='reactivate'){const h=history.find(x=>x.id===e.historyId);if(h&&!h.active){h.active=true;tasks.set(e.id,{id:e.id,date:h.date,bank:h.bank,grams:0,net:0,initialLoss:h.loss,remaining:h.loss,received:0,finalGrams:0,active:true,historyId:h.id});}}
 }
 const activeTasks=[...tasks.values()].filter(t=>t.active),openLots=[...lots.values()].filter(l=>l.open>1e-8),tGrams=openLots.reduce((s,l)=>s+l.open,0),tCost=openLots.reduce((s,l)=>s+l.amount*l.open/l.grams,0),remainingDebt=activeTasks.reduce((s,t)=>s+Math.max(0,t.remaining),0);
 return {activeTasks,history:history.filter(h=>!h.active),openLots,cutGrams,initialCutLoss,realized,allocated,remainingDebt,cash:Math.max(0,near(cash)),idleMoney:Math.min(0,near(cash)),tGrams,tCost,avgUnit:tGrams?tCost/tGrams:0,breakEvenSell:tGrams?tCost/tGrams/.996:0,improvement,historicalLoss:history.filter(h=>!h.active).reduce((s,h)=>s+h.loss,0)};
}
export function addEntry(state,entry){const next=structuredClone(state);if(next.entries.some(e=>e.id===entry.id))throw Error('交易编号已存在');next.entries.push(entry);derive(next);return next;}
export function completeTask(state,taskId){const d=derive(state),t=d.activeTasks.find(x=>x.id===taskId);if(!t)throw Error('找不到割肉任务');return addEntry(state,{id:'C-'+taskId+'-'+Date.now(),type:'complete',taskId,date:new Date().toISOString().slice(0,10)});}
export function reactivateHistory(state,historyId){return addEntry(state,{id:'R-'+historyId+'-'+Date.now(),type:'reactivate',historyId,date:new Date().toISOString().slice(0,10)});}
