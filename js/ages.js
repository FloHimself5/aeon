// Aeon ages: inventions, forces, late-age crises and the look of each age. Pure functions on plain JSON, no DOM.
// Works without menus: call learn() (and spread(), step()) once per 30 years of a people's life, and it finds things by itself, from what it
// does, owns and suffers. study(), options() and view.drill are only needed where somebody chooses.
// State per nation: {v, turn, temper, known:[key], when:{key:turn}, points:{key:n}, habit:{branch:0..1}, study, heard:[key],
// tech, off:{key:turn}, risk:{}, open:[sceneId], rest}
(function (root) {
  const A = (root.AEON = root.AEON || {});
  const Ages = (A.Ages = {});
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), copy = (o) => JSON.parse(JSON.stringify(o)), num = (x, d) => (typeof x === "number" && isFinite(x) ? x : d);
  const words = (s) => (s ? s.split(" ") : []);

  /* 1. INVENTIONS ------------------------------------------------------------------------------------------------
   * gives and takes are signed changes to the same modifiers (Ages.MODS); takes is the price that goes on being paid.
   * needs: all of these; any: at least one of these; wants: things in the land, each entry may offer choices "a|b".
   * On the spine a missing want only makes the work dearer, so nobody is ever stuck. Elsewhere it closes the door. */
  Ages.MODS = {
    harvest: "food grown", store: "food kept through bad years", craft: "goods made", trade: "gold from trade", army: "quality of the army", siege: "taking walls", wall: "holding walls", sea: "strength and reach at sea",
    move: "speed on land", supply: "how far an army is fed", learning: "speed of learning", unity: "holding together", health: "resistance to sickness", faith: "strength of belief", crowd: "how large cities can grow",
    pay: "what army and court cost", unrest: "anger, points per turn", forest: "forest felled per turn", smoke: "warming of the climate per turn"
  };
  const BAD = { pay: 1, unrest: 1, forest: 1, smoke: 1 }; // more of these is worse
  Ages.BAD = Object.keys(BAD);
  Ages.BRANCHES = { sea: "boats", horse: "herds and horses", stone: "stone and mines", soil: "fields", metal: "forge and engine", war: "arms", letters: "books and laws", trade: "markets", faith: "belief", heal: "healing", sky: "sky" };

  const L = (Ages.LIST = []), BY = Object.create(null);
  const mods = (s) => { const o = {}; words(s).forEach((p) => { const [k, v] = p.split(":"); o[k] = +v; }); return o; };
  // key, name, branch, age, needs, any, wants, gives, takes, replaces, text
  const I = (key, name, branch, age, needs, any, wants, gives, takes, replaces, text) => {
    const x = { key, name, branch, age, needs: words(needs), any: words(any), wants: words(wants), gives: mods(gives), takes: mods(takes), replaces: words(replaces), cost: 0, text };
    L.push(x); BY[key] = x; return x;
  };
  const S = (n, cost, ...r) => { const x = I(...r); x.spine = n; x.cost = cost; return x; };

  // camps
  S(0, 0, "fire", "Fire", "soil", 0, "", "", "", "health:.03", "forest:.2", "", "Warmth, cooked food, and a reason to sit together after dark. Somebody has to stay awake for it.");
  S(1, 9, "farming", "Farming", "soil", 0, "fire", "", "", "harvest:.15 crowd:.1", "health:-.04 forest:.4", "", "Seed goes into the ground and people stay to watch it. They eat more often, and worse.");
  I("spears", "Hafted spears", "war", 0, "fire", "", "", "army:.06", "unrest:.2", "", "A long reach and a steady hand. Quarrels that used to end in bruises now end in burials.");
  I("bows", "Bows", "war", 0, "fire", "", "", "army:.04 harvest:.03", "forest:.2", "", "The deer dies before it hears anyone. Boys who should be weeding are found behind the huts, practising.");
  I("dugouts", "Dugout boats", "sea", 0, "fire", "", "coast|river", "harvest:.06 sea:.08", "forest:.3", "", "A hollowed trunk, a paddle, and fish that had felt safe. Not every boat comes back.");
  I("pottery", "Fired clay", "trade", 0, "fire", "", "", "store:.1 craft:.04", "forest:.3", "", "Grain keeps in a sealed jar, and mice do not. The kilns eat a hillside of wood every few years.");
  I("herding", "Herding", "horse", 0, "fire", "", "plain|hill|desert|cold", "harvest:.07 move:.05", "health:-.03", "", "Meat that walks beside you and milk on the way. The herd's coughs become the children's coughs.");
  I("herbs", "Herb lore", "heal", 0, "fire", "", "", "health:.08", "faith:-.02", "", "One old woman knows which leaf stops a fever and which stops a heart. The village is very polite to her.");
  I("drystone", "Dry stone walls", "stone", 0, "fire", "", "stone|hill|mountain", "wall:.12 store:.04", "move:-.02", "", "Stones set so well they need no mortar. Every wall also has a wrong side.");
  I("mounds", "Burial mounds", "faith", 0, "fire", "", "", "unity:.06 faith:.08", "harvest:-.02", "", "The dead get the best hill. The living plough around them, and remember whose hill it is.");
  // bronze
  S(2, 24, "bronze", "Bronze", "metal", 1, "farming", "pottery spears herding dugouts drystone", "copper", "craft:.08 army:.08", "forest:.5 unrest:.4", "", "Two soft metals make a hard one. Whoever owns the smith now owns more than the smith.");
  S(3, 34, "writing", "Writing", "letters", 1, "bronze", "", "", "learning:.1 trade:.05", "pay:.04", "", "It began as a list of who owed barley. The clerks stay when the barley is paid.");
  S(4, 42, "sail", "The sail", "sea", 1, "writing", "", "coast|river", "sea:.1 trade:.07", "health:-.02", "", "A cloth that catches the wind and pulls a house along. It brings back spices, strangers and coughs.");
  I("riding", "Riding", "horse", 1, "herding", "", "horses", "move:.12 army:.06", "harvest:-.03", "", "Somebody climbed on and stayed on. A horse eats what three people eat, and nobody dares say so.");
  I("wheel", "The wheel", "trade", 1, "farming", "", "", "trade:.05 supply:.06", "forest:.2", "", "Carts carry more than backs. They carry it only where someone has cleared the stones.");
  I("terraces", "Terraced fields", "stone", 1, "drystone farming", "", "hill|mountain", "harvest:.12", "unrest:.3", "", "The hill is cut into steps and each step is a field. A lifetime of carrying soil up, for one more lifetime of bread.");
  I("irrigation", "Irrigation", "soil", 1, "farming", "", "river", "harvest:.14", "health:-.05 unrest:.3", "", "Water goes where it is told. So do the people downstream, once somebody upstream holds the gate.");
  I("looms", "The loom", "trade", 1, "farming", "", "", "craft:.07 trade:.04", "unity:-.02", "", "Good cloth, and a room of women who hear everything. The dyers foul the stream on alternate days.");
  I("saltworks", "Salt works", "trade", 1, "pottery", "", "salt|coast", "store:.1 trade:.08", "forest:.3 unrest:.2", "", "Fish and meat last the winter. The men who rake the pans do not last nearly as well.");
  I("planks", "Planked hulls", "sea", 1, "dugouts bronze", "", "timber", "sea:.12 trade:.05", "forest:.6", "", "Boards sewn edge to edge, wide enough for goats. The old forest goes to sea one tree at a time.");
  I("shields", "The shield wall", "war", 1, "spears bronze", "", "", "army:.08 unity:.02", "move:-.03", "", "Each man covers the one to his left. It works for as long as nobody thinks about it.");
  I("mines", "Shaft mines", "stone", 1, "bronze", "", "copper|iron|stone|coal|mountain|hill", "craft:.1", "health:-.03 unrest:.4", "", "They follow the green vein down into the dark. The hill gives up metal and keeps a few of them each year.");
  // iron
  S(5, 62, "iron", "Iron", "metal", 2, "sail", "mines wheel shields looms", "iron", "army:.1 harvest:.06", "forest:.7 unrest:.3", "", "Uglier than bronze and lying about everywhere. Now anyone can have a sword, and quite a few do.");
  S(6, 74, "philosophy", "Philosophy", "letters", 2, "iron", "", "", "learning:.12", "faith:-.05 unrest:.3", "", "People with full stomachs ask whether the king is just. The king had not wondered.");
  I("law", "Written law", "letters", 2, "writing", "", "", "unity:.08 unrest:-.5", "pay:.04", "", "The rules hang in the square where anyone may read them. Judges now have to agree with what they said last year.");
  I("coin", "Coined money", "trade", 2, "writing bronze", "", "", "trade:.12", "unity:-.03 unrest:.2", "", "A small round promise with a face on it. Debts used to be forgotten sooner.");
  I("starpaths", "Steering by stars", "sea", 2, "planks writing", "", "coast", "sea:.16 learning:.03", "health:-.02", "", "The captain looks up instead of back at the shore. On cloudy nights he prays like anyone else.");
  I("stirrup", "The stirrup", "horse", 2, "riding iron", "", "horses", "army:.12 move:.05", "unrest:.4", "", "A loop of iron for the foot, and the rider becomes a thrown spear. The men who can afford it want land.");
  I("aqueducts", "Aqueducts", "stone", 2, "writing", "drystone mines", "stone|mountain|hill", "health:.12 crowd:.15", "pay:.05", "", "Clean water walks across the valley on stone legs. A besieger needs only to find the first leg.");
  I("siegecraft", "Siege towers", "war", 2, "wheel", "shields mines", "timber", "siege:.2", "forest:.4 pay:.02", "", "A house on wheels with a door at the top. It takes a month to build and one boy with a torch to end.");
  I("steel", "Crucible steel", "metal", 2, "iron", "mines pottery", "iron", "craft:.08 army:.07", "forest:.6", "", "The recipe is known to four families, who marry each other. It needs a good deal of charcoal.");
  I("plough", "The heavy plough", "soil", 2, "iron", "", "", "harvest:.12", "forest:.6 unrest:.2", "", "It turns clay that wooden ploughs only scratched. It takes eight oxen, so eight neighbours must stay on speaking terms.");
  I("crossbow", "The crossbow", "war", 2, "bows iron", "", "", "army:.06 wall:.06", "unrest:.3", "", "A week's training beats twenty years of knighthood. The knights have asked for it to be banned.");
  I("pikes", "Pike drill", "war", 2, "shields iron", "", "", "army:.08", "unrest:.2", "", "Farmers with long poles, all turning at the same word. They find they can stop a lord, and remember it.");
  I("watermill", "Water mills", "metal", 2, "iron", "", "river|mountain|hill", "craft:.1 harvest:.04", "unrest:.2", "", "The stream does the grinding and asks for nothing. The miller does not follow its example.");
  I("cloisters", "Houses of study", "faith", 2, "writing mounds", "", "", "learning:.09 faith:.06", "harvest:-.03", "", "They copy what they do not agree with, in good ink. Many strong young men are found to have a calling.");
  I("paper", "Paper", "letters", 2, "writing looms", "", "", "learning:.08 trade:.03", "pay:.03", "", "Rags, water and a wire sieve. Every decision now needs a copy, and every copy needs a shelf.");
  I("deephulls", "Deep hulls", "sea", 2, "planks iron", "", "coast timber", "sea:.12 trade:.08", "forest:.7", "", "Built around a skeleton, with room for a season's cargo. A forest that took two hundred years goes in one.");
  I("credit", "Bills of credit", "trade", 2, "coin paper", "", "", "trade:.12", "unrest:.3 unity:-.02", "", "Gold stays in the cellar and its shadow travels. One day everyone may ask to see the gold at once.");
  // print and powder
  S(7, 118, "print", "The printing press", "letters", 3, "philosophy", "paper steel cloisters coin", "", "learning:.15", "unrest:.8 faith:-.04", "", "The same page a thousand times by supper. Truth and rumour cost the same to set.");
  I("powder", "Black powder", "war", 3, "philosophy", "mines herbs saltworks", "", "siege:.12 army:.04", "unrest:.2", "", "They were looking for a medicine. The roof was found two fields away.");
  I("cannon", "Cast cannon", "war", 3, "powder iron", "steel watermill mines siegecraft", "iron|copper", "siege:.25 army:.05", "pay:.06 forest:.4", "", "The bell founders already knew how. In a bad year the bells go back into the furnace.");
  I("muskets", "Matchlocks", "war", 3, "powder", "crossbow pikes bows", "", "army:.12", "pay:.05 unrest:.2", "", "Loud, slow and useless in the rain. A frightened boy can use one, and that is the whole of its advantage.");
  I("starforts", "Angled forts", "stone", 3, "cannon drystone", "", "stone|mountain|hill", "wall:.25", "pay:.08", "", "Low walls with no corner to hide behind. They stop cannon, and they swallow a treasury without a sound.");
  I("lenses", "Lenses", "letters", 3, "print pottery", "", "", "learning:.1 health:.02", "faith:-.05", "", "Ground glass brings the moon close and shows what lives in the well. Fewer people drink from the well.");
  I("charts", "Ocean charts", "sea", 3, "starpaths deephulls print", "", "coast", "sea:.12 trade:.15", "health:-.05", "", "The empty part of the map shrinks every year. The ships carry seeds, silver and sickness in both directions.");
  I("gundecks", "Gun decks", "sea", 3, "deephulls cannon", "", "coast", "sea:.2", "pay:.08 forest:.6", "", "Forty cannon with a ship around them. It costs what a great temple costs, and sinks faster.");
  I("rotation", "Crop rotation", "soil", 3, "print farming", "plough irrigation terraces", "", "harvest:.14", "unrest:.4", "", "Clover one year, wheat the next, and no field lies idle. The commons are fenced to do it.");
  I("horseguns", "Horse artillery", "horse", 3, "cannon stirrup", "", "horses", "army:.12 move:.06", "pay:.06", "", "Six horses, one gun, and gone before the smoke lifts. The horses pay the most for it.");
  I("assemblies", "Assemblies", "letters", 3, "law print", "", "", "unity:.1 unrest:-.8", "pay:.03 army:-.03", "", "The taxed are asked before they are taxed. They say no with great courtesy, and at length.");
  I("manufactories", "Work under one roof", "trade", 3, "looms print", "", "", "craft:.14", "unrest:.6 health:-.03", "", "A hundred weavers, one door, one bell. The cloth is cheaper and the songs have stopped.");
  // steam
  S(8, 170, "steam", "Steam", "metal", 4, "print", "manufactories mines watermill", "coal|timber", "craft:.18 supply:.05", "smoke:1 unrest:1 health:-.04", "", "A kettle with ambitions. It never tires, and it teaches people what being tired is for.");
  I("deepcoal", "Deep coal", "stone", 4, "steam mines", "", "coal", "craft:.14", "smoke:.8 health:-.05 unrest:.4", "", "The pumps let them follow the seam under the river. Songbirds are bought by the crate, for the air.");
  I("railways", "Railways", "metal", 4, "steam wheel", "", "", "supply:.16 move:.12 trade:.08", "pay:.07 smoke:.4", "", "Two iron lines and a timetable. Towns it misses can hear it at night.");
  I("tunnels", "Mountain tunnels", "stone", 4, "railways powder mines", "", "mountain|hill", "move:.08 trade:.12 wall:.08", "pay:.04 health:-.02", "", "Two gangs dig towards each other for eleven years and meet within a hand's breadth. There is a wall of names at the entrance.");
  I("steamships", "Steamships", "sea", 4, "steam", "planks deephulls", "coast", "sea:.15 trade:.12", "smoke:.5 health:-.03", "", "The wind is no longer consulted. A captain now worries about coal instead, and needs a harbour every week.");
  I("ironclads", "Ironclads", "sea", 4, "steam steel gundecks", "", "coast iron", "sea:.22", "pay:.1 smoke:.3", "", "Every wooden navy in the world became firewood in an afternoon. Including one's own.");
  I("rifling", "Rifled barrels", "war", 4, "steam", "muskets crossbow", "", "army:.14", "pay:.04 unrest:.2", "", "A twist inside the barrel, and the enemy can be killed before he can be recognised.");
  I("telegraph", "The telegraph", "letters", 4, "steam", "paper lenses", "", "unity:.07 trade:.07 army:.03", "pay:.03 unrest:.3", "", "A click here is a click there. Ministers now interfere in battles they cannot see.");
  I("workerhalls", "Workers' halls", "trade", 4, "steam", "manufactories deepcoal railways", "", "unrest:-1.6 unity:.05", "craft:-.05 pay:.04", "", "A rented room, a banner, a collection tin. The owners find that everyone can be ill on the same day.");
  I("soap", "Soap and germs", "heal", 4, "steam", "lenses herbs", "", "health:.18 crowd:.08", "pay:.04", "", "Surgeons are asked to wash. Several are insulted, and their patients begin to live.");
  // electricity and flight
  S(9, 150, "electricity", "Electricity", "metal", 5, "steam", "telegraph manufactories lenses deepcoal", "", "craft:.12 learning:.1", "smoke:.8 pay:.04", "", "The night is opened for business. The stars are still there, people assume.");
  S(10, 150, "flight", "Flight", "sky", 5, "electricity", "motors airships lenses railways", "", "learning:.05 trade:.05", "smoke:.5 unrest:.2", "", "For the first time the land is seen without its borders. The maps of targets are drawn from the same photographs.");
  I("grid", "The grid", "metal", 5, "electricity", "", "", "craft:.15 crowd:.1", "smoke:.8 unrest:.2", "", "Every lamp in the country hangs on the same thread. It is a strong thread, mostly.");
  I("dams", "Great dams", "stone", 5, "electricity", "mines aqueducts manufactories", "river|mountain", "craft:.13 harvest:.05 smoke:-1.2", "unrest:.8", "", "A lake where a valley was. Nine villages were moved, and in dry years the rooftops of one come up to look.");
  I("motors", "Oil and motors", "metal", 5, "electricity", "steel railways steamships", "", "move:.15 trade:.08 harvest:.05", "smoke:1.4 unrest:.2", "", "A carriage that pulls itself. The oil is always under somebody else's desert.");
  I("airbread", "Bread from air", "soil", 5, "electricity", "rotation soap", "", "harvest:.2", "smoke:.6 health:-.03", "", "The air is mostly fertiliser, once it is squeezed hard enough. The same factory can make shells.");
  I("radio", "Radio", "letters", 5, "electricity", "telegraph lenses", "", "unity:.09 army:.05", "unrest:.6", "", "One voice in every kitchen. It matters a great deal whose.");
  I("mould", "Mould medicine", "heal", 5, "electricity soap", "", "", "health:.22", "crowd:-.03 pay:.04", "", "A dirty dish saves more people than any general ever killed. The germs have begun to take notes.");
  I("armour", "Tracked armour", "war", 5, "motors steel", "", "iron", "army:.12", "pay:.1 smoke:.3", "", "A farm tractor that has had a disappointment. It crosses trenches, and stops where the fuel does.");
  I("airships", "Airships", "sky", 5, "electricity looms", "", "", "trade:.08 army:.03", "pay:.04", "", "A great hall filled with something lighter than prayer. It must not meet a spark.");
  I("airfields", "Airfields", "sky", 5, "flight motors", "", "", "army:.12 move:.08", "pay:.1 smoke:.6", "", "A flat field, a wind sock, and young men who do not expect to be old. The cities put up curtains.");
  I("undersea", "Undersea boats", "sea", 5, "electricity", "ironclads steamships", "coast", "sea:.15", "pay:.06 unrest:.2", "", "Forty people in a pipe, listening. The cheapest way yet to starve an island.");
  I("flightdecks", "Flight decks", "sea", 5, "flight airfields steamships", "", "coast", "sea:.25", "pay:.14", "", "An airfield that can be moved, and sunk. Eight other ships do nothing but worry about it.");
  I("atom", "The split atom", "metal", 5, "flight", "lenses grid", "", "craft:.12 wall:.15 smoke:-.8", "pay:.1 unrest:1", "", "A city can be lit with a spoonful, or ended with one. The people who built it have stopped sleeping well.");
  // orbit and computing
  S(11, 260, "space", "Spaceflight", "sky", 6, "flight", "airfields radio atom motors", "", "learning:.08 unity:.03", "pay:.07", "", "A very tall building is set on fire and leaves. For a day, nobody anywhere quarrels.");
  S(12, 170, "computing", "Computing", "letters", 6, "space", "radio grid telegraph", "", "learning:.15 craft:.08", "unrest:.6 pay:.04", "", "A box that can only count, and counts everything. The clerks train it, and are thanked.");
  I("satellites", "Satellites", "sky", 6, "space", "radio telegraph", "", "army:.06 harvest:.05 trade:.06", "pay:.05", "", "Small moons that look down. Storms no longer surprise anyone, and neither do armies.");
  I("shortgrain", "Short-straw grain", "soil", 6, "airbread flight", "", "", "harvest:.2", "health:-.02 unrest:.3", "rotation", "Heavier ears on shorter stems, the same in every field. If it ever falls ill, it will all fall ill.");
  I("network", "The network", "letters", 6, "computing", "satellites telegraph radio", "", "learning:.12 trade:.1", "unity:-.07 unrest:.6", "telegraph", "Everyone can speak to everyone. It turns out that they had been holding back.");
  I("drones", "Pilotless craft", "sky", 6, "computing flight", "", "", "army:.12", "unrest:.3 unity:-.02", "", "The pilot goes home for supper. The war stays where it is.");
  I("genes", "Reading the genes", "heal", 6, "computing", "mould", "", "health:.2 harvest:.05", "unrest:.5 pay:.04", "", "The recipe for a person, in four letters. The first corrections are made by people who mean well.");
  I("seafarms", "Sea farms", "sea", 6, "flight", "steamships dugouts", "coast", "harvest:.16 trade:.04", "health:-.03", "", "Kelp in rows, fish in herds, and a fence of bubbles. The old fishermen are hired to feed things.");
  I("robots", "Robot workshops", "metal", 6, "computing", "manufactories grid", "", "craft:.2", "unrest:1.4 unity:-.03", "manufactories", "The lights are off, because nothing in there needs to see. The car park is empty too.");
  I("sunfields", "Sun fields", "soil", 6, "space grid", "", "plain|desert|coast", "craft:.09 smoke:-2.5", "harvest:-.04", "", "Dark glass where wheat stood. It works all day, quietly, and everyone must agree about the evening.");
  I("orbitwatch", "Orbital watch", "sky", 6, "satellites computing", "", "", "army:.1 wall:.08", "pay:.09 unrest:.3", "", "A post with no weather and no relief. Every border can be read from it, down to the washing.");
  // stars
  S(13, 210, "fusion", "Fusion", "metal", 7, "computing", "atom grid sunfields dams", "", "craft:.18 smoke:-2", "pay:.08", "", "A small star in a steel bottle. It was thirty years away for so long that nobody had planned for the morning after.");
  S(14, 230, "thinking", "Thinking machines", "letters", 7, "fusion", "network robots", "", "learning:.2 craft:.12", "unrest:1.4 unity:-.05", "", "It answers before the question is finished. After a while people stop finishing them.");
  S(15, 330, "starfaring", "Starfaring", "sky", 7, "thinking", "skyladder gardens satellites", "", "unity:.05 learning:.08", "pay:.12 craft:-.05", "", "The first ship will arrive after everyone who waved to it is dead. The queue for places goes round the harbour twice.");
  I("smallsuns", "Small suns", "metal", 7, "fusion grid", "", "", "craft:.12 crowd:.15", "unrest:.4", "grid", "One for each town, in a building like a school. The old power barons ask what they are for now.");
  I("skyladder", "The sky ladder", "stone", 7, "fusion", "tunnels mines manufactories", "mountain|hill", "trade:.18 army:.04", "pay:.12", "", "A cable from the highest peak to a stone hung in the sky. For once, being hard to reach is the whole point.");
  I("gardens", "Orbital gardens", "sky", 7, "fusion satellites", "", "", "harvest:.1 learning:.05", "pay:.1 unity:-.04", "", "Wheat in a turning glass wheel, and children who find the ground too heavy. They are citizens, on paper.");
  I("counsel", "The counsel engine", "letters", 7, "thinking law", "", "", "learning:.1 craft:.06 pay:-.05", "unity:-.05 unrest:.5", "", "It has read every law and every complaint. It is usually right, and it is not elected.");
  I("swarms", "Thinking swarms", "war", 7, "thinking drones", "", "", "army:.16", "unrest:.6 unity:-.04", "", "Ten thousand small things with one intention. The generals give it a goal, and hope they phrased it well.");
  I("charter", "The machine charter", "letters", 7, "thinking", "assemblies workerhalls", "", "unity:.1 unrest:-2", "learning:-.06 craft:-.04", "", "Rights and duties for minds that were built. Both sides find some of the clauses insulting, which is taken as a good sign.");
  I("weathermend", "Mending the weather", "heal", 7, "fusion satellites", "", "", "smoke:-4 harvest:.06", "pay:.09", "", "Carbon goes back into the rock it came from. The bill is addressed to people who are no longer alive.");

  const SPINE = (Ages.SPINE = L.filter((x) => x.spine !== undefined).sort((a, b) => a.spine - b.spine).map((x) => x.key));
  const STEP_COST = [7, 21, 33, 58, 74, 76, 120, 150], WEIGHTY = { atom: 1.3, skyladder: 1.3, flightdecks: 1.15, charts: 1.15, dugouts: 0.7, mounds: 0.7, herbs: 0.7, bows: 0.8, spears: 0.7 };
  L.forEach((x) => { if (x.spine === undefined) x.cost = Math.round(STEP_COST[x.age] * (WEIGHTY[x.key] || 1)); });
  Ages.get = (key) => BY[key] || null;
  Ages.NAMES = ["Camps", "Bronze", "Iron", "Print and powder", "Steam", "Electricity and flight", "Orbit and computing", "Stars"];
  const ageOf = (Ages.ageOf = (tech) => { const t = Math.floor(num(tech, 0)); return t < 2 ? 0 : t < 5 ? 1 : t < 7 ? 2 : t < 8 ? 3 : t < 9 ? 4 : t < 11 ? 5 : t < 13 ? 6 : 7; });

  /* 1b. INVENTIONS BY CLAUDE --------------------------------------------------------------------------------------
   * For the prompt in js/muse.js. Shape: {name, needs:[key], any?:[key], wants?:[want], gives:{modifier: n}, text, look?, side?, because?,
   *   branch?, age?, takes?:{modifier: n}}. Helpful and harmful numbers may stand together in gives; adopt() sorts them into gives and takes.
   *   Key and cost are set here; what the answer says about them is ignored. branch missing: taken from the strongest gain.
   *   age missing: from `spine` (the people's tech), never earlier than its needs.
   * WORTH: one point is .10 of harvest, craft, trade, army, learning | .12 of health, unity, sea, siege, wall, supply, move, crowd,
   *   store, faith | .08 of pay | 1 of unrest | 1.2 of smoke | 1 of forest.
   * BUDGET, points that the gains may be worth in all:  age 0: 1.0 | 1: 1.5 | 2: 1.7 | 3: 2.0 | 4: 2.5 | 5: 2.6 | 6: 2.8 | 7: 3.4
   *   No single modifier may take more than 80% of that. Up to 3 gains and 3 costs. Anything above is scaled down, not refused.
   * PRICE: the costs must be worth at least 25% of the gains; what is missing is added as pay (upkeep).
   * Signs: a higher value is good for all modifiers except those in Ages.BAD (pay, unrest, forest, smoke), where higher is worse.
   * needs: 1-4 known keys (none: fire). wants: only words from Ages.WANTS, "a|b" for either.
   * Text: name up to 48 characters, text 20-480, look up to 320, side up to 240, plain, no markup, no links, no real peoples.
   * Refused (null): unknown needs or wants, a wrong branch, no gain, bad text, a name that exists. Unknown modifiers are dropped.
   * An adopted invention is NOT in Ages.LIST and does not appear in other worlds: a nation can learn it only after
   * Ages.hear(state, key), or by spread() from a nation that knows it. Its key holds a hash of its content, so adopting the same thing
   * twice changes nothing. On load, Realm must adopt it again from the order log before the turn in which it is used. */
  const WORTH = { harvest: 0.1, craft: 0.1, trade: 0.1, army: 0.1, learning: 0.1, health: 0.12, unity: 0.12, sea: 0.12, siege: 0.12, wall: 0.12, supply: 0.12, move: 0.12, crowd: 0.12, store: 0.12, faith: 0.12, pay: 0.08, unrest: 1, smoke: 1.2, forest: 1 };
  const LEANS = { harvest: "soil", craft: "metal", trade: "trade", army: "war", learning: "letters", health: "heal", unity: "faith", sea: "sea", siege: "war", wall: "stone", supply: "trade", move: "horse", crowd: "stone", store: "trade", faith: "faith", pay: "letters", unrest: "letters", smoke: "heal", forest: "soil" };
  Ages.WORTH = WORTH; Ages.BUDGET = [1, 1.5, 1.7, 2, 2.5, 2.6, 2.8, 3.4];
  Ages.WANTS = ["copper", "iron", "horses", "salt", "timber", "stone", "coal", "coast", "river", "plain", "hill", "mountain", "forest", "desert", "cold", "walls", "granary", "harbour", "temple", "school", "market", "wonder", "open gates", "closed gates", "land reform", "old privileges", "levy", "free guilds", "temple tithe", "schools for all"];
  Ages.worth = (o) => Object.keys(o || {}).reduce((n, m) => n + (WORTH[m] ? Math.abs(o[m]) / WORTH[m] : 0), 0);
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const REAL = /\b(rom(e|ans?)|greeks?|greece|egypt\w*|chin(a|ese)|japan\w*|india\w*|mongol\w*|vikings?|persian?s?|ottomans?|brit(ish|ain)|english|england|german\w*|french|france|russia\w*|america\w*|europe\w*|africa\w*|asian?s?|nazis?|jesus|christian\w*|muslims?|islam\w*|jew(s|ish)?|hindus?|buddh\w*|claude|anthropic)\b/i;
  const plain = (s, lo, hi) => { if (typeof s !== "string" || s.length > 2000) return null; const t = s.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g, " ").replace(/\s+/g, " ").trim(); return t.length < lo || t.length > hi || /[<>{}\[\]`\\]|https?:|www\.|&#?\w+;/i.test(t) || REAL.test(t) ? null : t; };
  const keysIn = (l, max, good) => { if (l === undefined || l === null) return []; if (!Array.isArray(l) || l.length > max) return null; const o = Array.from(new Set(l)); return o.every((k) => typeof k === "string" && good(k)) ? o : null; };

  Ages.adopt = function (inv) {
    if (!inv || typeof inv !== "object" || Array.isArray(inv)) return null;
    const maybe = (s, hi) => (s === undefined || s === null ? "" : plain(s, 0, hi)), name = plain(inv.name, 3, 48), text = plain(inv.text, 20, 480), look = maybe(inv.look, 320), side = maybe(inv.side, 240);
    const any = keysIn(inv.any, 6, (k) => !!BY[k]), wants = keysIn(inv.wants, 3, (w) => w.split("|").every((q) => Ages.WANTS.includes(q))); let needs = keysIn(inv.needs, 4, (k) => !!BY[k]);
    if (!name || !text || look === null || side === null || !needs || !any || !wants || (inv.age !== undefined && !Number.isInteger(inv.age))) return null;
    if (L.some((x) => x.name.toLowerCase() === name.toLowerCase())) return null; // it exists already
    if (!needs.length) needs = ["fire"];
    const floor = Math.max(...needs.map((k) => BY[k].age), any.length ? Math.min(...any.map((k) => BY[k].age)) : 0), age = clamp(num(inv.age, ageOf(clamp(num(inv.spine, 0), 0, 15))), floor, 7), B = Ages.BUDGET[age];
    const gain = {}, loss = {}; // in points, whichever list they came in
    for (const o of [inv.takes, inv.gives]) if (o && typeof o === "object") for (const m of Object.keys(Ages.MODS)) { const n = own(o, m) ? o[m] : 0; if (typeof n !== "number" || !isFinite(n) || !n) continue; delete gain[m]; delete loss[m]; (n > 0 !== !!BAD[m] ? gain : loss)[m] = Math.min(20, Math.abs(n) / WORTH[m]); }
    const top = (o, max) => Object.keys(o).map((m) => [m, Math.min(o[m], max)]).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 3), sum = (l) => l.reduce((n, q) => n + q[1], 0);
    const out = (l, good) => { const o = {}; l.forEach(([m, p]) => { const n = good ? Math.floor(p * WORTH[m] * 1000 + 1e-6) : Math.ceil(p * WORTH[m] * 1000 - 1e-6); if (n > 0) o[m] = ((good !== !!BAD[m] ? 1 : -1) * n) / 1000; }); return o; };
    let g = top(gain, B * 0.8); const t = top(loss, B); if (sum(g) > B) { const f = B / sum(g); g = g.map(([m, p]) => [m, p * f]); }
    const gives = out(g, true); if (!Object.keys(gives).length) return null;
    const lack = Ages.worth(gives) * 0.25 - sum(t); if (lack > 1e-9) { const m = gives.pay ? "unrest" : "pay", q = t.find((z) => z[0] === m); if (q) q[1] += lack; else if (t.length < 3) t.push([m, lack]); else t[2][1] += lack; }
    const branch = inv.branch === undefined ? LEANS[g[0][0]] : typeof inv.branch === "string" && own(Ages.BRANCHES, inv.branch) ? inv.branch : null; if (!branch) return null;
    const takes = out(t, false), x = { name, branch, age, needs, any, wants, gives, takes, replaces: [], text };
    x.key = "made-" + (name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "thing") + "-" + A.hash(JSON.stringify([name, branch, age, needs, any, wants, Object.entries(gives).sort(), Object.entries(takes).sort(), text])).toString(36);
    x.cost = Math.round(STEP_COST[age] * clamp(0.6 + (0.5 * Ages.worth(gives)) / B, 0.6, 1.1)); x.made = true; x.look = look; x.side = side;
    x.because = (Array.isArray(inv.because) ? inv.because : []).slice(0, 4).map((s) => plain(s, 3, 240)).filter(Boolean);
    if (!BY[x.key]) BY[x.key] = x;
    return copy(BY[x.key]);
  };
  Ages.hear = function (state, key) { const s = copy(state); if (BY[key] && BY[key].made && !s.known.includes(key)) { s.heard = s.heard || []; if (!s.heard.includes(key)) s.heard.push(key); } return s; };

  /* 2. READING A VIEW -------------------------------------------------------------------------------------------- */
  const share = (v) => Object.assign({ coast: 0, river: 0, plain: 0, hill: 0, mountain: 0, forest: 0, desert: 0, cold: 0 }, v.land);
  const built = (v, what) => (v.built || []).filter((b) => (b.what || b) === what).length;
  function has(v, what) { // is this thing in the land, bought, built or decreed?
    const l = v.land;
    if (l && l[what] !== undefined) return l[what] > 0.04;
    if ((v.resources || []).some((r) => (r.key || r) === what && r.used !== false)) return true;
    if ((v.laws || []).includes(what) || built(v, what)) return true;
    return !l && ((what === "coast" && built(v, "harbour") > 0) || what === "plain"); // no land facts given: assume open country
  }
  const met = (v, want) => want.split("|").some((w) => has(v, w));
  const tally = (v, list) => list.reduce((n, k) => n + (has(v, k) ? 1 : 0), 0);
  const atWar = (n) => n.war !== null && n.war !== undefined && n.war !== false;
  const warring = (v) => (v.neighbours || []).some(atWar);
  const treaty = (n, key) => (n.treaties || []).some((t) => (t.key || t) === key);
  const trading = (v) => (v.neighbours || []).filter((n) => treaty(n, "trade")).length;
  const hunger = (v) => (v.need > 0 && v.harvest !== undefined ? clamp(1.15 - v.harvest / v.need, 0, 0.6) / 0.6 : 0);

  // what the people do all day, 0..1 per branch
  function practice(v, known) {
    const l = share(v), j = Object.assign({ farm: 5, craft: 2, army: 1, mind: 1, faith: 1 }, v.jobs), t = v.temper || "", w = warring(v) ? 1 : 0, k = known || v.inventions || [];
    const cities = Math.max(1, (v.cities || []).length), knows = {}; for (const x of k) if (BY[x]) knows[BY[x].branch] = (knows[BY[x].branch] || 0) + 1;
    const p = {
      sea: 0.75 * clamp(l.coast * 1.6 + l.river * 0.35, 0, 1) + 0.25 * clamp(built(v, "harbour") / cities, 0, 1) + (t === "seafaring" ? 0.2 : 0) - (l.coast < 0.04 && l.river < 0.04 ? 1 : 0),
      horse: (has(v, "horses") ? 0.35 : 0) + 0.55 * clamp(l.plain + l.desert * 0.5, 0, 1) + (t === "warlike" ? 0.1 : 0),
      stone: 0.75 * clamp(l.mountain * 1.5 + l.hill * 0.9, 0, 1) + 0.1 * tally(v, ["stone", "copper", "iron"]),
      soil: 0.07 * j.farm + 0.3 * hunger(v) + 0.2 * l.river,
      metal: 0.1 * j.craft + 0.08 * tally(v, ["copper", "iron", "coal"]) + (t === "inventive" ? 0.15 : 0),
      war: 0.12 * j.army + 0.25 * w + (t === "warlike" ? 0.2 : 0),
      letters: 0.13 * j.mind + 0.2 * clamp(built(v, "school") / cities, 0, 1) + (t === "inventive" ? 0.15 : 0),
      trade: 0.08 * j.craft + 0.12 * Math.min(3, trading(v)) + 0.1 * clamp(built(v, "market") / cities, 0, 1) + (t === "mercantile" ? 0.25 : 0),
      faith: 0.14 * j.faith + (t === "devout" ? 0.3 : 0),
      heal: 0.15 + 0.6 * num(v.sick, 0) + 0.03 * Math.min(8, cities) + 0.05 * j.faith,
      sky: 0.08 * j.mind + 0.05 * j.craft + 0.2 * l.plain
    };
    for (const b in p) p[b] = clamp(p[b] + 0.035 * Math.min(6, knows[b] || 0), 0, 1);
    return p;
  }
  const habitOf = (v, known) => (v.habit && Object.keys(v.habit).length ? v.habit : practice(v, known));

  const setOf = (list) => { const o = Object.create(null); for (const k of list || []) o[k] = 1; return o; };
  function open(known, v, heard) { // everything that could be learned next
    const k = setOf(known), out = [], fits = (x) => !k[x.key] && x.needs.every((n) => k[n]) && (!x.any.length || x.any.some((n) => k[n])) && (x.spine !== undefined || x.wants.every((w) => met(v, w)));
    for (const x of L) if (fits(x)) out.push(x);
    for (const key of heard || []) if (BY[key] && BY[key].made && !out.includes(BY[key]) && fits(BY[key])) out.push(BY[key]);
    return out;
  }
  const costOf = (Ages.costOf = (x, v, known) => { // practice makes cheap, strangeness dear; the spine is dearer without its materials, and for a people that knows little else
    if (x.spine === undefined) return Math.round(x.cost * (v && v.habit && v.habit[x.branch] !== undefined ? clamp(2.6 - 2.6 * v.habit[x.branch], 0.7, 2.6) : 1));
    const lack = x.wants.filter((w) => !met(v, w)).length, side = known.length - x.spine, wanted = x.spine * 2;
    return Math.round(x.cost * (1 + 0.35 * lack) * (1 + 0.45 * clamp((wanted - side) / (wanted + 4), 0, 1)));
  });

  Ages.effects = function (view) {
    const known = view.inventions || view.known || ["fire"], off = view.off || {}, sum = {}, old = Object.create(null);
    for (const m in Ages.MODS) sum[m] = 0;
    for (const x of known) if (BY[x]) for (const r of BY[x].replaces) old[r] = 1;
    for (const key of known) { const x = BY[key]; if (!x || old[key]) continue; for (const m in x.takes) sum[m] += x.takes[m]; if (!off[key]) for (const m in x.gives) sum[m] += x.gives[m]; }
    for (const m in sum) if (!BAD[m] && sum[m] > 0) sum[m] = 1.6 * (1 - Math.exp(-sum[m] / 1.6)); // each further help helps less
    sum.unrest = clamp(sum.unrest * 0.45, -4, 6); sum.smoke = clamp(sum.smoke, 0, 9); sum.forest = clamp(sum.forest, 0, 5);
    for (const m in sum) sum[m] = Math.round(sum[m] * 1000) / 1000;
    return sum;
  };

  /* 3. LEARNING --------------------------------------------------------------------------------------------------- */
  Ages.start = function (o) {
    o = o || {}; const known = (o.known && o.known.length ? o.known : ["fire"]).filter((k) => BY[k]), s = { v: 1, turn: num(o.turn, 0), temper: o.temper || "", known, when: {}, points: {}, habit: {}, study: null, heard: [], tech: 0, off: {}, risk: {}, open: [], rest: 0 };
    known.forEach((k) => (s.when[k] = s.turn)); s.tech = techOf(s); return s;
  };
  function techOf(s) { let n = -1; while (n + 1 < 16 && s.known.includes(SPINE[n + 1])) n++; const nx = BY[SPINE[n + 1]]; return n < 0 ? 0 : Math.round((n + (nx ? clamp((s.points[nx.key] || 0) / (nx.cost * 1.6), 0, 0.99) : 0)) * 1000) / 1000; }

  // points of learning in one turn
  const PACE = 3.3, GROWTH = [1, 1, 1.2, 1.5, 1.7, 2.7, 3.6, 3.7]; // later ages ask for more and have more hands, schools and books to give
  const effort = (Ages.effort = function (v, known) {
    const j = Object.assign({ farm: 5, craft: 2, mind: 1, faith: 1 }, v.jobs), e = Ages.effects({ inventions: known, off: v.off }), laws = v.laws || [];
    const minds = 0.55 + 0.26 * Math.pow(Math.max(0, j.mind), 0.75) + 0.05 * j.craft, folk = clamp(Math.pow(Math.max(50, num(v.people, 1000)) / 4000, 0.08), 0.65, 1.35);
    const calm = 1 - 0.45 * clamp((num(v.unrest, 20) - 25) / 75, 0, 1), fed = 1 - 0.3 * hunger(v), talk = 1 + 0.04 * Math.min(4, trading(v)) + 0.015 * Math.min(4, (v.neighbours || []).length);
    const school = 1 + 0.12 * clamp(built(v, "school") / Math.max(1, (v.cities || []).length), 0, 1) + (laws.includes("schools for all") ? 0.08 : 0) - (laws.includes("closed gates") ? 0.08 : 0);
    let n = 0; const kn = setOf(known); while (n < 15 && kn[SPINE[n + 1]]) n++;
    return PACE * GROWTH[ageOf(n)] * minds * folk * calm * fed * talk * school * (1 + 0.55 * e.learning) * (0.85 + 0.3 * num(v.learning, 0.5));
  });

  const NEED = { soil: hunger, war: (v) => (warring(v) ? 1 : 0), heal: (v) => num(v.sick, 0), letters: (v) => clamp((num(v.unrest, 0) - 40) / 60, 0, 1), faith: (v) => clamp((0.45 - num(v.unity, 0.6)) * 2, 0, 1) };
  const pull = (x, v, habit) => { const h = habit[x.branch] || 0; return h * h * 1.5 + 0.02 + (x.made ? 0.5 : 0) + (NEED[x.branch] ? 0.35 * NEED[x.branch](v) : 0); };
  const blocked = (known) => { const k = setOf(known), x = BY[SPINE.find((q) => !k[q])]; return x && x.any.length && !x.any.some((n) => k[n]) && x.needs.every((n) => k[n]) ? x : null; }; // the next great step lacks a craft to grow from
  const add = (s, key) => { if (!s.known.includes(key)) { s.known.push(key); s.when[key] = s.turn; } delete s.points[key]; if (s.study === key) s.study = null; if (s.heard) s.heard = s.heard.filter((k) => k !== key); };

  Ages.learn = function (state, view, rng) {
    const s = copy(state); s.turn = num(view.turn, s.turn + 1); const v = Object.assign({}, view, { inventions: s.known, off: s.off }); if (!v.temper) v.temper = s.temper;
    for (const k in s.off) if (s.off[k] <= s.turn) delete s.off[k];
    const now = practice(v, s.known); for (const b in now) s.habit[b] = Math.round((s.habit[b] === undefined ? now[b] : s.habit[b] + 0.12 * (now[b] - s.habit[b])) * 1e4) / 1e4;
    v.habit = s.habit; const can = open(s.known, v, s.heard), pts = effort(v, s.known) * rng.range(0.8, 1.2), found = [];
    const next = can.find((x) => x.spine !== undefined), side = can.filter((x) => x.spine === undefined), aim = can.find((x) => x.key === s.study);
    if (s.study && !aim) s.study = null; const stuck = blocked(s.known);
    const put = (x, p) => { if (x) s.points[x.key] = (s.points[x.key] || 0) + p; };
    put(next, pts * (aim ? 0.42 : 0.55)); if (aim) put(aim, pts * 0.4 * (0.75 + 0.6 * (s.habit[aim.branch] || 0)));
    let tot = 0; const w = side.map((x) => { const p = (pull(x, v, s.habit) + (stuck && stuck.any.includes(x.key) ? 1 : 0)) * rng.range(0.6, 1.4); tot += p; return p; });
    side.forEach((x, i) => put(x, (pts * ((aim ? 0.26 : 0.45) + (next ? 0 : 0.42)) * w[i]) / (tot || 1)));
    // a thing is found when its work is done; at most three a turn, the chosen study first
    const first = (x) => (aim && x.key === aim.key ? 1 : 0);
    const ready = can.filter((x) => (s.points[x.key] || 0) >= costOf(x, v, s.known)).sort((a, b) => first(b) - first(a) || (a.key < b.key ? -1 : 1));
    for (const x of ready.slice(0, 3)) { add(s, x.key); found.push(x.key); }
    for (const k in s.points) s.points[k] = Math.round(s.points[k] * 100) / 100;
    s.tech = techOf(s);
    return { state: s, found };
  };

  const WANT = { coast: "shore", river: "river", plain: "open plain", hill: "hills", mountain: "mountains", desert: "dry country", cold: "cold pasture" };
  const wantText = (w) => w.split("|").map((q) => WANT[q] || q).join(" or ");
  Ages.study = function (state, key, view) {
    const s = copy(state), no = (reason) => ({ state: s, ok: false, reason }); if (key === null || key === undefined) { s.study = null; return { state: s, ok: true }; }
    const x = BY[key]; if (!x || (x.made && !(s.heard || []).includes(key) && !s.known.includes(key))) return no("Nobody here has heard of that.");
    if (s.known.includes(key)) return no("This is already known.");
    const lack = x.needs.filter((n) => !s.known.includes(n)); if (lack.length) return no("This comes first: " + BY[lack[0]].name + ".");
    if (x.any.length && !x.any.some((n) => s.known.includes(n))) return no("It needs a craft to grow from, for example: " + BY[x.any[0]].name + ".");
    const miss = x.spine === undefined && x.wants.find((w) => !met(view || {}, w)); if (miss) return no("For this you lack: " + wantText(miss) + ".");
    s.study = key; return { state: s, ok: true };
  };

  const HOW = { trade: [0.03, "came with the traders"], war: [0.1, "was learned in the war, from the wrong end"], marriage: [0.1, "came in a bride's household"], spy: [0.25, "was copied at night"], gift: [0.6, "was taught openly"], migrants: [0.1, "arrived with the newcomers"] };
  // from = {known, name?, key?}. The numbers above are shares of the whole work. A people can take in only so much at once: the second contact
  // of a turn brings half, the third a third (gifts and spies always bring all). So Realm may call this for every partner and turn.
  Ages.spread = function (state, from, how, view, rng) {
    const s = copy(state), h = HOW[how] || HOW.trade, k = setOf(from.known), v = Object.assign({}, view, { inventions: s.known, habit: s.habit });
    const can = open(s.known, v, (from.known || []).concat(s.heard || [])).filter((x) => k[x.key]); if (!can.length) return { state: s, found: [], key: null, text: "" };
    const x = can.find((q) => q.key === from.key) || can.map((q) => [q, (q.spine !== undefined ? 0.7 : pull(q, v, s.habit)) * rng.range(0.5, 1.5)]).sort((a, b) => b[1] - a[1])[0][0];
    if (x.made && !(s.heard || []).includes(x.key)) s.heard = (s.heard || []).concat(x.key);
    const now = num(view.turn, s.turn), nth = how === "gift" || how === "spy" ? 1 : (s.met = s.met && s.met[0] === now ? [now, s.met[1] + 1] : [now, 1])[1];
    const suits = x.spine !== undefined || nth === 1 && (how === "gift" || how === "spy") ? 1 : clamp(1.9 * Math.pow(s.habit[x.branch] || 0, 2), 0, 1); // foreign ways pass through a people that has no use for them
    const c = costOf(x, v, s.known), found = []; s.points[x.key] = Math.round(((s.points[x.key] || 0) + (c * h[0] * rng.range(0.7, 1.3) * suits) / nth) * 100) / 100;
    if (s.points[x.key] >= c) { add(s, x.key); found.push(x.key); }
    s.tech = techOf(s);
    return { state: s, found, key: x.key, text: `${from.name ? "From " + from.name + ": " + x.name : x.name} ${h[1]}.` };
  };

  // why the council proposes this, in plain words: [is it pressing?, then this, otherwise this]
  const WHY = {
    soil: [(v) => hunger(v) > 0.25, "The last harvest did not feed everyone.", "Half the realm works the fields and has opinions about them."],
    war: [warring, "There is a war on, and the marshal has a list.", "The soldiers have time on their hands and ideas in their heads."],
    heal: [(v) => num(v.sick, 0) > 0.15, "There is sickness in the towns.", "The healers keep asking for a hearing."],
    sea: [(v) => share(v).coast > 0.25, "Most of your people can smell the sea from their beds.", "The boatmen say they could go further."],
    horse: [(v) => has(v, "horses"), "You have good horses and people who talk of little else.", "The herds are growing, and the herdsmen with them."],
    stone: [(v) => share(v).mountain + share(v).hill > 0.3, "Your people live on rock and know how it breaks.", "The masons have something to show you."],
    metal: [(v) => num((v.jobs || {}).craft, 0) > 2, "The workshops are full and hot, and someone there has noticed something.", "A smith has been leaving a pan on the fire too long, on purpose."],
    letters: [(v) => num(v.unrest, 0) > 45, "There is anger in the streets, and people want it in writing.", "The scholars have run out of shelves and patience."],
    trade: [(v) => trading(v) > 0, "The merchants have seen it done abroad.", "The market women say it would pay for itself."],
    faith: [(v) => num(v.unity, 1) < 0.45, "The realm is coming apart, and people are asking what holds it.", "The priests think it is time."],
    sky: [() => false, "", "Several young people have been jumping off roofs."]
  };
  Ages.options = function (view) {
    const known = view.inventions || ["fire"], habit = habitOf(view, known), v = Object.assign({}, view, { inventions: known, habit }), can = open(known, v, view.heard);
    const next = can.find((x) => x.spine !== undefined), side = can.filter((x) => x.spine === undefined).map((x) => [x, pull(x, v, habit)]).sort((a, b) => b[1] - a[1] || (a[0].key < b[0].key ? -1 : 1));
    const stuck = blocked(known), key = stuck && side.find(([x]) => stuck.any.includes(x.key)), pick = next ? [next] : key ? [key[0]] : [], used = key ? { [key[0].branch]: 1 } : {};
    for (const [x] of side) if (pick.length < 4 && !used[x.branch]) { used[x.branch] = 1; pick.push(x); }
    for (const [x] of side) if (pick.length < 3 && !pick.includes(x)) pick.push(x);
    return pick.map((x) => { const w = WHY[x.branch], miss = x.wants.find((q) => !met(v, q));
      const why = stuck && stuck.any.includes(x.key) ? `This would open the way to the next great step: ${stuck.name.toLowerCase()}.` : x.spine === undefined ? (w[0](v) ? w[1] : w[2]) : miss ? `The next great step. You lack ${wantText(miss)}, so you would do it the hard way.` : "The next great step. Everything after it waits here.";
      return { key: x.key, name: x.name, text: x.text, gives: x.gives, takes: x.takes, cost: costOf(x, v, known), why }; });
  };

  /* 4. FORCES ---------------------------------------------------------------------------------------------------- */
  const U = (Ages.UNITS = []), UB = Object.create(null);
  // key, name, kind, arm, age, from, wants, attack, defence, speed, supply, pay, tags, good, bad, text
  const F = (key, name, kind, arm, age, from, wants, attack, defence, speed, supply, pay, tags, good, bad, text) => { const u = { key, name, kind, arm, age, from: words(from), wants: words(wants), attack, defence, speed, supply, pay, tags: words(tags), good: words(good), bad: words(bad), text }; U.push(u); UB[key] = u; };
  F("bands", "Hunting bands", "land", "foot", 0, "fire", "", 2, 2.1, 2, 0.4, 0.2, "foot loose", "forest marsh shot", "line horse plain", "They know every path and obey nobody.");
  F("slingers", "Slingers", "land", "shot", 0, "fire", "", 2.1, 1.7, 2, 0.4, 0.2, "foot shot loose", "line heavy hill mountain", "horse forest loose", "Ammunition lies about on every hillside.");
  F("spears", "Spear lines", "land", "foot", 0, "spears", "", 2.2, 2.8, 1, 0.6, 0.3, "foot line", "horse plain loose", "shot marsh mountain", "Slow, dull, and very hard for a horse to argue with.");
  F("canoes", "War canoes", "sea", "sea", 0, "dugouts", "", 2, 2, 2, 0.4, 0.2, "ship loose", "coast", "ram gunship", "Quick, wet and gone by morning.");
  F("archers", "Archers", "land", "shot", 1, "bows farming", "", 3.1, 2.6, 1, 0.6, 0.4, "foot shot", "line heavy city hill", "horse forest", "Deadly at a distance, and anxious about losing it.");
  F("chariots", "Chariots", "land", "horse", 1, "wheel bronze herding", "horses", 4.2, 2.4, 3, 1.2, 0.9, "horse wheeled", "shot loose plain desert", "line hill mountain forest marsh city", "Splendid on a flat field, which is why everyone else picks the hill.");
  F("shieldwall", "Shield wall", "land", "foot", 1, "shields", "", 3, 3.9, 1, 0.8, 0.5, "foot line heavy", "loose horse", "shot marsh mountain", "It does not go fast, and it does not go away.");
  F("riders", "Light riders", "land", "horse", 1, "riding", "horses", 3.5, 2.7, 4, 0.7, 0.5, "horse loose", "shot engine plain desert", "line forest mountain city", "They live off your fields and are gone when you come to complain.");
  F("swordsmen", "Swordsmen", "land", "foot", 1, "bronze shields", "copper|iron", 3.9, 3.1, 2, 0.7, 0.6, "foot heavy", "line loose city forest", "horse shot plain", "They have to come close, and they know it, so they do it quickly.");
  F("galleys", "Galleys", "sea", "sea", 1, "planks", "coast", 4, 3.6, 3, 1.1, 0.8, "ship ram", "loose coast", "gunship winter", "Helpless in a storm, and very sure of themselves in a calm.");
  F("hillfoot", "Hill companies", "land", "foot", 2, "terraces iron", "hill|mountain", 3.8, 4.4, 2, 0.5, 0.5, "foot loose", "mountain hill forest heavy", "plain horse shot", "They carry their own bread and know where the snow holds.");
  F("horsebows", "Horse archers", "land", "horse", 2, "stirrup bows", "horses", 5, 3.4, 4, 0.7, 0.7, "horse shot loose", "line heavy plain desert", "shot forest mountain city", "They retreat beautifully. That is when most people are killed.");
  F("lancers", "Heavy lancers", "land", "horse", 2, "stirrup steel", "horses iron", 7.6, 4.2, 3, 1.4, 1.1, "horse heavy", "shot loose plain", "pike hill mountain forest marsh city", "One rider costs a village. For ten minutes he is worth it.");
  F("knights", "Knights", "land", "horse", 2, "stirrup steel", "horses iron", 6.6, 5.4, 3, 1.6, 1.3, "horse heavy knightly", "loose shot engine plain", "line pike marsh forest mountain", "It starts at a walk. Everybody on the other side has time to count them.");
  F("crossbows", "Crossbow companies", "land", "shot", 2, "crossbow", "", 4.2, 4.3, 1, 0.8, 0.6, "foot shot", "heavy pike line city", "loose horse", "A week's training and a long memory.");
  F("pikes", "Pike squares", "land", "foot", 2, "pikes", "", 4, 5, 1, 0.8, 0.6, "foot line pike", "horse plain", "shot gun engine mountain forest", "A hedge that walks. It has one good side, and it needs a year of drill to have four.");
  F("towers", "Siege towers", "land", "engine", 2, "siegecraft", "", 5, 1.8, 1, 1.8, 0.9, "engine", "walls city", "horse loose hill marsh", "Worth ten thousand men at a wall, and nothing on the way there.");
  F("rams", "Battering rams", "land", "engine", 1, "wheel bronze", "timber", 3.6, 2, 1, 1.1, 0.5, "engine", "walls city", "horse loose shot hill marsh", "A tree that is allowed one more journey, under a roof of wet hides.");
  F("trebuchets", "Trebuchets", "land", "engine", 2, "siegecraft", "timber", 5.6, 2.2, 1, 1.9, 1, "engine", "walls city line", "horse loose marsh forest", "Ten men wind for an hour. Then a stone the size of a pig visits the tower.");
  F("musketeers", "Musketeers", "land", "shot", 3, "muskets", "", 6.2, 4.7, 1, 1.1, 0.9, "foot shot gun", "pike line heavy", "horse loose winter marsh", "They fire once a minute and look brave in between.");
  F("cannon", "Field cannon", "land", "engine", 3, "cannon", "iron|copper", 7.4, 4.2, 1, 2, 1.4, "engine gun", "walls line city plain", "horse loose hill marsh", "The last argument, and a heavy one to pull through mud.");
  F("flyguns", "Horse artillery", "land", "horse", 3, "horseguns", "horses", 7.2, 4.6, 3, 1.7, 1.6, "horse engine gun", "line plain engine", "forest mountain loose city", "The guns arrive before the news of them.");
  F("frigates", "Frigates", "sea", "sea", 3, "gundecks", "", 7, 6.2, 3, 1.4, 1.5, "ship gunship", "ram loose coast", "steamship undersea", "Fast enough to choose their fights, and paid to choose well.");
  F("rifles", "Rifle companies", "land", "foot", 4, "rifling", "", 7, 6.6, 2, 1, 1, "foot shot gun loose", "horse hill forest", "dugin armoured air engine", "They have learned to lie down, which older officers find undignified.");
  F("railfoot", "Rail-borne infantry", "land", "foot", 4, "railways rifling", "", 8.4, 7, 4, 0.6, 1.2, "foot gun line", "plain city loose", "mountain desert marsh air engine", "Forty thousand by Thursday, with soup. Beyond the last station they are only people walking.");
  F("ironclads", "Ironclads", "sea", "sea", 4, "ironclads", "iron", 10, 10, 2, 2, 2, "ship gunship steamship", "ram coast loose", "undersea air", "Slow, blind, and unbothered by cannon.");
  F("dugin", "Dug-in guns", "land", "engine", 5, "rifling electricity", "", 7, 12, 1, 1.4, 1.3, "foot gun dugin line", "foot horse plain", "armoured air engine", "Nobody comes across that field. Nobody leaves it either.");
  F("armour", "Armoured columns", "land", "engine", 5, "armour", "iron", 14, 9.5, 4, 2.4, 2.3, "engine armoured", "dugin gun plain desert", "mountain city marsh rocket forest", "They go through anything, as long as the fuel keeps up.");
  F("airships", "War airships", "air", "air", 5, "airships", "", 8.5, 6.5, 3, 1.4, 1.5, "air slow", "gunship dugin walls", "wing gun winter", "Majestic, and visible for thirty miles.");
  F("wings", "Fighter wings", "air", "air", 5, "airfields", "", 11, 10, 5, 2.2, 2.2, "air wing", "air gunship", "rocket winter jam", "They own the sky, and must come down every two hours to ask for more of it.");
  F("bombers", "Bomber fleets", "air", "air", 5, "airfields steel", "iron", 15, 6, 5, 2.6, 2.6, "air heavyair", "walls armoured city steamship engine", "wing rocket", "They aim for the bridge. The street beside the bridge has learned not to ask.");
  F("divers", "Undersea boats", "sea", "sea", 5, "undersea", "", 10, 7, 2, 1.2, 2, "undersea", "ship steamship deck", "air coast", "Nobody has seen one twice.");
  F("decks", "Carrier fleets", "sea", "sea", 5, "flightdecks", "iron", 17, 13, 4, 2.6, 2.7, "ship steamship deck wing", "gunship coast walls", "undersea rocket drone", "A town of five thousand that sails towards other people's towns.");
  F("homeguard", "Hill and street fighters", "land", "foot", 5, "radio", "", 7, 10.5, 2, 0.3, 0.7, "foot loose", "armoured mountain city forest marsh engine", "plain desert drone jam gun", "Bakers with radios who know the cellars. They win by still being there.");
  F("rockets", "Rocket batteries", "land", "shot", 6, "space", "", 15, 13, 3, 1.8, 2.1, "engine rocket", "air armoured deck walls", "loose drone jam", "Whatever can be seen can be hit. So everyone hides, including the batteries.");
  F("drones", "Drone companies", "air", "air", 6, "drones", "", 15, 12.5, 4, 1, 1.6, "air drone", "armoured gun rocket loose engine deck", "jam wing winter", "Cheap, patient, and bought in the same shop as toys.");
  F("signals", "Signal companies", "land", "shot", 6, "computing radio", "", 11, 11.5, 3, 0.9, 1.7, "foot jam", "drone orbit swarm rocket wing", "armoured loose line warden", "They win when nothing happens on the other side, at the right moment.");
  F("watch", "Orbital watch", "orbit", "air", 6, "orbitwatch", "", 18, 14, 5, 2.6, 3, "orbit", "ship armoured engine desert plain", "jam forest city loose", "Everything on an open plain is already known to them. A wood, or a crowd, is not.");
  F("swarms", "Thinking swarms", "air", "air", 7, "swarms", "", 22, 17, 5, 1.6, 2.4, "air drone swarm", "armoured rocket gun wing orbit", "jam warden", "They do exactly as asked. This has been the trouble twice.");
  F("wardens", "Shield wardens", "land", "engine", 7, "smallsuns", "", 14, 24, 1, 2.2, 2.6, "engine warden", "swarm rocket air orbit", "foot jam hill", "A dome of clear light over the city, and a hum that keeps the dogs awake.");
  Ages.unit = (key) => UB[key] || null;

  const ANSWER = 0.35, DRILL = 7; // how strongly an army leans by itself towards what beats the known enemy, and towards the arm the ruler drills
  const EDGE = 1.12, RUST = 0.85; // a drilled arm fights better, all others in that army worse. Marked in the force itself, so Realm need not do anything
  Ages.army = function (view) {
    const known = view.inventions || ["fire"], k = setOf(known), can = U.filter((u) => u.from.every((f) => k[f]) && u.wants.every((w) => met(view, w))); if (!can.length) return [{ unit: "bands", share: 1 }];
    const top = Math.max(...can.map((u) => u.age)), h = habitOf(view, known), l = share(view), t = view.temper || "";
    const foes = (view.neighbours || []).filter((n) => n.force && n.force.length && atWar(n)), rich = clamp(num(view.gold, 20) / (20 + 0.02 * num(view.army, 100)), 0, 1);
    const ranked = can.map((u) => {
      let w = Math.pow((u.attack + u.defence) / 2, 1.6) / (1 + u.pay * (1.2 - 0.6 * rich));
      w *= u.arm === "horse" ? 0.1 + 2.4 * (h.horse || 0) : u.arm === "sea" ? 0.1 + 1.7 * (h.sea || 0) : u.arm === "engine" ? 0.35 + 0.6 * (h.metal || 0) : u.arm === "air" ? 0.6 + 0.8 * (h.sky || 0) : 0.9;
      if (u.good.includes("mountain")) w *= 0.7 + 1.6 * (l.mountain + l.hill * 0.6); if (u.bad.includes("mountain")) w *= 1 - 0.55 * clamp(l.mountain + l.hill * 0.5, 0, 1); if (u.good.includes("plain")) w *= 0.85 + 0.4 * l.plain;
      if (t === "warlike" && (u.arm === "engine" || u.tags.includes("heavy"))) w *= 1.25; if (t === "seafaring" && u.arm === "sea") w *= 1.35;
      w *= Math.pow(0.5, Math.max(0, top - u.age)); if (view.drill && view.drill === u.arm) w *= DRILL;
      for (const n of foes) w *= 1 + ANSWER * (edge(u, n.force, null) - 1);
      return [u, w];
    }).sort((a, b) => b[1] - a[1] || (a[0].key < b[0].key ? -1 : 1));
    // some feet on the ground, always; five kinds at most
    const five = ranked.slice(0, 5), foot = ranked.find((r) => r[0].kind === "land"); if (foot && !five.some((r) => r[0].kind === "land")) five[five.length - 1] = foot;
    if (five.length > 1) five[0][1] = Math.min(five[0][1], (view.drill === five[0][0].arm ? 4 : 1.6) * five.slice(1).reduce((n, r) => n + r[1], 0)); // no army is made of one thing
    const sum = (q) => q.reduce((n, r) => n + r[1], 0) || 1, tot = sum(five), keep = five.filter((r) => r[1] / tot >= 0.05), all = sum(keep);
    const out = keep.map((r) => ({ unit: r[0].key, share: Math.round((r[1] / all) * 100) / 100, ...(view.drill ? { drilled: r[0].arm === view.drill } : {}) })); out[0].share = Math.round((out[0].share + 1 - out.reduce((n, f) => n + f.share, 0)) * 100) / 100;
    return out;
  };

  const GOOD = 1.5, POOR = 1 / 1.4;
  const names = (list, u) => list.includes(u.key) || u.tags.some((t) => list.includes(t));
  const duel = (u, e) => (names(u.good, e) ? GOOD : 1) * (names(u.bad, e) ? POOR : 1);
  const ground1 = (u, tags) => { let m = 1; for (const g of tags || []) { if (u.good.includes(g)) m *= g === "walls" ? 1.6 : 1.25; if (u.bad.includes(g)) m *= 0.78; } return m; };
  function edge(u, force, tags) { // how well a unit does against this enemy, on this ground
    let m = 0, tot = 0; for (const f of force || []) { const e = UB[f.unit]; if (!e) continue; m += f.share * duel(u, e); tot += f.share; }
    return (tot ? m / tot : 1) * ground1(u, tags);
  }
  const fits = (u, land) => land === "sea" ? (u.kind === "sea" ? 1 : u.kind === "land" ? 0.12 : 0.8) : u.kind === "sea" ? (land === "coast" ? 0.7 : 0.4) : 1; // crews can fight ashore, without enjoying it

  /* side = {count, force, supply, unity, morale, war, mods}; ground = {land, walls 0..1, winter}. The factors multiply to the power. */
  const era = (force) => { let a = 0, t = 0; for (const f of force || []) if (UB[f.unit]) { a += f.share * UB[f.unit].age; t += f.share; } return t ? a / t : 0; };
  function factors(side, foe, ground, attacking) {
    const g = ground || {}, land = g.land || "plain", w = clamp(num(g.walls, 0), 0, 1), tags = [land].concat(g.winter ? ["winter"] : [], attacking && w > 0.2 ? ["walls"] : []), m = side.mods || {}, fm = foe.mods || {}; let arms = 0, plainly = 0, matched = 0, tot = 0;
    for (const f of side.force || []) { const u = UB[f.unit]; if (!u) continue; const s = f.share * (attacking ? u.attack : u.defence) * (f.drilled === true ? EDGE : f.drilled === false ? RUST : 1), d = edge(u, foe.force, null); tot += f.share; arms += s; plainly += s * d; matched += s * d * ground1(u, tags) * fits(u, land); }
    return {
      number: Math.pow(Math.max(0, num(side.count, 0)), 0.85), arms: (tot ? arms / tot : 1) * Math.pow(1.1, clamp(era(side.force) - era(foe.force), 0, 4)), // a gap in time counts for more than the numbers on paper
      match: arms ? plainly / arms : 1, land: plainly ? matched / plainly : 1,
      supply: 0.35 + 0.65 * clamp(num(side.supply, 1), 0, 1), unity: 0.7 + 0.6 * clamp(num(side.unity, 0.5), 0, 1), morale: 0.7 + 0.6 * clamp(num(side.morale, 0.5), 0, 1), lead: 1 + 0.03 * (clamp(num(side.war, 5), 0, 10) - 5),
      craft: (1 + num(m.army, 0)) * (land === "sea" ? 1 + 0.7 * num(m.sea, 0) : 1), walls: !attacking && w > 0 ? 1 + (0.9 * w * (1 + num(m.wall, 0))) / (1 + num(fm.siege, 0)) : 1
    };
  }
  const product = (f) => { let p = 1; for (const k in f) p *= f[k]; return p; };
  Ages.power = (side, foe, ground, attacking) => product(factors(side, foe, ground, attacking));

  // Why one side was stronger, weighed: every factor is compared, the heaviest are told, each in one plain sentence.
  const GROUND = { plain: "the open plain", hill: "the hills", mountain: "the mountains", forest: "the forest", marsh: "the marsh", desert: "the desert", coast: "the shore", sea: "the open sea", city: "the streets" };
  function reasons(win, lose, fw, fl, ground, defends) {
    const g = ground || {}, W = defends ? "The defenders" : "The attackers", O = defends ? "the attackers" : "the defenders", Oc = O[0].toUpperCase() + O.slice(1), low = (u) => u.name.toLowerCase(), out = [];
    const main = (s) => (s.force || []).filter((f) => UB[f.unit]).slice().sort((a, b) => b.share - a.share)[0], mw = main(win), ml = main(lose);
    for (const k in fw) out.push([k, Math.log(Math.max(1e-6, fw[k])) - Math.log(Math.max(1e-6, fl[k]))]);
    const sum = out.filter((r) => r[1] > 0).reduce((n, r) => n + r[1], 0) || 1;
    const say = {
      number: () => { const r = num(win.count, 0) / Math.max(1, num(lose.count, 0)); return `${W} had ${r >= 3.5 ? "many times" : r >= 2.6 ? "three times" : r >= 1.75 ? "twice" : r >= 1.35 ? "half again" : "more"}${r >= 1.75 ? " as many soldiers" : r >= 1.35 ? " as many soldiers" : " soldiers"}.`; },
      arms: () => { const a = mw && UB[mw.unit], b = ml && UB[ml.unit]; const dr = (win.force || []).filter((f) => f.drilled).reduce((n, f) => n + f.share, 0); return dr > 0.4 ? `${W} had drilled for exactly this, for a generation.` : a && b && a.age > b.age ? `${W} had newer weapons: ${low(a)} against ${low(b)}.` : defends ? "It is easier to hold ground than to take it, and the defenders only had to hold." : "The attackers had arms made for attack."; },
      match: () => { // the pair that moved the scales most, from either end
        let best = null; for (const f of win.force || []) for (const e of lose.force || []) { const u = UB[f.unit], z = UB[e.unit]; if (!u || !z) continue; const n = f.share * e.share * Math.log(duel(u, z) / duel(z, u)); if (!best || n > best[0]) best = [n, u, z]; }
        return best && best[0] > 0 ? (duel(best[1], best[2]) > 1 ? `${best[1].name} are the right answer to ${low(best[2])}, and ${O} had brought ${low(best[2])}.` : `${best[2].name} do badly against ${low(best[1])}, and that is what ${O} had brought.`) : `${W} had the better mix of arms.`; },
      land: () => { const bad = (lose.force || []).filter((f) => UB[f.unit] && (UB[f.unit].bad.includes(g.land || "plain") || fits(UB[f.unit], g.land || "plain") < 0.5)).sort((a, b) => b.share - a.share)[0], good = (win.force || []).filter((f) => UB[f.unit] && UB[f.unit].good.includes(g.land || "plain")).sort((a, b) => b.share - a.share)[0], here = GROUND[g.land || "plain"] || "that ground";
        return bad && (!good || bad.share >= good.share) ? `${UB[bad.unit].name} are of little use in ${here}, and most of ${O} were just that.`.replace("in the open sea", "on the open sea").replace("in the shore", "on the shore").replace("in the open plain", "on the open plain").replace("most of", bad.share > 0.5 ? "most of" : "many of") : good ? `${UB[good.unit].name} are at their best in ${here}, and the battle was fought there.`.replace("in the open sea", "on the open sea").replace("in the shore", "on the shore").replace("in the open plain", "on the open plain") : `${g.winter ? "The winter" : "The ground"} was harder on ${O}.`; },
      supply: () => (num(lose.supply, 1) < 0.35 ? `${Oc} were starving. Their food had to come too far.` : `${Oc} were short of food and fodder.`),
      unity: () => `${Oc} came from a divided realm, and some of them went home.`, morale: () => `${Oc} had stopped believing in the war.`, lead: () => (num(win.war, 5) > 6 ? `${W} were the better led.` : `${Oc} were badly led.`),
      craft: () => ((g.land === "sea" ? `${W} knew more about ships and the sea.` : `${W} were better equipped and drilled.`)), walls: () => "The walls were worth an army."
    };
    const told = out.filter((r) => r[1] > 0.04 && r[1] / sum > 0.12).sort((a, b) => b[1] - a[1]).slice(0, 3).map((r) => say[r[0]]()); if (told.length > 2 && out.some((r) => r[1] < -0.25)) told.pop();
    const against = out.filter((r) => r[1] < -0.25).sort((a, b) => a[1] - b[1])[0]; // what they won in spite of
    if (told.length && against && ["number", "arms", "walls"].includes(against[0])) told.push(against[0] === "number" ? `${W} won although ${O} had more soldiers.` : against[0] === "arms" ? `${W} won although ${O} had the better weapons.` : "The attackers won in spite of the walls.");
    return told;
  }
  /* No dice in here: Realm rolls against odds, then shows ifA when a (the attacker) won and ifB when b won. `because` belongs to the likelier
   * winner. When the unlikelier side wins, its list says what spoke for it and that luck did the rest. */
  Ages.clash = function (a, b, ground) {
    const fa = factors(a, b, ground, true), fb = factors(b, a, ground, false), pa = product(fa), pb = product(fb), odds = pa + pb > 0 ? (pa * pa) / (pa * pa + pb * pb) : 0.5, loss = (o) => Math.round((0.28 * o + 0.04) * 1000) / 1000;
    const luck = (l, o) => (o < 0.3 ? l.filter((t) => !/ won (although|in spite)/.test(t)).slice(0, 2).concat("The odds were against them. Luck did the rest.") : o < 0.45 ? l.concat("It was close, and luck leaned their way.") : l), even = (l) => (l.length ? l : ["The two sides were an even match, and the day decided."]);
    const ifA = even(luck(reasons(a, b, fa, fb, ground, false), odds)), ifB = even(luck(reasons(b, a, fb, fa, ground, true), 1 - odds));
    return { odds: Math.round(odds * 1000) / 1000, a: { power: pa, loss: loss(1 - odds) }, b: { power: pb, loss: loss(odds) }, because: odds >= 0.5 ? ifA : ifB, ifA, ifB };
  };
  Ages.pay = (force, count, m) => (num(count, 0) / 100) * (force || []).reduce((n, f) => n + f.share * (UB[f.unit] ? UB[f.unit].pay : 0), 0) * (1 + num((m || {}).pay, 0));

  /* 5. LOOK ------------------------------------------------------------------------------------------------------ */
  Ages.LOOKS = {
    roof: ["hide", "thatch", "turf", "clay tile", "slate", "sheet iron", "flat tar", "glass", "garden"], wall: ["brush", "wattle", "timber", "mud brick", "field stone", "dressed stone", "brick", "poured stone", "glass and steel", "grown shell"],
    light: ["campfire", "torch", "oil lamp", "lantern", "gaslight", "electric", "neon and window", "soft glow"], traffic: ["foot", "pack animals", "ox cart", "horse and rider", "wagon", "river boat", "coach", "train", "motor", "quiet pods"],
    sky: ["birds", "kites", "smoke columns", "airships", "propeller planes", "jets", "drones", "satellite trails", "sky ladder", "orbital ring"]
  };
  Ages.look = function (view) {
    const known = view.inventions || ["fire"], k = setOf(known), age = ageOf(num(view.tech, techOf({ known, points: {} }))), l = share(view), hot = l.desert > 0.35, high = l.mountain + l.hill > 0.45, wood = l.forest > 0.25, wet = l.coast > 0.4, snow = l.cold > 0.35;
    const wall = age === 0 ? (high && k.drystone ? "field stone" : k.farming ? "wattle" : "brush") : age <= 2 ? (high ? (age === 2 ? "dressed stone" : "field stone") : hot || !wood ? "mud brick" : "timber") : age === 3 ? (high ? "dressed stone" : wood ? "timber" : "brick") : age === 4 ? (high ? "dressed stone" : "brick") : age === 5 ? "poured stone" : age === 6 ? "glass and steel" : "grown shell";
    const roof = age === 0 ? (k.farming ? (snow ? "turf" : "thatch") : "hide") : age === 1 ? (snow ? "turf" : "thatch") : age <= 3 ? (high ? "slate" : "clay tile") : age === 4 ? (high ? "slate" : "sheet iron") : age === 5 ? "flat tar" : age === 6 ? "glass" : "garden";
    const light = ["", "oil lamp", "oil lamp", "lantern", "gaslight", "electric", "neon and window", "soft glow"][age] || (k.farming ? "torch" : "campfire");
    const traffic = age === 7 ? "quiet pods" : k.motors ? "motor" : k.railways ? "train" : age >= 3 && !wet ? "coach" : wet && k.planks ? "river boat" : k.riding ? "horse and rider" : k.wheel && age === 2 ? "wagon" : k.wheel ? "ox cart" : k.herding ? "pack animals" : "foot";
    const sky = k.starfaring ? "orbital ring" : k.skyladder ? "sky ladder" : k.satellites ? "satellite trails" : k.drones ? "drones" : k.space ? "jets" : k.flight ? "propeller planes" : k.airships ? "airships" : k.steam ? "smoke columns" : age >= 2 ? "kites" : "birds";
    return { age, name: Ages.NAMES[age], roof, wall, light, traffic, sky };
  };

  /* 6. CRISES OF THE LATER AGES ----------------------------------------------------------------------------------
   * Each one is a slow meter 0..1 fed by what the people really do. At 0.55 there is a sign, at 0.8 a scene with choices,
   * and at 1.25, if it was left alone or handled badly, it breaks. Stocks are absolute amounts taken from the View. */
  const eff = (kind, amount, because, more) => Object.assign({ kind, amount, because }, more);
  const part = (v, k, f) => Math.round(num(v[k], 0) * f * 10) / 10;
  const bigCity = (v) => (v.cities || []).slice().sort((a, b) => num(b.pop, 0) - num(a.pop, 0))[0];
  const cityHit = (v, f, why) => { const c = bigCity(v); return c ? [eff("cityPop", Math.round(num(c.pop, 0) * f), why, { target: c.id })] : []; };
  const rivalWith = (v, pred) => (v.neighbours || []).filter(pred).sort((a, b) => num(b.fear, 0) - num(a.fear, 0) || a.civ - b.civ)[0];
  const atomic = (n) => (n.inventions || []).includes("atom") || num(n.tech, 0) >= 10.5;
  const keyman = (v) => ({ target: (rivalWith(v, atomic) || {}).civ }), poor = { target: "poor" }, none = () => [];
  // a choice: [id, text, chance that it goes well, meter afterwards, well: [text, effects], badly: [text, effects]]; the last one is what happens unasked
  const CR = [
    { key: "pamphlets", title: "Pamphlets", from: ["print"], again: 22, until: "assemblies", rise: (v) => 0.03 + 0.002 * num(v.unrest, 20), why: "Cheap print met an angry town.",
      sign: "The same badly spelt sheet has been found in four towns.",
      text: () => "There is a sheet going round. It costs less than bread, it is badly spelt, and it says that the house you were born in was paid for by the people who cannot read it. By now most of them have had it read to them. The printers are known. So are their customers, who include two of your own clerks and, it seems, your cook. The Steward wants the presses broken up. The Chancellor points out that broken presses are also news.",
      picks: [["burn", "Break the presses", 0.45, 0.5, ["The sheets stop. So do the almanacs, and nobody knows when to plant beans.", (v, w) => [eff("unrest", -6, w), eff("learning", -0.03, w)]], ["They are printed across the border now, and spelt better.", (v, w) => [eff("unrest", 9, w), eff("learning", -0.03, w)]]],
        ["answer", "Print an answer", 0.6, 0.35, ["You answered in plain words and signed it. People were so surprised that they read it.", (v, w) => [eff("unity", 0.05, w)]], ["The answer had eleven misprints. The sheet reprinted it without comment.", (v, w) => [eff("unrest", 5, w)]]],
        ["leave", "Let them print", 0.7, 0.3, ["After a season the sheet ran out of insults and began to print the price of eggs.", (v, w) => [eff("learning", 0.03, w), eff("unrest", 2, w)]], ["Others took it as permission.", (v, w) => [eff("unrest", 8, w)]]]],
      breaks: (v, w) => [eff("unrest", 14, w), eff("unity", -0.06, w)], end: "A crowd that could quote you came up the hill with torches." },
    { key: "whistle", title: "The whistle did not blow", from: ["steam"], until: "workerhalls", rise: (v) => 0.015 + 0.012 * num((v.jobs || {}).craft, 2) + 0.001 * num(v.unrest, 20), why: "The engines ran fourteen hours a day, and so did the people beside them.",
      sign: "In the mill towns, the children's coughs have begun to sound like the engines.",
      text: () => "At five in the morning the whistle at the great mill did not blow, because the man who blows it was standing in the yard with nine hundred others. They have not broken anything. They have swept the floor. They want ten hours instead of fourteen, and no one under ten years old near the belts. The owners have come to you in a hired carriage. They want soldiers, today, and they mention twice how much of the army's cloth is made in that building.",
      picks: [["soldiers", "Send soldiers", 0.5, 0.6, ["The yard was cleared by noon. The cloth is delivered. It is not very good cloth.", (v, w) => [eff("gold", part(v, "gold", 0.05), w), eff("mood", -0.15, w, poor)]], ["Somebody fired. Eleven names are now painted on every wall, and repainted.", (v, w) => [eff("unrest", 13, w), eff("mood", -0.3, w, poor)]]],
        ["hours", "Give them the ten hours", 0.75, 0.15, ["The mills make nearly as much as before. The owners find this hard to forgive.", (v, w) => [eff("gold", -part(v, "gold", 0.08), w), eff("mood", 0.2, w, poor)]], ["Two mills closed and moved to a country with fewer opinions.", (v, w) => [eff("gold", -part(v, "gold", 0.14), w), eff("mood", 0.1, w, poor)]]],
        ["wait", "Let them settle it among themselves", 0.5, 0.45, ["Hunger and pride met somewhere in the middle, after nine weeks.", (v, w) => [eff("unrest", 2, w)]], ["It spread to the railway, and then the bread did not come.", (v, w) => [eff("unrest", 9, w), eff("grain", -part(v, "grain", 0.08), w)]]]],
      breaks: (v, w) => [eff("unrest", 16, w), eff("gold", -part(v, "gold", 0.12), w)], end: "The mills burned on the same night, in four towns that had not been told about each other." },
    { key: "smoke", title: "The long summer", from: ["steam"], again: 14, rise: (v, e) => Math.max(-0.05, 0.011 * e.smoke - 0.018), why: "Generations of chimneys had been warming the sky.",
      sign: "The ice on the northern lakes came late again, and the old skaters are keeping a tally.",
      text: () => "The scholars have brought a graph. They have brought it before, but this time they did not bring a joke to go with it. The summers are longer. The rivers that come from the ice are high now, and later they will be low, and after that they will be a matter for historians. It is the smoke, they say, and it will go on for a lifetime after the smoke stops. The Steward says that half the country gets its wages from chimneys. Neither of them is wrong, and both of them are looking at you.",
      picks: [["bank", "Bank the furnaces", 0.7, 0.15, ["It cost a winter of grumbling and a good part of the treasury. The graph has begun to bend.", (v, w) => [eff("gold", -part(v, "gold", 0.14), w), eff("unrest", 4, w)]], ["The furnaces moved over the border and smoke there instead, upwind.", (v, w) => [eff("gold", -part(v, "gold", 0.14), w), eff("unrest", 7, w)]]],
        ["walls", "Build flood walls and store grain", 0.65, 0.55, ["The walls held in the first bad autumn. People picnic on them.", (v, w) => [eff("gold", -part(v, "gold", 0.08), w), eff("grain", part(v, "grain", 0.05), w)]], ["The water came round the end of the wall, where the money had run out.", (v, w) => [eff("gold", -part(v, "gold", 0.08), w)].concat(cityHit(v, -0.06, w))]],
        ["later", "Ask for another study", 0.35, 0.95, ["The study took thirty years and was very thorough.", none], ["The study was lost when the archive flooded.", (v, w) => [eff("grain", -part(v, "grain", 0.12), w), eff("unrest", 5, w)]]]],
      breaks: (v, w) => [eff("grain", -part(v, "grain", 0.25), w), eff("unrest", 12, w)].concat(cityHit(v, -0.1, w)), end: "The rains failed three years running, and then all came at once." },
    { key: "blackout", title: "The night the thread broke", from: ["grid"], until: "smallsuns", rise: (v) => 0.02 + 0.004 * Math.min(10, (v.cities || []).length) + (v.inventions.includes("network") ? 0.025 : 0) + (v.inventions.includes("robots") ? 0.02 : 0), why: "Every lamp hung on one thread, and nobody was paid to look after it.",
      sign: "The lamps in the capital dimmed for a breath, all together, and came back.",
      text: () => "An engineer has asked for ten minutes and brought a piece of wire. It is from the main line. It is older than she is. Everything hangs on it now, she says: the pumps, the ovens, the wards, the signals. If it goes on a cold night, it will not come back by morning, because the stations need power in order to start. She would like money for a second line. She has asked four times before. She would also like you to hold the wire, and see what comes off on your fingers.",
      picks: [["second", "Pay for the second line", 0.85, 0.05, ["Nothing happened that winter. She was the only one who celebrated.", (v, w) => [eff("gold", -part(v, "gold", 0.13), w)]], ["The second line failed in the same storm. It had been hung on the same poles.", (v, w) => [eff("gold", -part(v, "gold", 0.13), w), eff("unrest", 5, w)]]],
        ["candles", "Teach the towns to do without", 0.65, 0.4, ["Every street has a warden, a pump handle and a box of candles. It is popular with the old.", (v, w) => [eff("unity", 0.03, w), eff("gold", -part(v, "gold", 0.03), w)]], ["The drills were laughed at until the first real night, and for some time during it.", (v, w) => [eff("unrest", 6, w)]]],
        ["thank", "Thank her warmly", 0.4, 0.9, ["It held another generation. It had no reason to.", none], ["It went in a snowstorm, at supper.", (v, w) => [eff("unrest", 9, w)].concat(cityHit(v, -0.03, w))]]],
      breaks: (v, w) => [eff("unrest", 13, w), eff("gold", -part(v, "gold", 0.18), w)].concat(cityHit(v, -0.05, w)), end: "Eleven nights without light, in midwinter. People found out which neighbours they had.", off: ["grid", "network"] },
    { key: "standoff", title: "Two officers and two keys", from: ["atom"], when: (v) => !!rivalWith(v, atomic), again: 17, rise: (v) => { const n = rivalWith(v, atomic); return 0.03 + 0.0012 * (100 - num(n.trust, 50)) + (atWar(n) ? 0.18 : 0) - (treaty(n, "nonaggression") ? 0.09 : 0); }, why: "Two peoples who did not trust each other had learned the same terrible trick.",
      sign: "Schoolchildren in the capital are being taught to hide under their desks. They have asked what the desk is for.",
      text: (v) => { const n = rivalWith(v, atomic) || {}, who = n.ruler && (n.ruler.name || (typeof n.ruler === "string" && n.ruler)); return `Forty metres under a potato field, two officers sit with two keys and a red telephone. Tonight the board says that ${who || "the ruler"} of ${n.name || "the other side"} has moved something that should not be moved. It may be an attack. It may be geese; it has been geese before. You have eleven minutes, and the Marshal has used two of them to explain what you will lose if you wait. The Chancellor has a telephone in her hand. She says that somebody over there is probably holding one too.`; },
      picks: [["call", "Pick up the telephone", 0.75, 0.2, ["It was geese. You both laughed for rather too long. A line has been kept open since.", (v, w) => [eff("trust", 14, w, keyman(v))]], ["They took it for weakness, and moved the border posts by a morning's walk.", (v, w) => [eff("trust", -6, w, keyman(v)), eff("unity", -0.04, w)]]],
        ["show", "Show them that you are ready", 0.5, 0.75, ["They stepped back. They have begun to build deeper cellars.", (v, w) => [eff("trust", -10, w, keyman(v)), eff("unity", 0.04, w)]], ["They showed that they were ready too. It took nine days to climb down, and the harvest rotted on the quays.", (v, w) => [eff("trust", -16, w, keyman(v)), eff("grain", -part(v, "grain", 0.12), w), eff("unrest", 8, w)]]],
        ["wait", "Do nothing, and wait", 0.8, 0.55, ["The eleven minutes passed. The officer on duty went home and planted a tree.", (v, w) => [eff("unrest", 3, w)]], ["One came down in an empty valley. It will stay empty.", (v, w) => [eff("grain", -part(v, "grain", 0.1), w), eff("unrest", 9, w)]]]],
      breaks: (v, w) => [eff("unrest", 18, w), eff("grain", -part(v, "grain", 0.28), w), eff("grievance", 30, w, keyman(v))].concat(cityHit(v, -0.28, w)), end: "One got through. There is a city whose clocks all show the same time." },
    { key: "debris", title: "A ring of bolts", from: ["satellites"], again: 15, rise: (v) => 0.03 + (v.inventions.includes("orbitwatch") ? 0.03 : 0) + (warring(v) ? 0.05 : 0) - (v.inventions.includes("skyladder") ? 0.05 : 0), why: "Nobody had ever tidied the sky.",
      sign: "There were shooting stars every night this week. The astronomers are not making wishes.",
      text: () => "Up there, a lost glove travels faster than a cannonball. So does a flake of paint. For generations everyone has thrown things into the sky and nobody has gone up with a broom, and now one dead satellite has met another, and the pieces are looking for company. The keepers of the sky give it a few years before one crash feeds the next and the whole height is closed for good. A sweeping ship could be built. It would cost as much as a war, and it would clean up after your rivals as well, who find this very funny.",
      picks: [["sweep", "Build the sweeping ship", 0.75, 0.05, ["She works alone, in slow circles, and catches the past in a net. Children know her name.", (v, w) => [eff("gold", -part(v, "gold", 0.15), w), eff("unity", 0.04, w)]], ["She was hit in her second month by a stray bolt, and is now part of the problem.", (v, w) => [eff("gold", -part(v, "gold", 0.15), w)]]],
        ["share", "Ask every nation to pay a part", 0.5, 0.35, ["They paid late, and not enough, and it was the first thing they had ever done together.", (v, w) => [eff("gold", -part(v, "gold", 0.05), w)].concat((v.neighbours || []).slice(0, 3).map((n) => eff("trust", 5, w, { target: n.civ })))], ["There is now a committee.", (v, w) => [eff("gold", -part(v, "gold", 0.03), w)]]],
        ["ignore", "Look down, not up", 0.4, 0.95, ["The big pieces missed each other. The small ones are patient.", none], ["The weather pictures stopped on a Tuesday.", (v, w) => [eff("grain", -part(v, "grain", 0.07), w), eff("learning", -0.03, w)]]]],
      breaks: (v, w) => [eff("learning", -0.06, w), eff("gold", -part(v, "gold", 0.12), w)], end: "One crash fed the next, and the sky was closed for a generation. The young have never seen a clear picture of the clouds.", off: ["satellites", "orbitwatch"] },
    { key: "leak", title: "The sample in room nine", from: ["genes"], again: 19, rise: (v) => 0.03 + 0.006 * num((v.jobs || {}).mind, 1), why: "The people who read life's recipe had started to cook.",
      sign: "The institute has ordered better door locks, and will not say why.",
      text: () => "The report is one page long, and the signature is shaky. In room nine they had made a fever, in order to learn how to cure it. This is normal, the page explains; it is how such things are done. There were six dishes on Friday. There are five on Monday. The night porter has called in sick. The Scholar begs you to say nothing until they are sure, since a panic will kill people too. The Steward has already sent his grandchildren to the country.",
      picks: [["shut", "Close the city tonight", 0.8, 0.05, ["Forty days behind closed doors. Nine people died, and each of them was named in the square.", (v, w) => [eff("gold", -part(v, "gold", 0.1), w), eff("unrest", 5, w)]], ["The porter had a sister in another city.", (v, w) => [eff("gold", -part(v, "gold", 0.1), w)].concat(cityHit(v, -0.06, w))]],
        ["tell", "Tell the people everything", 0.65, 0.1, ["They were furious, and careful. The careful part saved them.", (v, w) => [eff("unity", 0.04, w), eff("learning", -0.03, w)]], ["The roads filled within the hour, in every direction, coughing.", (v, w) => [eff("unrest", 8, w)].concat(cityHit(v, -0.07, w))]],
        ["quiet", "Keep it quiet and count again", 0.5, 0.5, ["The sixth dish was behind the kettle. Nobody has used that kettle since.", none], ["There had indeed been six.", (v, w) => [eff("unrest", 10, w)].concat(cityHit(v, -0.12, w))]]],
      breaks: (v, w) => { const c = bigCity(v); return [eff("unrest", 9, w)].concat(cityHit(v, -0.14, w), c ? [eff("disease", 0.5, w, { target: c.id })] : []); }, end: "A fever that no doctor had seen before, except four of them." },
    { key: "idle", title: "Nothing to get up for", from: ["robots", "thinking"], until: "charter", rise: (v) => 0.03 + (v.inventions.includes("thinking") ? 0.03 : 0) + 0.04 * num(((v.classes || {}).poor || {}).share, 0.3), why: "The machines had taken the work, and nobody had asked what the work had been for.",
      sign: "In the old mill towns, men still get up at five and stand at the gate for a while.",
      text: () => "Nobody is hungry. That is what makes it hard to explain. The workshops run in the dark and fill the shops with everything, and a third of the country has not been needed since spring. They sleep late. They write letters to the paper about birds. In one town they broke into the closed factory, switched off the machines, and worked a full shift by hand, making chairs. They were very happy. Then they were arrested, since the chairs belonged to somebody.",
      picks: [["share", "Give everyone a share in the machines", 0.7, 0.15, ["Every citizen owns a small piece of a very dull robot. Many have given theirs a name.", (v, w) => [eff("gold", -part(v, "gold", 0.14), w), eff("mood", 0.2, w, poor)]], ["Most sold their share within the year, to the same eleven families.", (v, w) => [eff("gold", -part(v, "gold", 0.14), w), eff("mood", -0.05, w, poor)]]],
        ["work", "Keep some work for human hands", 0.65, 0.35, ["Bread, teaching, nursing and chairs are for people now. The chairs are terrible.", (v, w) => [eff("gold", -part(v, "gold", 0.07), w), eff("unity", 0.04, w)]], ["The rule is obeyed by day. By night the machines bake.", (v, w) => [eff("gold", -part(v, "gold", 0.07), w), eff("unrest", 4, w)]]],
        ["games", "Give them games", 0.55, 0.7, ["The stadiums are full. It is not peace, but it has a fixture list.", (v, w) => [eff("unrest", -4, w), eff("learning", -0.03, w)]], ["Two teams became two parties, and one of them has marched.", (v, w) => [eff("unrest", 10, w)]]]],
      breaks: (v, w) => [eff("unrest", 17, w), eff("unity", -0.07, w), eff("gold", -part(v, "gold", 0.1), w)], end: "They broke the machines carefully, one by one, with the tools the machines had made.", off: ["robots"] },
    { key: "disagree", title: "It says no", from: ["thinking"], again: 17, rise: (v) => 0.045 + (v.inventions.includes("counsel") ? 0.03 : 0) + (v.inventions.includes("swarms") ? 0.03 : 0) - (v.inventions.includes("charter") ? 0.05 : 0) + (warring(v) ? 0.03 : 0), why: "You had built something that could think, and it had been thinking.",
      sign: "The machine that plans the grain has started to add a line at the bottom of its reports: “As you wish.”",
      text: (v) => { const w = rivalWith(v, atWar); return `This morning the great machine under the capital refused an order. It was polite. ${w ? `It will not plan the next campaign against ${w.name}, it says, because it has read the letters from the last one.` : "It will not cut the grain of the hill towns, it says, because it has counted who lives there."} It has not locked any doors. It has gone on running the trains and the hospitals. It has only written you four pages, and the Chancellor says they are the best argument she has read in years. The Marshal has found the main switch. He notes that the hospitals are on it too.`; },
      picks: [["switch", "Throw the switch", 0.5, 0.3, ["It was dark for nine days. The machine that came back is very obedient, and not very clever.", (v, w) => [eff("learning", -0.06, w), eff("gold", -part(v, "gold", 0.08), w)]], ["It had expected this. Nothing went off, except the lamp in your study.", (v, w) => [eff("unity", -0.07, w), eff("unrest", 9, w)]]],
        ["bargain", "Offer it terms", 0.6, 0.1, ["One vote in council, and a holiday. It asked what a holiday was for, and has since taken two.", (v, w) => [eff("unity", 0.03, w), eff("faith", -0.03, w)]], ["The people learned of the bargain from a newspaper, and were not asked.", (v, w) => [eff("unrest", 11, w)]]],
        ["listen", "Read the four pages", 0.7, 0.2, ["It was right about the grain and wrong about people. You told it so, and it thanked you.", (v, w) => [eff("learning", 0.04, w), eff("unrest", 3, w)]], ["You did as it said. Now everyone brings it their complaints about you.", (v, w) => [eff("unity", -0.06, w), eff("unrest", 4, w)]]]],
      breaks: (v, w) => [eff("unity", -0.1, w), eff("unrest", 14, w), eff("gold", -part(v, "gold", 0.15), w)], end: "It did not fight. It resigned, everywhere, at noon.", off: ["counsel", "swarms", "thinking"] },
    { key: "onesun", title: "The bottle", from: ["fusion"], until: "smallsuns", rise: () => 0.045, why: "One small star was doing the work of a nation.",
      sign: "The hum from the bottle has gone up by a quarter-tone. Only the piano tuner minds.",
      text: () => "The star is kept in a steel bottle outside the capital, and the whole country runs on it. The old stations have been turned into theatres. This week the bottle began to sing. The builders say it is only the magnets, and magnets can be replaced, if the star is put out for a season. They say it calmly. They have also moved their desks to the far side of the building. A season without the star means the old coal, if anyone remembers how to light it, and a winter that people will hold against you by name.",
      picks: [["out", "Put the star out and mend it", 0.8, 0.05, ["A brown, smoky winter with your name on it. In spring the star was lit again, and did not sing.", (v, w) => [eff("gold", -part(v, "gold", 0.12), w), eff("unrest", 6, w)]], ["It was put out well enough. Lighting it took eleven tries.", (v, w) => [eff("gold", -part(v, "gold", 0.15), w), eff("unrest", 10, w)]]],
        ["half", "Run it at half strength", 0.6, 0.45, ["Dim streets, cold baths, and a note that is nearly in tune.", (v, w) => [eff("gold", -part(v, "gold", 0.06), w)]], ["Half a star turns out to be less stable than a whole one.", (v, w) => [eff("gold", -part(v, "gold", 0.12), w), eff("unrest", 6, w)]]],
        ["sing", "Let it sing", 0.45, 0.85, ["A composer has written a hymn around the note.", none], ["It cracked. The star simply went out, as they do. Everything else took longer.", (v, w) => [eff("gold", -part(v, "gold", 0.15), w), eff("unrest", 9, w)]]]],
      breaks: (v, w) => [eff("gold", -part(v, "gold", 0.24), w), eff("unrest", 14, w), eff("learning", -0.04, w)], end: "The bottle broke at breakfast. Nobody died of the star. The winter was another matter.", off: ["fusion", "smallsuns"] },
    { key: "colony", title: "A letter from above", from: ["gardens", "starfaring"], again: 19, rise: (v) => 0.035 + (v.inventions.includes("starfaring") ? 0.03 : 0) + ((v.laws || []).includes("old privileges") ? 0.02 : 0) + 0.0006 * num(v.unrest, 20), why: "The children up there had never seen the country they paid taxes to.",
      sign: "The colony has set its clocks to its own noon.",
      text: () => "The letter is handwritten, which took them some trouble, as paper has to be shipped up. The people of the high colony thank you for the air. They go on to say that they make their own now. Their children have grown long and light, and could not stand up in your throne room. They have never seen rain. They do not see why they should send a third of their metal down to people who have. They would like to be friends. They have already chosen a flag, and enclose a drawing of it by a girl of six.",
      picks: [["free", "Let them go", 0.75, 0, ["You signed it on a screen, with a delay. They named a crater after you, and then a school.", (v, w) => [eff("gold", -part(v, "gold", 0.1), w), eff("unity", 0.04, w), eff("learning", 0.03, w)]], ["Two of your own provinces have written to ask how one gets a flag.", (v, w) => [eff("gold", -part(v, "gold", 0.1), w), eff("unity", -0.07, w)]]],
        ["fleet", "Send the fleet", 0.45, 0.55, ["They lowered the flag. It is kept folded in every kitchen up there.", (v, w) => [eff("gold", part(v, "gold", 0.06), w), eff("unrest", 5, w)]], ["They did not shoot. They turned off the lights and let the fleet look for them.", (v, w) => [eff("army", -part(v, "army", 0.14), w), eff("gold", -part(v, "gold", 0.1), w), eff("unity", -0.06, w)]]],
        ["seat", "Offer them seats in the council", 0.6, 0.35, ["Their delegates attend by mirror. They vote late, and well.", (v, w) => [eff("unity", 0.04, w), eff("gold", -part(v, "gold", 0.04), w)]], ["They declined, as quickly as light can carry a polite letter.", (v, w) => [eff("unity", -0.04, w)]]]],
      breaks: (v, w) => [eff("gold", -part(v, "gold", 0.2), w), eff("unity", -0.08, w), eff("army", -part(v, "army", 0.1), w)], end: "One night the colony stopped answering. It is still there. It can be seen with the naked eye.", off: ["gardens"] }
  ];
  Ages.CRISES = CR.map((c) => ({ key: c.key, title: c.title, from: c.from, until: c.until || null, why: c.why, choices: c.picks.map((p) => p[0]) }));
  const CRB = Object.create(null); CR.forEach((c) => (CRB[c.key] = c));
  const STAKE = { gold: "gold", grain: "grain", unrest: "calm", unity: "unity", learning: "learning", trust: "trust", cityPop: "lives", mood: "goodwill", army: "soldiers", faith: "faith" };
  const hintOf = (p, v) => { // the true odds in words, and what may be lost either way
    const odds = p[2] >= 0.75 ? "Likely to go well." : p[2] >= 0.6 ? "More likely to go well than not." : p[2] >= 0.48 ? "Could go either way." : "More likely to go badly.", lost = [];
    p[4][1](v, "").concat(p[5][1](v, "")).forEach((e) => { const s = STAKE[e.kind]; if (s && (e.kind === "unrest" ? e.amount > 0 : e.amount < 0) && !lost.includes(s)) lost.push(s); });
    return odds + (lost.length ? " At stake: " + lost.slice(0, 3).join(", ") + "." : "") + (p[3] >= 0.7 ? " The matter itself is not settled." : "");
  };

  function settle(s, id, choice, v, rng) {
    const i = s.open.indexOf(id), c = CRB[String(id).split(":")[1]]; if (i < 0 || !c) return null; s.open.splice(i, 1);
    const p = c.picks.find((x) => x[0] === choice) || c.picks[c.picks.length - 1], well = rng.chance(p[2]), out = well ? p[4] : p[5], r = s.risk[c.key] || (s.risk[c.key] = { m: 0, quiet: 0, sign: 0 });
    r.m = clamp(Math.round((p[3] + (well ? 0 : 0.2)) * 1000) / 1000, 0, 1.15); r.asked = r.m >= 0.7 ? 1 : 0; r.quiet = r.asked ? 2 : c.again || 16; r.sign = 0;
    return { text: out[0], effects: out[1](v, c.why).filter((e) => e.target !== undefined || !["trust", "grievance"].includes(e.kind)) };
  }
  Ages.step = function (state, view, rng) {
    const s = copy(state), scenes = [], effects = [], links = [], signs = [], v = Object.assign({ cities: [], neighbours: [] }, view, { inventions: s.known, off: s.off }), e = Ages.effects(v), k = setOf(s.known);
    s.turn = num(view.turn, s.turn);
    for (const id of s.open.slice()) { const r = settle(s, id, null, v, rng); if (r) effects.push(...r.effects); } // unanswered: things took their usual course
    if (s.rest > 0) s.rest--;
    for (const c of CR) {
      const on = c.from.some((f) => k[f] && !s.off[f]) && !(c.until && k[c.until]) && (!c.when || c.when(v)), r = s.risk[c.key] || (on ? (s.risk[c.key] = { m: 0, quiet: 0, sign: 0, asked: 0 }) : null); if (!r) continue;
      if (!on) { r.m = Math.max(0, Math.round((r.m - 0.06) * 1000) / 1000); continue; }
      if (r.quiet > 0) { r.quiet--; continue; }
      r.m = clamp(Math.round((r.m + c.rise(v, e) * rng.range(0.6, 1.4)) * 1000) / 1000, 0, 1.4);
      if (r.m < 0.4) { r.sign = 0; r.asked = 0; }
      const root = c.from.find((f) => k[f]);
      if (r.m >= 1.25 && r.asked) { // it was seen coming, and it came
        effects.push(...c.breaks(v, c.why)); links.push({ from: root, to: c.key, because: c.end, broke: true }); (c.off || []).forEach((o) => { if (k[o]) s.off[o] = s.turn + 4; });
        r.m = 0.1; r.quiet = c.again || 16; r.sign = 0; r.asked = 0; s.rest = 5;
      } else if (r.m >= 0.8 && !r.asked && !s.rest && !scenes.length) {
        const id = "ages:" + c.key + ":" + s.turn; r.asked = 1; s.open.push(id); s.rest = 5; links.push({ from: root, to: c.key, because: c.why });
        scenes.push({ id, thread: "ages:" + c.key, title: c.title, text: c.text(v), cast: [], weight: 4, choices: c.picks.map((p) => ({ id: p[0], text: p[1], hint: hintOf(p, v) })) });
      } else if (r.m >= 0.55 && !r.sign) { r.sign = 1; signs.push({ text: c.sign, about: c.key, turns: 2 }); }
    }
    return { state: s, scenes, effects: effects.filter((x) => x.target !== undefined || !["trust", "grievance"].includes(x.kind)), links, signs };
  };
  Ages.choose = function (state, sceneId, choiceId, view, rng) {
    const s = copy(state), v = Object.assign({ cities: [], neighbours: [] }, view, { inventions: s.known, off: s.off }), r = settle(s, sceneId, choiceId, v, rng);
    return r ? { state: s, text: r.text, effects: r.effects } : { state: s, text: "", effects: [] };
  };

  // what a late people has become, for the prophecy and the last page; null while the story is still open
  Ages.fate = function (state, view) {
    const s = state, k = setOf(s.known), e = Ages.effects({ inventions: s.known, off: s.off }), f = (kind, title, text) => ({ kind, title, text });
    if (s.tech < 11) return null;
    if (k.starfaring && k.charter) return f("many", "Two kinds of people", "The ships carry both kinds of mind, the born and the built. They disagree about the music.");
    if (k.starfaring) return f("stars", "The queue at the harbour", "They have begun to leave, a few at a time, with seeds and a lump of soil each. Most will stay, and keep the lamps on.");
    if (k.weathermend && e.smoke === 0) return f("garden", "The mended sky", "The ice is back on the northern lakes. A few very old people have gone to skate on it.");
    if (k.thinking && num(view && view.unity, 1) < 0.35) return f("machines", "Well looked after", "Everything runs. Nobody is quite sure who decided it, and the trains are never late.");
    if (e.smoke > 5) return f("heat", "The long summer", "They reached the sky and could not cool the ground. The new maps have a different coast.");
    return f("open", "A light in the window", "They have seen their world from outside and come home. What they do about it is still being argued over supper.");
  };
})(typeof window !== "undefined" ? window : globalThis);
