'use strict';

const limits = {lcpMs:2500,inpMs:200,cls:0.1};
function field(p75 = {}) {
  const result = {};
  for (const [key, good] of Object.entries(limits)) {
    const n = p75[key];
    result[key] = !Number.isFinite(n) || n < 0 ? 'no-data' : n <= good ? 'pass' : 'fail';
  }
  const values = Object.values(result);
  result.combined = values.includes('fail') ? 'fail' : values.includes('no-data') ? 'no-data' : 'pass';
  return result;
}

function cohort({source,scope,target,formFactor,start,end,sampling='default'}) {
  const label = s=>typeof s==='string' && /^[a-z][a-z0-9-]{0,40}$/.test(s);
  const day = s=>typeof s==='string' && /^\d{4}-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10)===s;
  if (!['crux','rum'].includes(source) || !['url','origin','route'].includes(scope) ||
      !['phone','tablet','desktop','all'].includes(formFactor) || !label(target) || !label(sampling) ||
      !day(start) || !day(end) || start>end) throw Error('Expected a dated field cohort');
  return {source,scope,target,formFactor,start,end,sampling};
}

// The provider verdict belongs to this cohort. Never infer it from incomplete values.
function assess(rows,providerVerdict='no-data') {
  if (!rows.length || !['pass','fail','no-data'].includes(providerVerdict)) throw Error('Invalid field input');
  const group = cohort(rows[0]);
  const values = {};
  const samples = {lcpMs:'no-data',inpMs:'no-data',cls:'no-data'};
  for (const row of rows) {
    const {metric,value,samples:count} = row;
    if (JSON.stringify(group)!==JSON.stringify(cohort(row)) ||
        !Object.hasOwn(limits,metric) || Object.hasOwn(values,metric)) throw Error('Mixed cohort or duplicate metric');
    const known = Number.isSafeInteger(count) && count>0;
    samples[metric] = known ? count : 'no-data';
    values[metric] = known || count==null ? value : null;
  }
  const status = field(values);
  const coverage = Object.keys(limits).some(k=>status[k]==='no-data')?'no-data':'pass';
  return {cohort:group,providerVerdict,status,samples,coverage};
}

module.exports={field,assess};
