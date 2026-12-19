const KEY='gold-t-workbench-v1';
export function seedState(){return {version:1,entries:[
 {id:'G1',type:'cut',date:'2026-12-11',bank:'未指定',grams:12.2246,unit:789.40,oldUnit:818.02,amount:12.2246*789.40,fee:38.59},
 {id:'G2',type:'cut',date:'2026-12-11',bank:'未指定',grams:12.1957,unit:789.40,oldUnit:819.96,amount:12.1957*789.40,fee:38.53},
 {id:'G3',type:'cut',date:'2026-12-11',bank:'未指定',grams:12.1957,unit:789.40,oldUnit:816.01,amount:12.1957*789.40,fee:38.69},
 {id:'I1',type:'tbuy',date:'2026-12-16',bank:'未指定',grams:12.7319,unit:785.43,amount:10000,fee:0},
 {id:'O1',type:'tsell',date:'2026-12-17',bank:'未指定',sourceId:'I1',grams:12.7319,unit:794.43,amount:12.7319*794.43,fee:40.46},
 {id:'I2',type:'tbuy',date:'2026-12-18',bank:'未指定',grams:19.0920,unit:785.67,amount:15000,fee:0}
 ],history:[{id:'H-2026-09',date:'2026-09',bank:'浙商银行',label:'误清仓历史亏损',loss:4276.79,active:false}],seq:3};}
export function validateState(s){if(!s||s.version!==1||!Array.isArray(s.entries)||!Array.isArray(s.history))throw Error('备份格式不正确');const ids=new Set();for(const e of s.entries){if(!e.id||ids.has(e.id))throw Error('交易编号重复或缺失');ids.add(e.id);if(!['cut','tbuy','tsell','final','complete','reactivate'].includes(e.type))throw Error('未知交易类型');if(['cut','tbuy','tsell','final'].includes(e.type)&&(!Number.isFinite(e.grams)||e.grams<=0||!Number.isFinite(e.amount)||e.amount<0||!Number.isFinite(e.fee)||e.fee<0))throw Error('交易金额或克数无效');}return s;}
export function loadState(){try{const raw=localStorage.getItem(KEY);return raw?validateState(JSON.parse(raw)):seedState()}catch{return seedState()}}
export function saveState(s){validateState(s);localStorage.setItem(KEY,JSON.stringify(s))}
export function exportState(s){return JSON.stringify(validateState(s),null,2)}
export function importState(json){return validateState(JSON.parse(json))}
