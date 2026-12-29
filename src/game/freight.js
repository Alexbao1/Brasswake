// The old field counts every arrival and may already have unlocked a
// character or a fitting. Freeze earned progress on the first new landing.
export const freightTrips=c=>c.freightTrips??c.autoTrips;
export function freightBonus(base,n,gross){
 if(!(base>0&&n>0&&gross>0))return 0;
 return Math.min(Math.floor(base*Math.min(n,20)/20),Math.floor(gross*15/100));
}
export function freightPosting(run,n,gross){
 const {mode,cost,travel,book=0}=run;
 const store=mode==='supply'||mode==='transfer';
 // Old in-flight manifests have only the former flat allowance. They keep
 // their departure terms as a ceiling, subject to the new delivery rules.
 const bonus=store?0:freightBonus(run.allowance??run.bonus,n,gross);
 const netCash=gross+bonus-cost-travel;
 const loss=run.n-n;
 const bookLoss=run.n?Math.round((book+cost)*loss/run.n):0;
 const inventory=store&&n?cost+book-bookLoss+travel:0;
 return {bonus,netCash,inventory,bookLoss,profit:netCash-book+inventory};
}
