export const tiers = {
  Common: [3000, 3800, 2, ["Carrot","Tomato","Cabbage","Corn","Potato"]],
  Uncommon: [6000, 8700, 3, ["Strawberry","Watermelon","Pineapple","Pumpkin","Blueberry"]],
  Rare: [10000, 17143, 4, ["Golden Sunflower","Crystal Berry","Moonlight Rose","Emerald Grapes","Ruby Dragon Fruit"]],
  Legendary: [20000, 38333, 5, ["Golden Money Tree","Phoenix Flower","Celestial Lotus","Eternal Crystal Tree","Dragon Blossom"]],
};
export const barns = [[4,10,150],[10,20,300],[15,30,600],[20,40,1000]];
export const seedId = name => "seed-" + name.toLowerCase().replaceAll(" ","-");
export const varieties = Object.fromEntries(Object.entries(tiers).flatMap(([rarity,[price,reward,days,names]]) =>
  names.map((name,index) => [seedId(name), {name, rarity, price, reward, artStyle:({Common:["carrots","berries","clover","sunflower","starter"],Uncommon:["berries","clover","sunflower","carrots","crystal"],Rare:["sunflower","crystal","mint","berries","carrots"],Legendary:["starter","sunflower","mint","crystal","berries"]})[rarity][index], duration: days*86400, water: days*2, kind:"plant", available:true, color:"#8db94b"}])));
export const bonus = (base, level) => Number((BigInt(base)*BigInt(barns[level-1][2])+5000n)/10000n);
export const grown = (p, now) => p.accumulated + Math.max(0, Math.min(now,p.until)-p.wateredAt);
export const day = now => new Date(now+8*3600000).toISOString().slice(0,10);
export function prepare(f,now) {
  f.barnLevel ??= 1;
  f.capacity ??= 10;
  if (f.waterDay !== day(now)) { f.dailyWater=f.capacity; f.waterDay=day(now); }
  f.collection ??= [];
  f.chests ??= {};
  f.stats ??= {base:0,bonus:0,harvestCosts:0,chestExpenses:0,plotExpenses:0,waterExpenses:0,shopExpenses:0};
}
export function chestSeeds(items, rarity, now) {
  return Object.keys(items).filter(id => {
    const item = items[id];
    return id.startsWith("seed-") && item.kind === "plant" && item.rarity === rarity &&
      item.available && (!item.until || item.until > now);
  });
}
export function legendsAction(f,a,now,draw,record,position,items) {
  const require = (v,msg) => { if (!v) throw Error(msg); };
  const spend = (n,label) => {require(f.coins>=n,"Insufficient gameplay points.");record(-n,label);};
  const p=f.plots[a.index], tier=Object.hasOwn(tiers,a.id) && tiers[a.id];
  switch(a.type) {
    case "emergencyWater":
      spend(200,"Emergency water"); f.emergencyWater=(f.emergencyWater??0)+1; break;
    case "buyFertilizer":
      require(tier,"Unknown fertilizer.");
      spend(({Common:500,Uncommon:1000,Rare:1500,Legendary:2500})[a.id],a.id+" fertilizer");
      f.inventory["fert-"+a.id]=(f.inventory["fert-"+a.id]??0)+1; break;
    case "fertilize": {
      require(Number.isInteger(a.index) && p?.legends && !p.fertilized,"Select an unfertilized plant.");
      const key="fert-"+p.rarity, remaining=p.duration*1000-grown(p,now);
      require(f.inventory[key]>0 && remaining>0,"Matching fertilizer and a growing plant required.");
      p.accumulated+=Math.floor(remaining/10); p.fertilized=true; f.inventory[key]--; break;
    }
    case "buyChest":
      require(chestSeeds(items,a.id,now).length,"This chest is temporarily unavailable.");
      require(tier,"Unknown chest."); spend(tier[0],a.id+" chest"); f.chests[a.id]=(f.chests[a.id]??0)+1; break;
    case "openChest": {
      require(tier && f.chests[a.id]>0,"No unopened chest.");
      const choices=chestSeeds(items,a.id,now);
      require(choices.length,"This chest is temporarily unavailable. Your chest is saved.");
      const id=choices[draw(choices.length)];
      f.chests[a.id]--; f.inventory[id]=(f.inventory[id]??0)+1;
      if (!f.collection.includes(id)) f.collection.push(id);
      break;
    }
    case "expand":
      require(f.plots.length+(f.reservedPlots??0)<20,"Maximum plots reached.");
      spend(12000,"Farm plot"); f.layout.push(position(f.plots.length)); f.plots.push(null); break;
    case "upgradeWater":
      require(f.capacity<40,"Maximum water capacity reached."); spend(50000,"Water capacity upgrade"); f.capacity+=10; f.dailyWater+=10; break;
    case "upgradeBarn": {
      const next=barns[f.barnLevel];
      require(next && f.plots.length>=next[0] && f.capacity>=next[1],"More plots or water capacity required.");
      f.barnLevel++; break;
    }
    case "waterAll":
    case "harvestAll":
      require(f.barnLevel===4,"Requires Legendary Barn.");
      for (const [index,crop] of f.plots.entries()) {
        if (!crop?.legends) continue;
        const mature=grown(crop,now)>=crop.duration*1000;
        if (a.type==="waterAll" ? !mature && crop.until<=now && (f.dailyWater>0 || f.emergencyWater>0) : mature)
          legendsAction(f,{type:a.type==="waterAll"?"water":"harvest",index},now,draw,record,position,items);
      }
      break;
    case "water":
      if (!p?.legends) return false;
      require((f.dailyWater>0 || f.emergencyWater>0) && now>=p.until && grown(p,now)<p.duration*1000,"Plant cannot be watered now.");
      if(f.dailyWater>0) f.dailyWater--; else f.emergencyWater--;
      p.accumulated=grown(p,now); p.wateredAt=now; p.until=now+43200000; p.water++; f.counts.water++; break;
    case "harvest":
      if (!p?.legends) return false;
      require(grown(p,now)>=p.duration*1000,"Plant is still growing.");
      f.stats.base+=p.reward; f.stats.bonus+=bonus(p.reward,f.barnLevel); f.stats.harvestCosts+=p.cost;
      record(p.reward,"Harvest"); record(bonus(p.reward,f.barnLevel),"Barn harvest bonus");
      f.counts.harvest++; f.plots[a.index]=null; break;
    default: return false;
  }
  return true;
}
