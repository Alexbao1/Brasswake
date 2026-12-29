// Each planner returns an explanation OR an action. Building the action may
// inspect the current solution, but may not allocate entities or roll dice.
export const self=(name,hint,plan)=>({info:Object.freeze({name,hint,aim:'self'}),plan});
export const enemy=(name,hint,range,plan,near=0)=>({info:Object.freeze({name,hint,aim:'enemy',range,near}),plan});
