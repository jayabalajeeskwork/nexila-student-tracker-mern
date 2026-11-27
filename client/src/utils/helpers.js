export const money=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(Number(n)||0);
export const today=()=>new Date().toISOString().slice(0,10);
export const id=x=>x?._id||x||'';
export const wa=(phone,message)=>{let n=String(phone||'').replace(/\D/g,'');if(n.length===10)n='91'+n;return`https://wa.me/${n}?text=${encodeURIComponent(message)}`};
