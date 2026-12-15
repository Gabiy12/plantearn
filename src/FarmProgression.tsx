import { action, money, useGame } from "./state";
import { barns, tiers, chestSeeds, bonus } from "../functions/legends.js";
import { progress } from "../functions/game.js";
import { useState } from "react";
import { plantIcon } from "./plantArt";
import { Sparkles } from "lucide-react";

function Chest({rarity}:{rarity:string}) {
  return <span aria-hidden="true" className="treasure" data-tier={rarity}>
    <span className="treasure-lid"/><span className="treasure-box"/><span className="treasure-lock"/>
  </span>;
}

export function FarmProgression() {
  const farm = useGame(s => s.farm);
  const items = useGame(s => s.items);
  const [seed, reveal] = useState("");
  const [pending, setPending] = useState(false);
  async function transact(type:string,id:string) {
    setPending(true);
    try { await action({type,id},reveal); }
    finally { setPending(false); }
  }
  const level = farm.barnLevel ?? 1, capacity = farm.capacity ?? 10;
  const next = barns[level], collection = farm.collection ?? [];
  const now=useGame(s=>s.now), active=farm.plots.filter(p=>p!=null);
  const expected=active.reduce((n,p)=>n+p.reward,0), extra=active.reduce((n,p)=>n+(p.legends?bonus(p.reward,level):0),0);
  const stats=farm.stats??{};
  const collectible = Object.keys(items).filter(id=>id.startsWith("seed-") &&
    (collection.includes(id) || (items[id].available && (!items[id].until || items[id].until! > now))));
  if (seed) {
    const item=items[seed];
    return <section className="discovery" aria-live="polite">
      <div className="treasure-stage">
        <Chest rarity={item.rarity}/>
        <div className="prize">
          <Sparkles size={26}/><img src={plantIcon(seed,item)} alt=""/><Sparkles size={19}/>
        </div>
      </div>
      <div className="prize-caption">
        <h3>{item.name}</h3>
        <p>{item.rarity} · 1 seed added to inventory</p>
      </div>
      <button autoFocus className="primary" onClick={()=>reveal("")}>Continue</button>
    </section>;
  }
  return <>
    <strong>{money(farm.coins)} virtual coins</strong>
    <h3>Mystery chests</h3>
    {Object.entries(tiers).map(([rarity, values]) => {
      const owned = farm.chests?.[rarity] ?? 0, price = Number(values[0]);
      return <div className="chest-row" key={rarity}>
        <Chest rarity={rarity}/>
        <div><strong>{rarity}</strong><small>{money(price)} coins · {owned} owned</small></div>
        <button className="mini" disabled={pending || farm.coins < price || !chestSeeds(items,rarity,now).length} aria-label={"Buy "+rarity+" chest"} onClick={() => transact("buyChest",rarity)}>Buy</button>
        {owned > 0 && <button className="mini" disabled={pending} aria-label={"Open "+rarity+" chest"} onClick={() => transact("openChest",rarity)}>Open</button>}
      </div>;
    })}
    <h3>Collection · {collection.length}/{collectible.length}</h3>
    {Object.keys(tiers).map(rarity => {
      const pool = collectible.filter(id=>items[id].rarity===rarity);
      const found = pool.filter(id=>collection.includes(id)).map(id=>items[id].name);
      return <p key={rarity}>{rarity} · {found.length}/{pool.length} {found.join(", ")}</p>;
    })}
    <h3>Barn level {level} · +{barns[level-1][2]/100}% harvest bonus</h3>
    <p>{farm.plots.length}/20 plots · {farm.dailyWater ?? 10}/{capacity} water</p>
    <p>Emergency water · {farm.emergencyWater??0}</p>
    <button className="setting-row" disabled={farm.coins<200} onClick={()=>action({type:"emergencyWater"})}>Emergency water · 2 PTS</button>
    {Object.entries({Common:5,Uncommon:10,Rare:15,Legendary:25}).map(([id,price])=><button key={id} className="setting-row" disabled={farm.coins<price*100} onClick={()=>action({type:"buyFertilizer",id})}>{id} fertilizer · {price} PTS ({farm.inventory["fert-"+id]??0} owned)</button>)}
    <button className="setting-row" disabled={pending || farm.plots.length>=20 || farm.coins<12000}
      onClick={async () => {
        setPending(true);
        try { await action({type:"expand"}); }
        finally { setPending(false); }
      }}>Add plot · 120 PLANTCOINS</button>
    <button className="setting-row" disabled={capacity>=40 || farm.coins<50000} onClick={() => action({type:"upgradeWater"})}>Add 10 daily water · 500 PTS</button>
    {next ? <><p>Level {level+1} requires {next[0]} plots and {next[1]} daily water. Harvest bonus +{next[2]/100}%.</p>
      <button className="setting-row" disabled={farm.plots.length<next[0] || capacity<next[1]} onClick={() => action({type:"upgradeBarn"})}>Upgrade barn · Free</button></> :
      <><button className="setting-row" onClick={() => action({type:"waterAll"})}>Water all</button><button className="setting-row" onClick={() => action({type:"harvestAll"})}>Harvest all</button></>}
    <details><summary>Farm statistics</summary>
      <p>{active.length} active · {active.filter(p=>progress(p,now)>=1 && p.water>=p.needs).length} ready · {active.filter(p=>p.legends && progress(p,now)<1 && (p.until??0)<=now).length} need water</p>
      <p>Expected harvest {money(expected)} + {money(extra)} barn bonus = {money(expected+extra)} PTS</p>
      <p>Completed V2 harvests · {money(stats.base??0)} base + {money(stats.bonus??0)} bonus · {money((stats.base??0)+(stats.bonus??0)-(stats.harvestCosts??0))} PTS realized gain</p>
      <p>Expenses in PTS · Chests {money(stats.chestExpenses??0)} · Plots {money(stats.plotExpenses??0)} · Water upgrades {money(stats.waterExpenses??0)} · Shop {money(stats.shopExpenses??0)}</p>
    </details>
  </>;
}
