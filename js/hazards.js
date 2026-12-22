// Disasters as chain reactions. Nobody writes a chain here. Every city carries about thirty small quantities (dryness, vermin,
// silt, debt of repair ...). RULES let them push each other a little every tick; the player's decisions, buildings, laws and the
// weather push too. When a quantity gets high enough, a hazard may break out, and its aftermath pushes other quantities.
// Every push remembers its source, so each happening knows its true causes: that is the chain.
//
// land (one per tick, from Realm; "?" = optional, with a safe default):
//   { year, turn, climate?: {wet: -1..1, warm: -1..1},
//     civs: [{ civ, name, people, grain, need, gold, army, jobs:{farm,craft,army,mind,faith}, laws:[key], atWar?: bool }],
//     cities: [{ id, civ, name, pop, site: AEON.Hazards.site(world, cell), room?, buildings:[key], routes?:[cityId],
//                besieged?: civId|null, uses?:[resource key], forest?: 0..1 }] }           living cities only, any order
//   grain and need as in View (need = food per turn). site() is static: compute it once per city and keep it.
//
// step(peril, land, rng) -> { peril, effects, links, signs, marks, happenings }; the old peril is never changed.
//   happenings: [{id, year, civ, city, cell, kind, title, text, weight 1..5, good, quiet}]; links: [{from, to, because}] between
//   their ids. quiet = a step in a chain (rats, bare slopes, a full granary) for why(), not news.
//   signs: [{id, civ, city, cell, text, about, turns, help:[text]}].
//   Effects: grain, gold, army, cityPop, migrants = whole signed numbers; unrest = points; mood, unity, learning, faith, forest,
//   soil, herd, disease = signed parts of 0..1; building {target: city, what}; wall and route {target: city, amount: -1, turns}.
//
// flow(peril, land, dt, rng, works) is the same world in flowing time (js/reign.js), for a peril from start({seed, live: true}). dt in years.
//   land as above, but need = food per YEAR; jobs, laws, gold, army may be missing; civs[].vows? = decrees with consequences
//   ('no fish', 'no felling', 'no killing', 'holy cats', 'no digging'). works = [{kind, city, amount 0..1, order?, from?: cityId, what?: building}]: what people
//   have done on orders since the last call; kinds in AEON.Hazards.works. Each happening also has line (one sentence), because, and work and
//   order: the work and the order it grew from, or null. Signs also have line and ask {text, work}. wall and route effects carry years.
// why(peril, id) -> [{id, year, text, because}] nearest first. now(peril, civ) -> {states, signs, big} for one nation.
// brief(peril, civ?) -> {chains:[{id, kind, civ, city, year, text, links:[{id, text, because}]}], signs:[{id, civ, city, about, text}]}, for Muse.
(function (root) {
  const A = (root.AEON = root.AEON || {});
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), c01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const PER_TURN = 3, KEEP = 600, HI = 0.5, LO = 0.28, FAINT = 0.12; // below FAINT nobody asks where a thing came from

  // ---- quantities: share lost per tick, then title and text for the moment the quantity becomes plain to see -----------------
  const QUANT = {
    dry: [0.5], wet: [0.5], cold: [0.45], wind: [0.45], strain: [0], heat: [0], fright: [0.24], drift: [0.35], bared: [0.32], immune: [0.12],
    fuel: [0.2, "Tinder", ["At {city} people had begun to sniff for smoke before they said good morning.", "Everything at {city} that could burn was stacked beside something else that could."]],
    bare: [0.1, "Bare slopes", ["The slopes above {city} stood bare.", "Above {city} there were more stumps than trees."]],
    silt: [0.16, "Mud in the river", ["The river at {city} ran brown and shallow.", "Boats at {city} began to touch bottom where there had been no bottom."]],
    marsh: [0.15, "A new marsh", ["The low fields at {city} turned to marsh.", "Below {city} the water stopped choosing a bed and lay down everywhere."]],
    gnats: [0.35, "Gnats", ["The evenings at {city} began to whine.", "At {city} nobody sat outside after sunset any more."]],
    foul: [0.25, "Bad water", ["The water at {city} had a taste, and people had stopped agreeing on what of.", "The wells at {city} smelled of the street."]],
    glut: [0.35, "Grain to the beams", ["The stores at {city} were full to the beams.", "At {city} grain was kept in the lofts, in the baths and under the beds."]],
    lean: [0.24, "Thin soup", ["At {city} the soup was thin enough to read through.", "Belts at {city} were given a new hole."]],
    vermin: [0.22, "Rats", ["The rats of {city} stopped running away.", "At {city} they hung the bread from the ceiling, and the rats learned the rope."]],
    cats: [0.14, "Cats", ["{city} filled up with cats.", "Every doorstep in {city} had its cat, and every cat had a second doorstep."]],
    sick: [0.3, "Coughing", ["There was coughing in every lane of {city}.", "The healers of {city} ran out of answers, then of thyme."]],
    taint: [0.28, "Sick cattle", ["The cattle at {city} stood with their heads down.", "The herdsmen of {city} stopped naming the calves."]],
    thin: [0.14, "Empty pastures", ["The pastures at {city} were almost empty.", "At {city} the bells hung in the byre with nobody to wear them."]],
    wolves: [0.2, "Wolves", ["Wolves came down to the edge of {city}.", "The dogs of {city} asked to come inside."]],
    bees: [0.2, "Bees", ["There were bees in every hollow trunk around {city}.", "The hills at {city} hummed."]],
    eggs: [0.25, "Eggs in the ground", ["The bare ground at {city} was full of locust eggs.", "Children at {city} dug up locust eggs by the cupful and were told to put them down."]],
    rot: [0.36, "Damp in the crop", ["Grey fur grew on the grain at {city}.", "The fields at {city} smelled of cellar."]],
    rich: [0.13, "Black soil", ["The soil at {city} turned black and generous.", "At {city} a walking stick left in the ground was said to have put out leaves."]],
    ash: [0.5, "Ash", ["Ash lay on the roofs of {city}.", "At {city} the washing came in greyer than it went out."]],
    panic: [0.32, "Fear in the streets", ["People at {city} began to see meaning in things.", "At {city} three people had the same dream, or said so after hearing the first."]],
    pilgrims: [0.32, "Pilgrims", ["Pilgrims filled the roads to {city}.", "At {city} strangers asked the way to the holy place and slept wherever they were told."]],
    debt: [0.1, "Nothing mended", ["Things at {city} were propped up with other things.", "The ditches and dikes of {city} were on the list. It was a long list."]],
    crowd: [0.25, "No room", ["{city} was sleeping in shifts.", "In {city} one could borrow salt from a neighbour without getting up."]],
    deep: [0.07, "Deep diggings", ["The mine at {city} had gone deeper than its maps.", "The miners of {city} could no longer hear the dinner bell."]],
  };
  const QK = Object.keys(QUANT), QI = {}, NQ = QK.length, DEC = QK.map((k) => QUANT[k][0]);
  QK.forEach((k, i) => (QI[k] = i));

  // ---- facts: what people decided, built, or where they live. [value(city, nation, site), title, text] -------------------------
  let LIVE = false; const JOBS = { farm: 5, craft: 2, army: 1, mind: 1, faith: 1 }; // LIVE: flow() is running, and need is food per year
  const has = (l, k) => (l && l.indexOf(k) >= 0 ? 1 : 0);
  const bld = (k) => (c) => has(c.buildings, k), law = (k) => (c, n) => has(n.laws, k);
  const mines = (c) => (c.uses ? (has(c.uses, "copper") || has(c.uses, "iron") || has(c.uses, "coal") ? 1 : has(c.uses, "salt") || has(c.uses, "stone") ? 0.5 : 0) : 0);
  const store = (n) => n.grain / Math.max(1, n.need) / (LIVE ? 1.6 : 1), job = (n, k) => (n.jobs ? +n.jobs[k] || 0 : JOBS[k]), load = (c) => c.pop / (c.room || c.pop * 2 + 1);
  const FACT = {
    full: [(c, n) => c01((store(n) - 0.45) / 0.8), "A full granary", ["The harvests were kept, and the granary at {city} was filled to the top.", "At {city} grain was put by, year after year, well past what anyone could eat."]],
    empty: [(c, n) => c01(((LIVE ? 0.12 : 0.3) - store(n)) / (LIVE ? 0.12 : 0.3)), "Empty stores", ["The stores at {city} were let run down to the boards."]],
    granary: [bld("granary"), "The granary", ["A great granary was built at {city}."]],
    harbour: [bld("harbour"), "The harbour", ["A harbour was built at {city}, and the world began to call in."]],
    temple: [bld("temple"), "The temple", ["A temple was built at {city}."]],
    school: [bld("school"), "The school", ["A school was opened at {city}."]],
    market: [bld("market"), "The market", ["A market was opened at {city}."]],
    walls: [bld("walls"), "The walls", ["Walls were built around {city}, and everybody moved inside them."]],
    wonder: [bld("wonder"), "The wonder", ["Something very large was built at {city}, mostly to be looked at."]],
    open: [law("open gates"), "Open gates", ["The gates were ordered to stand open."]],
    closed: [law("closed gates"), "Closed gates", ["The gates were ordered shut."]],
    reform: [law("land reform"), "Land for everyone", ["The land was shared out in small fields."]],
    oldpriv: [law("old privileges"), "Old privileges", ["The great houses were confirmed in their old privileges, one of which was not paying for ditches."]],
    levy: [law("levy"), "The levy", ["The young men were called up for the levy."]],
    guilds: [law("free guilds"), "Free guilds", ["The guilds were set free to run their own affairs."]],
    tithe: [law("temple tithe"), "The tithe", ["The temples were given a tenth of every harvest."]],
    schools: [law("schools for all"), "Schools for all", ["It was ordered that every child should learn to read."]],
    mended: [(c, n) => c01((job(n, "craft") - 1) / 2), "Hands for repairs", ["Two in ten and more were set to building and mending."]],
    neglect: [(c, n) => c01((1.6 - job(n, "craft")) / 1.6), "No hands to spare", ["Hardly anyone was spared for mending things."]],
    onecrop: [(c, n) => c01((job(n, "farm") - 5) / 3), "Fields everywhere", ["Most hands were sent to the fields, and nearly every field was sown with the same crop."]],
    soldiers: [(c, n) => c01((job(n, "army") - 1) / 3), "The army grows", ["More hands were given spears."]],
    priests: [(c, n) => c01((job(n, "faith") - 1) / 2), "More priests", ["More hands were given to the temples."]],
    scholars: [(c, n) => c01((job(n, "mind") - 1) / 2), "People who write things down", ["People were paid to look at things and write them down."]],
    war: [(c, n) => (n.atWar ? 1 : 0), "The war", ["There was a war on."]],
    siege: [(c) => (c.besieged != null ? 1 : 0), "The siege", ["{city} was besieged."]],
    felling: [(c, n, s) => (s.woods < 0.15 ? 0 : c.forest != null ? c01((s.woods - c.forest) / s.woods) : c01(0.65 * has(c.uses, "timber") + 0.3 * has(c.buildings, "harbour") + 0.25 * has(c.buildings, "wonder") + 0.35 * c01((job(n, "craft") - 1) / 3) + 0.4 * c01(load(c) - 0.6))), "The felling", ["The woods above {city} were felled for beams, boats and firewood."]],
    mining: [mines, "The mine", ["A mine was opened at {city}, and it paid."]],
    packed: [(c) => c01((load(c) - 0.65) / 0.6), "A growing city", ["{city} grew faster than its streets."]],
    nofish: [(c, n) => has(n.vows, "no fish"), "The fish are safe", ["It was decreed that no fish be eaten."]],
    nofell: [(c, n) => has(n.vows, "no felling"), "No axe", ["It was decreed that no tree be cut."]],
    nokill: [(c, n) => has(n.vows, "no killing"), "Nothing may be killed", ["It was decreed that nothing be killed, however small."]],
    holycats: [(c, n) => has(n.vows, "holy cats"), "Holy cats", ["It was decreed that cats are holy. The cats let it pass without comment."]],
    nodig: [(c, n) => has(n.vows, "no digging"), "No spade", ["It was decreed that the ground be left in peace."]],
    // the weather and the ground: one node per region
    drought: [0, "Dry years", ["Dry years settled over the country around {city}.", "Around {city} the rain clouds came, looked, and went on."]],
    rain: [0, "Wet years", ["It rained on the country around {city}, and went on raining.", "Around {city} the wet years came, and the moss was pleased."]],
    frost: [0, "Cold years", ["Cold years came to the country around {city}.", "Around {city} the first snow fell on people still carrying in the hay."]],
    gales: [0, "Windy years", ["The winds were bad around {city}, year after year."]],
    warm: [0, "Warm years", ["The world grew a little warmer."]],
    ground: [0, "The ground", ["Far under {city} two pieces of the world leaned on each other."]],
    mountain: [0, "The mountain", ["The mountain near {city} had been quiet for longer than anyone had been counting."]],
  };
  const FK = Object.keys(FACT), FI = {}, NF = FK.length; FK.forEach((k, i) => (FI[k] = i));
  const WEATHER = FI.drought; // facts from here on belong to the region, not to the city

  // ---- rules: [from, to, strength, because, gate?]. strength = where the target settles if this source alone is at 1.
  // from: "q" a quantity here, "f:" a fact, "r:" the same quantity in the trade partner where it is worst ({from}).
  const coast = (c) => c.site.coast, river = (c) => c.site.river, slope = (c) => c.site.slope, woods = (c) => c.site.woods, grass = (c) => c.site.grass;
  const herd = (c) => c.site.grass * (1 - c.q[QI.thin]), port = (c) => c.site.coast * (0.3 + 0.7 * has(c.src.buildings, "harbour"));
  const traded = (c) => (c.nb.length ? 1 : 0), low = (c) => Math.max(c.site.river, c.site.wetland) * (1 - 0.5 * c.site.slope), veg = (c) => Math.max(0.35, c.site.woods);
  const RULES = [
    // weather
    ["f:drought", "dry", 1, "The rain stayed away."],
    ["f:rain", "dry", -0.8, "The rain came back."],
    ["f:rain", "wet", 0.75, "It rained, and then it rained on top of that."],
    ["f:drought", "wet", -0.5, "The river had shrunk to a suggestion."],
    ["f:frost", "cold", 1.1, "The winters came early and stayed for spring."],
    ["f:gales", "wind", 1, "The wind did not let up.", coast],
    ["f:warm", "gnats", 0.2, "The evenings had grown warm enough for them."],
    ["f:warm", "dry", 0.15, "The summers had grown longer."],
    ["cold", "wet", 0.3, "All the snow melted in the same week.", river],
    ["cold", "vermin", -0.5, "The cold killed the rats in the walls."],
    ["cold", "gnats", -0.6, "The frost took the gnats."],
    ["cold", "eggs", -0.8, "The frost went deep enough to kill the eggs in the ground."],
    ["cold", "bare", 0.2, "The nearest trees went into the stoves.", woods],
    ["cold", "wolves", 0.45, "There was nothing left to eat in the hills."],
    ["cold", "bees", -0.4, "The hives froze."],
    ["cold", "crowd", 0.12, "Everybody moved in with whoever had a stove."],
    // wood, water, mud
    ["dry", "fuel", 0.55, "The woods dried out.", veg],
    ["wet", "fuel", -0.6, "Everything was too wet to burn."],
    ["f:felling", "fuel", 0.25, "The loggers had left their branches lying.", woods],
    ["glut", "fuel", 0.18, "Straw and grain were stacked in every yard."],
    ["crowd", "fuel", 0.25, "The houses stood so close that they shared their thatch."],
    ["debt", "fuel", 0.2, "The chimneys had not been swept."],
    ["f:guilds", "fuel", 0.16, "Every guild had lit its own forge."],
    ["f:felling", "bare", 0.5, "The trees above the city had been cut."],
    ["f:mining", "bare", 0.2, "The mine ate pit props.", woods],
    ["lean", "bare", 0.2, "Hungry people ploughed the slopes as well.", slope],
    ["f:onecrop", "bare", 0.2, "The fields had been pushed up the hillside.", slope],
    ["thin", "bare", -0.3, "With the goats gone, the saplings lived long enough to become trees."],
    ["wolves", "bare", -0.2, "The wolves ate the deer that had been eating the young trees."],
    ["bare", "wet", 0.35, "Nothing was left on the slopes to hold the rain back.", (c) => river(c) * (0.4 + slope(c)) * c01(c.q[QI.wet] * 3)],
    ["bare", "silt", 0.65, "The soil of the bare slopes went down the river.", river],
    ["dry", "silt", 0.18, "The river was too weak to carry its mud away.", river],
    ["silt", "marsh", 0.7, "The river lost its way in its own mud.", low],
    ["wet", "marsh", 0.35, "The water had nowhere to go.", low],
    ["debt", "marsh", 0.3, "Nobody had cleared the ditches.", low],
    ["dry", "marsh", -0.5, "The dry years emptied the marsh."],
    ["f:mended", "marsh", -0.3, "The ditches were kept clear."],
    ["f:reform", "marsh", -0.2, "Every family with a new wet field dug a drain."],
    ["silt", "rich", 0.6, "The river had left its black mud on the fields.", river],
    ["marsh", "lean", -0.2, "There were eels in the marsh, and people learned to like eels."],
    // gnats and water
    ["marsh", "gnats", 1, "Gnats hatched in the standing water."],
    ["foul", "gnats", 0.15, "Something was living in the cisterns."],
    ["f:mining", "gnats", -0.5, "The green water from the mine killed the gnats along with everything else."],
    ["f:mining", "foul", 0.38, "The mine washed its ore where people drew their water."],
    ["deep", "foul", 0.2, "The deep shafts drained into the wells."],
    ["crowd", "foul", 0.3, "Too many people shared too few wells."],
    ["debt", "foul", 0.25, "The drains had not been cleaned."],
    ["dry", "foul", 0.25, "The wells were down to the last bucket and what lay under it."],
    ["f:siege", "foul", 0.5, "An army camped upstream."],
    ["f:soldiers", "foul", 0.12, "The barracks had been built above the spring."],
    ["ash", "foul", 0.4, "Ash fell into the cisterns."],
    ["wet", "foul", -0.15, "The rain rinsed everything."],
    ["f:school", "foul", -0.25, "The school had taught people to dig the well first and the privy second."],
    ["f:schools", "foul", -0.15, "People could read the notice on the well."],
    ["f:mended", "foul", -0.15, "The drains were kept."],
    // stores, rats, cats, bees
    ["f:full", "glut", 0.8, "More grain had been put by than anyone could eat."],
    ["f:granary", "glut", 0.14, "The great granary was never quite empty."],
    ["f:tithe", "glut", 0.18, "The temple's tenth went into the temple's barn and stayed there."],
    ["f:closed", "glut", 0.2, "With the gates shut, nothing could be sold.", (c) => c01(store(c.n) * 2)],
    ["rich", "glut", 0.3, "The fields gave more than the carts could carry."],
    ["f:empty", "glut", -0.6, "The stores were already empty."],
    ["f:market", "glut", -0.15, "The market sold what was left over."],
    ["pilgrims", "glut", -0.25, "The pilgrims had to be fed."],
    ["glut", "vermin", 0.7, "The rats had found the grain."],
    ["r:vermin", "vermin", 0.3, "Rats came in with the carts from {from}."],
    ["f:harbour", "vermin", 0.12, "Ships brought more than their cargo."],
    ["crowd", "vermin", 0.2, "There was rubbish in every lane."],
    ["cats", "vermin", -0.75, "The cats got to work."],
    ["lean", "vermin", -0.2, "People had begun to eat the rats, and to be polite about it."],
    ["f:mended", "vermin", -0.12, "The granary doors had been made to fit."],
    ["vermin", "cats", 0.95, "A good mouser had become worth a goat.", traded],
    ["f:harbour", "cats", 0.15, "Every ship had a cat, and not every cat sailed again."],
    ["r:cats", "cats", 0.3, "Traders from {from} sold kittens by the sack.", (c) => c01(c.q[QI.vermin] * 2)],
    ["panic", "cats", -0.8, "It was decided that the cats were to blame, and the cats were chased out.", (c) => c01((c.q[QI.panic] - 0.35) * 2)],
    ["cats", "bees", 1.1, "The cats ate the mice that used to dig up the bees' nests.", grass],
    ["bees", "rich", 0.3, "Every blossom got its bee, and every field set seed."],
    ["ash", "bees", -0.6, "The ash choked the flowers."],
    ["f:reform", "bees", 0.15, "Small fields had hedges, and hedges had flowers."],
    ["f:felling", "bees", -0.15, "The hollow trees had been cut."],
    // sickness
    ["vermin", "sick", 0.4, "The rats had fleas, and the fleas were not particular."],
    ["crowd", "sick", 0.32, "One cough went round the whole house."],
    ["foul", "sick", 0.28, "They drank it all the same."],
    ["lean", "sick", 0.35, "Hungry people fall ill easily."],
    ["f:siege", "sick", 0.25, "Nobody could leave, and nobody could wash."],
    ["r:sick", "sick", 0.42, "It came down the road from {from}."],
    ["f:open", "sick", 0.1, "Anyone could walk in, and so could anything they carried."],
    ["f:temple", "sick", 0.06, "They prayed about it together, in one room."],
    ["f:closed", "sick", -0.4, "The gates were shut, and the sickness stood outside with everybody else."],
    ["f:school", "sick", -0.2, "Someone at the school had told them to boil it."],
    ["f:scholars", "sick", -0.15, "Somebody had written down what helped the last time."],
    ["immune", "sick", -0.9, "Those who had had it could not have it again."],
    ["wolves", "sick", -0.25, "With wolves on the road, nobody travelled, and nor did the sickness."],
    ["sick", "immune", 0.6, "Those who had coughed all winter had it behind them.", (c) => c01((c.q[QI.sick] - 0.3) * 2)],
    ["cold", "sick", 0.15, "Everyone sat in one room until spring."],
    // cattle and wild things
    ["dry", "taint", 0.4, "All the herds stood at the same last pond.", herd],
    ["foul", "taint", 0.3, "The cattle drank the same water.", herd],
    ["marsh", "taint", 0.2, "The best grass grew in the marsh, and so did the flukes.", herd],
    ["r:taint", "taint", 0.45, "A sick ox was sold on from {from}, cheaply.", herd],
    ["f:war", "taint", 0.2, "The army's oxen had come from everywhere.", herd],
    ["f:closed", "taint", -0.15, "No strange cattle came in."],
    ["thin", "taint", -0.5, "There were too few beasts left to pass it on."],
    ["lean", "thin", 0.35, "The breeding stock went into the pot."],
    ["f:soldiers", "thin", 0.15, "The army took the oxen."],
    ["bare", "wolves", 0.3, "With the woods gone, so were the deer."],
    ["thin", "wolves", 0.55, "The wolves had grown used to beef."],
    ["f:levy", "wolves", 0.25, "The hunters had all been called up."],
    ["f:war", "wolves", 0.2, "War feeds wolves."],
    ["f:walls", "wolves", -0.3, "Wolves do not climb."],
    ["wolves", "fright", 0.5, "The herds could smell the wolves."],
    ["bees", "fright", 0.3, "Where there was honey, there were bears.", woods],
    // fields
    ["dry", "eggs", 0.6, "Locusts like to lay in cracked ground.", (c) => c.site.warm],
    ["bare", "eggs", 0.25, "There was plenty of bare earth to lay in.", (c) => c.site.warm * c01(c.q[QI.dry] * 2)],
    ["r:eggs", "eggs", 0.35, "A swarm from {from} had stopped there for the night.", (c) => c.site.warm],
    ["wet", "eggs", -0.4, "The wet drowned the eggs."],
    ["cats", "eggs", -0.12, "The cats had taken to eating them. Nobody asked why."],
    ["wet", "rot", 0.6, "The crop never dried."],
    ["f:onecrop", "rot", 0.28, "It was the same crop in every field, so it was the same trouble in every field."],
    ["ash", "rot", 0.25, "Under the ash nothing ripened properly."],
    ["r:rot", "rot", 0.25, "The seed had come from {from}."],
    ["f:reform", "rot", -0.25, "Small farmers had each planted something different, out of stubbornness."],
    ["f:scholars", "rot", -0.15, "Someone had kept a list of which seed did well in the wet."],
    ["dry", "rot", -0.4, "It was at least too dry for mould."],
    ["ash", "rich", 0.35, "The ash went into the ground and did it good."],
    ["ash", "cold", 0.55, "The sun came up brown and gave no warmth."],
    ["ash", "lean", 0.3, "Very little grew under that sky."],
    ["f:empty", "lean", 0.6, "There was nothing in the stores."],
    ["f:full", "lean", -0.7, "The granary was opened."],
    ["f:siege", "lean", 0.4, "No carts came through."],
    ["rich", "lean", -0.3, "The black soil fed everyone."],
    ["rich", "crowd", 0.18, "Good soil brings cousins."],
    // people
    ["f:packed", "crowd", 0.6, "The city had grown faster than its streets."],
    ["f:walls", "crowd", 0.12, "Nobody would build outside the walls."],
    ["pilgrims", "crowd", 0.5, "Every bed had a pilgrim in it."],
    ["r:lean", "crowd", 0.6, "Hungry families came down the road from {from}."],
    ["f:open", "crowd", 0.15, "The gates stood open, and people came in."],
    ["f:closed", "crowd", -0.2, "Newcomers were turned away."],
    ["lean", "panic", 0.55, "Hungry people hear things."],
    ["sick", "panic", 0.45, "Nobody knew who would be next."],
    ["ash", "panic", 0.5, "The sky was the wrong colour."],
    ["r:panic", "panic", 0.2, "The rumours from {from} arrived ahead of the news."],
    ["f:temple", "panic", -0.3, "The temple bells rang at the usual hours, which helped."],
    ["f:priests", "panic", -0.2, "There was a priest on every corner with a calm voice."],
    ["f:school", "panic", -0.2, "The schoolmaster explained it, twice."],
    ["panic", "pilgrims", 0.6, "Frightened people went to the temple and stayed.", (c) => c.f[FI.temple]],
    ["f:wonder", "pilgrims", 0.35, "People walked for weeks to stand in front of it."],
    // decrees
    ["f:nofish", "lean", 0.2, "Nobody was allowed to eat the fish, which came closer to look.", coast],
    ["f:nofell", "bare", -0.6, "No tree had been cut."],
    ["f:nofell", "fuel", 0.2, "The dead wood lay where it fell, since nobody might touch it.", woods],
    ["f:nokill", "vermin", 0.35, "Nothing was to be killed, and the rats had heard."],
    ["f:nokill", "wolves", 0.3, "Nobody might lift a spear against them."],
    ["f:holycats", "cats", 0.55, "The cats were holy, and knew it."],
    ["f:nodig", "deep", -0.5, "Nobody might dig any further."],
    ["f:nodig", "foul", 0.2, "No new well could be dug."],
    // repairs, ships, old things
    ["f:neglect", "debt", 0.55, "Hardly anyone had been spared for repairs."],
    ["f:levy", "debt", 0.25, "The hands that mended the dikes were holding spears."],
    ["f:war", "debt", 0.2, "Repairs were put off until after the war."],
    ["f:oldpriv", "debt", 0.3, "The great houses would not pay for ditches that watered other people."],
    ["f:wonder", "debt", 0.15, "The best masons were busy with the wonder."],
    ["f:mended", "debt", -0.7, "There were hands to mend things, and things were mended."],
    ["f:guilds", "debt", -0.15, "The guilds looked after their own streets."],
    ["debt", "wet", 0.25, "The dikes leaked.", (c) => river(c) * c01(c.q[QI.wet] * 3)],
    ["f:mining", "deep", 0.8, "The ore ran down, and the miners followed it."],
    ["deep", "bared", 0.3, "The miners were digging where nobody had been before."],
    ["dry", "bared", 0.5, "The river fell lower than anyone had seen it.", river],
    ["wind", "drift", 0.8, "The sea was rough and the ships were late.", port],
    ["silt", "drift", 0.25, "The harbour mouth had silted up.", port],
    ["f:market", "drift", 0.15, "Too many ships were trying to arrive at once.", port],
  ];

  // ---- hazards -------------------------------------------------------------------------------------------------------------
  // by: quantity -> [weight, because]; risk = gate * sum. at: risk where it may break out (signs come at 0.72 of that).
  // push: aftermath, [quantity, amount, because]. guard: [fact, share of harm prevented, sentence]. eff: shares at full force.
  const H = {
    drought: { big: 1, wide: 1, rest: 9, at: 0.62, p: 0.5, cool: 15, weight: 4, by: { dry: [1, "The rain stayed away for years."] },
      title: ["The Long Drought", "The Year of Dust", "No Rain at {city}"],
      signs: ["The wells at {city} are a rope's length deeper than they were.", "At {city} the frogs have stopped. Nobody noticed until it was quiet.", "The ford at {city} can be crossed in good shoes, and the pond in bad ones."],
      help: ["Fill the granary", "More hands to the fields", "Trade for grain while the roads are cheap"],
      guard: [["full", 0.55, "The stores were opened, and most people only complained."], ["mended", 0.15, "The cisterns had been kept, and it showed."], ["reform", 0.1, "Small farmers carried water by hand, which large ones do not."]],
      text: ["It did not rain at {city} in any way worth mentioning. The fields came up short, then thin, then not at all.", "At {city} they sowed three times and harvested once. The dust got into the bread, what there was of it.", "The fields of {city} cracked into neat tiles. Farmers walked across them looking for something to blame, and found only sky."],
      push: [["lean", 0.5, "The harvest failed for want of rain."], ["fuel", 0.25, "Every leaf had dried on its branch."], ["eggs", 0.2, "The cracked ground was full of eggs."], ["bared", 0.3, "The river had sunk and shown its bed.", river]],
      eff: { grain: -0.4, unrest: 6, pop: -0.025, herd: -0.15 }, mark: ["dry", 3] },
    flood: { big: 1, at: 0.5, p: 0.5, cool: 12, weight: 4, gate: river, by: { wet: [1, "The river had more water than it had room for."], silt: [0.2, "The river bed had filled with mud."], debt: [0.12, "The dikes had not been looked at."] },
      title: ["The River at the Door", "High Water at {city}", "The Flood"],
      signs: ["The river at {city} is the colour of the hills. It is carrying the hills.", "The storks at {city} are building higher up this year.", "At {city} the dike has begun to sweat at the foot."],
      help: ["More hands to craft, for the dikes", "Leave the slopes their trees"],
      guard: [["mended", 0.45, "The dikes had been mended, and it was two streets and not twenty."], ["school", 0.1, "Someone had kept a record of the river, and people went uphill in time."], ["full", 0.15, "There was grain in the upper lofts."]],
      text: ["The river came into {city} by the main gate, like a guest. It stayed a week, and took the furniture.", "The river rose at {city} in the night. In the morning people sat on their roofs and discussed whose cow that was.", "Water stood at {city} up to the window sills. When it went, it left a fish in the council chamber and mud in everything else."],
      push: [["silt", 0.5, "The flood brought the hillside down with it."], ["marsh", 0.3, "The flood did not entirely leave."], ["foul", 0.4, "The flood had been through every privy first."], ["vermin", 0.2, "The flood drove the rats upstairs."], ["debt", 0.25, "The flood had broken the dikes."], ["rich", 0.3, "The flood had left good mud on the fields."], ["glut", -0.3, "The flood wetted the grain."]],
      eff: { grain: -0.2, pop: -0.03, unrest: 4, soil: 0.1, herd: -0.1, route: 2 }, mark: ["flood", 1] },
    fire: { big: 1, rest: 6, at: 0.56, p: 0.4, cool: 12, weight: 4, by: { fuel: [0.85, "Everything around the city was ready to burn."], dry: [0.25, "It had not rained for a long time."] }, damp: ["wet", 0.8],
      title: ["Fire at {city}", "The Red Night", "What the Baker Started"],
      signs: ["At {city} a spark from a cart wheel burned half a hedge. They laughed about it.", "The well at {city} is far from the thatch, and somebody has counted the steps.", "The night watch at {city} has put out three small fires this month and been thanked for none."],
      help: ["More hands to craft", "Clear the yards: sell the spare grain"],
      guard: [["mended", 0.3, "The chimneys were swept and the ladders were where they should be."], ["guilds", 0.2, "Each guild had its own buckets and raced the others to the well."], ["harbour", 0.1, "Those by the water simply got into the boats."]],
      text: ["Fire took the fields, and then, since it was in the neighbourhood, a good part of {city}.", "{city} burned for two days. The baker says it started at the chandler's. The chandler no longer has a view on anything smaller than a street.", "The wind turned at the wrong moment, and {city} lost its lower town, its hedges and a great many hats."],
      push: [["bare", 0.55, "The fire had taken the trees.", woods], ["bees", 0.4, "Fireweed bloomed on the burnt ground, and the bees moved in."], ["vermin", -0.5, "The fire had taken the rats with the barns."], ["glut", -0.4, "The fire had taken the stores."], ["rich", 0.25, "The ash of the fire fed the soil."], ["debt", 0.15, "Half the city had to be built again."], ["crowd", 0.2, "Two families slept in every house the fire had left."], ["fuel", -0.7, "There was nothing left to burn."], ["fright", 0.4, "The herds had seen the fire."]],
      eff: { grain: -0.12, pop: -0.025, forest: -0.4, gold: -0.12, unrest: 4, building: 0.3 }, mark: ["burnt", 3] },
    storm: { at: 0.55, p: 0.7, cool: 9, weight: 3, gate: coast, by: { wind: [1, "The wind had been working up to it."] },
      title: ["The Great Storm", "The Night of Loose Roofs", "A Wind at {city}"],
      signs: ["The gulls at {city} are sitting inland, facing the sea, saying nothing.", "Old knees ache all over {city}. They have been right before.", "At {city} the swell comes in long and slow, with no wind behind it yet."],
      help: ["More hands to craft, for roofs and moorings"],
      guard: [["mended", 0.4, "Most of the roofs had been nailed down that spring."], ["harbour", 0.15, "The harbour wall took the worst of it."]],
      text: ["The storm lifted the roofs of {city} and put several of them back, on other houses.", "The sea came up the main street of {city} and went down again with the fish market.", "It blew at {city} for three days. When it stopped, people went on leaning for a while."],
      push: [["debt", 0.3, "The storm had taken the roofs."], ["fright", 0.6, "The herds had not forgotten the storm."], ["drift", 0.4, "The storm had caught the ships at sea."], ["bare", 0.15, "The storm had laid the trees flat.", woods], ["fuel", 0.2, "The fallen trees lay where the storm had dropped them.", woods], ["bared", 0.35, "The storm had scoured the beach to the rock."]],
      eff: { gold: -0.08, pop: -0.008, forest: -0.08, unrest: 2 }, mark: ["storm", 1] },
    winter: { big: 1, wide: 1, at: 0.45, p: 0.8, cool: 15, weight: 4, by: { cold: [1, "The cold had settled in."], bare: [0.1, "There was no firewood left nearby."] },
      title: ["The Hard Winter", "The Winter Without a Spring", "Snow to the Eaves"],
      signs: ["The geese left {city} three weeks early, and did not stop to argue.", "At {city} the onions have grown a third skin.", "There is ice in the well at {city}, and it is still harvest."],
      help: ["Fill the granary", "Leave some woods standing for the stoves"],
      guard: [["full", 0.5, "There was enough to eat, and people grew fat and quarrelsome indoors."], ["mended", 0.15, "The roofs held."]],
      text: ["Snow lay at {city} until the cherry trees should have flowered. They burned the fences, then the chairs, then a rather good door.", "The water at {city} froze so hard that they held a market on it. The market was good. Little else was.", "At {city} the birds fell out of the air, and the old people went quietly, one after another, like lamps."],
      push: [["lean", 0.35, "The winter ate the stores."], ["thin", 0.25, "The weak calves had not lived through the winter."], ["wolves", 0.3, "The winter drove the wolves down from the hills."], ["vermin", -0.5, "The winter killed the rats."], ["gnats", -0.6, "Not one gnat outlived the winter."], ["eggs", -0.7, "The winter killed what was in the ground."], ["wet", 0.35, "All that snow had to go somewhere.", river], ["bare", 0.12, "The nearest woods had gone into the stoves.", woods]],
      eff: { grain: -0.25, pop: -0.03, herd: -0.2, unrest: 3 }, mark: ["snow", 1] },
    eruption: { big: 1, at: 0.94, p: 0.35, cool: 60, weight: 5, gate: (c) => c.site.volcano, reach: 1, by: { heat: [1, "The mountain had been warming for years."] },
      title: ["The Mountain Opens", "The Day Without a Noon", "Fire on the Mountain"],
      signs: ["Snow no longer stays on the mountain above {city}.", "The springs at {city} have gone warm. People are delighted and bathe in them.", "The goats will not graze the upper meadow at {city}, though the grass is fine."],
      help: ["Fill the granary: ash brings two bad harvests", "Build a school: somebody should be reading the signs"],
      guard: [["school", 0.25, "Someone at the school had read about signs like these, and most people had already left."], ["scholars", 0.15, "The signs had been written down once before, and were believed."], ["full", 0.25, "The granaries carried them through the brown summers."]],
      text: ["The mountain above {city} opened at breakfast. By noon it was night. Those who had listened to the goats watched it from a distance.", "For three days stones fell on {city} and the lamps were lit at midday. Then it was quiet, and grey, and everything had soft edges."],
      push: [["ash", 0.95, "The mountain had put half of itself into the sky."], ["panic", 0.4, "Everyone had seen the mountain open."], ["heat", -1, ""], ["fright", 0.5, "No animal had slept since the mountain."], ["bared", 0.3, "The mountain had split along an old seam."]],
      eff: { pop: -0.1, grain: -0.25, herd: -0.25, forest: -0.3, soil: -0.1, unrest: 6 }, mark: ["ash", 4] },
    quake: { big: 1, wide: 1, at: 0.92, p: 0.45, cool: 40, weight: 4, gate: (c) => c.site.fault, by: { strain: [1, "The ground had been leaning for a long time."] },
      title: ["The Shaking", "The Ground at {city} Turns Over", "Eleven Breaths"],
      signs: ["Cups at {city} have been walking along the shelf at night.", "The well at {city} went cloudy, then clear, then cloudy.", "All the snakes at {city} came out at midday and lay on the road."],
      help: ["More hands to craft: walls and roofs that are kept stand longer"],
      guard: [["mended", 0.4, "What had been kept in repair mostly stood."], ["school", 0.1, "The children had been taught to stand in the doorways."]],
      text: ["The ground at {city} shook for eleven breaths. Someone counted. The bell tower rang by itself and then came down to see.", "{city} jumped a hand's breadth to the left. The surveyors have asked for more money.", "The shaking stopped the clocks, the quarrels and one wedding at {city}. The wedding was finished in a field."],
      push: [["debt", 0.45, "The shaking had cracked every wall."], ["panic", 0.35, "Nobody trusted the floor any more."], ["strain", -1, ""], ["fright", 0.6, "The herds had felt the ground move."], ["bared", 0.5, "The ground had opened and not quite closed."], ["foul", 0.25, "The shaking had cracked the cisterns."], ["pilgrims", 0.35, "A warm spring had come up where the ground split."], ["wet", 0.15, "The shaking had cracked the dam.", river]],
      eff: { pop: -0.03, gold: -0.1, unrest: 4, wall: 0.6, building: 0.3 }, mark: ["quake", 1] },
    slide: { at: 0.45, p: 0.45, cool: 12, weight: 3, gate: slope, by: { bare: [0.6, "No roots were left to hold the hill."], wet: [0.5, "The hill had drunk all it could."], strain: [0.1, "The ground had been restless."] },
      title: ["The Hill Comes Down", "The Moving Hill"],
      signs: ["The fence posts on the hill above {city} all lean the same way now.", "At {city} a crack has opened across the upper pasture. The sheep step over it."],
      help: ["Stop the felling: work the timber less", "Let the woods grow back"],
      guard: [["mended", 0.25, "There was a stone wall behind the upper houses, and it held longer than expected."], ["scholars", 0.15, "Someone had measured the crack every week, and the street was empty."]],
      text: ["The hill above {city} let go one night and arrived in the upper town still wearing its fences.", "Half the hill came down on {city}. One house rode on top of it, whole, with the cat inside."],
      push: [["silt", 0.45, "The hill had slid into the river.", river], ["bared", 0.55, "The slide had laid open the inside of the hill."], ["wet", 0.2, "The slide had dammed the river, for the moment.", river], ["debt", 0.15, "The upper road had to be dug out."]],
      eff: { pop: -0.02, soil: -0.1, gold: -0.05, route: 2 }, mark: ["slide", 3] },
    blight: { big: 1, at: 0.52, p: 0.6, cool: 12, weight: 4, by: { rot: [1, "The damp had got into the crop."] },
      title: ["The Grey Harvest", "The Blight", "Fur on the Grain"],
      signs: ["There are rust spots on the lower leaves at {city}. Only the lower ones.", "The bread at {city} tastes faintly of cellar.", "At {city} one field in the valley has gone grey, and its owner says it is the light."],
      help: ["Fewer hands on the fields, or land reform: different crops", "Keep a full granary"],
      guard: [["full", 0.45, "Last year's grain was clean, and there was enough of it."], ["reform", 0.25, "Every smallholder had sown something else, and something else had lived."], ["scholars", 0.15, "The seed had been chosen by someone with a list."]],
      text: ["The crop at {city} went grey in a week. The fields looked like old men asleep.", "At {city} they cut the grain and it fell to powder. They sowed beans, late, and prayed to whoever is in charge of beans."],
      push: [["lean", 0.5, "The blight had taken the harvest."], ["glut", -0.4, "There was nothing to put into the stores."], ["rot", -0.4, "There was no crop left for it to live on."], ["thin", 0.12, "The cattle would not touch the grey straw."]],
      eff: { grain: -0.38, unrest: 5, pop: -0.012 }, mark: ["blight", 2] },
    locusts: { big: 1, wide: 1, at: 0.5, p: 0.45, cool: 15, weight: 4, by: { eggs: [1, "The ground had been full of eggs."] },
      title: ["Locusts", "The Sky Sits Down", "The Rustling"],
      signs: ["Children at {city} are collecting small green hoppers. They need a bigger jar.", "The hens at {city} have stopped coming home to be fed.", "A ploughman at {city} turned up what looked like rice. It was not rice."],
      help: ["Harvest into the granary now: a full store will outlast them"],
      guard: [["full", 0.5, "What was already in the granary was out of their reach."], ["mended", 0.1, "The doors and shutters fitted."], ["market", 0.1, "Somebody sold them roasted, on sticks."]],
      text: ["Locusts came down on {city} and ate the crop, the hedges and a green cloak left out to dry.", "The sky over {city} rustled, then sat down. When it got up again, the fields were the colour of a table."],
      push: [["lean", 0.45, "The locusts had eaten the harvest."], ["glut", -0.3, "The locusts had left nothing to store."], ["eggs", -0.5, "The swarm had moved on."], ["bare", 0.12, "The locusts had stripped the saplings."], ["rich", 0.3, "What a swarm leaves behind is very good for leeks."], ["fuel", -0.2, "There was not a leaf left to burn."], ["panic", 0.15, "It is hard not to take a swarm personally."]],
      eff: { grain: -0.4, unrest: 5, soil: 0.05 }, mark: ["locusts", 1] },
    murrain: { big: 1, at: 0.36, p: 0.45, cool: 12, weight: 3, gate: (c) => c01(herd(c) * 1.6), by: { taint: [1, "The sickness was already in the herd."], cold: [0.3, "The beasts had come through the winter thin."] },
      title: ["The Quiet Byres", "The Cattle Sickness", "No Bells on the Hill"],
      signs: ["Three cows at {city} are standing apart from the others, by agreement.", "The milk at {city} will not turn to butter.", "A herdsman at {city} has sold everything and will not say why."],
      help: ["Close the gates: no strange cattle", "Stop trade with whoever has it"],
      guard: [["closed", 0.3, "No carts had been let in for a while, and the outer herds stayed well."], ["school", 0.15, "The sick beasts were kept apart, as the school advised."], ["full", 0.15, "There was enough bread to do without cheese."]],
      text: ["The cattle of {city} lay down in the wet grass and did not see the point of getting up.", "At {city} the ploughs stood still, because there was nothing left to pull them but husbands."],
      push: [["thin", 0.6, "The herds had died."], ["wolves", 0.45, "There were carcasses in every ditch."], ["lean", 0.25, "There was no milk, and nothing to pull the plough."], ["foul", 0.25, "Some of the cattle had been thrown into the pond."], ["taint", -0.4, ""], ["crowd", 0.1, "Herdsmen without herds moved to the city."]],
      eff: { herd: -0.5, grain: -0.15, unrest: 3 }, mark: ["herd", 2] },
    plague: { big: 1, live: 0.5, at: 0.63, p: 0.4, cool: 21, rest: 6, weight: 5, by: { sick: [1, "The sickness was in every lane."], vermin: [0.3, "There were rats in the walls."] },
      title: ["The Coughing Year", "Chalk on the Doors", "The Sickness at {city}"],
      signs: ["The candle maker at {city} is having a very good year, and will not talk about it.", "At {city} two families in one street have closed their shutters by day.", "The choir at {city} has been cut to those who can finish a verse."],
      help: ["Close the gates", "Build a school", "Do not hoard more grain than you need: grain feeds rats"],
      guard: [["closed", 0.35, "The gates had been shut early, and whole quarters were spared."], ["school", 0.2, "The wells were covered and the sick were nursed apart."], ["scholars", 0.1, "Someone had written down what helped the last time."], ["mended", 0.1, "The drains ran."]],
      text: ["The sickness went through {city} from door to door, like a man selling something. Few houses bought nothing.", "At {city} the bells rang so often that they were asked to stop. After that people listened for the carts.", "In {city} the young buried the old and then the other way round. The bread was baked every morning all the same, by someone."],
      push: [["immune", 0.8, "Those who were left had already had it."], ["crowd", -0.5, "There was suddenly room."], ["panic", 0.45, "The sickness had seemed to choose."], ["debt", 0.25, "There were not enough hands to mend anything."], ["lean", 0.15, "The harvest stood waiting for people who did not come."], ["bare", -0.2, "The forest took back the outer fields."], ["foul", 0.12, "The burying had been done in a hurry."], ["cats", -0.2, "It was said that the cats carried it."]],
      eff: { pop: -0.12, unrest: 5, disease: 0.6, poorer: 0.12, army: -0.05 }, mark: ["sick", 1] },
    fever: { at: 0.5, p: 0.45, cool: 10, weight: 3, by: { gnats: [0.8, "The gnats came in every evening."], marsh: [0.3, "The city had a marsh for a neighbour."] },
      title: ["The Marsh Fever", "The Every-Third-Day Fever", "Shivering at Midsummer"],
      signs: ["People in the lower town at {city} shiver on every third day, and have started to plan around it.", "At {city} the evening air is so thick with gnats that the singers have moved indoors."],
      help: ["More hands to craft, to clear the ditches", "Land reform drains wet fields", "Walls do not help; drains do"],
      guard: [["mended", 0.3, "The nearest ditches had been cleared."], ["school", 0.2, "The school made everyone sleep under cloth."]],
      text: ["The fever came up out of the marsh at {city} with the evening mist and sat on everybody's chest.", "At {city} half the harvest was brought in by people whose teeth were chattering."],
      push: [["lean", 0.15, "The sick could not work the fields."], ["panic", 0.1, "People blamed the mist."], ["debt", 0.1, "The ditch diggers were in bed."], ["immune", 0.1, "Those who had shivered were hard to frighten."]],
      eff: { pop: -0.035, unrest: 2, disease: 0.25, siegeArmy: -0.1 }, mark: ["fever", 2] },
    mine: { at: 0.6, p: 0.35, cool: 14, weight: 3, gate: (c) => c.f[FI.mining], by: { deep: [0.6, "The mine had gone too deep."], debt: [0.35, "The props had not been changed."], wet: [0.3, "Water stood in the lower galleries."], strain: [0.15, "The rock had been creaking."] },
      title: ["The Lower Gallery", "The Mine at {city} Falls In"],
      signs: ["The mice have left the mine at {city}. The miners took off their hats to them.", "At {city} the pit props have begun to talk at night."],
      help: ["More hands to craft, for new props"],
      guard: [["mended", 0.4, "The new props held long enough for most to walk out."], ["guilds", 0.2, "The miners' guild had its own rules about leaving, and its own bell."]],
      text: ["The lower gallery of the mine at {city} closed without much noise. The knocking was answered, and they dug, and got most of them.", "The mine at {city} fell in on a feast day, when only the foreman was below. He had gone to prove that it was safe."],
      push: [["deep", -0.6, "The deep part was gone."], ["bared", 0.5, "The fall had opened an older hole."], ["foul", 0.3, "Red water ran out of the closed mine."], ["bare", 0.1, "New props had to be cut.", woods]],
      eff: { gold: -0.12, pop: -0.008, unrest: 3 }, mark: ["mine", 3] },
    poison: { rest: 9, at: 0.58, p: 0.4, cool: 12, weight: 3, by: { foul: [1, "The water had been going bad for years."] },
      title: ["Bad Wells", "The Water at {city}", "The Dead Fish"],
      signs: ["The laundry at {city} comes back from the wash slightly green.", "The mules at {city} smell the trough and look at their owners.", "The fish at {city} float, and look surprised."],
      help: ["Build a school", "More hands to craft, for drains", "Work the mine less"],
      guard: [["school", 0.35, "The schoolmaster had it boiled, and was thanked much later."], ["mended", 0.2, "The upper spring had been piped in the year before."]],
      text: ["The wells of {city} went bad. People switched to beer, on medical advice, and little was finished that year.", "At {city} the water made people ill for two summers before anyone would say it aloud."],
      push: [["sick", 0.25, "Half the city was already weak from the water."], ["taint", 0.25, "The herds had drunk it too."], ["gnats", -0.5, "Nothing could hatch in that water, not even gnats."], ["panic", 0.15, "Someone was said to have poisoned the wells on purpose."], ["foul", -0.3, "New wells were dug."]],
      eff: { pop: -0.025, unrest: 4, herd: -0.1, disease: 0.2 }, mark: ["poison", 2] },
    stampede: { at: 0.32, p: 0.8, cool: 9, weight: 2, gate: (c) => c01(herd(c) * 1.5), by: { fright: [1, "The herds were ready to run from their own shadows."] },
      title: ["The Herds Run", "Four Hundred Cattle and One Gate"],
      signs: ["The cattle at {city} will not stand still, and will not say why.", "At {city} the oxen all face the same way at night."],
      help: ["Walls keep a herd out as well as an army", "More hands to craft, for fences"],
      guard: [["mended", 0.35, "The fences held in the places that mattered."], ["walls", 0.3, "The wall turned most of them, and it was only the one gate."]],
      text: ["Something startled the herds at {city}. They went through the vegetable market, a wedding and the north fence, in that order.", "The herds of {city} ran at dawn and did not stop until the sea, the hills or the neighbours, depending on the cow."],
      push: [["debt", 0.15, "The herd had gone through the fences."], ["bared", 0.35, "Four hundred cattle had ploughed up the old field."], ["thin", 0.12, "Not all of the cattle came back."], ["fright", -0.5, ""], ["wolves", 0.12, "Stray calves are an invitation."]],
      eff: { gold: -0.04, herd: -0.1, unrest: 1, siegeArmy: -0.15 }, mark: ["herd", 1] },
    wreck: { at: 0.45, p: 0.5, cool: 9, weight: 2, gate: port, by: { drift: [1, "The ships were out in weather they should not have been out in."] },
      title: ["A Ship on the Rocks", "What the Sea Brought", "The Wreck"],
      signs: ["Two ships are overdue at {city}. Their owners meet on the quay and talk about other things.", "At {city} the fishermen go out later and come back earlier."],
      help: ["More hands to craft: a harbour that is kept"],
      guard: [["mended", 0.3, "The harbour fire was lit, and most of the crew followed it in."]],
      text: ["A ship broke up on the rocks below {city}. The crew walked ashore. So did the cargo, which was goats.", "A wine ship went down off {city}. For nine days the tide brought in barrels, and for nine days nothing else was done.", "A grain ship split open on the bar at {city}. The gulls grew too fat to fly and had to be stepped over."],
      push: [["vermin", 0.45, "The ship's rats could swim."], ["cats", 0.25, "The ship's cat had come ashore first, dry."], ["bared", 0.25, "The ship had been carrying something that was not on the list."], ["rot", -0.25, "Strange beans had washed ashore, and grew, and minded nothing."], ["crowd", 0.05, "The crew liked it here and stayed."]],
      eff: { gold: -0.05 }, mark: ["wreck", 3] },
    wolves: { at: 0.52, p: 0.4, cool: 10, weight: 2, by: { wolves: [1, "The wolves were already at the edge of the fields."] },
      title: ["Wolves on the Road", "The Shepherd's Bad Year"],
      signs: ["There are prints around the well at {city}. Everyone has agreed that they are dogs'.", "The shepherds at {city} have begun to count the sheep twice, hoping."],
      help: ["Walls", "End the levy: hunters are more use here than on parade"],
      guard: [["walls", 0.4, "The gates were shut at dusk, and the wolves sang outside them."], ["soldiers", 0.25, "The garrison was glad to have something to do."]],
      text: ["Wolves took the road to {city} for themselves. Letters arrived late, or chewed.", "At {city} the wolves came as far as the baker's. He gave them a loaf and closed the shop for a month."],
      push: [["fright", 0.35, "The herds had met the wolves."], ["thin", 0.15, "The wolves had eaten well."], ["panic", 0.12, "One could hear them at night."], ["sick", -0.25, "Nobody travelled that year, and neither did the sickness."]],
      eff: { herd: -0.15, route: 2, unrest: 1, pop: -0.003 }, mark: ["wolves", 1] },
    bears: { at: 0.3, p: 0.6, cool: 14, weight: 2, gate: (c) => (woods(c) < 0.1 ? 0 : c01(0.4 + woods(c))), by: { bees: [0.75, "There was honey in every tree, and the bears had heard."] },
      title: ["Bears in the Honey", "The Bear at the Market"],
      signs: ["Claw marks, high up, on the hives at {city}. Very high up.", "Someone at {city} has been licking out the honey jars. Someone large."],
      help: ["Walls", "Build a market: sell the honey before they smell it"],
      guard: [["walls", 0.4, "The gate was shut behind them, and they settled for the outer hives."], ["market", 0.2, "Most of the honey had already been sold."]],
      text: ["Bears came down to {city} for the honey. They were orderly, and formed something like a queue.", "A bear walked through the middle of {city}, ate eleven honey cakes and left by the same gate. The guards have written a report."],
      push: [["fright", 0.65, "The cattle had seen the bears."], ["bees", -0.3, "The bears had emptied the hives."], ["wolves", -0.15, "Even wolves make room for bears."]],
      eff: { gold: -0.03, herd: -0.04 }, mark: ["bears", 1] },
    spoil: { live: 0.4, at: 0.58, p: 0.5, cool: 18, rest: 12, weight: 3, gate: (c) => c01(c.q[QI.glut] * 1.8), by: { vermin: [0.8, "The rats had moved into the granary."], rot: [0.35, "The grain had been stored damp."] },
      title: ["What Was Left in the Granary", "The Rats' Tenth"],
      signs: ["The granary at {city} is noisy at night.", "The keeper of the granary at {city} has asked for a taller stool and a second dog."],
      help: ["Sell or give away spare grain", "Trade: somebody will have cats", "More hands to craft, for tight doors"],
      guard: [["mended", 0.3, "The upper floor had good doors."], ["market", 0.15, "Much of it had been sold in time."]],
      text: ["They opened the granary at {city} and found a great many husks, very neatly emptied.", "The count of the granary at {city} did not agree with the granary. The rats were not asked."],
      push: [["glut", -0.45, "The rats had eaten the stores."], ["vermin", 0.12, "The rats had had a very good year."], ["sick", 0.2, "The spoiled grain was eaten anyway."], ["lean", 0.12, "The grain they were counting on was gone."]],
      eff: { grain: -0.22, unrest: 2 }, mark: ["rats", 1] },
    // ---- the ones that turn out well
    honey: { good: 1, at: 0.45, p: 0.35, cool: 14, weight: 2, by: { bees: [1, "The hills were full of bees."] }, title: ["The Honey Years", "Mead"],
      signs: ["The bees at {city} are out before sunrise and back after dark, like people with a plan."], help: ["Nothing. Enjoy it"],
      text: ["The hives of {city} ran over. There was honey on the bread, honey in the beer and honey on the tax returns.", "{city} made more honey than it could eat and sold the rest as medicine. It worked as well as the others."],
      push: [["rich", 0.12, "The bees had been at every blossom."]], eff: { gold: 0.1, moodpoor: 0.08 } },
    harvest: { good: 1, at: 0.36, p: 0.35, cool: 12, weight: 2, by: { rich: [1, "The soil had never been so good."] }, damp: ["dry", 1], title: ["The Fat Harvest", "The Year They Ran Out of Sacks"],
      signs: ["The seedlings at {city} are a hand higher than they should be. The farmers do not trust it."], help: ["Build a granary, or find a buyer"],
      text: ["The harvest at {city} was so large that they ran out of sacks and used trousers.", "At {city} the ears of grain were so heavy that they had to be propped. The old farmers said it would end badly, and had seconds."],
      push: [["glut", 0.4, "The harvest had been the largest in memory."], ["lean", -0.4, "There was plenty."], ["crowd", 0.1, "A harvest like that brings relatives."]], eff: { grain: 0.35, unrest: -4 } },
    catking: { good: 1, rest: 45, at: 0.4, p: 0.3, cool: 25, weight: 2, by: { cats: [1, "The cats had come for the rats and stayed for the company."] }, title: ["The Feast of Cats", "The Office of the Cat"],
      signs: ["The council of {city} meets with a cat in the third chair. Nobody has moved it."], help: ["Nothing. It is a cat"],
      text: ["{city} gave its cats a feast day and a small tax exemption. The cats attended neither.", "A grey cat at {city} was appointed Keeper of the Granary, with a salary in fish. It is the only official nobody has tried to bribe."],
      push: [["panic", -0.2, "It is hard to be afraid with a cat on one's lap."], ["pilgrims", 0.1, "People came to see the cat."]], eff: { unrest: -3, unity: 0.02 } },
    whale: { good: 1, at: 0.52, p: 0.3, rest: 60, cool: 40, weight: 2, gate: coast, by: { wind: [0.55, "The storms had driven it ashore."], drift: [0.35, "The sea had been wrong all year."] }, title: ["The Whale", "Something Large on the Beach"],
      signs: ["The gulls at {city} are all in one place, out at sea, and shouting."], help: ["Keep barrels ready"],
      text: ["A whale lay on the beach at {city} in the morning. It fed the city until spring. The smell stayed until summer."],
      push: [["lean", -0.4, "There was whale for breakfast."], ["wolves", 0.2, "The smell of the whale carried a long way inland."], ["foul", 0.12, "The whale had not been finished in time."]], eff: { grain: 0.15, gold: 0.04 }, mark: ["whale", 1] },
    room: { good: 1, at: 0.4, p: 0.8, cool: 30, weight: 2, by: { immune: [0.8, "The sickness had left fewer hands, and every hand had a price."] }, title: ["The Price of a Pair of Hands", "Better Wages"],
      signs: ["A ploughman at {city} was asked to start at dawn, and asked how much."], help: ["Pay them"],
      text: ["At {city} there was work for everyone and not enough of anyone. Servants were called by their names. The great houses found it exhausting."],
      push: [["lean", -0.2, "There was more to go round, for fewer."]], eff: { moodpoor: 0.15, moodcourt: -0.08, learning: 0.01 } },
    find: { good: 1, at: 0.36, p: 0.6, cool: 60, weight: 3, by: { bared: [1, "The ground had given something up."] }, title: ["A Strange Find"],
      signs: ["Dogs at {city} have been digging in one place, and then sitting down around it."], help: ["Send someone who can write"],
      text: ["{find}"], push: [["pilgrims", 0.45, "People walked for days to look at the find."], ["panic", 0.15, "Nobody could explain the find, and several people tried."]], eff: { learning: 0.02, faith: 0.03 }, mark: ["find", 3] },
  };
  const HK = Object.keys(H), HL = HK.map((k) => H[k]);
  const NOT = { // when a sign was seen and something true made the danger pass
    drought: "The wells came back.", flood: "The river stayed in its bed.", fire: "There was no fire.", storm: "The storm went elsewhere.", winter: "The winter was only a winter.", eruption: "The mountain went back to sleep.", quake: "The ground kept still.",
    slide: "The hill stayed where it was.", blight: "The crop dried clean.", locusts: "No swarm rose.", murrain: "The cattle got better and wanted to know what was for supper.", plague: "The sickness that had been knocking went away.", fever: "The fever did not come.", mine: "The mine held.",
    poison: "The water ran clear again.", stampede: "The herds calmed down.", wreck: "The late ships came in.", wolves: "The wolves went back up.", bears: "The bears lost interest.", spoil: "The grain was all there.",
  };
  // One mystery to a world, told in order wherever the ground opens. It is never explained, and it never contradicts itself.
  const MYSTERY = [
    ["At {city} the ground gave up a bell, set upside down in clay. It was full of rain and perfectly in tune.", "A second bell came to light at {city}, upside down, like the first. The two do not sound the same note, but near it.", "At {city} they found the third bell. When it was struck, people a day's walk away looked up, and could not say why.", "The fourth bell was found at {city}. Inside, small, are four lines of marks. The fourth line is unfinished.", "At {city} there was a hole in the clay the exact shape of a bell. It was empty, and swept."],
    ["At {city} they uncovered a stair cut into the rock, eleven steps down, ending at a wall. The steps are worn in the middle.", "Another stair was found at {city}. Eleven steps, a wall. The wear is on the way up only.", "At {city} a third stair. Someone sat at the bottom for a night, and reported that it was comfortable.", "The stair at {city} has eleven steps and a wall, like the others. There was a lamp on the lowest one, of a kind nobody makes. The oil was fresh.", "At {city} they found the stair with twelve steps. They filled it in again, and do not discuss who voted for it."],
    ["At {city} they dug up a clay tablet with a list of names. The last three were people then living at {city}.", "A second tablet was found at {city}, in the same hand. The names are of children, and some are not born yet.", "The tablet from {city} lists one name forty times. A quiet man recognised it, and has been very cheerful since.", "At {city} the ground gave up a tablet with no names, only a line for each, ruled neatly.", "The last tablet came up at {city}. It says, in the same patient hand, “Thank you, that is everyone.”"],
    ["At {city} the earth opened on a boat, whole, a very long way down and packed in dry sand.", "A second boat was found under {city}. It points in the same direction as the first.", "The boat under {city} had been provisioned for two. One of the cups had been used.", "At {city} they found a boat still being built. The shavings lay where they had fallen, and smelled of pine.", "Under {city} there was a quay with room for four boats, and four ropes neatly coiled."],
  ];

  // ---- flowing time: flow() ------------------------------------------------------------------------------------------------------
  // Years until a quantity has mostly settled. At five seconds a year, a player sees most of these happen.
  const TAU = { dry: 0.9, wet: 0.6, cold: 0.6, wind: 0.5, fright: 1.2, drift: 1, bared: 1.5, immune: 8, fuel: 2, bare: 12, silt: 5, marsh: 4, gnats: 0.8, foul: 1.6, glut: 2.5, lean: 1.2, vermin: 1.5, cats: 4, sick: 1, taint: 1, thin: 5, wolves: 1.6, bees: 3, eggs: 1.2, rot: 1, rich: 8, ash: 1.6, panic: 1, pilgrims: 1.2, debt: 6, crowd: 2, deep: 14 };
  // Orders that people carry out. push: [quantity, amount when the work is complete, because, gate?]. carry: what comes along from the other place.
  const WORK = {
    clear: { t: "A clearing", x: ["The forest above {city} was cleared, on orders.", "They cut down the woods at {city}, as they had been told."], push: [["bare", 0.8, "The forest had been cleared."], ["fuel", 0.3, "The branches from the clearing were left lying."], ["wolves", 0.2, "The deer had left with the trees, and the wolves had not."], ["bees", -0.2, "The hollow trees went with the rest."]] },
    canal: { t: "The canal", x: ["A canal was dug at {city}."], push: [["dry", -0.4, "The canal brought water."], ["marsh", 0.4, "The canal leaked into the low fields."], ["silt", -0.2, "The canal had been dredged."], ["bared", 0.2, "The canal diggers had turned up more than earth."]] },
    dike: { t: "The dike", x: ["A dike was raised at {city}."], push: [["wet", -0.5, "The dike held the river off."], ["debt", -0.2, "The old banks had been mended along with the new."], ["silt", 0.35, "Between its dikes the river had nowhere to leave its mud."]] },
    well: { t: "A new well", x: ["A new well was dug at {city}."], push: [["foul", -0.45, "There was a clean well now."], ["dry", -0.25, "The new well went deep enough."], ["bared", 0.25, "The well diggers had gone past the water and found something else."]] },
    fill: { t: "The granary fills", x: ["Cart after cart of grain was brought into the granary at {city}, on orders.", "The granary at {city} was to be filled, and it was."], push: [["glut", 0.9, "The granary had been filled, as ordered."], ["lean", -0.3, "There was grain in the granary."]] },
    mine: { t: "The mine opens", x: ["A mine was opened at {city}."], push: [["foul", 0.5, "The mine washed its ore where people drew their water."], ["bare", 0.2, "The new mine needed props.", woods], ["bared", 0.35, "The miners had broken into something older."], ["deep", 0.15, "The first shaft went straight down."]] },
    settle: { t: "New neighbours", x: ["Settlers came to {city} with their carts, their goats and their opinions."], carry: 1, push: [["crowd", 0.5, "The settlers had to sleep somewhere."], ["thin", -0.1, "The settlers had brought goats."]] },
    camp: { t: "The camp", x: ["An army camped outside {city}."], carry: 1, push: [["foul", 0.6, "The army had camped upstream."], ["vermin", 0.2, "An army on the march feeds its own rats."], ["thin", 0.15, "The soldiers had been fond of beef."], ["lean", 0.2, "The army had to eat."], ["fuel", 0.15, "The army had left its fires to look after themselves."]] },
    march: { t: "Soldiers on the road", x: ["An army came through {city}."], carry: 1, push: [["lean", 0.2, "The soldiers had eaten as they went."], ["taint", 0.25, "The army's oxen had drunk from every trough.", herd], ["fright", 0.2, "The herds were not used to drums."]] },
    road: { t: "The road", x: ["A trade road was opened to {city}."], carry: 1, push: [["vermin", 0.15, "Rats came in with the first carts."], ["cats", 0.12, "One of the carters had a basket of kittens."], ["wolves", -0.2, "There was traffic on the road at all hours."], ["crowd", 0.1, "Some of the traders stayed."]] },
    shut: { t: "The gates close", x: ["The gates of {city} were closed, on orders."], push: [["sick", -0.3, "The gates had been closed in time."], ["glut", 0.2, "With the gates closed, nothing could be sold."]] },
    open: { t: "The gates open", x: ["The gates of {city} were opened, on orders."], push: [["crowd", 0.2, "The gates had been opened, and people came in."], ["vermin", 0.08, "The rats did not wait to be asked either."]] },
    burn: { t: "The burning", x: ["The land at {city} was burnt off, on orders."], push: [["fuel", 0.5, "The burning had not stopped where it was told to.", (c) => (c.q[QI.dry] > 0.3 ? 1 : 0)], ["fuel", -0.45, "", (c) => (c.q[QI.dry] > 0.3 ? 0 : 1)], ["bare", 0.4, "The slopes had been burnt off."], ["rich", 0.35, "The ash was dug in."], ["bees", 0.35, "Fireweed bloomed on the burnt ground, and the bees moved in."], ["vermin", -0.2, "The burning drove the rats out."], ["fright", 0.3, "The herds had smelled the smoke."]] },
    plant: { t: "Saplings", x: ["Trees were planted above {city}, by people who will not sit under them."], push: [["bare", -0.5, "Young trees had been planted on the slope."], ["bees", 0.2, "The young trees were in flower."]] },
    build: { t: "The builders", x: [""], push: [["bare", 0.08, "The builders needed beams.", woods]] }, // with what: the building
    feast: { t: "A feast", x: ["A feast was held at {city}."], push: [["panic", -0.35, "It is difficult to be afraid at a feast."], ["glut", -0.4, "The feast had made room in the granary."], ["lean", -0.2, "Everyone had eaten, for once."], ["vermin", 0.12, "There was a good deal under the tables."], ["sick", 0.12, "Everyone had drunk from the same cup."]] },
  };
  const FROM = { mining: "mine", felling: "clear", full: "fill", closed: "shut", open: "open", packed: "settle" }; // lasting facts that an order brought about
  const CARRY = { sick: "It had come along from {from}, with the people.", vermin: "The rats had come along from {from}, in the grain sacks.", taint: "One ox from {from} had not looked well.", cats: "Somebody had brought a cat from {from}, and the cat had plans." };
  const ASK = { // what people would ask for when they see the sign, and the work that helps
    drought: ["Our well is almost dry.", "well"], flood: ["The river is higher every morning. We need a dike.", "dike"], fire: ["Everything here would burn. We want a well that is nearer.", "well"], storm: ["The roofs will not stand another wind like that.", "dike"], winter: ["It will be a long winter. Fill the granary.", "fill"], eruption: ["The mountain is awake. Let us move.", "settle"],
    quake: ["The walls are cracking. Send us masons.", "walls"], slide: ["The hill is moving. Plant something on it.", "plant"], blight: ["The crop looks wrong. Is there grain put by?", "fill"], locusts: ["The hoppers are hatching. Get the harvest in.", "fill"], murrain: ["Keep strange cattle out.", "shut"], plague: ["Close the gates, before it comes in.", "shut"],
    fever: ["The marsh is making us ill. Drain it.", "canal"], mine: ["The mine is talking at night. We would rather not go down.", "stop"], poison: ["The water is bad. We need a new well.", "well"], stampede: ["The herds want a wall between them and us.", "walls"], wreck: ["The harbour needs a light.", "harbour"], wolves: ["There are wolves at the well. We want a wall.", "walls"], bears: ["There are bears. They have been very polite so far.", "walls"], spoil: ["The rats eat before we do. Hold a feast, or sell it.", "feast"],
  };

  // ---- the static facts of a place -----------------------------------------------------------------------------------------
  const SPOTS = 72;
  function site(world, cell) {
    const P = world.pos, x = P[3 * cell], y = P[3 * cell + 1], z = P[3 * cell + 2];
    let region = 0, best = -2;
    for (let i = 0; i < SPOTS; i++) { const v = 1 - (2 * i + 1) / SPOTS, r = Math.sqrt(1 - v * v), a = i * 2.399963, d = x * r * Math.cos(a) + y * v + z * r * Math.sin(a); if (d > best) { best = d; region = i; } }
    let ring = [cell]; const seen = new Set(ring), near = new Set();
    for (let k = 0; k < 2; k++) { const next = []; for (const i of ring) for (let j = 0; j < 6; j++) { const m = world.nbr[6 * i + j]; if (m >= 0 && !seen.has(m)) { seen.add(m); next.push(m); if (!k) near.add(m); } } ring = next; }
    let riv = world.river[cell], top = world.elev[cell], wood = 0, grs = 0, wetl = 0, land = 0, sea = 0;
    for (const i of seen) {
      const b = world.biome[i]; if (world.elev[i] < 0) { if (near.has(i)) sea = 1; continue; }
      land++; top = Math.max(top, world.elev[i]); if (near.has(i)) riv = Math.max(riv, world.river[i] * 0.8);
      wood += b === 4 || b === 5 ? 1 : b === 9 ? 0.9 : b === 8 ? 0.35 : b === 10 ? 0.3 : 0; grs += b === 6 ? 1 : b === 8 ? 0.8 : b === 5 ? 0.6 : b === 3 || b === 11 ? 0.5 : b === 4 || b === 9 || b === 10 ? 0.35 : 0.2; wetl += b === 11 ? 1 : 0;
    }
    const h = A.hash(world.seed + ":ground:" + region) / 4294967296, high = c01((top - 0.12) * 1.8), T = world.temp[cell], n = Math.max(1, land), r3 = (v) => Math.round(v * 1000) / 1000;
    return { cell, region, river: r3(c01(riv > 0.02 ? 0.35 + riv * 1.1 : 0)), coast: sea, slope: r3(c01((top - Math.max(0, world.elev[cell])) * 2.4 + high * 0.35)), woods: r3(c01((wood / n) * 1.15)), grass: r3(c01(grs / n)),
      wetland: r3(c01((wetl / n) * 2)), warm: r3(c01((T - 0.35) * 2.6)), frost: r3(c01((0.62 - T) * 2.2)), moist: r3(world.moist[cell]), volcano: h < 0.4 && high > 0.35 ? 1 : 0, fault: h > 0.3 && h < 0.75 ? r3(0.8 + 0.2 * high) : 0 };
  }

  // ---- compile the tables ----------------------------------------------------------------------------------------------------
  const LINK = [], linkId = (t) => { const i = LINK.indexOf(t); return i < 0 ? LINK.push(t) - 1 : i; }; // memory keeps a number, not a sentence
  const R = RULES.map((r) => {
    const m = /^(?:([fr]):)?(.+)$/.exec(r[0]), t = m[1] || "q", s = t === "f" ? FI[m[2]] : QI[m[2]], d = QI[r[1]];
    if (s == null || d == null) throw new Error("hazards: unknown name in rule " + r[0] + " -> " + r[1]);
    return { t, m: t === "q" ? 0 : t === "f" ? 1 : 2, s, d, k: r[2] * DEC[d], why: r[3], n: linkId(r[3]), gate: r[4] || null, id: r[0] + ">" + r[1] };
  });
  for (const k in WORK) WORK[k].pushl = WORK[k].push.map((p) => ({ q: QI[p[0]], a: p[1], why: p[2], n: linkId(p[2]), g: p[3] || null, id: k + "~>" + p[0] }));
  const NR = R.length, RM = Uint8Array.from(R, (x) => x.m), RS = Uint8Array.from(R, (x) => x.s), RD = Uint8Array.from(R, (x) => x.d), RK = Float64Array.from(R, (x) => x.k), RG = R.map((x) => x.gate), RT = Float64Array.from(R, (x) => Math.max(0.012, 0.09 * DEC[x.d])), STRONG = RULES.map((x) => x[2]), TAUS = QK.map((k) => TAU[k] || 0);
  const PACE = {}; let paces = 0; // the same tables for a step of dt years
  function pace(dt) {
    const key = Math.round(dt * 1e4); if (PACE[key]) return PACE[key]; if (++paces > 60) { for (const k in PACE) delete PACE[k]; paces = 1; }
    const dec = TAUS.map((x) => (x ? 1 - Math.exp(-dt / x) : 0)); return (PACE[key] = { dec, k: Float64Array.from(STRONG, (x, i) => x * dec[RD[i]]), min: Float64Array.from(STRONG, (x, i) => 0.05 * dec[RD[i]]) });
  } // flat copies for the loop
  HK.forEach((k) => {
    const h = H[k]; h.k = k; h.byl = Object.keys(h.by).map((q) => ({ q: QI[q], w: h.by[q][0], why: h.by[q][1], id: q + "=>" + k }));
    h.pushl = h.push.map((p) => ({ g: p[3] || null, q: QI[p[0]], a: p[1], why: p[2], n: linkId(p[2]), id: k + "->" + p[0] })); h.guard = h.guard || [];
    if (h.byl.some((b) => b.q == null) || h.pushl.some((p) => p.q == null) || h.guard.some((g) => FI[g[0]] == null)) throw new Error("hazards: unknown name in " + k);
  });

  const RISKY = new Uint8Array(NQ); HL.forEach((h) => h.byl.forEach((b) => (RISKY[b.q] = 1))); // relief is only remembered where a hazard could have come of it

  function start(opts) { return { v: 1, live: !!(opts && opts.live), seed: String((opts && opts.seed) || "aeon"), tick: 0, next: 1, find: 0, lastFind: -99, cities: {}, regions: {}, civs: {}, nodes: [], used: {} }; }

  // Who pushed a quantity: [source, text, weight, ...], at most 3, heaviest first. source > 0: a happening; < 0: fact -(i+1) here.
  // text: a number into LINK, or "number|name" when it names a neighbour.
  // fade() makes new lists every tick, so that feed() may write into them without touching the old peril.
  function feed(all, q, src, txt, w) {
    let o = all[q]; if (o === EMPTY) o = all[q] = []; let at = -1;
    for (let i = 0; i < o.length; i += 3) if (o[i] === src) { at = i; break; }
    if (at >= 0) o[at + 2] += w; else { at = o.length; if (at === 9) { if (o[8] >= w) return; at = 6; o[6] = src; o[7] = txt; o[8] = w; } else o.push(src, txt, w); }
    while (at > 0 && o[at + 2] > o[at - 1]) { for (let k = 0; k < 3; k++) { const s = o[at + k]; o[at + k] = o[at - 3 + k]; o[at - 3 + k] = s; } at -= 3; }
  }
  const EMPTY = [], str = (x) => { if (typeof x === "number") return LINK[x]; const i = x.indexOf("|"); return LINK[+x.slice(0, i)].replace("{from}", x.slice(i + 1)); };
  function fade(l, keep, min) { if (!l.length) return EMPTY; if (l.length === 3) { const w = l[2] * keep; return w > min ? [l[0], l[1], w] : EMPTY; } const o = []; for (let k = 0; k < l.length; k += 3) { const w = l[k + 2] * keep; if (w > min) o.push(l[k], l[k + 1], w); } return o.length ? o : EMPTY; }
  const fill = (s, c, extra) => s.replace(/\{(\w+)\}/g, (_, k) => (k === "city" ? c.src.name || "the camp" : (extra && extra[k]) || "the next valley"));

  // Flowing time. dt in years; works = [{kind, city, amount 0..1, order?, from?}]: what people have done on orders since the last call.
  function flow(old, land, dt, rng, works) {
    const n = Math.max(1, Math.ceil(dt / 0.25 - 1e-9)), d = Math.round((dt / n) * 1e4) / 1e4, y0 = land.year || 0; let out = null;
    for (let i = 0; i < n; i++) {
      const o = step(out ? out.peril : old, n > 1 ? Object.assign({}, land, { year: y0 + i * d }) : land, rng, d, i ? null : works);
      if (out) { for (const k of ["effects", "links", "signs", "marks", "happenings"]) for (const x of o[k]) out[k].push(x); out.peril = o.peril; } else out = o;
    }
    return out;
  }

  function step(old, land, rng, dt, works) {
    const live = (LIVE = !!old.live), F = live ? pace(dt || 0.1) : { dec: DEC, k: RK, min: RT }, slow = live ? 0.8 : 1, high = live ? 0.42 : HI, gone = live ? 0.25 : LO, ease = live ? 0.9 : 1, fadeMin = live ? 1e-4 : 0.02;
    const P = { v: 1, live, seed: old.seed, tick: old.tick + (live ? dt || 0.1 : 1), next: old.next, find: old.find, lastFind: old.lastFind, cities: {}, regions: {}, civs: {}, nodes: old.nodes.slice(), used: Object.assign({}, old.used) };
    const t = P.tick, turn = live ? Math.floor(P.tick / 3) : land.turn != null ? land.turn : Math.floor(old.tick / PER_TURN), year = land.year || 0, salt = Math.floor(rng() * 4294967296);
    const out = { peril: P, effects: [], links: [], signs: [], marks: [], happenings: [] }, stat = A.Hazards.watch; // watch: counters for the tests
    const nat = {}; for (const n of land.civs || []) nat[n.civ] = n;
    const clim = land.climate || {}, cw = clamp(+clim.wet || 0, -1, 1), ch = clamp(+clim.warm || 0, -1, 1);
    const list = (land.cities || []).filter((c) => nat[c.civ] && c.pop > 0).sort((a, b) => a.id - b.id), all = {}, C = [];

    // --- weather and ground, by region ---------------------------------------------------------------------------------------
    const region = (id) => {
      if (P.regions[id]) return P.regions[id];
      const o = old.regions[id], r = A.rng(P.seed + ":sky:" + salt + ":" + id), p = o || { rain: 0, cold: 0, wind: 0, heat: r() * 0.4, strain: r() * 0.5, f: {} };
      const g = () => r() + r() + r() - 1.5;
      if (live) { const h = dt || 0.1, k = Math.exp(-h / 3.2), n = Math.sqrt(1 - k * k), k2 = Math.exp(-h / 2), n2 = Math.sqrt(1 - k2 * k2);
        return (P.regions[id] = { rain: clamp(p.rain * k + g() * n * 0.86 + cw * 0.4 * (1 - k), -1, 1), cold: clamp(p.cold * k2 + g() * n2 * 0.8 - ch * 0.4 * (1 - k2), -1, 1), wind: clamp(p.wind * k2 + g() * n2 * 0.8, -1, 1), heat: c01(p.heat + r() * 0.024 * h), strain: c01(p.strain + r() * 0.03 * h), f: Object.assign({}, p.f) }); }
      return (P.regions[id] = { rain: clamp(p.rain * 0.62 + g() * 0.68 + cw * 0.16, -1, 1), cold: clamp(p.cold * 0.6 + g() * 0.7 - ch * 0.16, -1, 1), wind: clamp(p.wind * 0.6 + g() * 0.72, -1, 1),
        heat: c01(p.heat + r() * 0.045), strain: c01(p.strain + r() * 0.05), f: Object.assign({}, p.f) });
    };
    for (const src of list) {
      const o = old.cities[src.id], S = src.site, n = nat[src.civ], w = region(S.region);
      const c = { src, n, site: S, R: w, nb: EMPTY, f: new Array(NF).fill(0), q: o ? o.q.slice() : new Array(NQ).fill(0), s: o ? o.s.slice() : new Array(NQ).fill(0), up: o ? o.up.slice() : new Array(NQ).fill(EMPTY), dn: o ? o.dn.slice() : new Array(NQ).fill(EMPTY),
        fn: Object.assign({}, o && o.f), warn: Object.assign({}, o && o.warn), cool: Object.assign({}, o && o.cool), wk: Object.assign({}, o && o.wk), cut: o ? o.cut : 0 };
      for (let i = 0; i < WEATHER; i++) c.f[i] = c01(FACT[FK[i]][0](src, n, S) || 0);
      c.f[FI.drought] = c01((-w.rain - 0.14 - 0.35 * (S.moist - 0.5)) * 1.55); c.f[FI.rain] = c01((w.rain - 0.05 + 0.3 * (S.moist - 0.5)) * 1.7); // dry country dries out sooner
      c.f[FI.frost] = c01((w.cold - 0.15) * 1.7) * c01(0.25 + S.frost); c.f[FI.gales] = c01((w.wind - 0.1) * 1.8); c.f[FI.warm] = c01(ch) * S.warm;
      if (S.volcano) c.q[QI.heat] = w.heat; if (S.fault) c.q[QI.strain] = w.strain;
      for (const k in c.fn) if (!c.f[FI[k]] && (!live || !find(old, c.fn[k]) || P.tick - find(old, c.fn[k]).tick > 12)) delete c.fn[k]; // a decision that was taken back
      all[src.id] = c; C.push(c);
    }
    for (const c of C) if (c.src.routes && c.src.routes.length && c.cut <= t && c.src.besieged == null) { c.nb = []; for (const id of c.src.routes) { const n = all[id]; if (n && n !== c && n.cut <= t && c.nb.length < 8) c.nb.push(n); } }
    const on = {}; for (const c of C) for (let i = WEATHER; i < NF; i++) if (c.f[i] > 0.02) on[c.site.region + FK[i]] = 1;
    for (const id in P.regions) for (const k in P.regions[id].f) if (k !== "ground" && k !== "mountain" && !on[id + k] && !live) delete P.regions[id].f[k];

    // --- nodes: things that happened -------------------------------------------------------------------------------------------
    const node = (c, kind, title, text, by, more) => {
      const n = Object.assign({ id: P.next++, year, turn, tick: t, civ: c.src.civ, city: c.src.id, cell: c.site.cell, kind, title, text, weight: 1, good: false, quiet: true, by }, more);
      if (!n.work) { n.work = null; n.order = null; for (const b of by) { const p = find(P, b[0]); if (p && p.work && (!n.work || p.work > n.work) && (!live || t - (find(P, p.work) || p).tick < 60)) { n.work = p.work; n.order = p.order; } } } // the order it grew from
      n.deep = by.reduce((m, b) => { const p = find(P, b[0]); return p ? Math.max(m, p.deep + (p.quiet || p.kind === "averted" ? 0 : 1)) : m; }, 0); // how many hazards stand behind it
      P.nodes.push(n); out.happenings.push({ id: n.id, year, civ: n.civ, city: n.city, cell: n.cell, kind, title, text, weight: n.weight, good: n.good, quiet: n.quiet });
      if (live) Object.assign(out.happenings[out.happenings.length - 1], { line: (/^.*?[.!?](?= |$)/.exec(text) || [text])[0], because: by.length ? (by.find((b) => n.work && (find(P, b[0]) || n).work === n.work) || by[0])[1] : null, work: n.work, order: n.order });
      for (const b of by) out.links.push({ from: b[0], to: n.id, because: b[1] });
      return n;
    };
    const variant = (k, arr, c) => { if (arr.length < 2) return arr[0]; const key = k + ":" + c.src.civ, u = P.used[key] || 0; P.used[key] = u + 1; return arr[(A.hash(P.seed + key) + u) % arr.length]; };
    const factNode = (c, i) => { // a decision or a run of weather gets its node when it first matters
      const k = FK[i], done = live && (WORK[FROM[k]] ? c.wk[FROM[k]] : c.wk["build:" + k]); if (done && find(P, done[0])) return done[0]; // the player's own order
      const w = i >= WEATHER, box = w ? c.R.f : c.fn, was = box[k] && w && i < FI.ground ? find(P, box[k]) : 1;
      if (!was || (was !== 1 && t - was.tick > (live ? 8 : 5))) delete box[k]; // the next run of dry years is another one
      return box[k] || (box[k] = node(c, i >= WEATHER ? "weather" : "choice", FACT[k][1], fill(variant("f:" + k, FACT[k][2], c), c), []).id);
    };
    const from = (c, src) => (src > 0 ? src : factNode(c, -src - 1));
    const causes = (c, q, max) => { // true sources of a quantity: only those that made up a fair part of it
      const L = c.up[q], v = []; let tot = 0; for (let i = 2; i < L.length; i += 3) tot += L[i];
      for (let i = 0; i < L.length && v.length < max; i += 3) if (L[i + 2] > 0.05 && L[i + 2] > 0.17 * tot && str(L[i + 1])) { const id = from(c, L[i]); if (!v.some((z) => z[0] === id)) v.push([id, str(L[i + 1])]); }
      return v;
    };
    const srcOf = (c, q) => c.s[q] || (c.up[q].length ? c.up[q][0] : 0); // pass a cause through a quantity too small to notice

    // --- orders carried out ------------------------------------------------------------------------------------------------------------
    for (const w of works || []) {
      const c = all[w.city], W = WORK[w.kind], a = c01(+w.amount || 0); if (!c || !W || !a) continue;
      const B = w.kind === "build" ? FACT[w.what] : null, key = B ? "build:" + w.what : w.kind; if (w.kind === "build" && !B) continue; const old1 = c.wk[key], keep = old1 && t - old1[1] < 3 && find(P, old1[0]) && find(P, old1[0]).order === (w.order == null ? null : w.order), id = keep ? old1[0] : P.next;
      if (!keep) node(c, "work", B ? B[1] : W.t, fill(variant("w:" + key, B ? B[2] : W.x, c), c), [], { work: id, order: w.order == null ? null : w.order, about: w.kind }); c.wk[key] = [id, t];
      for (const p of W.pushl) { const g = p.g ? p.g(c) : 1; if (g < 0.15) continue; if (stat) stat("push", p.id); c.q[p.q] = c01(c.q[p.q] + p.a * a); if (p.why && (p.a > 0 || RISKY[p.q])) feed(p.a > 0 ? own(c, "up", p.q) : own(c, "dn", p.q), p.q, id, p.n, Math.abs(p.a) * a * 1.7); }
      const o = W.carry && w.from != null && all[w.from]; if (o && o !== c && !(o.fn && !o.q)) for (const k in CARRY) { const q = QI[k], v = o.q[q] * 0.55 * a; if (o.q[q] < 0.2) continue; c.q[q] = c01(c.q[q] + v); feed(own(c, "up", q), q, id, linkId(CARRY[k]) + "|" + (o.src.name || "the next valley"), v * 1.7); }
    }
    function own(c, l, q) { c[l][q] = c[l][q].slice(); return c[l]; } // these lists still belong to the old peril

    // --- the rules, all from the old values --------------------------------------------------------------------------------------
    const D = C.map((c) => {
      const d = new Float64Array(NQ), q = c.q, hit = []; let alert = false; for (const k in c.warn) { alert = true; break; } // relief matters only while a sign is open
      for (let i = 0; i < NR; i++) {
        const m = RM[i], z = RS[i]; let v, n = null;
        if (m === 0) v = q[z]; else if (m === 1) v = c.f[z];
        else { if (!c.nb.length) continue; v = 0; for (const o of c.nb) if (o.q[z] > v) { v = o.q[z]; n = o; } if (v < 0.12) continue; v *= c.f[FI.closed] ? 0.25 : c.f[FI.open] ? 1.25 : 1; }
        if (v <= 0.03) continue;
        const g = RG[i], a = F.k[i] * v * (g ? g(c) : 1); if (!a) continue;
        d[RD[i]] += a; if (stat) stat("rule", R[i].id); if (a > F.min[i] || (alert && a < -F.min[i] && RISKY[RD[i]])) hit.push(R[i], a, n, m === 1 ? -z - 1 : srcOf(n || c, z));
      }
      return { d, hit };
    });
    C.forEach((c, ci) => { // apply, and remember who pushed
      const { d, hit } = D[ci];
      for (let i = 0; i < NQ; i++) { const keep = 1 - F.dec[i], v = c01(c.q[i] * keep + d[i]); c.q[i] = v < 0.001 ? 0 : v; c.up[i] = v < FAINT ? EMPTY : fade(c.up[i], keep, fadeMin); c.dn[i] = fade(c.dn[i], keep, fadeMin); }
      for (let h = 0; h < hit.length; h += 4) {
        const r = hit[h], a = hit[h + 1], n = hit[h + 2], o = a > 0 ? c.up : c.dn; if (a > 0 && c.q[r.d] < FAINT) continue; let src = hit[h + 3]; if (!src) continue;
        if (n && src < 0) src = factNode(n, -src - 1); // a neighbour's decision must become a happening, or it would be read as ours
        feed(o, r.d, src, n ? r.n + "|" + (n.src.name || "the next valley") : r.n, Math.abs(a));
      }
    });

    // --- quantities that become plain to see -------------------------------------------------------------------------------------
    for (const c of C) for (let i = 0; i < NQ; i++) {
      const S = QUANT[QK[i]]; if (!S[1]) continue;
      if (c.s[i]) { const m = find(P, c.s[i]); if (!m || t - m.tick > (live ? 12 : 8)) c.s[i] = 0; } // an old trouble is told again with its present causes
      if (!c.s[i] && c.q[i] >= high) c.s[i] = node(c, QK[i], S[1], fill(variant("q:" + QK[i], S[2], c), c), causes(c, i, 3)).id; else if (c.s[i] && c.q[i] < gone) c.s[i] = 0;
    }

    // --- hazards -------------------------------------------------------------------------------------------------------------------
    for (const id in nat) { const o = old.civs[id], big = o ? o.big.filter((x) => x > t) : []; P.civs[id] = o && o.turn === turn ? Object.assign({}, o, { big, last: Object.assign({}, o.last) }) : { turn, harm: 0, good: 0, signs: 0, calm: 0, lost: 0, big, last: Object.assign({}, o && o.last) }; }
    const risk = (h, c) => { let v = 0; for (const b of h.byl) v += b.w * c.q[b.q]; if (h.damp) v -= h.damp[1] * 0.6 * c.q[QI[h.damp[0]]]; return v * (h.gate ? h.gate(c) : 1); };
    const may = [];
    for (const c of C) {
      const r = A.rng(P.seed + ":luck:" + salt + ":" + c.src.id);
      for (const h of HL) {
        const v = risk(h, c), at = live && h.live ? h.live : h.at * ease, luck = r(), w = c.warn[h.k];
        if ((c.cool[h.k] || 0) > t || (h.k === "find" && (t - P.lastFind < (live ? 25 : 18) || P.find >= 5))) continue;
        if (w && v < at * 0.5) { delete c.warn[h.k]; if (!h.good) averted(h, c, w); continue; }
        if (w && (live ? t - w[0] > 9 : turn - w[0] > 4)) { delete c.warn[h.k]; continue; } // an old sign warns nobody; there will be another
        if (v < at * 0.72 || t - (P.civs[c.src.civ].last[h.k] || -99) < (h.rest || 6) * slow) continue;
        let deep = 0; for (const b of h.byl) if (c.s[b.q] && b.w > 0.25) { const m = find(P, c.s[b.q]); if (m) deep = Math.max(deep, m.deep); } // what follows from something is likelier than what comes from nowhere
        if (v >= at && w && (live ? t - w[0] >= 2 && luck < 1 - Math.exp(-(dt || 0.1) * 4 * h.p * (0.35 + 0.6 * v) * (1 + 0.6 * Math.min(2, deep))) : w[0] < turn && luck < h.p * (0.35 + 0.6 * v) * (1 + 0.6 * Math.min(2, deep)))) may.push({ h, c, v, o: (h.good ? 0 : 1) + h.weight * 0.1 + luck + 0.5 * Math.min(2, deep) });
        else if (v >= at * (live ? 1.02 : 0.94) && !w) may.push({ h, c, v, sign: 1, o: -2 + v / at + (h.good ? -0.5 : 0) + luck * 0.3 });
      }
    }
    may.sort((a, b) => b.o - a.o || a.c.src.id - b.c.src.id || (a.h.k < b.h.k ? -1 : 1));
    for (const m of may) if (m.sign) warn(m); else strike(m);

    function averted(h, c, w) { // only when something true pushed the danger down
      let b = null, s = 0; for (const x of h.byl) { const L = c.dn[x.q]; for (let i = 0; i < L.length; i += 3) if (L[i + 2] * x.w > s && str(L[i + 1])) { s = L[i + 2] * x.w; b = [L[i], L[i + 1]]; } }
      if (!b || s < 0.07 || P.civs[c.src.civ].calm) return; if (b[0] > 0) { const m = find(P, b[0]); if (!m || m.kind === "weather") return; } else if (-b[0] - 1 >= WEATHER) return; P.civs[c.src.civ].calm = 1; if (stat) stat("averted", h.k);
      const by = [[from(c, b[0]), str(b[1])]]; if (w[1] && w[1] !== by[0][0]) by.push([w[1], "There had been a sign."]);
      node(c, "averted", "Nothing Happened at " + (c.src.name || "the camp"), str(b[1]) + " " + NOT[h.k], by, { quiet: false, good: true, about: h.k });
    }
    function warn(m) {
      const { h, c } = m, N = P.civs[c.src.civ]; if (N.signs >= 2) return;
      if (C.some((o) => o !== c && o.src.civ === c.src.civ && o.warn[h.k] && (!h.wide || o.R === c.R))) { if (h.wide) c.warn[h.k] = [live ? t : turn, 0]; return; } // one sign of a kind at a time
      N.signs++; const text = fill(variant("s:" + h.k, h.signs, c), c), n = node(c, "sign", "A sign", text, roots(h, c, 2), { about: h.k }); c.warn[h.k] = [live ? t : turn, n.id];
      out.signs.push({ id: n.id, civ: c.src.civ, city: c.src.id, cell: c.site.cell, text, about: h.k, turns: m.v > h.at ? 1 : 2, help: h.help.slice() }); if (live) { const g = out.signs[out.signs.length - 1], q = ASK[h.k]; g.line = n.text; g.ask = q ? { text: q[0], work: q[1] } : null; g.work = n.work; g.order = n.order; } if (stat) stat("sign", h.k);
    }
    function roots(h, c, max) { // what a hazard grew from: the quantities that carried the risk
      const L = h.byl.map((b) => ({ b, v: b.w * c.q[b.q] })).sort((x, y) => y.v - x.v), tot = L.reduce((s, x) => s + x.v, 0) || 1, by = [];
      const add = (e) => { if (by.length < max && !by.some((z) => z[0] === e[0])) by.push(e); };
      for (const x of L) {
        if (x.v < 0.18 * tot || by.length >= max) continue; if (stat) stat("by", x.b.id);
        if (c.s[x.b.q]) add([c.s[x.b.q], x.b.why]); else if (x.b.q === QI.heat) add([factNode(c, FI.mountain), x.b.why]); else if (x.b.q === QI.strain) add([factNode(c, FI.ground), x.b.why]); else causes(c, x.b.q, 2).forEach(add);
      }
      return by;
    }
    function strike(m) {
      const { h, c } = m, N = P.civs[c.src.civ];
      if (c.cool[h.k] > t || (h.k === "find" && P.lastFind === t) || (h.good ? N.good >= 1 : N.harm >= 2 || (h.big && N.big.length >= 2))) return; // at most two blows a turn, and two large ones at once
      if (h.good) N.good++; else N.harm++; if (h.big) N.big.push(t + PER_TURN); N.last[h.k] = t;
      const hit = h.wide ? C.filter((o) => o === c || (o.src.civ === c.src.civ && o.R === c.R && !(o.cool[h.k] > t) && risk(h, o) >= h.at * 0.6)) : [c], force = c01(0.6 + (m.v - h.at) * 1.3);
      let text = fill(variant("h:" + h.k, h.text, c), c), thanks = null, best = 0.11;
      if (h.k === "find") { text = fill(MYSTERY[A.hash(P.seed + ":mystery") % MYSTERY.length][P.find++], c); P.lastFind = t; }
      for (const g of h.guard) { const v = g[1] * c.f[FI[g[0]]]; if (v > best) { best = v; thanks = g; } }
      if (hit.length > 1) text += " It was the same at " + hit.filter((o) => o !== c).slice(0, 2).map((o) => o.src.name).join(" and ") + (hit.length > 3 ? ", and further on." : ".");
      if (thanks) text += " " + thanks[2];
      const by = roots(h, c, 3); if (!by.length && c.warn[h.k][1]) by.push([c.warn[h.k][1], "There had been a sign."]);
      const n = node(c, h.k, fill(variant("t:" + h.k, h.title, c), c), text, by, { quiet: false, good: !!h.good, weight: Math.min(5, h.weight + (hit.length > 3 ? 1 : 0)) }); if (stat) stat("fire", h.k);
      for (const o of hit) {
        let sh = 0; for (const g of h.guard) sh += g[1] * o.f[FI[g[0]]]; sh = Math.min(0.75, sh);
        o.cool[h.k] = t + h.cool * slow; delete o.warn[h.k]; after(h, o, n, force, sh); hurt(h, o, n, h.good ? 1 : force * (1 - sh));
        if (h.mark) out.marks.push({ cell: o.site.cell, kind: h.mark[0], until: year + (live ? 4 : 10 * PER_TURN) * h.mark[1] });
      }
      if (h.reach) for (const o of C) if (o.R === c.R && !hit.includes(o)) after(h, o, n, force * 0.7, 0);
    }
    function after(h, c, n, force, sh) {
      for (const p of h.pushl) {
        if (p.g && p.g(c) < 0.15) continue;
        const a = p.a * (p.a > 0 && !h.good ? 1.35 * force * (1 - 0.35 * sh) : 1); if (stat) stat("push", p.id);
        c.q[p.q] = c01(c.q[p.q] + a); if (p.q === QI.heat) c.R.heat = 0; if (p.q === QI.strain) c.R.strain = 0;
        if (p.why) { const o = a > 0 ? c.up : c.dn; if (a > 0 || RISKY[p.q]) feed(o, p.q, n.id, p.n, Math.abs(a) * 1.7); /* a blow is remembered longer than a habit */ }
      }
    }
    function hurt(h, c, n, f) { // turn shares into the units Realm uses; every loss has a ceiling
      const E = h.eff || {}, cv = c.src.civ, N = c.n, id = c.src.id, pop = c.src.pop, share = Math.min(1, pop / Math.max(1, N.people)), G = P.civs[cv], S = c.src;
      const put = (kind, amount, more) => { if (amount) out.effects.push(Object.assign({ kind, civ: cv, amount, because: n.title, cause: n.id }, more)); }, r3 = (v) => Math.round(v * 1000) / 1000, at = { target: id };
      if (E.pop) { const v = Math.floor(Math.max(0, Math.min(-E.pop * f * pop, N.people * 0.09 - G.lost))); G.lost += v; put("cityPop", -v, at); }
      if (E.grain) put("grain", E.grain < 0 ? -Math.floor(Math.min(N.grain * 0.4, -E.grain * f * N.need * share)) : Math.floor(E.grain * f * N.need * share));
      if (E.gold) put("gold", E.gold < 0 ? -Math.floor(-E.gold * f * Math.max(0, N.gold)) : Math.floor(E.gold * Math.max(20, N.gold)));
      if (E.unrest) put("unrest", Math.round(E.unrest * f * (0.4 + 0.6 * Math.min(1, share * 3)) * 10) / 10);
      if (E.army) put("army", -Math.floor(-E.army * f * N.army * share));
      if (E.siegeArmy && S.besieged != null && nat[S.besieged]) { const b = nat[S.besieged], v = Math.floor(b.army * -E.siegeArmy * f); if (v) out.effects.push({ kind: "army", civ: b.civ, amount: -v, because: n.title, cause: n.id }); }
      for (const k of ["herd", "forest", "soil", "disease"]) if (E[k]) put(k, r3(E[k] * f), at);
      if (E.poorer) put("mood", r3(-E.poorer * f), { target: "poor" }); if (E.moodpoor) put("mood", E.moodpoor, { target: "poor" }); if (E.moodcourt) put("mood", E.moodcourt, { target: "court" });
      for (const k of ["unity", "learning", "faith"]) if (E[k]) put(k, E[k]);
      if (E.wall && f > 0.35 && has(S.buildings, "walls")) put("wall", -1, live ? { target: id, years: 3 } : { target: id, turns: 1 });
      if (E.route && S.routes && S.routes.length) { c.cut = t + E.route * (live ? 1.5 : PER_TURN); put("route", -1, live ? { target: id, years: E.route * 1.5 } : { target: id, turns: E.route }); }
      if (E.building && f > 0.5) { const b = (S.buildings || []).filter((x) => x !== "walls" && x !== "wonder"); if (b.length && A.rng(P.seed + ":beam:" + salt + ":" + id)() < E.building) put("building", -1, { target: id, what: b[n.id % b.length] }); }
    }

    // --- pack up -------------------------------------------------------------------------------------------------------------------
    for (const c of C) P.cities[c.src.id] = { civ: c.src.civ, q: c.q, s: c.s, up: c.up, dn: c.dn, f: c.fn, warn: c.warn, cool: c.cool, wk: c.wk, cut: c.cut };
    for (const id in old.regions) if (!P.regions[id]) P.regions[id] = old.regions[id];
    if (P.nodes.length > KEEP) P.nodes = P.nodes.slice(P.nodes.length - KEEP);
    return out;
  }

  const find = (P, id) => { let a = 0, b = P.nodes.length - 1; while (a <= b) { const m = (a + b) >> 1, v = P.nodes[m].id; if (v === id) return P.nodes[m]; if (v < id) a = m + 1; else b = m - 1; } return null; };
  function why(P, id, max) {
    const out = [], seen = new Set([id]); let edge = [id]; max = max || 6;
    while (edge.length && out.length < max) { const next = []; for (const e of edge) { const n = find(P, e); if (n) for (const b of n.by) if (!seen.has(b[0])) { seen.add(b[0]); const m = find(P, b[0]); if (m && out.length < max) { out.push({ id: m.id, year: m.year, text: m.text, because: b[1] }); next.push(m.id); } } } edge = next; }
    return out;
  }
  function now(P, civ) {
    const states = [], signs = [];
    for (const id in P.cities) { const c = P.cities[id]; if (c.civ !== civ) continue; c.s.forEach((n, i) => { const m = n && find(P, n); if (m) states.push({ id: n, city: +id, kind: QK[i], level: Math.round(c.q[i] * 100) / 100, text: m.text }); }); for (const k in c.warn) { const m = find(P, c.warn[k][1]); if (m) signs.push({ id: m.id, city: +id, about: k, text: m.text }); } }
    return { states, signs, big: P.civs[civ] ? P.civs[civ].big.length : 0 };
  }

  // For Muse: chains that are still running, each told by its latest hazard, with the reasons that led there (oldest first), and the
  // signs nobody has answered yet. Newest first. civ is optional.
  function brief(P, civ) {
    const fresh = P.nodes.filter((n) => P.tick - n.tick < (P.live ? 15 : 9) && !n.quiet && !n.good && (civ == null || n.civ === civ)), inner = new Set(), chains = [], signs = [];
    for (let i = fresh.length - 1; i >= 0 && chains.length < 24; i--) {
      const n = fresh[i]; if (inner.has(n.id)) continue;
      const links = why(P, n.id, 6); links.forEach((l) => inner.add(l.id)); if (!links.length) continue;
      chains.push({ id: n.id, kind: n.kind, civ: n.civ, city: n.city, year: n.year, text: n.text, links: links.reverse().map((l) => ({ id: l.id, text: l.text, because: l.because })) });
    }
    for (const id in P.cities) { const c = P.cities[id]; if (civ != null && c.civ !== civ) continue; for (const k in c.warn) { const n = c.warn[k][1] && find(P, c.warn[k][1]); if (n) signs.push({ id: n.id, civ: n.civ, city: n.city, about: k, text: n.text }); } }
    return { chains, signs: signs.sort((a, b) => b.id - a.id) };
  }

  A.Hazards = { start, step, flow, works: Object.keys(WORK), site, why, now, brief, watch: null, kinds: HK, quantities: QK, tables: { WORK, CARRY, ASK, QUANT, FACT, RULES: R, H, MYSTERY, NOT } };
})(typeof window !== "undefined" ? window : globalThis);
