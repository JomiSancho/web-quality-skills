'use strict';

// Feed one navigation at a time. These summaries help investigate a trace.
function interactions(events) {
  const groups = new Map();
  for (const {interactionId:id,duration} of events) {
    if (!Number.isSafeInteger(id) || id<=0 || !Number.isFinite(duration) || duration<0) continue;
    groups.set(id,Math.max(duration,groups.get(id) ?? 0));
  }
  return [...groups].map(([interactionId,duration])=>({interactionId,duration}))
    .sort((a,b)=>b.duration-a.duration);
}

function shifts(events) {
  let current, largest, excluded=0;
  const valid = events.filter(e=>Number.isFinite(e.startTime) && e.startTime>=0 &&
    Number.isFinite(e.value) && e.value>=0 && typeof e.hadRecentInput==='boolean');
  for (const {startTime:t,value,hadRecentInput} of valid.sort((a,b)=>a.startTime-b.startTime)) {
    if (hadRecentInput) { excluded++; continue; }
    if (!current || t-current.end>=1000 || t-current.start>=5000) {
      current = {start:t,end:t,value:0};
    }
    current.end=t;
    current.value+=value;
    if (!largest || current.value>largest.value) largest={...current};
  }
  return {...(largest || {start:null,end:null,value:excluded?0:null}),excluded};
}

module.exports={interactions,shifts};
