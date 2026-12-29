// A2 is the anchorage on the planning chart. The barge is tied to the
// north-east side of that water. Keep the chart mark clear for the flagship.
export const mealSite=Object.freeze({
 id:0,kind:'barge',key:'b0',name:'缺口饭驳',x:18835,z:-21684,h:1,r:19
});
export const mealReach=190;
export const mealTime=7;
export const mealNews=['active','quiet','unknown'];

// Only a crew that actually collected supplies on this leg pays less.
// No cash, cargo, automated-ship bonus or stockpiling between ports.
export function mealAllowance(c,from,ids,wages,days,automatic){
 const n=c.cruise;
 if(automatic||!n?.underway||!n.mess?.packed||from!==n.home||from!==c.at||
    ids.length!==c.fleet.length||ids.some((id,i)=>id!==c.fleet[i]))return 0;
 return Math.floor(wages/(days*2));
}
