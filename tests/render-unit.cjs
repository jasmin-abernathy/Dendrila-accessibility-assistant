'use strict';
const assert=require('node:assert/strict');
const api=require('../assets/render-audit.js');
assert.deepEqual(api.parseColor('rgba(255, 0, 0, 0.5)'),[255,0,0,0.5]);
assert.deepEqual(api.parseColor('rgb(0, 0, 0)'),[0,0,0,1]);
assert.equal(api.parseColor('color(display-p3 1 0 0)'),null);
assert.deepEqual(api.composite([0,0,0,0.5],[255,255,255,1]),[127.5,127.5,127.5,1]);
assert.equal(api.ratio([0,0,0,1],[255,255,255,1]),21);
assert.ok(api.ratio([170,170,170,1],[255,255,255,1])<4.5);
for(const [key,r] of Object.entries(api.RULES)){assert.ok(r[0]&&r[2],key);}
console.log('Contraste et références : tests OK');
