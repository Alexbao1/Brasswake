// Mission numbers still select the ordinary contract tier. These three
// watches have their own hulls at sea, including during a saved pursuit.
const circuit=(x,z,rx,rz,turn)=>Array.from({length:12},(_,j)=>{
 const h=j*turn*Math.PI/6;
 return [x+Math.cos(h)*rx,z+Math.sin(h)*rz];
});
function post(id,x,z,name,role,types,sails,speed,rush,leash,marks){
 const mission=id===7?1:0;
 const crew={x,z,name,mission,types,sailSlots:sails,id,kind:'enemy',key:'e'+id,local:true,role};
 const line=types.length===1?[[0,0]]:[[0,0],[-102,35]];
 return {crew,track:{role,speed,rush,leash,mission,marks,line,ships:types}};
}
// The skiff follows the southern net line even while the cargo is under
// water. Its approach begins at its actual position, never at a spawn point.
export const poacher=post(0,1295,1340,'拆灯快艇','沿网场等人捞起旧船上的东西',['swift'],[0],
 4.15,9.75,176,circuit(1295,1340,228,133,-1));
export const bayGuards=[
 post(6,2300,4600,'盐引·破秤号','守卸盐口。拎着钩的船过来时，先躲开它的船头。',['winch','swift'],[0,1],
 5.45,8.65,26,circuit(2300,4600,577,742,1)),
 post(7,11022,7245,'听钟群·长鸣','那头浮鲸跟着钟走。想绕开它，从断桥的西南边过。',['choir','swift'],[1],
 5.15,8.05,27,circuit(11022,7245,875,694,-1))
];
export function bayReward(id){
 if(id===6)return {reward:1890,steel:5,cores:0};
 if(id===7)return {reward:2850,steel:3,cores:1};
}
