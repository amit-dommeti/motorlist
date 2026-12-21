import {test} from 'node:test'
import assert from 'node:assert/strict'
import {opportunities,lotAge,opportunityRisk} from '../src/opportunities.js'
import {sample} from '../src/fixtures.js'
import {prepare,search} from '../src/search.js'
test('evidence, age and CPO remain separate signals',()=>{
 const {cars,updated}=sample()
 const list=prepare(cars,updated)
 const loaner=search(list,{opportunities:['loaner']})
 assert.equal(loaner.length,1)
 assert.equal(loaner[0].vin,'DEMO-014')
 assert.ok(loaner[0].opportunities.some(x=>x.id==='cpo'))
 assert.ok(loaner[0].opportunities.some(x=>x.id==='aged'))
 assert.equal(list[0].median,44000)
 assert.equal(search(list,{opportunities:['loaner'],audio:['JBL']}).length,0)
})
test('no inference from low mileage, first seen, generic words or invalid evidence',()=>{
 assert.equal(lotAge({firstSeen:'2025-01-01'},'2026-06-18'),null)
 assert.deepEqual(opportunities({miles:8,description:'loaner demo',certification:'Independent',condition:'CPO',opportunityEvidence:[{id:'demo',detail:''}]},'2026-06-18'),[])
 assert.equal(lotAge({stockedAt:'2027-01-01'},'2026-06-18'),null)
})
test('a documented buyback is a history warning not a bargain',()=>{
 const {cars,updated}=sample()
 cars[0].opportunityEvidence=[{id:'buyback',detail:'Manufacturer disclosure'}]
 assert.equal(opportunityRisk(cars[0]),'Manufacturer buyback')
 assert.equal(prepare(cars,updated)[0].rate,6)
})
