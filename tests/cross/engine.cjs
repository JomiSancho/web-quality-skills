'use strict';
// A test-only adapter for 2.2.0's Chromium launcher. Leave the distributed skill files intact.
// NODE_OPTIONS also applies to the child CLI exercised by journeys.test.cjs.
const pw = require('@playwright/test');
const engine = process.env.WQS_TEST_ENGINE;
if (!['firefox','webkit'].includes(engine)) throw Error('Expected firefox or webkit');
const factory = pw[engine];
pw.chromium.launch = async ({channel, ...options}={}) => {
  const instance = await factory.launch(options);
  if (instance.browserType().name() !== engine) throw Error('Unexpected browser engine');
  console.error('Engine used',engine,instance.version());
  return instance;
};
