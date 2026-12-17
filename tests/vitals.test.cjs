'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {field,assess}=require('../skills/web-quality-audit/scripts/browser.cjs');
const good={lcpMs:2500,inpMs:200,cls:0.1};
const cohort={source:'crux',scope:'url',target:'category',formFactor:'phone',start:'2026-11-01',end:'2026-11-28'};
const reading=(metric,value,extra={})=>({...cohort,metric,value,...extra});

for(const [name,max] of Object.entries(good)){
  test('p75 boundaries and invalid inputs for '+name,()=>{
    for(const [value,status] of [[max-0.001,'pass'],[max,'pass'],[max+0.001,'fail'],
      [null,'no-data'],[-1,'no-data'],[NaN,'no-data'],['0','no-data']]){
      assert.equal(field({...good,[name]:value})[name],status);
    }
  });
}
test('Retain a supplied PSI pass independently of missing INP and sample count',()=>{
  const rows=[reading('lcpMs',2500),reading('cls',0.1)];
  const result=assess(rows,'pass');
  assert.equal(result.providerVerdict,'pass');
  assert.equal(result.status.inpMs,'no-data');
  assert.equal(result.status.combined,'no-data');
  assert.equal(result.samples.lcpMs,'no-data');
  assert.equal(result.coverage,'no-data');
  assert.equal(assess(rows).providerVerdict,'no-data');
  const complete=assess([...rows,reading('inpMs',201,{samples:34})]);
  assert.deepEqual(complete.status,{lcpMs:'pass',inpMs:'fail',cls:'pass',combined:'fail'});
  assert.equal(complete.samples.inpMs,34);
  assert.equal(complete.coverage,'pass');
  assert.equal(assess([reading('cls',0.1,{samples:0})]).status.cls,'no-data');
});
test('Reject mixed sources, scopes, targets, form factors, sampling and periods',()=>{
  for (const mismatch of [{source:'rum'},{source:'lab'},{scope:'origin'},{formFactor:'desktop'},
    {target:'marketing'},{start:'2026-11-02'},{end:'2026-12-01'},{sampling:'sampled'}]){
    assert.throws(()=>assess([reading('lcpMs',2000),reading('inpMs',188,mismatch)]));
  }
  assert.throws(()=>assess([reading('inpMs',265,{source:'lab',formFactor:'desktop'})]));
  assert.throws(()=>assess([reading('cls',0.01,{end:null})]));
  assert.throws(()=>assess([reading('cls',0.02),reading('cls',0.01)]));
  assert.equal(assess([reading('inpMs',188,{scope:'origin'})]).status.inpMs,'pass');
});
test('A gesture uses its longest event, unrelated entries stay separate',()=>{
  const {interactions}=require('../skills/core-web-vitals/scripts/diagnostics.cjs');
  assert.deepEqual(interactions([{interactionId:1,duration:104},{interactionId:1,duration:224},
    {interactionId:0,duration:420},{interactionId:2,duration:192}]),
    [{interactionId:1,duration:224},{interactionId:2,duration:192}]);
  assert.deepEqual(interactions([]),[]);
});
test('Largest CLS window excludes recent input and resets at both boundaries',()=>{
  const {shifts}=require('../skills/core-web-vitals/scripts/diagnostics.cjs');
  const entry=(startTime,value,hadRecentInput=false)=>({startTime,value,hadRecentInput});
  assert.deepEqual(shifts([entry(500,.125),entry(0,.25),entry(1000,1,true),entry(1500,.25)]),
    {start:0,end:500,value:.375,excluded:1});
  const run=[0,900,1800,2700,3600,4500,5000].map(t=>entry(t,.125));
  assert.equal(shifts(run).value,.75);
  assert.equal(shifts([entry(0,1,true)]).value,0);
  assert.equal(shifts([]).value,null);
});
