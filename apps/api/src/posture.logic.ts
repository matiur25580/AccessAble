export type AccessibilityPostureInput={passed:number;failed:number;critical:number;high:number;medium:number;low:number};
export function calculateAccessibilityPosture(input:AccessibilityPostureInput){const assessed=input.passed+input.failed;if(assessed===0)return {score:null as number|null,band:"unassessed",assessedChecks:0,passRate:null as number|null,findingPenalty:0};const passRate=Math.round(input.passed/assessed*100);const findingPenalty=Math.min(60,input.critical*18+input.high*10+input.medium*5+input.low*2);const score=Math.max(0,Math.min(100,passRate-findingPenalty));return {score,band:score>=85?"strong":score>=65?"moderate":score>=40?"elevated":"critical",assessedChecks:assessed,passRate,findingPenalty};}

export function calculateAccessibilityPosture(input:{passed:number;failed:number;critical:number;high:number;medium:number;low:number}){
 const assessed=input.passed+input.failed;
 if(assessed===0)return {score:null as number|null,band:"unassessed",assessedChecks:0,passRate:null as number|null,findingPenalty:0};
 const passRate=Math.round(input.passed/assessed*100);
 const findingPenalty=Math.min(60,input.critical*18+input.high*10+input.medium*5+input.low*2);
 const score=Math.max(0,Math.min(100,passRate-findingPenalty));
 return {score,band:score>=85?"strong":score>=65?"moderate":score>=40?"elevated":"critical",assessedChecks:assessed,passRate,findingPenalty};
}
