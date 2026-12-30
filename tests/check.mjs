import {createStore} from '../lib/store.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const store=createStore(()=>{},()=>{},()=>{})
for(const id of ["home","hall","frame","gallery","living","atelier","studio","my","shop"]){
 const markup=store.view(id)
 assert.ok(markup.length>100 && !markup.includes('undefined'),id)
 for(const [asset] of markup.matchAll(/\/assets\/[\w.-]+/g))assert.ok(fs.existsSync('public'+asset),asset)
 console.log(id,markup.length)
}
const urls=[]
const test=createStore(url=>urls.push(url),()=>{},()=>{})
const click=dataset=>test.click({target:{closest:()=>({dataset})}})
click({page:'shop'})
click({page:'home'})
assert.deepEqual(urls,['/shop','/'])
const full=test.view('shop')
test.input({target:{id:'search',value:'unmatched-test-90286'}})
assert.ok(test.view('shop').length<full.length)
test.input({target:{id:'search',value:''}})
click({shopcat:'艺术'})
assert.ok(test.view('shop').length<full.length)
const frame=test.view('frame')
click({config:'finish',value:'oak'})
assert.notEqual(frame,test.view('frame'))
console.log('Navigation, search, filter and frame controls passed')

for (const scene of ['living','studio','bedroom','dining']) {
  await click({scene})
  assert.equal(urls.at(-1),'/frame')
  const view=test.view('frame')
  assert.ok(view.includes('data-value="'+scene+'" aria-pressed="true"'))
  assert.ok(view.includes('data-config="finish" data-value="oak"'))
  assert.ok(view.includes('合计 ¥587 起'))
}
