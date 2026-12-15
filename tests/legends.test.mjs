import assert from "node:assert/strict";
import test from "node:test";
import {act,catalog,newFarm,progress} from "../functions/game.js";
import {tiers,bonus} from "../functions/legends.js";
test("published chest plants join draws and hidden owned seeds remain plantable", () => {
  const id = "seed-basil";
  const items = {...catalog, [id]: {...catalog["seed-carrot"], name: "Basil"}};
  let farm = newFarm();
  farm.coins = 6000;
  const run = (type, data) => {
    farm = act(farm, {type,...data}, items, 1000000, {}, count => count - 1);
  };
  run("buyChest", {id:"Common"});
  run("openChest", {id:"Common"});
  assert.equal(farm.inventory[id], 1);
  items[id].available = false;
  run("buyChest", {id:"Common"});
  run("openChest", {id:"Common"});
  assert.equal(farm.inventory[id], 1);
  run("plant", {id,index:0});
  assert.equal(farm.plots[0].legends,true);
  assert.equal(farm.plots[0].id,id);
});
for (const [rarity,[cost,base,days]] of Object.entries(tiers)) test(rarity+" chest to single harvest",()=>{
  let farm=newFarm(), now=1000000000;
  farm.coins=cost;
  const run=(type,data={})=>farm=act(farm,{type,...data},catalog,now,{},()=>0);
  run("buyChest",{id:rarity}); run("openChest",{id:rarity});
  assert.throws(()=>run("openChest",{id:rarity}));
  run("plant",{id:farm.collection[0],index:0});
  now+=86400000; assert.equal(progress(farm.plots[0],now),0);
  for(let i=0;i<days*2;i++){
    run("water",{index:0}); assert.throws(()=>run("water",{index:0})); now+=86400000;
    assert.equal(progress(farm.plots[0],now),(i+1)/(days*2));
  }
  run("harvest",{index:0}); assert.equal(farm.coins,base+bonus(base,1));
  assert.equal(farm.plots[0],null); assert.throws(()=>run("harvest",{index:0}));
});
test("sequential expansions unlock free barns and preserve daily water spent",()=>{
  let farm=newFarm({starterPlots:4}); farm.coins=342000;
  const run=type=>farm=act(farm,{type},catalog,1000000);
  for(const [target,level] of [[10,2],[15,3],[20,4]]){
    while(farm.plots.length<target) run("expand");
    assert.throws(()=>run("upgradeBarn")); run("upgradeWater"); run("upgradeBarn");
    assert.equal(farm.barnLevel,level);
  }
  assert.equal(farm.coins,0); assert.equal(farm.capacity,40);
  assert.throws(()=>run("expand"));assert.throws(()=>run("upgradeWater"));
  assert.deepEqual([1,2,3,4].map(l=>bonus(38333,l)),[575,1150,2300,3833]);
});
test("batch harvest rounds each plant once and fertilizer preserves hydration",()=>{
  let farm=newFarm(); farm.coins=100000; farm.barnLevel=4;
  let now=1000000000;
  const run=(type,data={})=>farm=act(farm,{type,...data},catalog,now,{},()=>0);
  for(const index of [0,1]){
    run("buyChest",{id:"Legendary"});run("openChest",{id:"Legendary"});
    run("plant",{index,id:farm.collection[0]});
  }
  run("buyFertilizer",{id:"Legendary"});run("fertilize",{index:0});
  assert.equal(progress(farm.plots[0],now),0.1);
  assert.throws(()=>run("fertilize",{index:0}));
  for(let i=0;i<10;i++){run("waterAll");now+=43200000;}
  const balance=farm.coins;
  run("harvestAll"); run("harvestAll");
  assert.equal(farm.coins-balance,84332);
  assert.equal(farm.stats.bonus,7666);
});
