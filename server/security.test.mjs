import test from 'node:test';import assert from 'node:assert/strict';
import {hashPassword,verifyPassword,handleOK,passOK,rateLimiter,digest,token} from './security.mjs';
import {orderInput} from './catalog.mjs';
test('salted passwords and sessions',async()=>{const a=await hashPassword('a-real-password'),b=await hashPassword('a-real-password');assert.notEqual(a,b);assert.equal(await verifyPassword('a-real-password',a),true);assert.equal(await verifyPassword('incorrect',a),false);assert.equal(digest(token()).length,64)});
test('validation',()=>{assert(!handleOK('<script>'));assert(!passOK('short'));assert(!orderInput({productId:'veg',destination:'moh'}));assert.equal(orderInput({productId:'veg',destination:'golghar',price:-99}).price,125);assert(!orderInput({productId:'bad',destination:'golghar'}))});
test('limit',()=>{const l=rateLimiter(2,1000);assert(l('x'));assert(l('x'));assert(!l('x'));assert(l('y'))});
