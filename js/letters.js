// Letters from below, ruins, epitaphs, the regent's note, the founding scene and the hour of exile.
// Pure prose from facts: deterministic through AEON.rng, no DOM, no HTML. Every text states only what the data holds;
// what it invents is small and domestic (a goat, a ladder, the name of the person holding the pen).
//
// How a letter is made: facts(view, report, realm) -> topics with a weight -> one topic -> part a (who I am and what
// happened to me; it fixes the role) + part b (what it did to the town, usually unnoticed at court) + a hint from the state
// of the realm + part c (a last line). Lists are dealt like cards by turn, so a part returns only after the deck is through.
// Text syntax: "flag,!flag:: text", {a|b|c} picks one, {name} is looked up; a part whose name is missing is skipped.
(function (root) {
  const A = (root.AEON = root.AEON || {}), rng = A.rng, hash = A.hash;
  const arr = (v) => (Array.isArray(v) ? v.filter((x) => x !== null && x !== undefined) : []), num = (v) => typeof v === "number" && isFinite(v), obj = (v) => (v && typeof v === "object" ? v : {});
  const str = (v) => (typeof v === "string" ? v.replace(/<[^>]*>/g, " ").replace(/[<>]/g, "").replace(/\s*\u2014\s*/g, ", ").replace(/\s+/g, " ").trim().replace(/^(undefined|null|NaN)$/, "") : "");
  const words = (s) => (s.trim() ? s.trim().split(/\s+/).length : 0), safe = (f, d) => { try { const v = f(); return v === undefined || v === null ? d : v; } catch (e) { return d; } };
  const folk = (n) => { n = str(n).replace(/^the\s+/i, ""); return n ? "the " + n : ""; };
  const sentence = (s) => { s = str(s); return s ? s.charAt(0).toUpperCase() + s.slice(1) + (/[.!?”]$/.test(s) ? "" : ".") : ""; };
  const ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" "), TENS = ", , twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
  const spell = (n) => { n = Math.round(n); return n < 0 || n > 99 ? String(n) : n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? "-" + ONES[n % 10] : ""); };
  const list = (l) => (l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " and " + l[l.length - 1]);

  const PENS = /\b(writ\w*|wrote|letters?|read|reads|paper|ink|books?|receipts?|notes|clerk|documents?|slogans|spell\w*|minutes|roll|records|tag|certificates|poems|verse|report\w*|handwriting|almanac|notary|scribes?|signs?|calendar|map|names? (of the brave|under)|text|copied|archive|library)\b/i; // not before writing
  const SPEARS = /\b(arrows?|spears?|slingers|swords?|lords?'?s?|oxen|mule|helmet)\b/i; // not after the age of iron and powder

  // ---- a very small template engine ------------------------------------------------------------------------------
  function fill(src, c, r) { // -> string, or null when the part does not fit this case
    let m = /^([\w!,]+)::\s*/.exec(src);
    if (m) { for (const f of m[1].split(",")) if (f[0] === "!" ? c.flags[f.slice(1)] : !c.flags[f]) return null; src = src.slice(m[0].length); }
    if (c.flags.w === false && PENS.test(src)) return null; if (c.flags.old === false && SPEARS.test(src)) return null;
    let bad = false;
    for (let i = 0; i < 6 && /\{/.test(src) && !bad; i++) src = src.replace(/\{([^{}]*)\}/g, (_, k) => {
      if (k.indexOf("|") >= 0) return r.pick(k.split("|"));
      const v = c[k]; if (typeof v === "string" && v) return v;
      bad = true; return "";
    });
    return bad ? null : src;
  }
  const tidy = (s) => s.replace(/\s+/g, " ").replace(/\s+([,.!?;:])/g, "$1").replace(/([^.])\.\.(?!\.)/g, "$1.").trim().replace(/(^|[.!?][”]?\s+|: “|^“|[.!?] “)([a-z])/g, (m, a, b) => a + b.toUpperCase());
  const orders = new Map();
  function deck(key, n) { // one fixed shuffle per game and list
    const k = key + "#" + n; let p = orders.get(k); if (p) return p;
    const r = rng("deck:" + k); p = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = p[i]; p[i] = p[j]; p[j] = t; }
    if (orders.size > 600) orders.clear(); orders.set(k, p); return p;
  }
  const marks = new Map();
  function mark(src) { // the longest fixed stretch of a card, to find it again in earlier letters
    let m = marks.get(src); if (m === undefined) { m = src.replace(/^[\w!,]+::\s*/, "").replace(/^[^|{]{1,40}\|/, "").split(/\{[^{}]*\}/).sort((a, b) => b.length - a.length)[0].trim().slice(1); marks.set(src, m); } return m;
  }
  function deal(c, name, from, r) { // the card for this turn; if it does not fit, or was in an earlier letter, the freshest other one
    if (!from || !from.length) return null; const p = deck(c.seed + ":" + name, from.length), at = ((c.turn % p.length) + p.length) % p.length;
    const o = p.map((k, i) => ({ k, w: (c.past ? 1e3 * (1 + c.past.lastIndexOf(mark(from[k]))) : 0) + (i === at ? 0 : 1 + 9 * r()) })).sort((a, b) => a.w - b.w);
    for (const x of o) { const s = fill(from[x.k], c, r); if (s !== null) return s; } return null;
  }

  // ---- the bank: letters ---------------------------------------------------------------------------------------------
  // topic: {mood, a: ["role| who I am and what happened"], b: [what it did here], c: [last lines]}
  const PLAINNAMES = "Asel Beren Corva Dunnic Edda Farro Hesk Ilun Jorra Kestin Lume Marrec Nessa Orrin Pell Runa Sevrin Tamsel Ulla Veshti Wenna Yarrow".split(" ");
  const DISC = { fire: "fire", farming: "sowing", bronze: "bronze", writing: "writing", sail: "the sail", iron: "iron", philosophy: "philosophy", print: "the printing press", steam: "steam", electricity: "electricity", flight: "flight", space: "the road to space" };
  const LAWKEY = { "open gates": "l_open", "closed gates": "l_closed", "land reform": "l_land", "old privileges": "l_old", levy: "l_levy", "free guilds": "l_guilds", "temple tithe": "l_tithe", "schools for all": "l_schools" };
  const LAWSAY = { "open gates": "the law of open gates", "closed gates": "the law of closed gates", "land reform": "the land reform", "old privileges": "the old privileges", levy: "the levy", "free guilds": "the law of free guilds", "temple tithe": "the temple tithe", "schools for all": "the law of schools for all" };
  const BUILT = { walls: "walls", granary: "a granary", harbour: "a harbour", temple: "a temple", school: "a school", market: "a market", wonder: "a wonder" };

  const TOPICS = {
    siege: { mood: "grim", a: [
      "baker| I bake at night now, so that the smell does not start a quarrel in the queue. {foe} can surely smell it too, out there round their fires. I hope it keeps them awake.",
      "gatekeeper| You asked what a siege is like. It is mostly quiet. {foe} sit out there, we sit in here, and I go on oiling the hinges of a gate that does not open.",
      "midwife| Three things I need: clean linen, hot water, and for {foe} to stop shouting under the wall while a woman is trying to push.",
      "well-keeper| Since {foe} closed the road, everyone in {city} knows my name. I let the rope down before dawn, and I listen for how long it takes to reach the water.",
      "goatherd| My goats live in the council hall now. {foe} have the pasture. The councillors have been polite about it, and the goats have not.",
      "roofer| They have me taking good tiles off the big houses to mend the wall. From the ridge I can count the campfires of {foe}. I have stopped telling people the answer." ],
    b: ["The rich quarter ran out of firewood first, having never had to look for any. It is burning its chairs.", "Children here play at besiegers and besieged. The smallest ones always have to be us.", "What we lack is salt. Everybody guards the grain, and the meat is spoiling behind the guards' backs.", "People share a wall with neighbours they had not spoken to in years. Some have made it up. Some have bricked up the window.", "The young guards sleep on their feet. A cousin of mine found one snoring at his post and stood there in his place until he woke.", "There is a man selling places in the bread line. He is doing better than the baker."],
    c: ["If a cart can reach us, send salt before arrows.", "We are holding. Tell the court that holding is also work.", "Ask them at court how long. Any number would do.", "I have hidden the seed corn, and I am telling you so that somebody knows.", "Tonight it is raining on them as well."] },
    lost: { mood: "grim", a: [
      "refugee| I had a door in {city}, painted blue. {foe} have it now. I still carry the key, and it has worn a hole in my pocket.",
      "carter| I brought out what the cart would hold when {city} fell: my mother, the loom, the neighbours' boy. I left the good plough by the wall, wrapped against the rain, as if I were coming back for it.",
      "cobbler| Every second pair of boots on my bench has walked here from {city}. You can read the road in the soles. I am not charging, so please do not tell my wife.",
      "innkeeper| They came in the night from {city} and stood in my yard without knocking. I have people in the hayloft, on the stairs and in the bath, and not one has complained. That is what frightens me.",
      "clerk| It fell to me to strike {city} from the tax roll. One line. I did it neatly, then went outside and was no use to anyone until supper." ],
    b: ["The families who stayed behind send word when they can. They say the new masters count everything twice.", "Rooms here cost what houses did. The landlords speak very feelingly about the tragedy.", "At court I suppose it is a mark on a map. Here it is who sits where at table.", "The children from there have a different word for bread. Ours have begun to use it.", "Our own people have started to look at our own walls, and to walk along them of an evening, tapping."],
    c: ["Does the court mean to get it back, or may people stop looking down that road?", "Send blankets. Speeches we have.", "I dream about the stairs of that house. Only the stairs.", "We will need to be told something, even if it is bad."] },
    won: { mood: "plain", a: [
      "soldier| So {city} is ours. I stand guard in the market, and an old woman sweeps round my feet every morning as if I were a post. I have started to lift them for her.",
      "cook with the army| We have {city}. I went looking for onions and found a street of shut doors with eyes behind them. One opened, a hand put out three onions, and it closed again.",
      "interpreter| I am the only person in {city} whom both sides can swear at. The commander says we are here to protect them. I translated that carefully, and somebody laughed.",
      "tax collector| They have sent me to {city} to explain our weights and measures to people who buried their sons last month. I asked for a guard. I should have asked for a softer voice.",
      "farrier| I shoe horses in what used to be somebody's bakery in {city}. The oven still works. The baker comes in evenings and looks at it, and I pretend to be busy." ],
    b: ["The soldiers were told to pay for what they take. Most do. It is the others who are remembered.", "Our people are arriving already to look at the empty houses. Not all of them are empty.", "At night somebody rubs our banner with onion, so that the flies come. We have doubled the watch on the banner.", "The wells were not poisoned, whatever they say at home. They were just never as good as ours.", "The garrison eats well, and the street behind the garrison does not. You can hear it in the way they say good morning."],
    c: ["When may I come home?", "Winning is a lot of standing about.", "Whoever is sent to govern here should learn to say thank you in their language.", "Tell the court it is taken. I would not yet say it is ours."] },
    attack: { mood: "plain", a: [
      "soldier's sister| My brother has marched against {foe}. He took my good scarf and said he would be back for the harvest. He did not say which.",
      "sail-mender| All of a sudden everything I sew is a tent. The quartermaster says it will be a short war. He has ordered canvas for a long one.",
      "drover| The army going out against {foe} bought my oxen, all of them, at the price the army thinks of. I have the receipt. I am wondering how to hitch it to the plough.",
      "schoolmaster| The big boys left the bench by the window to go and fight {foe}. I have moved the small ones up so that it does not look so empty.",
      "pedlar| I sold ribbons to {foe} last spring, and now I sell bootlaces to the people marching on them. The road is the same. It is only me who feels different on it." ],
    b: ["The girls have taken over the threshing. They are quicker, and are talking about wages.", "People cheered in the square. Then they went home and counted who was left to fetch the water.", "The traders who used to come from over there have stopped, and with them the needles, the dye and the jokes.", "There is a smith in our street who had no work, and now cannot sleep for it. He says he is grateful. He says it without looking up.", "I have heard five reasons for this war, from five people, and each was sure of theirs."],
    c: ["Somebody should tell us what we are to win.", "If you see my nephew out there, tell him to change his socks.", "I hope the ones who decided it can count sheaves.", "We light a lamp in the window. It uses oil, but still."] },
    invaded: { mood: "grim", a: [
      "shepherd| I saw them before the bell did: {foe}, coming over the rise, in no hurry at all. I brought the flock down. Two lambs would not be hurried either.",
      "miller| {foe} have crossed into our land, and I am told to break my own millstone if they come this far. I have the hammer ready. I sit next to it and cannot look at it.",
      "farmer| We cut the barley green, because {foe} would have cut it ripe. It is poor stuff. It is in our barn, though.",
      "bell-ringer| All my life I have rung for weddings and fog. When {foe} came I did not know which pull to use, so I used all of them.",
      "widow| They came for my mule, to carry stones to the wall, on account of {foe}. The mule went more willingly than some of the councillors." ],
    b: ["The road is full of people walking away from it with their beds on their backs.", "Those with cousins on the other side of the border have stopped mentioning them.", "They took the gravel from the school yard for the slingers. The children were enchanted, and then they were not.", "Everyone has buried something. By spring half the town will be digging up the other half's spoons.", "The recruits drill with broom handles behind the brewery. There are not enough brooms left to sweep up afterwards."],
    c: ["Send whoever you were keeping for later. This is later.", "We are staying. Someone has to milk.", "I never quarrelled with them. I should like that written down somewhere.", "If the bell stops, you will know."] },
    victory: { mood: "plain", a: [
      "stretcher-bearer| We won. People ask me about it with shining eyes. I carried the ends of it from noon until dark, and I cannot tell them which end was the glorious one.",
      "soldier| It is true that we beat {foe}. I spent most of it behind a cart with a stranger, holding his sleeve. When it was over neither of us let go for a bit.",
      "tavern keeper| When word came that we had beaten {foe}, I gave the house a free barrel. By midnight two men who had not been there were explaining it to one who had.",
      "wheelwright| The army won, and sent me the wheels. Every spoke has a story, the driver says. Every spoke has a crack, I told him.",
      "soldier's mother| My son's side won. He is home, and eats, and says it went well. He has asked me not to slam the oven door." ],
    b: ["The prisoners are mending the road. They sing, and it turns out we know the tune with other words.", "They read out the names of the brave in the square. It took less time than the other list.", "There are more boots for sale in the market than there are people to have worn them.", "The young ones all want to go now. That is the part of a victory which does the most harm.", "Everyone is suddenly related to a soldier. The soldiers themselves are asleep."],
    c: ["Is it enough? It ought to be enough.", "Send some of the wine to those who cannot walk to it.", "I would like us to stop while we are pleased.", "The crows did best of all."] },
    defeat: { mood: "grim", a: [
      "surgeon's boy| The carts began to come in after dark. We had been told to expect good news, and had hung up lanterns for it. They were useful in the end.",
      "soldier| We lost. I will not dress it up. {foe} were where we were told they would not be, and we ran, and I am quite good at running.",
      "ferryman| I took the army over the river singing, and took it back again in fewer trips. None of them would look at me when I said there was no fare.",
      "seamstress| They have ordered black cloth, and asked me to be discreet about how much. I sent the boy out with it in flour sacks.",
      "dog-breeder| {foe} beat us. I know because the captain's hound walked home alone, four days, and lay down across his doorstep. We are waiting for somebody official to say it." ],
    b: ["The official account says the army withdrew. It must have been in a hurry, for it left its cooking pots.", "Wives stand by the road, not together, each at a distance from the next. It is a way of hoping.", "Now the talk is of calling up the older men. My neighbour has started to limp in advance.", "The recruiting sergeant sat alone at his table all day. Towards evening he bought himself a drink.", "What I notice is the hammering. All over town, people are mending shutters they had let go for years."],
    c: ["Tell us the truth next time. We had got the bandages out for nothing much.", "Whoever thought of it should come and help carry.", "There is still time to talk to them. There usually is, until there is not.", "The boy next door was a good dancer. That will not be in any report."] },
    wartime: { mood: "grim", a: [
      "schoolmaster| We learned the rivers today. I named one, and three children said at once that their fathers were there, in the war with {foe}. I did not ask them to point to it.",
      "rope-maker| All the hemp goes to the war with {foe}. I have not made a swing or a clothes line since I cannot think when. Some child will grow up believing that rope is for soldiers.",
      "grandmother| The war is old enough by now to help around the house. My grandson asked me what they called this street before the recruiting office.",
      "carrier| I drive bread out to the soldiers and bring boots back. It is honest work. I do wish they would not fill the cart both ways.",
      "innkeeper| I keep a shelf for things that soldiers leave until they come back from fighting {foe}. A flute. A cheese, at first. I have had to put up a second shelf.",
      "fisher| We row out without lights because of the war. Last night I greeted a boat in the dark, and it greeted me back in the accent of {foe}. We both kept fishing." ],
    b: ["You see women on the roofs now, tarring, and old men with babies. It works. It may be hard to undo.", "We have not had news for some time, so we have been making our own. It is worse.", "The price of nails has gone somewhere I cannot follow it.", "Weddings are held at short notice, and nobody sits through the long blessing any more.", "The widows have formed a committee. If I were at court, I would hear about it early."],
    c: ["Is anyone talking to the other side?", "I have forgotten what we wanted from them.", "We manage. Please do not take that as permission.", "Bring them home before they get used to it."] },
    peace: { mood: "warm", a: [
      "ploughman| Peace with {foe}, they say. I took the long field today, the one by the border, and turned up a helmet. The hens drink from it.",
      "soldier| They stood us in a line, told us it was over, and let us go. I walked home and stood at the gate for some time. I had practised arriving, but not staying.",
      "toll keeper| The first cart from {foe} came through this morning, with turnips. We both looked at the pole across the road, he and I, until I remembered it was my job to lift it.",
      "bride| We waited for the end of the war, and then for him to put on some weight. The wedding is on market day. An uncle has been told that {foe} are not to be mentioned before the cake.",
      "bone-setter| No new ones since the peace. I have only the old ones now, who come when the weather changes and say it is the knee." ],
    b: ["The swords went to the smith by the barrow load. He is making hinges and says the steel is wasted on them.", "There are men in the square with nothing to do and good at only one thing. Somebody should think of something for them soon.", "The border stream has fish in it the length of an arm. No one has dared go near it for years.", "Some here say we gave away too much. They were quieter about it while the names were still being read out.", "Our traders were over there before the ink, or whatever they use, was dry."],
    c: ["Thank whoever it was who spoke first.", "I slept until the sun was on the floor.", "Now, about the roof.", "Please let it be the long kind."] },
    refugees: { other: 1, mood: "grim", a: [
      "refugee| I am not one of yours. I come from {foe}, and I am sitting outside your gate with a kettle, a grandmother and no particular plan. Your guard brought us soup. He said he had not.",
      "gate guard| More of {foe} at the gate tonight. I am to ask their business. A girl of about six told me her business was to find a cat, and I let her in on that.",
      "schoolteacher| Seven new children on the bench, all from {foe}. They do not know our letters, but they know how to be silent, all at once, when a cart goes by.",
      "landlady| A family of {foe} has my back room. They fold everything. They have been here since the frost, and still keep their shoes by the bed, pointing at the door.",
      "well-digger| One of {foe} asked me for work. In his own country he was a judge. He digs a very straight hole." ],
    b: ["Some here say there is no room, and say it from quite large houses.", "They work for half of what we do. The masters have noticed that, and so have we.", "Yesterday the market had a cheese in it that I had never seen before. It sold out by noon, to people who complain of them.", "They mend their own street first thing in the morning, before we are up to see it.", "They tell us what it was like. It began, they say, with prices, and with people being told that all was well."],
    c: ["Someone at court should decide something, kindly, and soon.", "It could be us. I find I check my own shoes.", "We gave them the barn. It was only full of things.", "Ask them what they can do before you ask them what they want."] },
    plague: { mood: "grim", a: [
      "gravedigger| I used to know everyone I buried. Now they bring them with a tag on the foot, and I say good morning to each, so that somebody has.",
      "healer| People ask me what to do. I tell them: boil the water, open the window, stay at home. Then they ask me for the real cure, and I sell them a little bag of mint.",
      "lamplighter| I light the lamps in {city} and count the windows that light up after. It is a habit. I should like to be rid of it.",
      "washerwoman| No one will take in the sheets from the sick houses, so I do. I charge double and give half back. I sing the whole time, which keeps people away and my mind off it.",
      "priest| I have been told not to gather people together, and they have been told not to come. So I stand in the street and shout the blessing up at the windows. Some shout back." ],
    b: ["It came in along the good road, with the good cloth. Everybody wanted that road.", "The big families left for the hills in the first week. They took the doctor.", "It is worst down where the houses lean on each other and the well is next to the drain. It always was going to be.", "Children draw a line in the dust and talk across it. They are better at this than the council.", "The fields are standing ripe, and there are not hands enough to go round. That will be the next thing."],
    c: ["Send lime, linen and someone who is not afraid.", "I am well. I write that first thing every morning, to see if it is still so.", "When it is over, please look at the drains.", "We leave a loaf on the step for next door. This morning it was gone, thank heaven."] },
    famine: { mood: "grim", a: [
      "farmer| We ate the seed corn. I am telling you plainly, since you will wonder next spring why there is nothing standing in our fields.",
      "mother| I tell them stories at supper time. They have noticed that the stories get longer as the bowls get smaller.",
      "miller| The wheel turns, because the river does not know. I sweep the floor, and sieve the sweepings, and there is a line at the door for that.",
      "granary clerk| I am the most hated person in {city}, and I am as thin as anyone. I write down each measure that goes out. Then I sit and look at the wall behind the last sacks.",
      "carter| I drove through three villages with grain for the capital under a cloth. Nobody stopped me. They just stood there and could tell from the wheels how heavy it was." ],
    b: ["The dogs went first. We do not discuss it.", "One or two merchants still have plenty, and a new lock.", "The young ones have gone to look for work, in whichever direction had a road.", "There are nettles, there is bark, and there is advice from the capital.", "People are polite in a way that I do not like. They used to have the strength to quarrel."],
    c: ["Bread first. Afterwards you may explain.", "Whatever is in the state granary, now is what it was for.", "Do not send soldiers to keep order. Send them with sacks.", "The swallows left early. I do not blame them."] },
    hungry: { mood: "grim", a: [
      "landlady| My lodgers used to complain about the food. Now they come down early, sit up straight, and tell me how well I look.",
      "baker| I put less flour in the loaf and more air. People weigh it in their hand, look at me, and pay. I would rather they shouted.",
      "cook| Soup again. I have learned to make it from the memory of a bone. My employer's guests praise its lightness.",
      "granary sweeper| You can hear it from outside. A full granary makes no sound at all when you knock. Ours has begun to answer.",
      "farmhand| They pay us in promises since the last harvest. I took mine to the miller, who had a good look and gave it back.",
      "grandfather| When I was small my grandmother hid beans in the bedposts. We all laughed at her. Last night I unscrewed the bedposts to look." ],
    b: ["The pigeons have gone from the square. I noticed the quiet before I thought of the reason.", "Everyone who has a cousin on a farm has remembered his birthday.", "The queue at the bread shop starts before the baker does.", "They are stealing from the fields at night. The watchman knows them all by name, and looks at the moon.", "A stall sells acorn flour. It says it is for pigs, and there are no pigs."],
    c: ["Another bad harvest, and we shall be eating the calendar.", "The palace kitchens still smoke all day. People do look up.", "More hands on the land, please, whatever else is planned.", "It is not hunger yet. It is its older brother, come to see the house."] },
    lean: { mood: "plain", a: [
      "fishwife| When fish sells well I start to worry. It means they have looked into the bread bin first. This spring I sold everything, down to the heads.",
      "granary clerk| Everything balances. I should only like to point out that this year I could see the back wall by the end of winter, and that there is a drawing of a cow on it which I had never seen before.",
      "farmer| It was a thin year. Not a bad one. I say so to everyone at market, and everyone says it to me, and then we all buy one sack more than we came for.",
      "brewer| They have asked me to brew weaker, to spare the barley. The regulars noticed at once. They have asked me to charge weaker.",
      "miller| My wheel stands still two days in the week. I have painted the shutters, mended the stairs and started on the neighbours' stairs.",
      "goose-girl| The geese have been let on to the stubble twice already, and there is nothing in it. They came home and looked at me as if I had eaten it." ],
    b: ["Bread is a little dearer. Only a little. People have begun to cut it at home, behind the door.", "The merchants from the coast ask quite casually how our stores are doing.", "Some farms have empty beds and full fields. The sons are in town, or in the army, where the food comes on time.", "My neighbour has bought two locks, one for the cellar and one for me to see.", "It takes one wet summer from here. My mother always counted in summers."],
    c: ["Perhaps somebody ought to have a look, before it is a matter for somebody.", "I would build a barn now, while it still sounds foolish.", "It may all be fine. It was fine in the story too, up to the middle.", "Tell the court, but do not run."] },
    plenty: { mood: "warm", a: [
      "farmer| I have barley in the barn, barley in the loft and barley in the guest bed. My mother-in-law had to go home. It has been a very good year.",
      "miller| We ground until the stones were warm. I came home white as a ghost, and the dog hid, and I laughed until I had to sit down.",
      "baker| There is so much flour that I have been making shapes. Hares, mostly. Yesterday a child paid for one and then would not let anyone eat it.",
      "granary clerk| Full to the beams. I reported this and was asked to check it. I climbed up, wrote my name in the grain with my finger, and climbed down." ],
    b: ["Grain is so cheap that the small farms are hardly paid for bringing it in. It is an odd thing to complain of, so they do it quietly.", "The mice have never been so well. The cats have stopped getting up.", "People have started to lend each other things again.", "Everyone is building: a porch here, a pigsty there. You cannot get a carpenter for love.", "The old ones will not have it that things are good. They have been filling jars, and will not say with what."],
    c: ["Put some by. That is all my advice, and I have it from the mice.", "Come and visit. Bring nothing.", "I thought someone should write when it is going well.", "We danced. My knees have asked me to mention it."] },
    flood: { mood: "grim", a: [
      "washerwoman| The river did the whole town's washing in one night and did not ask how we liked it. I have found my own sheets in three different trees.",
      "ferryman| For one week I rowed down the main street of {city} and tied up at the baker's upstairs window. He passed out loaves. I was, for once, never short of passengers.",
      "farmer| The water came at night. In the morning my field was a lake with a cow standing in it, up to the belly, looking at me as if I had left it on.",
      "clerk| I have dried the town records on washing lines. The marriages survived. The debts have run, and a surprising number of people came to help me hang them.",
      "potter| All my clay came to me at once, through the front door. I have shovelled it out, and I shall try to see it as a delivery." ],
    b: ["The mud lies as deep as a boot on the low fields. The old people say it will bear well, if there is anyone left to sow it.", "The well tastes wrong since then. We are drinking it all the same.", "It was the low streets, of course. The high ones watched and sent blankets, good ones.", "Where the willows had been cut for charcoal the bank simply left. Where they stood, it held."],
    c: ["If the court sends anyone, send someone with a spade.", "The river is back in its bed and looks quite innocent.", "We are rebuilding in the same place. I know. I know.", "Found: one cradle, empty and dry. We are asking everywhere."] },
    quake: { mood: "grim", a: [
      "midwife| It shook while the child was coming. We did it under the table, she and I and the child. All three of us came out crying, and nothing was broken except the table.",
      "mason| The ground shook, and by evening everyone knew exactly which of my walls I had been in a hurry with. I am mending them first and for nothing.",
      "night watchman| I called the hour, and the street moved. For a moment I thought it was something I had said.",
      "potter| It lasted as long as a sneeze. I had a whole shelf of jugs, a good year's work, and now I have gravel with handles." ],
    b: ["We sleep in the open still. Partly it is fear. Partly the stars are very good.", "The poor houses, being mostly sticks, stood up again by themselves. The stone ones did not.", "The big cistern has a crack in it as wide as a finger. I have told two officials. They each told me the other one.", "The bell rang on its own. Some have become religious about that, and some have moved away from the tower."],
    c: ["Send masons, and somebody honest to watch the masons.", "The hens knew. Nobody thanked them.", "I set the jug on the table each night and look at the water in it."] },
    eruption: { mood: "grim", a: [
      "fisher| Stones float on the bay since the mountain opened. I lift them out of the net, light as bread, and throw them back, and they stay on top and look at me.",
      "shepherd| The mountain I have grazed all my life coughed, and then it did not stop. I brought the flock down through grey snow. It was warm.",
      "roof-sweeper| I have swept the same roof every morning since the ash began. If I miss a day, the roof comes down to meet me." ],
    b: ["The fields are grey to the edge of sight. They say it makes good soil, in the end. One would have to eat in the meantime.", "We hold cloth over our mouths and talk with our eyebrows. Some people are better company that way.", "The animals will not drink from the pond, and I have decided to believe them."],
    c: ["At noon we light the lamps.", "Send water, clean, in anything that has a lid.", "It has gone quiet up there. We do not say so aloud."] },
    comet: { mood: "plain", a: [
      "weaver| Because of that light in the sky I have stopped work on the wedding cloth. The bride asked me to. She would like to see first whether there will be a summer.",
      "night watchman| I was the first to see it, that light. I called the hour as usual and added “and all is well”, with a question in my voice.",
      "goatherd| You will have seen it too, that light in the sky. My goats looked up, all of them, together. I had not known they could.",
      "astronomer's cook| My master has been on the roof for days on account of the sky. I send up dumplings on a string. He sends back drawings." ],
    b: ["Half the town has given up its sins, and the other half has bought them cheap.", "Several debts were forgiven that night. In the morning there was some regret.", "A man in the square explains what it means, for a coin. For two coins it means something better."],
    c: ["Does the court know what it was? We should be glad of anything short.", "I went out again last night, in case. There were only the usual ones."] },
    disaster: { mood: "grim", a: [
      "cook| We set up the big kettle in the street the same night, and whoever came was fed. I have never cooked worse, or been thanked so quietly.",
      "carpenter| After what happened they asked me for coffins, then for roofs, then for cradles. I took that as a good sign, and began with the cradles.",
      "neighbour| My house is gone, and I am staying in the one opposite. All day I look across at where I live." ],
    b: ["People dug for strangers with their bare hands. I shall try to remember that about them when they are annoying again.", "The council has met to discuss it. The council's own roof is on, so it met indoors.", "A thing like that takes the houses it can reach, and those were never the palace."],
    c: ["We need nails. Pity we have.", "We are still counting. We began again this morning, hoping for another answer."] }
  };
  Object.assign(TOPICS, {
    colder: { mood: "plain", a: [
      "shepherd| We lambed in the snow. I had two of them in my coat and one in my hat, and the ewe looked at me as if this were my idea.",
      "vine-grower| The frost had the vines again. My grandfather made wine on this slope and my father made vinegar. I am thinking of making firewood.",
      "ferryman| The river froze from bank to bank, and people walked across it, waving to me. I sat in my boat and waved back.",
      "beekeeper| The bees come out later each year. They stand in the door of the hive, look about, and go in again. I trust them more than the almanac." ],
    b: ["The high farms are standing empty. The families moved down the hill, a field at a time.", "We are burning the hedges. After that comes the furniture, and after that my cousin's poems.", "The old barley will not ripen up here any more. Somebody has sown oats, and is being called a genius.", "Wood costs more than bread did when I was young."],
    c: ["Whoever plans the harvest should come up here and feel the ground.", "It is only weather, they say. It has been only weather for a long time now.", "I have begun to wear both coats indoors."] },
    warmer: { mood: "plain", a: [
      "cheesemaker| The cheese sweats, and so do I. My cellar used to keep it for a year. Now I sell it young and call it a new kind.",
      "gardener| Figs. Here! My neighbour does not believe it, so I left one on her windowsill, and now she believes it every day.",
      "ice-cutter| I cut ice on the lake, or did. This winter I stood at the edge with my saw and a cart and a very disappointed horse.",
      "shepherd| The snow went off the high pasture weeks early. The flock was delighted. I kept looking behind me for the rest of the winter." ],
    b: ["Flies have come that we have no name for. The children are working on one.", "There is a new green up on the slopes, and already two families say it is theirs.", "The streams are loud in spring and gone by midsummer. We used to have them all year.", "The old people take off their shawls and distrust it."],
    c: ["I am not complaining. I only mention it.", "If it goes on like this I shall need a different hat.", "Someone ought to be writing these things down in order."] },
    drier: { mood: "grim", a: [
      "washerwoman| I wash in the same water three times now. The first is for shirts, the second for sheets. As for the third, I keep it to myself.",
      "well-digger| I am digging deeper each year for the same bucket. Down there it is cool, and one can think. What I think is that there is an end to it.",
      "goatherd| I walk the goats further every day, and they come home thinner than they left. It is as if I were taking them out to lose them.",
      "ferryman| You can cross at my landing now without me. People roll up their trousers and nod as they go by." ],
    b: ["Two villages have come to blows over a ditch. It had no water in it at the time.", "The dust gets into the bread, the bed and the tempers.", "The elm by the crossroads has dropped its leaves in midsummer. We all go round it a little."],
    c: ["Cisterns. I would say it louder, but my throat is dry.", "We look west in the evenings. It is a very clear, very handsome sky.", "Rain is spoken of here like a relative who has done well elsewhere."] },
    wetter: { mood: "plain", a: [
      "gravedigger| It has rained so long that I dig with a bucket. I say this with respect, but some of them have had to wait for a dry day.",
      "thatcher| It rains, so I am loved. I have not had a dry day or an idle one since spring. There is moss on my ladder.",
      "farmer| The rye fell over in the rain and lay there. I know how it felt. We cut it on our knees and dried it round the stove." ],
    b: ["Everything we own smells of cellar, including the cat.", "Coughs go round the lower town and come back again.", "The road to the capital has become an opinion. Carts go where they believe it to be.", "The mill has never had so much water, or so little to grind."],
    c: ["Dry boots would do more for this realm than a victory.", "The frogs are having a golden age.", "If you send grain, send it covered."] },
    unrest: { mood: "grim", a: [
      "barber| People talk under the razor. Last year it was the weather and their wives. Now it is the ruler, and they do not lower their voices, although I am the one holding the razor.",
      "glazier| They broke the windows of the tax house again. I replaced them again. I know who does it, and he knows I know. He is my best customer.",
      "tavern keeper| It used to be that they grumbled and drank. Now they stop talking when a stranger comes in, and leave the cups half full. I have kept this house a long time, and I do not like a half-full cup.",
      "city guard| They moved me to {city} to keep order. On my first day, a woman handed me her basket, threw a turnip at the magistrate, and took her basket back. She said thank you.",
      "wall-painter| Every morning I whitewash the slogans on the granary. Every night they are back, with better spelling. Somebody up there should read them. I have to, and they have a point.",
      "magistrate's maid| My master has started to sit with his back to the wall. He asked me what people say about him. I said they say it is a dry autumn." ],
    b: ["A man climbed on a barrel in the square and talked for an hour. The guards came to arrest him, and stayed to hear the end.", "It is not only the poor now. I saw a notary in the crowd, trying to look like somebody passing.", "People no longer say “when things get better”. They say “when it starts”.", "They have sent more soldiers to our street. The soldiers are cousins of the street."],
    c: ["One could still talk to them. By spring one may have to listen.", "I have packed a bag. It is only a small one.", "Burn this, please, or read it aloud at court. Nothing in between.", "They would settle for quite little. I should not tell you that, but they would."] },
    angry_land: { mood: "plain", a: [
      "gamekeeper| I was told to look the other way when the riders came through the wood, and I did. I looked at the ground instead. Those were not hunting boots.",
      "tutor| I teach the sons of the big house. Today the eldest asked me, very politely, for examples of rulers who had been replaced. I said that we were doing fractions.",
      "seamstress| Her ladyship has ordered a travelling dress and a mourning dress, and will not say whom the second one is for. She tried it on and was pleased.",
      "estate cook| We had the whole valley to dinner, all the old names. They sent the servants out before the pudding. No one sends the servants out before a pudding.",
      "estate steward| My mistress has had the avenue locked and dismissed the harpist, on account of the court's new manners. She receives her cousins after dark. They all bring their own wine, and none of them drinks it.",
      "groom| The masters ride out hunting a great deal lately, five or six houses together. They come home with no game and shake hands for a long time.",
      "farmer| My landlord was in a temper over something the court had done, and by evening it had come down as far as my rent. That is how the weather works here." ],
    b: [
      "The repairs that the great houses used to do have stopped. The bridge has a hole in it, and beside it stands a very courteous note.",
      "A lord used to nod when he rode by. Now he looks at your roof as if he were pricing it.",
      "The great houses keep their grain back, and say that the roads are bad. I drove the road. It is a good road.", "They have their own guards now, in matching coats. I counted the coats.", "When the ruler's health is drunk at the big table there is a small pause first. The girl who carries the jug has started to count it."],
    c: ["They have long memories up there. They hang them on the walls, in frames.", "I was told not to mention it, so please do not say who did.", "Somebody might ask them to dinner."] },
    angry_craft: { mood: "plain", a: [
      "weaver| I have sat at this loom since I was a child, and this week I unpicked by night what I had made by day. The others did the same. We met at the well, yawning.",
      "ropemaker's boy| The master let us all go home at noon, on full pay, to show somebody something. I did not understand it, but I would like it to go on.",
      "potter| A gentleman from the court came for his forty plates. I showed him the clay. I said that they were in there, and that we should have to agree on what it would take to get them out.",
      "carpenter| I have hung a sign on my door that says “closed for thinking”. By the evening the whole lane had one. It is the best work I have done all year.",
      "guild clerk| The weavers have met four evenings running. I took the minutes. On the fourth evening they asked me to stop taking the minutes.",
      "coppersmith| I am sending the pots without lids this time. It is nothing personal. All of us in the trade have agreed to forget the lids until someone at court notices.",
      "apprentice| My master threw his hammer at the wall today, over the new dues, and then apologised to the hammer." ],
    b: [
      "Things get mended slowly now, and with a sigh that is charged for.",
      "The young ones talk of the towns over the border, where, they say, a good pair of hands is greeted by name.",
      "Three good workshops in our lane have shutters up. They say the masters have gone to visit relatives. All of them, and with their tools.", "You will have seen that the court's new chairs wobble. It is on purpose.", "Everything is made a little worse and costs a little more. It is a form of speech."],
    c: ["They only want to be asked. That, and the dues.", "A craftsman who leaves does not come back for his chair.", "Whatever has gone missing can be had at any time, for a civil word."] },
    angry_court: { mood: "plain", a: [
      "palace gardener| Two gentlemen talked for an hour behind my hedge. I went on clipping. They must have thought that a hedge does that by itself.",
      "candle bearer| There are candles missing from the small council room each morning, although no council is held there. I have begun to count the stubs. They sit up late, the ones who are not there.",
      "wine steward| They used to call for the good wine and shout. Now it is water, and whispers. In my experience, water is worse.",
      "palace laundress| You learn a good deal from cuffs. There is ink on people who claim to have written nothing, and mud from the east stair, which has been closed since spring.",
      "under-secretary| All my superiors have begun to answer questions by repeating them. I have been asked to lose two documents, and was thanked in advance.",
      "footman| I hold the door at the council. They used to come out arguing. Now they come out one at a time, smiling, each some way behind the other." ],
    b: [
      "Every office has two keys now, and the second one is a secret that everybody knows.",
      "The people who laugh at the ruler's jokes have started to laugh a little too early.",
      "Orders leave the palace on Monday and arrive at the gate, thirty steps away, whenever they feel well enough.", "Everybody up here is being extremely loyal, in company.", "One of the heirs is suddenly given a great many presents. The others have noticed and are counting them."],
    c: ["I am only staff. But if it were my palace I would change the locks.", "Please send your answer to my sister, not to me.", "If the ruler asks who can be trusted, the cook, I think."] },
    angry_poor: { mood: "grim", a: [
      "porter| I carry other people's furniture up other people's stairs. From the top there is a fine view of our street. I had not known how small it was.",
      "seamstress| I was paid for twelve shirts and had made fourteen. When I said so, the lady explained to me that there were many others who can sew. She was quite right. I have met them, and we have been talking.",
      "night-soil man| I come when they are asleep, so they do not have to know that I exist. I know them quite well. They have been throwing away less, and locking up more.",
      "mother| The little one asked me what we are having. I said, a rest. She has learned to laugh at that, and I would rather that she had not.",
      "ragpicker| There was a time when people threw things away. I go down the same streets with the same sack, and by evening I have the sack.",
      "dock hand| We stand at the gate at dawn, and the foreman points at some of us. The rest go home and explain. I have become good at explaining.",
      "laundress| Six of us share the room and take turns at the bed. I have the hours after midnight. I have never in my life seen the inside of a morning.",
      "beggar| I had a good corner, by the temple. Now there are so many of us on it that we have had to draw up rules." ],
    b: [
      "They have put a chain round the pump in the good square. Ours is the other pump.",
      "The landlord comes on foot now. He says it is for his health. He used to come by carriage, before the stone.",
      "Down here they have stopped asking for things. I would worry about that, if I had somewhere to worry from.", "The bread is dear, the rent is dear, and the lecture about thrift is free.", "Somebody has been going from door to door at night, only to talk. Everyone lets him in.", "The rich throw a feast for us once a year. We are asked to bring our own spoons, and they count theirs."],
    c: ["We do not want the palace. Only the price of a loaf, and somebody who knows it.", "Come and see. Bring no carriage, it will not fit.", "I am told that patience is a virtue. We have a good deal of it to sell."] },
    l_open: { mood: "plain", a: [
      "gatekeeper| With the open gates I am more of a doorman. I have said “welcome” in {city} so often that my wife caught me saying it to the cat.",
      "spice seller| I came here because the gates were open, with one donkey and a sack of something nobody could pronounce. Now they put it on eggs.",
      "carpenter| My new partner came through the gates with a saw of a kind I had never seen. It cuts on the pull. I have been working too hard all my life." ],
    b: ["Beds are getting scarce. There are people renting out the space under their stairs, and calling it a view.", "Not everybody is pleased. At the pump they queue in two lines, and only one of them talks.", "You hear more languages at the market than you see vegetables. The swearing has improved beyond recognition.", "Wages have slipped a little. The ones who say so are told they are unkind, and it does not raise the wages."],
    c: ["Leave them open. But send someone to build houses.", "My mother has learned to cook with it. I never thought I would live to see that.", "More wells, please. The rest we can work out among ourselves."] },
    l_closed: { mood: "plain", a: [
      "gatekeeper| By law the gates are closed now. It is peaceful. I play dice with the other guard through the grille, since he was outside when the order came.",
      "innkeeper| I have nine clean beds and a sign that says “travellers”. The law has shut the gates, so I sleep in a different bed every night, to be fair to them.",
      "merchant's widow| With the gates shut, my cloth sits in here, and the people who want it stand out there. We can see each other from the wall. We wave." ],
    b: ["It is safer, I dare say. The locks are well oiled, and we all know each other's business to the last button.", "Needles are gone, and pepper is a memory. The smugglers have good shoes this year.", "Some nights you hear people call from outside, not loudly. By morning they have moved on.", "The neighbours who wanted this law most now complain that nothing ever happens."],
    c: ["Could it not be a small gate?", "I miss being cheated by strangers. It was done with more spirit.", "Tell the court it is very quiet in here."] },
    l_land: { mood: "plain", a: [
      "farmer| They gave me a field. I walked all the way round it with my hands behind my back, as the old lord used to, and then I took off my shoes and went in.",
      "surveyor| I go about with a rope and a stake, dividing the big estates by law. The farmers bring me cider. The landlords let out the dogs. I have learned to do the paces quickly.",
      "lady's maid| My lady has lost the lower meadows to the reform. She has taken it well, in the sense that she has not got up." ],
    b: ["The strips are small, and there are not oxen enough for all. Two families near us share one, and each thinks it favours the other.", "Hedges are coming up everywhere, and lawsuits after them.", "People get up earlier for their own barley. You can hear the gates before it is light.", "The big houses have stopped mending the dike. They say it is not theirs now. No one has told us whose it is."],
    c: ["The new farmers would like to say thank you. They had a speech, but they have to weed.", "Next it wants seed and an ox. A field cannot live on justice alone.", "Watch the big houses. They are being too polite."] },
    l_old: { mood: "plain", a: [
      "tenant farmer| So the old privileges are back, or were never gone, depending on who reads them out. I am to cut the lord's hay before my own. It rained on mine.",
      "footman| The great families gave a dinner to thank the court for their privileges. I carried in a swan. It took two of us, and no one ate it.",
      "country lawyer| A gentleman may now settle his own disputes in his own hall, which he does, in his own favour. My practice has become very restful." ],
    b: ["To be fair, the lords have paid what they owed the treasury, and turned up with horses. They like to be asked nicely.", "The clever boy from the mill has left. He asked what he might become here, and somebody told him.", "The bridge toll goes to the big house again. So people wade.", "Everyone bows a bit lower and works a bit slower."],
    c: ["It keeps the top quiet. I live lower down.", "I hope that somebody is measuring what it costs, and in what.", "My father bowed too. He had a trick of doing it with his thumb in his belt."] },
    l_levy: { mood: "grim", a: [
      "mother| The levy took my eldest. A very civil man came with a list. I asked whether he had a list of who will bring in the barley.",
      "recruit| Under the levy I have been given a coat, a pole and a number. The coat was somebody's. There is a carefully darned hole in it, just under the ribs.",
      "village elder| They needed names for the levy, and the village asked me to choose. I put down my own grandson first, so that I could look at the others.",
      "ploughman| I am told I am a soldier now. I walk in lines all day. It is like ploughing, but at the end there is nothing behind you." ],
    b: ["The plough stands where he left it. We go round it.", "A good many young men have developed bad feet. The shoemaker writes certificates.", "The wall is well manned, I will say that. I have not seen it so full since I was a child, nor the fields so empty.", "There was a wedding every day in the week before the list was read. They do not take husbands, or so somebody said. They do."],
    c: ["Lend them back to us for the harvest. We will return them.", "The boy next door is frightened of geese. Please see that somebody in the army knows.", "Tell the ruler that they were counted here too."] },
    l_guilds: { mood: "warm", a: [
      "joiner| Now that the guilds are free, I need nobody's leave to make a table with three legs. I have made one. It is terrible, and it is mine.",
      "dyer| No guild master looks into my vat these days. I have found a green that no one ever allowed. The street outside is also green, and so is the dog.",
      "old guild master| I spent my life guarding the secret of our varnish. Under the new law anyone may ask. A girl did, and then she told me what was wrong with it." ],
    b: ["There is a baker on every corner now. The bread is better, and the bakers look as if they had not slept.", "Not all that is new is good. My roof was done by a free man with free nails.", "The old lords grumble that shopkeepers have begun to wear hats. They have, and very fine ones.", "They pay the boys less, since there is no guild to say what a boy is worth."],
    c: ["Let it run. But someone should look at the roofs.", "The noise is awful. I would not have it otherwise.", "My father would have fined me for this letter's handwriting alone."].map((s) => (/handwriting/.test(s) ? "w:: " + s : s)) },
    l_tithe: { mood: "plain", a: [
      "temple servant| A tenth of everything comes to us now, by law. A tenth of a cow is a delicate matter. We have settled on every tenth cow.",
      "beekeeper| The temple takes its tithe in honey. The priest came himself, and was stung on the lip, and blessed them all the same. I thought better of him after that.",
      "tinker| I mend pots, and I owe a tenth to the temple. I asked if I could mend every tenth pot of theirs instead. They are thinking about it. They have been thinking since the thaw." ],
    b: ["There is soup at the temple door each evening, and it has beans in it. One should say that too.", "The new temple roof is copper. From the market you can see it shine, and see people looking at it.", "Those who pray to something else pay just the same. They have started to meet in a barn.", "Attendance is up. It feels rude to have paid for the bench and not sit on it."],
    c: ["Heaven forgive me, I counted it twice before I let it go.", "I would give it gladly if I were asked by someone thinner.", "It is a comfort. It is a dear one."] },
    l_schools: { mood: "warm", a: [
      "schoolmistress| The law sends me every child in {city}, and one of them has brought a hen. She says it is the law for everyone. The hen has the best attendance.",
      "charcoal burner| My daughter comes home from the new school and corrects me. I had been wrong about the moon, it seems, for years, and out loud.",
      "goat farmer| By law the boy goes to school, so I mind the goats myself. I had forgotten how boring it is. No wonder he can already do sums." ],
    b: ["In the harvest weeks half the benches are empty, and the teacher goes out to the field to count them there.", "People up at the big house wonder who will carry the coal if everyone can spell it.", "It costs. The teacher has been paid in turnips since midsummer. Good ones.", "At night you can hear them through the wall, going over the letters with their mothers. It is the mothers who ask for one more."],
    c: ["My neighbour has learned to write her name. She has signed the table.", "They will ask questions one day. I suppose that was the idea.", "Do not stop it when money gets short, or at any rate stop it last."] },
    repeal: { mood: "plain", a: [
      "pedlar| I had learned to live with {law}, and to go round it by the back lane. Now it is gone, and I walk down the main road and feel that I have lost an old enemy.",
      "clerk| They have repealed {law}. I spent the week scraping it out of the books. It had just begun to fit.",
      "town crier| I had to call out in {city} that {law} is no more. Half of the square clapped. The other half asked me to repeat it, slowly." ],
    b: ["Those who had arranged their lives around it now stand about like people whose cart has left.", "In our street things will go on as before for a while. News of a law travels slowly, and news of its end slower still.", "Someone always made a living from it. He was in the tavern by noon."],
    c: ["Next time, perhaps write it in chalk.", "I do not say it is wrong. I say we were just getting the hang of it.", "What are we to do with the forms?"].map((s) => (/chalk|forms/.test(s) ? "w:: " + s : s)) },
    b_walls: { mood: "plain", a: [
      "stonecutter| The court wants walls for {city}, so I cut stone. I put a small face into every block I like. They are turned inwards, so the enemy will never know.",
      "market gardener| The line for the new walls of {city} goes through my cabbages. An officer apologised to me. He did not apologise to the cabbages.",
      "mortar mixer| I have worked on the walls so long that my hands look like them. My daughter says I pat her on the head like a mason." ],
    b: ["Everyone who carried stone was promised pay. We have been paid in feeling safe.", "Inside the line, a yard of ground now costs what a farm did. Outside it, people have gone rather quiet.", "The evening wind does not get in any more. In summer we shall notice the smell.", "Lovers have found the top of it already. The watch coughs before each corner."],
    c: ["I sleep better, and I see less. I suppose that is what a wall is.", "I hope we never learn whether it is any good.", "Which side of it did they mean to put my aunt on?"] },
    b_granary: { mood: "warm", a: [
      "carpenter| The granary at {city} is to stand on stone feet, so that the rats cannot climb in. I have built my own house on the same plan. My neighbours look up to me.",
      "rat-catcher| They offered me the post at the new granary in {city}. My cats walked through the empty hall and looked at me like artists shown a wall.",
      "farmer| We bring part of the harvest to the granary in {city}, and get a clay token for it. I keep mine under the pillow. It is less soft than barley, but one sleeps on it." ],
    b: ["There is less on the table this year, so that there may be something on it another year. Try explaining that to a boy of nine.", "The grain dealers do not like it at all. A bad winter used to be their good one.", "The man who holds the key has become handsome overnight.", "It smells of dust and summer in there. People find reasons to walk by."],
    c: ["This is the first thing they have built that I understood at once.", "Please give the key to somebody dull.", "May it stay full and boring."] },
    b_harbour: { mood: "warm", a: [
      "net-mender| Since the harbour works began at {city} the fish have moved up the shore, and so have I. The piles go in with a thump that I feel in my teeth and in my soup.",
      "dock labourer| I carried half the harbour of {city} on my back, a stone at a time. When the first big ship tied up, I went and stood on my part.",
      "sailor| There is a proper harbour at {city} at last. I stepped off on to stone, dry, with my shoes on, and felt that I had been promoted." ],
    b: ["The town smells of tar and foreign cooking. Rents by the water have gone up, and the net-menders have gone up the hill.", "Ships bring cloth and news. They bring rats too, and I have not seen that in any speech.", "The boys all want to go to sea. The mothers look at the timber and would like it to be a barn.", "Every third door down there is a tavern now. The other two are lodgings for the first."],
    c: ["Build a light too, before we learn why.", "I never knew how much there was of elsewhere.", "Somebody should look at what comes off those ships besides the cargo."] },
    b_temple: { mood: "plain", a: [
      "temple builder| We raised the great beam of the temple at {city} today. It hung a moment over all of us. I have rarely heard so many people pray so sincerely.",
      "candle maker| Ever since they began the temple at {city} I have worked by the light of my own goods. I am told it is a holy trade. My eyebrows are gone.",
      "stone polisher| I polished the temple floor in {city}, all of it, on my knees. The priest said that I had prayed more than anyone. I said I had mostly counted." ],
    b: ["People speak more softly in that street, even the carters. It will not last, but it is nice.", "The timber was meant for the bridge. We now have somewhere to pray that the bridge will hold.", "The poor sleep in the porch, since it is dry. Some of the pious have asked for a gate.", "The old shrine under the oak has nobody now. I leave a crust there on my way past, so as not to be rude."],
    c: ["It is beautiful. I only wish that beauty kept the rain off the lower town.", "I went in when it was empty and said thank you, to be on the safe side.", "Somebody has cut his name under the third step. Do not tell the priest."] },
    b_school: { mood: "warm", a: [
      "porridge cook| I cook for the new school in {city}. They have learned to divide, and have found out that the teacher gets more. I was not consulted when they put up the building.",
      "caretaker| They have put up a school in {city}, and I have the broom. I start at the back, near the door, and go slowly. I have now swept my way through most of geometry.",
      "bricklayer| I laid the bricks for the school at {city} and cannot read what it says above the door. My granddaughter can. She read it to me twice, because I asked." ],
    b: ["Their questions follow them home. My brother has been asked why, all through supper, and he is not a man with reasons.", "Two farms are short of a pair of hands because of it. They say so at every meal.", "The old scribes sniff. They used to be the only ones who knew what was in our letters.", "A teacher was sent for from far away. He is cold, and homesick, and marvellous."],
    c: ["Give it time. It is like planting walnuts.", "They will be cleverer than us. I am told this is intended.", "The roof leaks over the arithmetic."] },
    b_market: { mood: "warm", a: [
      "egg seller| At the new market in {city} I have a place with a number. I used to have a place with a puddle.",
      "weigh-master| They have given me the scales at the market of {city}. All day people explain to me that they are wrong. They are never wrong in the other direction.",
      "cheese seller| I came down from the hills for the market at {city} with nine cheeses. I went home with no cheeses, a mirror and a headache." ],
    b: ["You can buy what you like there. It turns out that we like a great deal, and several of us are now in debt.", "The little shops in the back lanes stand empty by noon. The cobbler has taken his bench to the market and says he cannot hear himself hammer.", "Pickpockets have come from as far as the coast. One feels quite metropolitan.", "Farmers now grow what sells. My neighbour has put his bean field under blue flowers."],
    c: ["It is loud and it cheats, and I would not miss a day.", "Somebody honest should check the weights. I say this as somebody who has them.", "Tell them it needs a drain and a clock."] },
    b_wonder: { mood: "plain", a: [
      "foreman's wife| My husband talks of nothing but the great work at {city}. I went to look. It is as big as he says, and at the bottom of it there was his lunch, untouched.",
      "stone hauler| They are building the wonder of the age at {city}. I am the third man on the second rope. If anyone asks later who built it, it was mainly the second rope.",
      "water carrier| I bring water to the people who are building the wonder at {city}. They all look up. I look at their feet, and those are not wonderful." ],
    b: ["Visitors come and draw it, though it is not finished. They draw it finished. They leave out the huts.", "The money for it must come from somewhere, and I believe I have met it on its way.", "There is one mason who cries every evening when the light falls on it. He says that it is dust.", "The road was mended for the stones, so now we have a road. I like that better, privately."],
    c: ["My children will say that I was there. I shall say my back was.", "It is very big. I hope that it is also a good idea.", "When it is done, may we have the scaffolding?"] },
  });
  Object.assign(TOPICS, {
    wonder: { mood: "warm", a: [
      "pickpocket, retired| The great work is finished, and they all stand there with their heads back and their mouths open. In my day we could only have dreamed of it.",
      "stonemason| It is finished. I put down the hammer, and heard birds, and realised they must have been there all along. Then I went and touched it, as everyone does.",
      "guide| I show strangers round the great work. I tell them the truth about it, and then, if they look disappointed, I tell them the other version.",
      "sandal maker| So many people come to stare at the great work that I have sold out of sandals. They wear them down walking round it backwards." ],
    b: ["The treasury must be lighter by the same weight. You see it in the street lamps, which are not lit.", "Even those who cursed it bring their cousins to see it, and walk them to the best side.", "Thieves have already had the lead off the back. From the front it is perfect."],
    c: ["I do not know what it is for. I go most evenings.", "They forgot to put a bench.", "Now could we do the bridge?"] },
    founded: { mood: "warm", a: [
      "settler| We have a town, or we have string, laid out where a town is going to be. I live between the third and the fourth string. Mind the kitchen when you visit.",
      "well-digger| They sent me out with the settlers to {city}. On the ninth day I struck water, and people whom I hardly knew kissed me on the ears.",
      "midwife| The first child of {city} was born in a tent, in a storm, to a woman who was holding the tent. They have named it after the weather.",
      "carpenter| At {city} I am building a door. There are no walls yet, but my wife wanted to come home to something, and I had the hinges." ],
    b: ["We are few, and at night we talk louder than we need to. Something out there has started to answer, probably an owl.", "Those we left at home have more room now, and fewer hands. They mention the hands in every message.", "The road back is only a line in the grass. If no carts come, it will not even be that.", "Somebody planted plum stones on the first evening. It was the most confident thing I ever saw."],
    c: ["Send nails, seed and an aunt.", "It is not much. You can see all of it from everywhere.", "By next year I mean to have a street to complain about."] },
    discovery: { mood: "warm", a: [
      "workshop hand| They have it now, {disc}, and in our town it was in every mouth by evening. I hold the lamp for the people who understand it. My arm is tired, and I am very happy.",
      "tinker| So we have {disc}. I went to look, and stood there with my bag of old tools, feeling them get older.",
      "grandmother| My granddaughter explained {disc} to me, using two spoons and an egg. I followed it as far as the egg.",
      "carter| They tell me that {disc} will change everything. I asked if it would change the hill outside the town. They said they would look into it." ],
    b: ["Some who lived by the old way of doing things sit very straight in the tavern and say it is a fashion.", "Three people claim to have thought of it first. One is my cousin, who has never thought of anything first.", "It makes some work lighter and some workers spare. Up at court they will have heard of the first part.", "The children took to it at once, as if it had always been there. That is what makes one feel old."],
    c: ["I would like to live long enough to be bored by it.", "Tell them to keep some sand near it, whatever it is.", "Our neighbours over the border will want it too. I would think about that."] },
    clever: { mood: "warm", a: [
      "blacksmith| They came to me for a part for their new thing, and would not say what it was for. I made it, and they said I was a genius, and now I do not dare ask.",
      "workshop hand| Something new has been found out, and I was in the next room. There was a silence, then a laugh, then someone asked me for a clean cloth.",
      "caretaker| The scholars ran through the yard at dawn without their shoes. I am told that it is a great discovery. I have collected the shoes." ],
    b: ["Half the town wants to see it, and the other half wants it stopped. Most have not asked what it is.", "It will put money into some pockets, and some people out of their workshops. They have begun to sort themselves accordingly."],
    c: ["I hope it is the sort of clever that one can eat.", "My aunt says they will be sorry. She says it of everything, so one day she will be right."] },
    prophet: { mood: "plain", a: [
      "ferryman| I took the preacher across, and there was a storm, and we did not sink. Now they tell it as a miracle. I was rowing.",
      "brewer's widow| They were all at the riverbank listening, and I had the whole street to myself. By the evening everyone had forgiven me for things that I had not known they minded.",
      "market guard| I was sent to disperse the crowd around the preacher. A man offered me half his bread. I ate it, and by then it seemed late to begin.",
      "innkeeper| The preacher everyone talks about slept at my inn and paid with advice. It was good advice. I should still have preferred the money.",
      "tax clerk| I went to laugh at the prophet, stood at the back, and have now given away my second coat. I am trying to work out the order in which that happened." ],
    b: ["Whole streets have stopped drinking. The brewer has asked if there is a verse about brewers.", "Mothers are pleased with the new teaching, and officers are not. It has something to say about killing.", "The old priests go about with thin lips, and count the benches."],
    c: ["Do not arrest anyone. It only makes them taller.", "I feel better. It is most inconvenient.", "People listen there who have stopped listening to the court."] },
    schism: { mood: "grim", a: [
      "tailor| I sew vestments, and since the split I sew two kinds. They differ in the collar. Each side has asked me, in confidence, whether the other side's looks better.",
      "gravedigger| Both of the new priests came to the same funeral. The dead man had not said which. We stood in the rain while they settled it, and I leaned on my spade.",
      "potter| I made a bowl with the old sign on it, and a customer asked me which side I was on. I said that I was on the side of bowls. He put it back.",
      "bell-ringer| Now that the faithful have split, there are two services, and I ring for both. Each side has asked me to ring a little less for the other.",
      "wife| My husband kneels on the left now, and I kneel on the right, as we were each brought up to do. We share an oven still. We have not yet decided about the children." ],
    b: ["In our street the doors have been marked with a small sign, so that one knows where to borrow salt.", "The quarrel is about a word. I have asked both sides to explain it, and they used the same explanation.", "The cemetery has been divided by a rope. My parents are on either side of it."],
    c: ["Someone whom both of them trust should go in now, with a cake.", "Heaven has not said anything. I listened.", "It began in the temple. It is in the market by now."] },
    golden: { mood: "warm", a: [
      "baker| My customers have begun to say “no hurry”. I do not know what has got into them. This morning somebody paid me for a loaf that he had had last year.",
      "flute player| I play in the street in {city}, and people stop. They put down their baskets, stay to the end, and argue over whether it was any good. You cannot imagine what that is like.",
      "lamplighter| They have asked me to light the lamps later, as people like to sit out. I walk about in the dusk with my pole and am offered cake." ],
    b: ["The merchants all want their portraits done. The painters have learned to charge by the chin.", "Down in the lower town they hear the music too. They would like to be able to afford the bread that goes with it.", "Theatre seats are booked until spring. The walls have not been looked at for as long."],
    c: ["If this is the good time, somebody might have said so. I would have worn the other shirt.", "Remember that it was like this.", "I keep waiting for the bill."] },
    voyage: { mood: "plain", a: [
      "harbour boy| When the ship came in I caught the rope. A sailor I did not know put a stone in my hand, from the other side, he said. It is quite an ordinary stone. I have it under my pillow.",
      "ship's cook| You cannot think how much water there is. I cooked over it for months. Then one morning there were birds, and the hardest man on board asked me for an egg, and cried.",
      "sailor's wife| He came back from the voyage brown and thin with a shell for me, and he talks in his sleep to people whose names I do not know." ],
    b: ["Everybody asks about gold. What they brought was a bean, and I think it may be worth more.", "Not every berth was filled on the way home. The families got the wages, and a visit from the captain.", "The map has a new corner. Already there are men in the tavern who own part of it."],
    c: ["Those who came back look at the door a good deal.", "There are people there. I do hope that we will be good news for them.", "I should like to know what they say about us over there."] },
    trade: { other: 1, mood: "warm", a: [
      "cloth merchant| With the road to {foe} open, I sold a bale of the ugly brown to a man who found it exotic. I have ordered more of the ugly brown.",
      "muleteer| I have been over to {foe} and back. They haggle by looking sad. I had no defence against it and have come home with eleven kettles.",
      "harbour clerk| Goods from {foe} come in with labels I cannot read, so I open them. Yesterday it was cinnamon. I went about all day like a cake.",
      "potter| {foe} send us their pots, and they are better than mine. I bought one, broke it on purpose, and have been studying the pieces." ],
    b: ["Our weavers mutter that the foreign cloth is cheaper. It is. They are not wrong to mutter.", "There are weddings coming of it, I can tell. No one needs to buy that much thread.", "A cough came along with one of the caravans. It is probably nothing.", "We have grown used to their salt. I do ask myself what we would do without it."],
    c: ["It is hard to hate people once you know what they pay for buttons.", "I hope that no one at court quarrels with them before I have been paid.", "Send me more of anything we think is worthless."] },
    gift: { other: 1, mood: "plain", a: [
      "goldsmith| The bowl that went to {foe} was mine, two winters of work. I followed the cart as far as the bridge and told it to behave.",
      "treasury porter| I carried the chest for {foe} down to the cart. It was heavier than what we got for the bridge. I did not say so. I said “mind the step”.",
      "envoy's servant| We brought the present to {foe}. They thanked us beautifully, and then one of them, I saw it, lifted a corner to see how deep it went." ],
    b: ["They say that it is cheaper than a war. I am sure it is. It is dearer than a roof, though, and we have been waiting for the roof.", "There were people along the road, watching it go by. A present looks quite different from the side."],
    c: ["May they remember it as long as we shall.", "I hope that they send something back, if only the chest."] },
    refused: { other: 1, mood: "plain", a: [
      "cook on the road| I travelled with the envoys to {foe}. They talked for three days, and it came to nothing. I did at least get the recipe for the dumplings.",
      "envoy's groom| {foe} said no. They said it over an excellent dinner, which made it worse. The envoy did not speak until we were across the river, and then he spoke for an hour.",
      "seal cutter| I cut a new seal for the agreement with {foe}. They have refused it. It is a good seal, so I use it on my jam." ],
    b: ["Our traders who had bet on it are sitting on the goods, in the plain sense, as there is nowhere else to sit.", "In the taverns they call it an insult. In the kitchens they ask what we would have had to give.", "They were not rude. I have thought about it since. They looked like people who are afraid of something."],
    c: ["Perhaps ask again when they need us.", "I would not make a war out of a no.", "The speech has been kept, in case."] },
    recruits: { mood: "plain", a: [
      "drum-maker| Drums, drums and drums. The army grows, and I have not had so many orders since I began. The neighbours have asked me if I must test them all.",
      "quartermaster's boy| The army has grown so quickly that there are more soldiers than spoons. They eat in two shifts and hate each other by shift.",
      "farmer's wife| Since they called for more soldiers, I have been ploughing. The furrows are not straight. The barley has not complained.",
      "innkeeper| The barracks is full, so I have six recruits in my stable. They practise the salute on the horse." ],
    b: ["All those boots have to be made, fed and marched somewhere. I do wonder about the somewhere.", "The bakers bake for the barracks first, and we get what is over. It is mostly heel.", "The girls stroll past the parade ground. The fathers stroll behind them.", "Hoes hang on the walls all along our lane. They have begun to rust."],
    c: ["They look splendid. Who is hoeing?", "I hope it is only for show. It is a good show.", "Our neighbours over the border can count too, I suppose."] },
    disbanded: { mood: "plain", a: [
      "drum-maker| They have sent the soldiers home, and with them went the only people who bought drums. I have put a board on one, and it is a very decent table.",
      "former soldier| They let us go with a handshake and the coat. I know how to stand, how to march, and how to sleep in a ditch. I am asking around whether anyone needs a ditch slept in.",
      "tavern keeper| Since they sent the soldiers home, I have three doormen. I did not hire them. They simply stand there." ],
    b: ["The fields are better for it, one must admit. There is singing out there again, though of a kind you would not teach a child.", "The watchtower on the hill has a goat in it."],
    c: ["It is good to have them home. I only hope that nobody has told the neighbours.", "Give them land or give them something to carry."] },
    crowded: { mood: "plain", a: [
      "water carrier| There are so many of us in {city} now that I queue to get to the queue. I fill the buckets at midnight and sleep beside them.",
      "carpenter| Everyone wants a second floor. I build upwards, since there is no more sideways. In our lane you can now pass the salt across, from house to house.",
      "midwife| I have caught so many babies in {city} this year that I greet them in the street by the wrong names. They forgive me. They cannot talk yet." ],
    b: ["The drains were laid for the town that my grandfather knew. It rains, and then we all know it.", "There is work for everybody, and a bed for almost everybody.", "Fields that I could see from the window have streets on them, and are named after the fields.", "One cough goes round the whole block in a day. I have followed it."],
    c: ["Dig a second well before you hang the second bell.", "It is a fine thing to be many. One would like to do it with one's elbows in.", "Is there not somewhere we could start another town?"] },
    unpaid: { mood: "plain", a: [
      "palace gardener| We have not been paid since the leaves came down. I have been told that the treasury is resting. I have taken home a rose bush, for the time being.",
      "road mender| The gold ran out halfway to the next village, and so did the road. It ends very neatly, in front of a cow.",
      "clerk| We are paid in notes that say we shall be paid. I have one from spring that was paid with a note from autumn. I keep them flat, under the cheese we no longer have." ],
    b: ["The guards have not had their money either. You can tell by how much they are willing to discuss it.", "The lenders have started to wear their good coats on weekdays.", "Everyone is owed something by someone, and we all greet each other very warmly."],
    c: ["I do not ask where it went. I only ask whether it is coming back.", "A soldier who counts his pay twice will count other things too.", "I can wait. The rent cannot."] },
    ruler: { mood: "plain", a: [
      "groom| {ruler} came down to the stables on the first morning, before anyone had thought to be nervous. The horses made up their minds quickly. The rest of us are taking a little longer.",
      "portrait painter| I have to turn {old} to the wall and begin on {ruler}. The frame stays. In my trade one learns to paint them on something that comes off easily.",
      "mint worker| We have a new ruler, {ruler}, and so I am cutting a new face for the coins. I have never seen it. I have been told “kind, but not too kind”.",
      "palace cook| {ruler} rules now. On the first evening the plate came back empty, and with a question about the sauce. Below stairs we are cautiously in favour.",
      "farmer| They rang the bell to say that {old} was dead. I took my hat off, stood for a bit, put it on again and finished the row. {ruler} would want the row finished, I suppose. They all do.",
      "undertaker| I had the honour of {old}. One would think a ruler weighs more. {ruler} walked behind, and looked cold, and kept in step." ],
    b: ["People are kind to a new ruler for about as long as they are to a new priest. Use it.", "Everyone who had an old promise has got it out and is polishing it.", "The great houses have all sent presents. They have also all sent somebody to see what the others sent.", "In the market they say that it makes no difference to the price of eggs. But they do say the name, to try it."],
    c: ["Tell the new one that the bridge still is not done.", "We wish the house well. It is less trouble in the long run.", "I give it a year. I gave the last one a month, so that is a compliment."] },
    quiet: { mood: "warm", a: [
      "postman| I walked eleven miles with one letter, and it said “all well, nothing new”. We drank to it, the three of us, counting the dog.",
      "roofer| I sat on a ridge at {city} with my bread and looked at all of it. It is a rather nice town, from above. The people in it might like to be told.",
      "candle maker| I sold a candle to a man who wanted it for reading in bed. That is what it has come to. My father sold them for vigils.",
      "cooper| You ask for news. I made eleven barrels. One leaks. I am fond of it, and have planted mint in it.",
      "ferryman| Nothing to tell. I took a bride over in the morning and a calf in the afternoon. The calf was sick and the bride paid double. Or the other way round.",
      "beekeeper| The bees swarmed and settled on the statue in {city}, all over the head. For a whole day the great man had a beard that hummed.",
      "clock-watcher at the temple| There has been no war, no fire and no miracle in our street, so I have had leisure to discover that my neighbour whistles. All day. The same tune.",
      "shoemaker| A customer brought back boots I had made for his father. They wanted only new laces. I am proud, and it is ruining me.",
      "orchard keeper| I am grafting pears that will bear when I am dead. My knees ask why. I tell them it is none of their business.",
      "drover| I walked the cattle to {city} and walked home again. On the way there I composed a letter to the ruler. On the way back I forgot it, so all must be fairly well.",
      "bathhouse keeper| In the steam they all look alike, the judge and the porter. They complain of the same things too, only the judge does it as if he had discovered them." ],
    b: ["The council has argued since spring over where to put a bench. I would not have it any other way.", "Somebody has repaired the steps to the river and will not say who. We suspect everyone, and are nice to them.", "The young find it dull here. That is what we built it for.", "The guard at the gate has taken up knitting. The scarf is now longer than the gate.", "Prices are what they were, and the grumbling about them is much as it was.", "At the well they are discussing a goose. It has been going on for three days, and there are factions."],
    c: ["If things could stay like this, I for one would not object.", "The roof wants doing before winter. When does it not?", "Write when something happens to you.", "It is not much of a story. I would keep it all the same.", "The beans are doing well."].map((s) => (/^Write/.test(s) ? "w:: " + s : s)) }
  });
  Object.assign(TOPICS, {
    pact: { other: 1, mood: "warm", a: [
      "border guard| There is an agreement with {foe} now. I nodded to the man on the other side, as one may, and he nodded back. We have been doing it for years. Now it is official.",
      "innkeeper| The envoys of {foe} signed, or shook hands, or whatever they do, and then they slept at my inn. One of them snores in the same key as our chancellor.",
      "shepherd| I am told that we and {foe} have come to an arrangement. My sheep came to theirs long ago. They eat over there and are sheared here.",
      "envoy's cook| We have an agreement with {foe}. It was nearly lost over a word and saved by a pudding. That will not be in the histories, so I mention it here.",
      "baker| I baked a loaf in the shape of two hands, for the agreement with {foe}. One of the hands came out bigger. I turned that side away from their envoy." ],
      b: ["The watch on the border is half asleep already. It suits them, and I hope it suits us.", "Those with a grudge across the border feel that they have been left out.", "Everyone asks what was promised in return. That part was read out rather fast.", "Children play at treaties. One of them always breaks it, for that is the game."],
      c: ["A promise is a good fence, if both sides mend it.", "We shall see what it weighs in a bad year.", "Do let us keep this one.", "I slept well. I mention it because it is new."] },
    wedding: { other: 1, mood: "warm", a: [
      "seamstress| One of ours is marrying into {foe}, and I sewed the hem. I put in a coin for luck and a good deal of extra cloth, as nobody could tell me how tall they grow them over there.",
      "musician| We played at the wedding with {foe}. They dance on the other beat. By midnight there was a third way of doing it, and no one had fallen into the fire.",
      "kitchen boy| For the wedding with {foe} there were two cooks, one theirs and one ours. They did not speak. I carried the insults and tasted the sauces." ],
      b: ["Two old enemies had been seated together by mistake. They found out that they have the same bad knee.", "Half the guests cried, and the other half counted the presents.", "The young couple looked frightened and held on to each other. That is more than many treaties manage."],
      c: ["Now they are family. We shall have to be more careful how we quarrel.", "I hope someone asked the two of them.", "The cake was better than the speeches."] },
    coup: { mood: "grim", a: [
      "archivist| I had just finished the family tree of the old ruler when they came through the door. The new one has asked for a tree as well. He would like it to be taller.",
      "palace guard| They came up the hill with torches, and I had one spear and a cold. I stood aside. I have been told since that this was a political act.",
      "chambermaid| In one night the hall changed hands. In the morning I made the bed for somebody else, and he asked me my name, which the last one never had.",
      "torch seller| I sold out in one evening and did not ask what for. When I looked up at the hill, I could see all of my stock." ],
      b: ["The portraits were taken down so fast that the hooks are still swinging.", "Everybody says now that they had seen it coming. It would have been friendly to say so earlier.", "The lists of friends are being written again, and people come by to see that they are spelled right."],
      c: ["Nothing has changed in the price of bread. I would start there.", "Whoever sits up there, the stairs are still wet. Take care.", "They were not bad people. They were at the end of something."] },
    spy: { mood: "plain", a: [
      "innkeeper| The stranger in my best room said that he sold ribbons. My wife asked him for a yard of the blue. They have taken him to the capital, and I am left with the bill.",
      "night watchman| I caught a spy. I should like to say that I was brave. He asked me the way to the granary, and I was going there myself." ],
      b: ["Since then everyone looks at strangers, and strangers are what we live on.", "Two honest pedlars have been thrown into the duck pond. They were very good about it.", "People have begun to whisper things that they used to shout, though it is still only about the cabbages."],
      c: ["Somebody out there takes an interest in us. I am not flattered.", "He had good manners. That should have warned us.", "Put a second lock on the granary."] },
    storm: { mood: "grim", a: [
      "roofer| The storm took the roofs off half of {city}. I stood in the street and watched my whole life's work go by, in the order in which I had done it.",
      "fisher| When the storm was over I found my boat in an apple tree. It was unharmed. I have tied it up there for now, as one should.",
      "miller| In the storm the sails of the mill went round until they came off. They were last seen going over the hill, still turning." ],
      b: ["The barns on the open side are gone, and the hay with them. The cows have been told nothing.", "In the good streets the slates had been nailed down. In ours they had been laid on with hope.", "People went round at first light, asking for each other by name. That was the best of it."],
      c: ["Send nails, tar and a calm week.", "We are using the door as a roof. It does make one think.", "The old oak is down. Even the children were quiet."] },
    held: { mood: "warm", a: [
      "ladder-maker| {foe} have gone home from {city} and have left us their ladders. They are a hand too short. I say it as an expert, and with love.",
      "cook on the wall| They sat in front of {city}, and we sat in it, and they got up first. The last thing we threw down was the soup. I had been keeping it for that.",
      "schoolgirl| {foe} have gone. I climbed up on the wall of {city} to look, and there was only yellow grass in squares, where the tents had been. I waved, in case." ],
      b: ["No one opened the gate for two days, in case it was a trick. Then a boy went out after his ball.", "We ate the horses. The riders walk about the yard with the bridles, not knowing where to put them.", "Everyone is thin and terribly friendly."],
      c: ["We held. Now, please, a cabbage.", "They will be back with longer ladders. Somebody ought to measure the wall.", "I have slept in a bed. I recommend it."] },
    contact: { other: 1, mood: "plain", a: [
      "trapper| I followed the tracks of a deer and came to somebody else, who was following it too, from the other side. He is one of {foe}. The deer looked at us both and left.",
      "ferryman| A man called to me from the far bank in no language I know. I rowed over. {foe} have the same call for a ferry as we have. It is mostly waving.",
      "hunter| We met people over there who call themselves {foe}. We held up our hands, and they held up theirs. Then nobody knew how to put them down again.",
      "fisher| There was smoke on the far side where no smoke should be. They are called {foe}. One of them gave me a fish. I had a whole boat full of fish. I thanked him.",
      "berry-picker| I looked up from the bush, and on the other side of it was a woman with a basket. She is one of {foe}. We both went on picking, rather faster." ],
      b: ["The elders are asking how many they are. The children are asking what they play.", "They say their word for stranger is the same as their word for weather. We are considering how to take that.", "Since then people bring in the washing at night. The washing is the same as it ever was."],
      c: ["We thought we were everybody.", "Whoever goes over next should take a present, and not look at their granary.", "They laughed at our hats. I have to say that theirs are worse."] },
    exiled: { mood: "grim", a: [
      "lamp-bearer| We have left. I carried the fire in a pot, and walked in the middle so that the wind would not get it. When people cried, they came and did it next to me, for the warmth.",
      "joiner| The first house in the new place faces the way that we came. I built it so without thinking. No one has asked me to turn it round.",
      "grandmother| I have walked away from my own front door. I had swept first. I should not like them to think that we lived like that." ],
      b: ["The land here belonged to nobody, which on closer inspection is because of the land.", "We are few enough now that everybody has two trades and one spoon.", "There is no court any more, properly speaking. The ruler fetches water like the rest of us, and spills it."],
      c: ["We say “for now” a good deal.", "The seed came through dry. That is where I would begin.", "I left the key under the stone. One never knows."] },
    landless: { mood: "grim", a: [
      "laundress| I wash the banners of the people who rule here. It is good cloth, and I am careful with it. I hang them out next to our tablecloths, and from a distance you would not know who had won.",
      "w:: market porter's daughter| My teacher here says that our people are in the history lesson. It took her as long as it takes to sharpen a pencil. I put up my hand and told her the rest.",
      "cook| I make the old dish on the old feast day, with what one can get here. It tastes wrong. We all eat it, and say that it tastes wrong, and that is the feast.",
      "w:: watchmender| Somebody brought me a clock from home, one of ours, stopped. I have repaired it. It shows the time that it is there. I have not set it to the time here.",
      "baker| Above the shop my sign is in their language. The bread is still ours. They buy it and ask what it is called, and I tell them, and they get it wrong, nicely.",
      "mother| At home we speak as we always did, with the shutters closed. The little one asked me which is the real language. I said, the one that I scold you in.",
      "porter| I carry loads in a city that is not ours. Yesterday the man in front of me was humming one of our songs. We did not speak. We walked in step the whole way.",
      "old tailor| They have asked me for a flag, theirs, for the feast. I made it well, since work is work. With what was over I made a very small one of ours. It is in the button box." ],
      b: [
      "The young ones marry whom they like. The grandmothers count on their fingers and sigh.",
      "We have a bench in the square that is ours by habit. No one gave it to us, and no one sits there.",
      "The old recipes are being written on the backs of doors, or simply repeated until the children groan.", "They are not cruel here. They forget that we are in the room.", "Someone still comes round once a year and asks who would go home, if there were one. More hands go up than you would think."],
      c: ["Tell the head of the house that we still set a place.", "We are quiet. That is not the same as gone.", "When it is time, send word to the bakery."] },
    returned: { mood: "warm", a: [
      "schoolteacher| The children ask me if this is the place from the songs. I tell them that it is. They look at it, and then at me, and then they ask where the river of silver is. We do have a ditch.",
      "baker| The oven in the old bakery still draws. I burned the first loaves, from nerves. People took them home all the same, and I believe some have been framed.",
      "cartwright| We had a list of who had lived in which house. It was exact, and four families were on it for mine. We are eating in shifts, and it is the happiest I have been.",
      "gardener| We are back. The pear tree my grandmother talked about is really there. It is a plum tree. I have decided not to tell my mother.",
      "lamp-bearer| We have taken down one flag and put up another. I held the ladder. Nobody living had ever seen ours up there, and it turned out to be upside down.",
      "bricklayer| I have come home to a place where I had never been. I knew the way to the well." ],
      b: ["The people who lived here in between are still here. They stand in their doorways and wait to see what kind of people we are.", "Everybody has a key that fits nothing.", "The old ones walk about, correcting the streets."],
      c: ["Now we shall have to live up to the songs.", "We lit the lamp in the old place. It smoked terribly.", "Be kind to the ones who were here. We know how it is."] }
  });
  // A hint: what the kitchen knows before the council does.
  const HINT = {
    g1: ["The bread is a little smaller than it was. The baker says that it is my hands.", "They are mixing beans into the flour. One gets used to it, and I would rather not.", "I heard the granary door today. It used to close with a thud, and now it echoes.", "Seed corn has doubled in the asking since autumn, and the farmers will not meet your eye.", "My aunt has started to dry apple peel. She is never wrong about winters.", "Somebody bought up all the barley at market and would not say for whom."],
    g2: ["There is hardly any bread. I mention it at the end because we have got used to it, and that is the worst of it.", "We eat every other day, and call the days by that.", "The granary has two guards now and not much behind them.", "People are selling their ploughs for flour. You will see what that means by next summer.", "The queue for grain goes round the corner and does not move."],
    land: ["The big houses have not sent their people to the feast this year. They say it is the mud.", "A lord's man was buying spears in the next town. For decoration, he said.", "The landowners have stopped quarrelling with each other. I find that ominous.", "The great families have sent their silver out of town.", "Up at the manor they have begun to call the ruler “the present ruler”.", "The lords pay their dues to the day now, and with a smile. They never used to."],
    craft: ["The smiths let their fires go out at noon now. They call it a rest. It looks like a threat.", "You cannot get a lock mended. The craftsmen are busy being offended.", "The guild hall was lit until morning again.", "The weavers have asked for the hall again. For a dance, they say, in working clothes.", "Good tools are being sold off cheap. That is how it looks when a master is packing."],
    court: ["They say the ministers have taken to lunching separately, with the shutters closed.", "A friend at the palace has asked me to keep a box for him, and not to ask.", "The court smiles a lot at present, my cousin says, with only the front teeth.", "Two ministers were seen on the same staircase, and both turned round.", "The palace servants have been told to knock louder. No one will say why.", "A cousin at the palace says that every meeting is followed by a smaller one."],
    poor: ["In the lower town they have begun to sing something in the evenings. It has a good tune and I did not care for the words.", "I saw a boy steal a loaf, and I saw the whole street look the other way.", "The poor boxes are empty, and so are the poor.", "Down by the tanneries they no longer take their hats off. It is a small thing.", "The pawnshop has had to rent the house next door.", "There were more people sleeping under the bridge last night than on it by day."],
    unrest: ["Somebody has written on the wall by the well. It was scrubbed off, and written again, larger.", "The tax man walks in pairs these days.", "Shops here pull down their shutters while it is still light.", "One hears meetings through the floor. When I knock, they become a choir.", "The magistrate has moved his bedroom to the back of the house.", "People have stopped complaining to the officials. They complain to each other, which is quicker."],
    unity: ["The far villages have started to say “your ruler” when they talk to us.", "People from the next valley used to be from the next valley. Now they are a different sort.", "They fly their own flag two towns over. It is only a small one, for festivals, they say.", "In the hills they have stopped using our word for home, and have gone back to their own."],
    border: ["The pedlars from {cold} no longer stay for supper.", "Our shepherds have seen {cold} measuring the ford, with a stick, taking their time.", "The last cart from {cold} went home full. Our man had said something about their flag.", "Two villages near the border keep their cattle in at night now, because of {cold}.", "A cousin on the border says {cold} have stopped returning our goats."],
    gold: ["The guards on our street have not been paid. They told me so themselves, at some length.", "The coins are lighter this year. My scales noticed, and my scales are not political.", "The palace has asked our baker for credit. He has framed the request.", "The street lamps are lit every other night, to save oil.", "The clerks have been asked to work for honour until spring."]
  };
  const BRIDGE = ["One more thing.", "Then there is this.", "And while I have your ear.", "w:: P.S.", "Before I forget.", "I nearly left this out.", "Something else.", "And this, which may be nothing.", "My neighbour says I should tell you this as well.", "You did not hear this from me.", "On my way here I noticed something.", "There is another matter.", "Nobody up there will have told you this either."];
  const SMALL = ["The dog is well.", "I have a cold, but that is my own affair.", "It is late, and the lamp is nearly out, so I will be brief.", "My sister thinks I should not tell you this.", "I am not a person who complains, as anybody here will tell you at length."];
  const LAST = {
    grim: ["Forgive me if this is short. There is a lot to do.", "Do not come yet.", "I shall try again when there is something better to say.", "Tell the ruler, if one can tell the ruler things.", "That is how it is, and it is not yet noon."],
    plain: ["I thought someone at court ought to know.", "That is all. The soup is boiling over.", "Make of it what you like. We have to.", "Greet the family, and tell them nothing.", "I will let you know how it ends, if it does."],
    warm: ["Greet everybody, even him.", "I just wanted to tell someone.", "Come before the plums are over.", "All in all, I have nothing against it.", "There. Now I must go and shut the hens in."]
  };
  // ---- the bank: ruins -------------------------------------------------------------------------------------------------
  // [title, found, theory, what it really was]
  const DIGS = [
    ["The hall of small seats", "Rows of low stone seats around a drain, worn smooth, in a room with no windows.", "{finder} believe this was the senate of {city}, where the elders sat close together to reach agreement.", "The senate was a public lavatory."],
    ["The spoon burial", "A pit holding nothing but spoons, all bent in the same place.", "According to {finder}, the citizens gave up their spoons before battle, and bent them so that no enemy could eat.", "It was behind a cook-shop. The spoons were badly made."],
    ["The wall of names", "A plastered wall covered from end to end with scratched names, each followed by strokes.", "{finder} read it as the roll of kings of {city}, with the years that each one reigned. It would make a very long dynasty.", "The wall belonged to a tavern, and the strokes are drinks."],
    ["The stone beast", "A squat animal in granite, with no head and a groove down its back.", "{finder} have put it in a temple of their own. They call it the Guardian, and ask it for rain.", "It stood by a door, for scraping the mud off boots."],
    ["The tower without stairs", "A round brick tower, open at the top, blackened inside, with no way up.", "Here the astronomers of {city} are said to have sat in the dark, to see the stars by day. {finder} have tried it. One can see a little sky.", "It was a kiln."],
    ["Dolls for the dead", "Several hundred small clay figures with their arms raised, packed in straw.", "{finder} think that each stood for a person who could not be buried. They were moved by this, and buried them.", "They were toys, ready for the market. The arms were raised so as to hold a string."],
    ["The street of the giants", "Doorways twice the height of a man, along both sides of one short street.", "{finder} conclude that {people} were giants, and have altered the picture books.", "The doors were made for loaded carts. The people were of the usual size."],
    ["The silent bell", "A bronze bell as tall as a child, with no clapper and no mark of one.", "{finder} hold that {people} rang it only in thought. A school of meditation has been founded on the point.", "It was a cooking pot. It has been hung up the wrong way round."],
    ["The painted floor", "A floor of coloured tiles that shows a man, a fish and a woman with a raised arm.", "In the reading of {finder} it is the marriage of the sea and the sky, with the priest looking on.", "It is an advertisement. The fish was fresh, and the woman is haggling."],
    ["The road that goes nowhere", "A paved road, perfectly straight, that leaves the west gate and stops in a field.", "{finder} say that {people} walked out along it to meet their gods, who came from the other side.", "The money for the road ran out."],
    ["The jar with a face", "A sealed jar with a stern face on the lid, and a black crust inside.", "{finder} take the face for the founder of {city}, and the crust for ashes. The jar has been given a guard of honour.", "The face warned children off the pickles."],
    ["The hundred keys", "An iron chest that had been locked, and in it a heap of keys, no two alike.", "{finder} say that the last citizens locked every house and handed in the keys, meaning to come back.", "It came from a locksmith's shop, and he had been keeping his mistakes."],
    ["The dog's grave", "The skeleton of a dog under a carved slab, with a ball between its paws.", "{finder} have worked out that {people} were ruled by dogs, at least for a time, and wisely.", "Somebody was fond of a dog. The slab says as much."],
    ["The empty shelves", "A long hall of stone shelves, with nothing on them but dust in the shape of rolls.", "{finder} call it the bakery, because of the shape of the dust, and admire its size.", "The hall was a library."],
    ["The ring of posts", "Post holes in a wide circle, with one more in the middle, deeper than the rest.", "{finder} have aligned it with the midsummer sunrise, after only a few corrections. They gather there and sing.", "A donkey walked round it and turned a mill."],
    ["The mask", "A thin gold mask with the mouth open, found under a stage.", "{finder} identify it as the death mask of the last ruler of {city}, who died shouting.", "An actor wore it, for comic parts."]
  ];
  const TRUTH = {
    born: ["{people} founded {city} in the year {born}.", "{city} was begun in {born}, by {people}.", "In {born}, {people} settled the place and called it {city}.", "{city} belonged to {people}.", "{people} lived here, and called it {city}."],
    peak: ["At its height it held {peak} people.", "Once {peak} people lived there.", "In its best days it counted {peak} heads, and as many opinions."],
    end: ["By {died} it was empty. The records do not say why.", "It was given up in {died}, after {lived} years.", "In {died} the last of them had gone.", "It came to an end. The histories have no good account of how."]
  };
  const END = {
    war: ["War came to it, and by {died} it was empty.", "It did not outlive a war. In {died} the last fires went out."], conquest: ["{foe} took it, and by {died} there was nobody to rule.", "It was conquered, and by {died} it was empty."],
    plague: ["Sickness went through it, and by {died} the streets were empty.", "It was a plague that emptied it. The last date is {died}."], famine: ["The harvests failed, and by {died} its people had gone.", "Hunger emptied it. The records stop in {died}."],
    disaster: ["A disaster struck it, and by {died} it was over.", "It ended in a disaster, and stood empty from {died}."], collapse: ["When the realm around it fell apart, so did the city. By {died} it was empty.", "It fell with the realm that kept it. In {died} there was no one left."]
  };
  // ---- the bank: epitaphs ------------------------------------------------------------------------------------------------
  const EPI = {
    pact: ["{name} came to terms with {foe}, and what is more, kept them.", "The agreement with {foe} bears the seal of {name}, slightly crooked.", "{name} preferred a long talk with {foe} to a short war."].map((x, i) => (i ? x : "{name} came to terms with {foe}, and read every line of them first.")),
    wedding: ["In the time of {name} we became related to {foe}, and have been polite ever since.", "{name} married the house to {foe}, and danced at it, badly."],
    contact: ["When {name} was young the world ended at the hills. Then there were {foe}.", "{name} was the first of us to be stared at by {foe}, and stared back."],
    held: ["{city} held, and {name} was the reason, or at least was there.", "They came for {city}. {name} is buried here, and they are not."],
    exiled: ["{name} led us out, carrying the lamp, and never once said that it was heavy.", "Here, a long way from home, lies {name}. The stone faces the old road."],
    returned: ["{name} brought us home.", "{name} had never seen the old country, and walked into it as if to fetch something."],
    lost: ["{name} lost {city}, and is said to have asked after it every morning.", "Under {name} the gates of {city} closed from the other side.", "{name} left the house one city smaller, and never once blamed the weather."],
    won: ["{name} took {city}, and then had to learn its street names.", "{city} was not ours until {name} came to it, and not quite ours afterwards.", "Here lies {name}, who won {city}."],
    peace: ["{name} made peace with {foe}, and lived to hear it called weakness by people whose sons were at home.", "Here lies {name}, who sat down with {foe} and got up without a war."],
    war: ["{name} marched against {foe}, and the rest of us are still walking back.", "{name} went to war with {foe}. The house will be explaining it for some time."],
    defended: ["When {foe} came, {name} was here.", "{name} did not want the war with {foe}, and fought it all the same."],
    famine: ["In the hungry years {name} held the keys to the granary, and no one envied it.", "{name} ruled through a famine. Those who lived can say how well."],
    plague: ["{name} ruled in the years of the sickness, and learned how little of it obeyed.", "Here lies {name}, among a great many others from the plague years, and glad of the company."],
    golden: ["Things went well under {name}, who had the grace to look surprised.", "{name} ruled in a golden age, and is suspected of having had something to do with it."],
    wonder: ["{name} left us something very large. We are still finding out what it is for.", "Look up: that was {name}."], founded: ["Where {city} stands there was grass, and then there was {name}.", "{name} founded {city}, and it has complained about the site ever since."],
    law: ["{name} gave us {law}. Half of us send thanks.", "Here lies the author of {law}, {name}, who also had other sides."], built: ["{name} built {built} at {city}, and went to look more often than was necessary.", "If {city} has {built}, that is the doing of {name}."],
    full: ["{name} left the granaries fuller than they were found, which few songs mention.", "Here lies {name}. The barns were full."], empty: ["{name} left great plans and a small harvest.", "The granaries were emptier at the end of {name} than at the beginning. The songs leave that out, so we put it here."],
    more: ["There were more of us when {name} died than when {name} began. We can think of worse things to carve.", "Under {name} the cradles outnumbered the coffins."], fewer: ["{name} ruled over fewer of us each year, and knew it.", "There are fewer of us to mourn {name} than there might have been."],
    restless: ["{name} is quiet at last. The streets are not.", "{name} died in bed, to the surprise of several districts."], calmer: ["{name} found us shouting and left us grumbling.", "{name} was handed an angry people, and passed on a mostly tired one."],
    none: ["{name} kept the lamp lit. We have checked, and it still is.", "What {name} did can be told in a few words, and what {name} prevented will never be known.", "{name} had the chair for a while, and gave it back only a little worn.", "{name} ruled, and died, and the bread was baked on both days.", "Here lies {name}, who held the house together, mostly by staying in it.", "{name} died at {age}, with the lamp still burning and the work half done.", "Of {name} it is said that nothing much went wrong, by people who remember other times.", "Here rests {name}. It is the first time."]
  };
  const TAIL = {
    quirk: ["The court diary has it that the ruler {quirk}.", "“{quirk}”, says the first page of the palace diary, and hardly anything after it is as fond.", "What the kitchen remembers is this: “{quirk}.”"],
    flaw: ["The servants' verdict was shorter: “{flaw}.”", "To be fair to those who had to live with it, we add what the diary says: “{flaw}.”", "The heirs wished to leave out one line, so here it is: “{flaw}.”"],
    hi_war: ["The sword has been hung up. No one can reach it.", "The army wept, in step.", "No one ever had to explain a map twice."], hi_talk: ["It has been oddly quiet since.", "Even the enemies of the house stayed to hear the end of the sentence.", "It is not known whether anyone ever won an argument there."], hi_build: ["The hammer went into the grave as well. It was asked for.", "The cradle was made at the same bench as the coffin, and as well.", "There are crumbs of mortar in every book the ruler owned."], hi_learn: ["The books have been counted, and three are still out on loan.", "The candle bills were ruinous.", "The last words were a question, and we are working on it."],
    lo_war: ["The armour was found to have been worn once, for the portrait.", "Swords were a mystery to the end.", "The horse, everyone agrees, was the better soldier."], lo_talk: ["We never knew what the pauses meant.", "The speeches were bad and, mercifully, short.", "Envoys still tremble at the dinners."], lo_build: ["The shelf in the study fell down at last, on the day of the funeral.", "The new stairs led nowhere, and are kept in memory.", "Whatever the ruler repaired has since been replaced."], lo_learn: ["The map in the hall had been hanging upside down, by order.", "The library was found to be in excellent condition.", "Books were owned, and admired from outside."],
    none: ["The dog still waits at the study door.", "The heirs were asked for a kind word, and after some thought agreed on this one.", "We had got used to the footsteps.", "The chair has been left as it was, a little crooked.", "The kitchen sent flowers, unasked."]
  };
  // ---- the bank: the regent ------------------------------------------------------------------------------------------------
  const REG = {
    open: ["You were away {years} years. The chair is where you left it, and I have not leaned back in it.", "Welcome home. I have kept a list for {years} years, and will spare you most of it.", "Here is the seal back, and with it a short account of {years} years.", "{years} years, and I still look up when the door opens. This time it was you.", "Before the others get to you with their versions, this is mine. It covers {years} years."],
    news: ["The main thing first. {say}", "You will hear this from everyone, so hear it from me. {say}", "{say} I put it at the top because it kept me awake.", "What I must tell you is this. {say}"],
    also: ["Then there was this. {say}", "{say} That, too, is in the past now.", "And, since you will ask: {say}", "Nor was that all. {say}"],
    died: ["The old ruler died in that time. {heir} has the house now, and has been waiting for you.", "We buried one ruler and seated another, {heir}. I carried the cushion both times."],
    lost: ["We lost {cities}. I did not give it away, and I did not manage to keep it.", "We no longer hold {cities}. I have no good way of putting that.", "We lost ground, and you will see where on the map."],
    won: ["{cities} came to us. I am as surprised as you are.", "We hold {cities} now, and I have left the hard decisions there to you.", "We gained ground, and with it new complaints."],
    yes: ["{who} agreed. Their words were: {why}", "With {who} we came to terms. {why} That is how they put it.", "{who} said yes to us."], no: ["{who} turned us down. {why} I had nothing to say to that.", "{who} would not have it. Their reason, as given: {why}", "From {who} came a refusal, politely sealed."],
    change: ["You will find {what} gone {way}. {why}", "One thing in the books needs explaining: {what} went {way}. {why}"],
    care: ["In all of it I was careful, since it was your house I might have broken.", "I chose the dull course wherever there was one, because a dull mistake can be mended.", "I began no war, because beginning one is your business and ending one might not have been."],
    still: ["I began no war and signed away no city. It seemed to me that those were yours to regret.", "Where I could wait, I waited. A regent who is remembered has usually done something wrong.", "I broke no treaty and began no war. The rest was mostly signing things and looking calm."],
    end: ["The rest is on your desk, in order of unpleasantness.", "The lamp is filled. I am going to bed.", "I should now like to be somebody with a garden.", "They are waiting outside. I told them that you would need a moment.", "It is all yours again. I mean that warmly."]
  };
  const DID = {
    jobs: ["I moved some hands to where they were missed most, since the numbers would not wait for you."], build: ["I had {built} built at {city}, because it was needed and could not offend anybody.", "At {city} there is {built} now. I thought it over for longer than it took to build."], law: ["I put {law} in force, as I saw no milder way."], unlaw: ["I let {law} lapse, for it cost us more than it kept."],
    found: ["I sent settlers out, because it was getting crowded at home."], stance: ["In the war I changed our stance, and chose the one that I thought would cost us least."], offer: ["I sent envoys abroad, since talking is the cheapest thing that we do."], answer: ["An offer lay on the table and I answered it, because silence would have been an answer too."], gift: ["I sent a present over the border. It was cheaper than being disliked."], heir: ["I settled the question of the heir, before others could."], policy: ["I altered our tone towards a neighbour. You will find the letter copied, with my doubts in the margin."]
  };
  const KEYS = { people: "our number", population: "our number", grain: "the grain", gold: "the gold", army: "the army", unrest: "unrest", unity: "our unity", learning: "learning", harvest: "the harvest" };
  // ---- the bank: the founding ------------------------------------------------------------------------------------------------
  const ARRIVE = {
    river: ["The river had been on their left for days before anyone thought of stopping. Then the oxen lay down, all of them at once, and it was decided.", "They came to the river at evening. It was wide, brown and in no hurry, and an old woman put her feet in it and said she was not going any further.", "Someone threw in a stick to see how fast the water ran. The children followed it along the bank, and where they caught up with it {people} put down their loads."],
    coast: ["There was no more land to walk on, so they stopped. The sea went on ahead without them, and for a while {people} stood in a row and watched it go.", "First came the smell, then the gulls, then the sound. By the time that {people} saw the water, the children were already wet.", "They had never agreed on a direction, but the shore settled it. {people} dropped their bundles above the tide line, and then, a little later, above the real tide line."],
    island: ["From the hill they could see water on every side. Nobody would follow them here, someone said, and it took the others a moment to decide if that was good.", "The boats came up on the sand and were turned over to make roofs. On an island one uses everything twice."],
    mountain: ["The path gave out under the peaks, in a high place with grass and a spring. {people} looked down at the way they had come, and none of them wished to do it backwards.", "Up here the air was thin and one could see trouble coming two days off. The goats approved at once, and {people} came round to it."],
    desert: ["There were three palms, a well, and nothing else in any direction. {people} counted the palms again and unloaded the camels.", "They walked by night, and at dawn there was green in front of them. It was still there when they reached it, and that settled the matter."],
    forest: ["The trees stood so close that the carts had to be carried. In the first clearing where the sun came down to the ground, {people} put down the carts.", "It was dark at noon in the forest, and it smelled of mushrooms. Then an axe was found, and by evening {people} had a piece of sky of their own."],
    plain: ["Grass, as far as anyone could see, and wind going over it like a hand over a cat. There was no reason to stop here rather than there. {people} stopped here.", "On the plain there was nothing to lean on. {people} put the wagons in a ring, lit a fire in the middle and looked at one another, and that was the first town."],
    marsh: ["The ground gave a little under every step, and the reeds were full of birds. {people} found one dry rise, and then, by falling off it, learned how large it was.", "It was water that had not made up its mind. {people} drove the first stakes into the mud, and the herons moved over, just enough."],
    cold: ["The snow had stopped, or was resting. In the lee of a long hill {people} found bare earth, stamped on it and declared it warm.", "They followed the herds north until the herds looked back. There, between the ice and the last birches, {people} dug in."]
  };
  const FOUND = {
    warlike: ["Before there was a roof there was a fence, and before the fence a watch. The first law, spoken with a mouth full of bread, was that no one sleeps without a spear within reach. The second was about snoring.", "They drew the line of the wall in the dust before they had seen the well. Then two cousins fought over who should guard the gate, and as there was no gate they were both given the job.", "The spears went into the ground first, in a ring, points up. Washing was hung on them by evening. It was a warlike people, but a tidy one."],
    seafaring: ["The first thing they built was a boat, and the second was something to keep the rain off the boat. People could sleep under it too, if they were careful with their feet.", "!desert,!plain,!cold:: They had hardly eaten before some of them wanted to know what lay beyond the bend. A mast was cut that same evening, and leaned against a tree, pointing at the wind.", "One of them kept a knotted cord with every water they had crossed. She tied a new knot now, and left a good length of cord free after it."],
    devout: ["They gave thanks before they looked for firewood, and so they gave them in the dark. A flat stone was chosen for an altar. It was the only good seat, and no one sat on it.", "!desert,!cold,!mountain:: The oldest of them raised her hands and asked whoever owned the place for permission. There was a long silence. A frog said something, and it was taken as a yes.", "They set up the shrine they had carried on their backs, and it leaned. A lamp was lit in it, and someone sat up all night so that neither would go out."],
    inventive: ["By nightfall someone had improved the tent. By midnight it had fallen down, and four people were lying under it, arguing happily over the reason.", "One of them had spent the whole journey thinking about a better way to carry water. She tried it now. It failed in a most interesting manner, and there was applause.", "They took the cart to pieces to make a crane, and used the crane to lift the pieces. It was not strictly necessary. Everyone wanted a turn."],
    mercantile: ["Before the fires were lit, two of them had swapped a goat for a kettle, and a third had taken a small share for introducing them. It would do, people said. One could live here.", "They paced out the market first, and put the houses round what was left. A blanket was laid on the ground with nine buttons on it, in case somebody came by.", "The scales were unpacked before the bedding. Somebody weighed a handful of the soil, frowned from habit, and offered less for it."],
    any: ["They argued about where the first hearth should go until it was too dark to see, and then they lit it where they stood. It has been called the middle ever since.", "Each put down one stone from the old country. It made a small heap, and the dog lay down on it, and so nobody could say that the place was empty."]
  };
  const LACK = {
    food: ["The soil was thin. They all saw it, and an old farmer rubbed it out between his fingers and put his hand in his pocket.", "There would not be much to eat here at first, nor perhaps for a while after that."],
    water: ["Water was the difficulty. It was a long way to carry, and they would have to be clever or thirsty.", "They tasted the water and looked at one another. There was not a lot of it."],
    safety: ["It lay open on every side, and whoever wished to visit could do so. This was noticed, and spoken of quietly.", "One could be seen here from a long way off. That worked in both directions."],
    trade: ["No road led here. If they wanted the world, they would have to go and fetch it.", "It was far from anybody. Some thought that was the best thing about it, and the pedlar did not."]
  };
  const NIGHT = ["That night it rained a little, on everybody alike.", "Nobody slept much. There were new noises, and each had to be discussed.", "They ate what was left, and told the children that it was a feast. The children were not deceived, and ate it anyway.", "In the morning there was still nothing there, but it was theirs."];
  const NAMING = ["Then they looked round for somebody to blame if it went wrong. That was you.", "house:: Someone had to decide things. The house of {house} was asked, and made the mistake of having an answer.", "Somebody asked who was in charge. The others stepped back, and you were a little slow.", "“{word}”, said a child, pointing at the ground, and they left it at that. Then all of them turned to you.", "house:: The lamp was handed to the house of {house}, to hold for the time being. You are holding it still.", "They were tired, they were hungry, and they were home. Now they would like to know what you want them to do."];
  // ---- the bank: exile ---------------------------------------------------------------------------------------------------------
  const EXILE = {
    conquest: ["It is over by evening. {foe} have the hall, the seal and the good chairs. {ruler} walked out by the kitchen door, with the lamp from the table still lit.", "The land is lost. {foe} hold the gates now, and somebody else's guard says good evening on the stairs. The household left with what it could carry, and the cook carried more than anyone."],
    revolt: ["They did not come to kill anybody. They came to say that it was enough. {ruler} read it in their faces, put the keys on the table, and found that they had already changed the lock.", "The crowd opened the doors from both sides. Some of those who came in had been guests here. {ruler} asked for an hour and was given it, and that was the last order anyone obeyed."],
    vassal: ["The house may stay. That is the kind way of saying it. From today {ruler} rules by leave of {foe}, and someone will come every year to count what is owed.", "{ruler} knelt, and it took no longer than tying a shoe. {people} keep their fields, their feasts and their dead. The last word belongs to {foe}."],
    minority: ["There is no realm on the map with your colour now. There are streets, though, in other people's cities, where {people} close the shutters and speak as they always did.", "The land has another name. {people} are still on it, fewer and quieter, and at the back of certain shops they still ask after {ruler}."],
    famine: ["The fields gave out, and then the people did. {ruler} waited until the last cart had been loaded, since that was the one thing left to be done properly.", "There was nothing left to rule and little to eat. {people} went by the roads they had, and {house} went with them, on foot, near the back."],
    any: ["The land is gone. {ruler} left the hall as one leaves a room where somebody is sleeping, and drew the door to.", "This morning there was a realm, and tonight there is a road. {ruler} has the lamp, a few loyal people, and very little luggage."],
    keep: ["What cannot be taken is lighter than one would think: a name, a language, a few recipes, and the habit of asking what should be done next.", "Those who followed have not asked where they are going. They asked who would carry the lamp, and there were several hands.", "The archive is lost. The old ones have begun to say it aloud in the evenings, and the children correct them."],
    way: ["There are neighbours who may open a gate, and people at home who will remember. Houses have come back from less. Begin with somebody's kindness.", "You have no army now, and few to command. You have a name that some still answer to. Find a roof, find a friend, and wait for the day when they send for you.", "It is not the end, only a much smaller beginning. Someone will need what your people know. Go and be useful there, and keep the key."],
    under: ["The hall is still warm. The people in it look at you as they did before, only a little longer.", "Your people have their own bread and their own beds tonight, and some will quietly thank you for it."],
    bide: ["Masters grow old, quarrel and look away. Pay what is asked, keep the granary and the language in good order, and count the years.", "There is much that can be done from one's knees: planting, teaching, making friends. When the weather changes, be ready to stand up."]
  };

  // ---- reading the data ------------------------------------------------------------------------------------------
  const cityName = (h, V, id) => { if (id === null || id === undefined) return ""; if (typeof id === "object") return str(id.name); const c = arr(V.cities).find((x) => x.id === id) || arr(h.cities).find((x) => x && x.id === id); return c ? str(c.name) : ""; };
  const civName = (h, V, id) => { if (id === null || id === undefined) return ""; if (typeof id === "object") return folk(id.name); if (typeof id === "string" && !/^\d+$/.test(id)) return folk(id); const c = arr(V.neighbours).find((x) => x.civ === id) || arr(h.civs).find((x) => x && x.id === id); return c ? folk(c.name) : ""; };
  const isA = (e) => { const k = str(e.kind).toLowerCase(), t = e.type; if (t === "peace") return /marriage|wedding/.test(k) ? "wedding" : /treaty|pact/.test(k) ? "pact" : "peace"; if (t === "city") return /grown/.test(k) ? "grown" : "founded"; if (t === "schism") return /coup/.test(k) ? "coup" : "schism"; if (t === "war") return /siege/.test(k) ? "held" : "war"; if (t === "trade") return /boom/.test(k) ? "grown" : "trade"; if (t === "voyage") return /contact/.test(k) ? "contact" : /exile/.test(k) ? "exiled" : "voyage"; if (t === "birth") return /return/.test(k) ? "returned" : "birth"; if (t === "collapse") return /minority/.test(k) ? "landless" : "collapse"; if (t === "disaster" && /scheme/.test(k)) return "spy"; return t; };
  function pickEvents(h, ids) { // a long game has tens of thousands of events: look ids up directly where they are the index
    const all = Array.isArray(h.events) ? h.events : [], out = [], rest = new Set(); for (const id of ids) { const e = all[id]; if (e && e.id === id) out.push(e); else rest.add(id); }
    if (rest.size) for (const e of all) if (e && rest.has(e.id)) out.push(e); return out;
  }
  const eventsOf = (h, R) => { const n = arr(R.news), out = pickEvents(h, arr(R.events).filter((e) => typeof e !== "object")); for (const e of arr(R.events)) if (typeof e === "object") out.push(e); for (const x of n) if (x.type && !out.some((e) => e.id === x.id)) out.push(x); return out; };
  const lastOrders = (realm, R, V) => { if (Array.isArray(R.orders)) return arr(R.orders); const log = arr(safe(() => realm.log, null) || safe(() => realm.save().log, [])); if (!log.length) return []; const t = num(V.turn) ? V.turn - 1 : null, l = (t !== null && log.find((x) => x.turn === t)) || log[log.length - 1]; return arr(l && l.orders); };
  const kindOf = (e) => [e.kind, e.title, e.text].map(kindIn).find(Boolean) || "disaster", kindIn = (v) => { const t = str(v).toLowerCase(); return /storm|wind took/.test(t) ? "storm" : /flood|water|wave|river rose/.test(t) ? "flood" : /quake|shook|shak|tremor/.test(t) ? "quake" : /erupt|volcan|ash\b/.test(t) ? "eruption" : /comet|star|sky/.test(t) ? "comet" : ""; };

  function facts(realm, V, R) { // -> [{topic, weight, year?, city?, foe?, ...tokens}]
    const h = obj(realm.history), me = num(V.civ) ? V.civ : realm.player, out = [], add = (topic, weight, o) => { if (TOPICS[topic]) out.push(Object.assign({ topic, weight }, o)); };
    const N = arr(V.neighbours), warring = N.filter((n) => n.war !== null && n.war !== undefined), oneFoe = warring.length === 1 ? folk(warring[0].name) : "";
    const foeOf = (e) => civName(h, V, e.civ === me ? e.other : e.civ);
    for (const id of arr(R.lost)) add("lost", 10, { city: cityName(h, V, id), away: true, foe: oneFoe });
    for (const id of arr(R.won)) add("won", 8, { city: cityName(h, V, id), foe: oneFoe });
    for (const c of arr(V.cities)) if (/besieged|burning/.test(c.state)) add("siege", 9, { city: str(c.name), foe: oneFoe });
    for (const b of arr(R.battles)) { const w = arr(h.wars).find((x) => x.id === b.war), foe = (w && civName(h, V, w.a === me ? w.b : w.a)) || oneFoe; if (b.winner === me && b.kind === "siege" && b.attacker !== me) add("held", 8, { foe, city: cityName(h, V, b.city), year: b.year }); else if (b.winner === me) add("victory", 6, { foe, city: "", year: b.year }); else if (b.winner !== null && b.winner !== undefined) add("defeat", 7, { foe, year: b.year }); }
    for (const e of eventsOf(h, R)) {
      const is = isA(e), mine = e.civ === me, us = mine || e.other === me, o = { year: e.year, city: arr(V.cities).some((c) => c.id === e.city) ? cityName(h, V, e.city) : "" };
      if (!us) { if (/war|conquest|collapse|famine|plague/.test(e.type) && N.some((n) => n.civ === e.civ || n.civ === e.other)) add("refugees", 4, { year: e.year, foe: civName(h, V, e.type === "war" || e.type === "conquest" ? e.other : e.civ), cause: /war|conquest/.test(e.type) ? "war" : e.type === "collapse" ? "ruin" : e.type }); continue; }
      const foe = foeOf(e);
      if (is === "held") { if (mine) add("held", 8, { ...o, foe }); }
      else if (is === "contact" || is === "pact" || is === "wedding") { if (num(mine ? e.other : e.civ)) add(is, is === "pact" ? 3 : 6, { ...o, foe }); }
      else if (is === "grown") add("crowded", 4, o);
      else if (e.type === "war") add(mine ? "attack" : "invaded", 7, { ...o, foe });
      else if (e.type === "peace") add("peace", 7, { ...o, foe });
      else if (e.type === "trade") add("trade", 5, { ...o, foe });
      else if (!mine) continue;
      else if (is === "exiled" || is === "returned") add(is, 14, o); else if (is === "landless") add(is, 14); else if (is === "coup") add(is, 8, o); else if (is === "spy") add(is, 4, o);
      else if (e.type === "plague") add("plague", 9, o); else if (e.type === "famine") add("famine", 9, o);
      else if (e.type === "disaster") add(kindOf(e), 8, o); else if (e.type === "city") add("founded", 5, o);
      else if (e.type === "discovery") { const d = DISC[e.key] || arr(h.discoveries).filter((x) => x.civ === me && x.year === e.year).map((x) => DISC[x.key])[0]; add(d ? "discovery" : "clever", 5, { ...o, disc: d }); }
      else if (e.type === "prophet") add("prophet", 5, o); else if (e.type === "schism") add("schism", 6, o); else if (e.type === "golden") add("golden", 5, o);
      else if (e.type === "wonder") add("wonder", 6, o); else if (e.type === "voyage") add("voyage", 4, o);
    }
    for (const o of lastOrders(realm, R, V)) {
      if (o.do === "law" && LAWKEY[o.law]) { const on = o.on !== false; if (on ? arr(V.laws).includes(o.law) || !V.laws : !arr(V.laws).includes(o.law)) add(on ? LAWKEY[o.law] : "repeal", 7, { law: LAWSAY[o.law] }); }
      if (o.do === "build") add("b_" + o.what, 5, { city: cityName(h, V, o.city), building: arr(V.building).length > 0 });
      if (o.do === "gift") add("gift", 3, { foe: civName(h, V, o.to) });
    }
    for (const a of arr(R.answers)) if (!a.accept) add("refused", 3, { foe: civName(h, V, a.to) });
    for (const ch of arr(R.changes)) { const k = str(ch.key).toLowerCase(), d = num(ch.before) && num(ch.after) ? ch.after - ch.before : 0;
      if (/army|soldier/.test(k) && d > 0 && ch.after > ch.before * 1.25) add("recruits", 5); if (/army|soldier/.test(k) && d < 0 && ch.after < ch.before * 0.75 && !warring.length) add("disbanded", 4);
      if (/people|population/.test(k) && ch.after > ch.before * 1.2) add("crowded", 3); if (/^gold|treasury/.test(k) && ch.after < ch.before * 0.6) add("unpaid", 4); }
    if (R.rulerDied) { const nu = R.rulerDied === true ? obj(R.ruler).name || obj(V.ruler).name : obj(V.ruler).name, old = str(obj(R.oldRuler).name) || (R.rulerDied === true ? "" : str(obj(R.rulerDied).name)); if (str(nu) !== old) add("ruler", 6, { ruler: str(nu), old }); }
    const s = state(V, R); if (s.grain > 1) add("hungry", 8); else if (s.grain) add("lean", 5);
    if (num(V.unrest) && V.unrest >= 60) add("unrest", 7); if (warring.length) add("wartime", 4, { foe: oneFoe });
    for (const k of s.angry) add("angry_" + k, 5); const T = str(obj(V.climate).trend).toLowerCase(), tr = obj(V.climate).trend;
    if (/cold|cool/.test(T) || (num(tr) && tr < -0.04)) add("colder", 3); else if (/warm|hot/.test(T) || (num(tr) && tr > 0.04)) add("warmer", 3); if (/dr[iy]/.test(T)) add("drier", 3); if (/wet/.test(T)) add("wetter", 3);
    if (V.landless || V.under) { add("landless", 5); return out.filter((f) => !/^(angry|b_|l_|lost|won$)|wartime|crowded|unpaid|lean|hungry|recruits|disbanded|repeal/.test(f.topic)); }
    if (s.plenty) add("plenty", 3); add("quiet", 3); return out;
  }
  // The state of the realm as the kitchen sees it. Deliberately earlier than the court's alarm.
  function state(V, R) {
    const need = num(V.need) && V.need > 0 ? V.need : num(V.people) && V.people > 0 ? V.people : 0, ch = arr(R.changes).find((x) => /grain/.test(str(x.key).toLowerCase())); let grain = 0, plenty = false; // as AEON.Minds reads it: stock 1 = a whole turn of food in store
    const stock = need && num(V.grain) ? Math.max(0, V.grain) / need : null, fed = num(V.harvest) && V.harvest > 0 ? (V.harvest <= 5 ? V.harvest : need ? V.harvest / need : 1) : 1;
    if (stock !== null) { const all = fed + Math.min(stock, 1.5) * 0.7; grain = all < 0.85 || (stock < 0.05 && fed < 0.97) ? 2 : all < 1.12 || (fed < 1 && stock < 0.5) ? 1 : 0; plenty = stock > 1 && fed >= 1; }
    if (!grain && ch && num(ch.before) && num(ch.after) && ch.after < ch.before * 0.6 && !(stock > 1)) grain = 1; if (grain) plenty = false;
    const C = obj(V.classes), small = num(V.people) && V.people < 300, angry = ["land", "craft", "court", "poor"].filter((k) => (!small || k === "poor") &&  num(obj(C[k]).mood) && C[k].mood < -0.25).sort((a, b) => C[a].mood - C[b].mood);
    return { grain, plenty, angry };
  }

  const phase = (seed, key, turn, n) => (turn + (hash(seed + ":phase:" + key) % n)) % n, round = (seed, key, turn, n) => Math.floor((turn + (hash(seed + ":phase:" + key) % n)) / n);
  const card = (seed, key, turn, size) => round(seed, key, turn, 5) + (phase(seed, key, turn, 5) >= 3 ? 0 : (size >> 1) + phase(seed, key, turn, 5));
  function letter(o) { // o.past (optional): earlier letters of this game, oldest first; their cards are then avoided
    o = obj(o); const realm = obj(o.realm), R = obj(o.report), V = o.view && typeof o.view === "object" ? o.view : obj(safe(() => realm.view(realm.player), null));
    if (!Object.keys(V).length && !Object.keys(R).length) return null; if (num(R.to) && num(R.from) && R.to <= R.from) return null; // the game is over: no years have passed
    const h = obj(realm.history), to = num(R.to) ? R.to : num(V.year) ? V.year : num(realm.now) ? realm.now : null, turn = num(V.turn) ? Math.round(V.turn) : num(to) ? Math.round(to / 30) : 0, seed = String(o.seed === undefined ? "aeon" : o.seed);
    const r = rng("letter:" + seed + ":" + turn), s = state(V, R);
    const past = arr(o.past).slice(-120), text = past.map((l) => (typeof l === "string" ? l : str(l.text))).join("\n"), late = past.slice(-3).map((l) => l.topic), often = {}; for (const l of past.slice(-30)) if (l.topic) often[l.topic] = (often[l.topic] || 0) + 1;
    const F = facts(realm, V, R).map((f) => ({ f, s: f.weight * (0.45 + 0.35 * phase(seed, f.topic, turn, 5)) * (0.8 + 0.4 * r()) * (late.includes(f.topic) ? 0.35 : 1) / (1 + 0.25 * (often[f.topic] || 0)) })).sort((a, b) => b.s - a.s);
    const civ = arr(h.civs).find((c) => c && c.id === (num(V.civ) ? V.civ : realm.player)), lang = obj(civ).lang, cities = arr(V.cities).filter((c) => str(c.name)), tech = num(V.tech) ? V.tech : 4;
    for (const { f } of F) {
      const T = TOPICS[f.topic], own = f.away ? "" : str(f.city), home = own || (cities.length ? str(r.pick(cities).name) : ""), foe = str(f.foe);
      const flags = { w: tech >= 3, old: tech < 7, late: tech >= 8, foe: !!foe, home: !!home, building: !!f.building, war: arr(V.neighbours).some((n) => n.war !== null && n.war !== undefined), hungry: s.grain > 0, fed: s.grain === 0, temple: tech >= 1 };
      if (f.cause) flags[f.cause] = true;
      const c = { seed, past: text, turn: card(seed, f.topic, turn, T.a.length), flags, city: str(f.city) || home || "our town", foe: foe || (T.other ? "the strangers" : "the enemy"), people: folk(V.name) || "our people", ruler: str(f.ruler) || str(obj(V.ruler).name) || "the ruler", old: str(f.old) || "the old ruler", disc: str(f.disc), law: str(f.law) };
      const a = deal(c, f.topic + "a", T.a, r); if (!a) continue;
      const cut = a.indexOf("|"), role = a.slice(0, cut), A1 = a.slice(cut + 1), d = Object.assign({}, c, { turn: c.turn + phase(seed, f.topic, turn, 5) }), B = deal(d, f.topic + "b", T.b, r), Cc = deal(Object.assign({}, c, { turn: 2 * c.turn + phase(seed, f.topic, turn, 5) }), r.chance(0.7) || !T.any ? f.topic + "c" : "any", T.c && T.c.length ? T.c : LAST[T.mood || "plain"], r);
      const H = hint(c, V, s, f.topic, turn, r), parts = [A1, B]; let total = words(A1) + words(B || "") + words(H || ""); if (H && total > 90) continue;
      if (Cc && total + words(Cc) <= 90) { parts.push(Cc); total += words(Cc); }
      if (H) parts.push(H);
      if (total < 40) { const x = deal(c, "small", SMALL, r); if (x) { parts.splice(1, 0, x); total += words(x); } }
      if (total < 40) { const x = deal(c, "any", LAST[T.mood || "plain"], r); if (x) { parts.splice(2, 0, x); total += words(x); } }
      if (total < 40 || total > 90) continue;
      let from = ""; const key = "letter:" + seed + ":" + turn; if (lang && typeof lang.personName === "function") from = str(safe(() => lang.personName(key), "")); if (!from) from = r.pick(PLAINNAMES);
      const y0 = num(R.from) ? R.from : to, year = num(f.year) ? Math.round(f.year) : num(to) ? Math.round(r.chance(0.5) || !num(y0) ? to : to - r() * Math.min(12, Math.max(0, to - y0 - 1))) : 0;
      return { from, role, place: home || (V.landless || V.under ? "a city of strangers" : "") || folk(V.name) || "our town", year, text: tidy(parts.filter(Boolean).join(" ")), topic: f.topic, spoken: !flags.w };
    }
    return null;
  }
  function hint(c, V, s, topic, turn, r) { // one thing the numbers will say later
    const l = []; if (s.grain && !/hungry|lean|famine/.test(topic)) l.push([s.grain > 1 ? "g2" : "g1", 5]);
    for (const k of s.angry) if (topic !== "angry_" + k) l.push([k, 3]);
    if (num(V.unrest) && V.unrest >= 45 && topic !== "unrest") l.push(["unrest", 3]); if (num(V.unity) && V.unity < 0.4 && !/schism|unrest/.test(topic)) l.push(["unity", 2]);
    const cold = arr(V.neighbours).find((n) => num(n.trust) && n.trust < 25 && (n.war === null || n.war === undefined) && str(n.name)); if (cold && !/refused|gift/.test(topic)) l.push(["border", 2]);
    if (V.landless || V.under) return null;
    if (num(V.gold) && num(V.people) && V.gold < 5 && topic !== "unpaid") l.push(["gold", 2]);
    if (!l.length || (!/^g\d/.test(l[0][0]) && r.chance(0.25))) return null; const p = l[0][0] === "g2" || (l[0][0] === "g1" && r.chance(0.8)) ? l[0][0] : l.map((x) => [x[0], x[1] * (0.5 + 0.5 * phase(c.seed, x[0], turn, 4)) * (0.8 + 0.4 * r())]).sort((a, b) => b[1] - a[1])[0][0];
    const x = deal(Object.assign({}, c, { cold: cold ? folk(cold.name) : "", turn: round(c.seed, p, turn, p[0] === "g" && p !== "gold" ? 2 : 4) }), "hint" + p, HINT[p], r); return x && deal(Object.assign({}, c, { turn }), "bridge", BRIDGE, r) + " " + x;
  }

  // ---- ruins -------------------------------------------------------------------------------------------------------
  function ruin(o) {
    o = obj(o); const realm = obj(o.realm), h = obj(realm.history), seed = String(o.seed === undefined ? "aeon" : o.seed); let ci = o.city; if (num(ci)) ci = arr(h.cities).find((x) => x && x.id === ci); ci = obj(ci);
    const r = rng("ruin:" + seed + ":" + (num(ci.id) ? ci.id : str(ci.name)) + ":" + (num(o.year) ? o.year : "")), name = str(ci.name), civ = obj(arr(h.civs).find((x) => x && x.id === ci.civ));
    const died = num(ci.died) ? ci.died : null, last = num(died) ? safe(() => h.cityState(ci.id, died - 1).owner, null) : null, gone = num(died) && num(o.year) && o.year > died ? Math.round(o.year - died) : null;
    const ev = arr(h.events).filter((e) => num(ci.id) && e.city === ci.id && num(died) && Math.abs(e.year - died) <= 40 && END[e.type]).sort((a, b) => Math.abs(a.year - died) - Math.abs(b.year - died))[0];
    const c = { seed, turn: num(ci.id) ? ci.id : hash(name) % 97, flags: { named: !!name }, city: name || "the city", finder: civName(h, {}, o.finder) || "the finders", people: folk(civ.name) || "its builders", owner: num(last) && last !== ci.civ ? civName(h, {}, last) : "",
      born: num(ci.founded) ? String(Math.round(ci.founded)) : "", died: num(died) ? String(Math.round(died)) : "", peak: num(ci.peak) && ci.peak >= 100 ? Math.round(ci.peak).toLocaleString("en-US") : "", gone: gone ? spell(gone) : "", lived: num(died) && num(ci.founded) && died > ci.founded ? spell(died - ci.founded) : "", foe: ev ? civName(h, {}, ev.civ === ci.civ ? ev.other : ev.civ) : "" };
    const p = deck(seed + ":ruin", DIGS.length), d = DIGS[p[c.turn % p.length]], t = [];
    t.push(deal(c, "tb", TRUTH.born, r)); const e = deal(c, "te", ev ? END[ev.type] : TRUTH.end, r); if (c.peak) t.push(deal(c, "tp", TRUTH.peak, r)); if (e) t.push(e); const w = d[3] ? fill(d[3], c, r) : null; if (w) t.push(w);
    const pick = (x) => tidy(fill(x, c, r) || ""); return { title: pick(d[0]), found: pick(d[1]), theory: pick(d[2]), truth: tidy(t.filter(Boolean).join(" ")) };
  }

  // ---- epitaphs ----------------------------------------------------------------------------------------------------
  const trait = (v) => { const s = str(v).replace(/[.!]+$/, ""); return s && words(s) <= 16 ? s.charAt(0).toLowerCase() + s.slice(1) : ""; };
  function farewell(o) {
    o = obj(o); const u = typeof o.ruler === "string" ? { name: o.ruler } : obj(o.ruler), realm = obj(o.realm), R = obj(o.report), h = obj(realm.history), V = obj(safe(() => realm.view(realm.player), null)), me = realm.player, seed = String(o.seed === undefined ? "aeon" : o.seed), name = str(u.name) || "the ruler";
    const r = rng("farewell:" + seed + ":" + name + ":" + (R.to || "")), end = num(u.died) ? u.died : num(R.to) ? R.to : null, age = num(u.born) && num(end) ? end - u.born : 0, E = eventsOf(h, R), has = (t) => E.find((e) => isA(e) === t && (e.civ === me || (!/founded|held|returned|exiled/.test(t) && e.other === me)));
    const c = { seed, turn: hash(seed + name) % 101, flags: {}, name, age: age >= 16 && age <= 100 ? spell(age) : "", city: "", foe: "", law: "", quirk: trait(u.quirk), flaw: trait(u.flaw), people: folk(V.name) || "the people" }, acts = [], act = (k, w, x) => acts.push([k, w, x || {}]);
    if (arr(R.lost).length) act("lost", 5, { city: cityName(h, V, R.lost[0]) }); if (arr(R.won).length) act("won", 5, { city: cityName(h, V, R.won[0]) });
    let e; if ((e = has("peace"))) act("peace", 4, { foe: civName(h, V, e.civ === me ? e.other : e.civ) }); if ((e = has("war"))) act(e.civ === me ? "war" : "defended", 4, { foe: civName(h, V, e.civ === me ? e.other : e.civ) });
    for (const k of ["pact", "wedding", "contact"]) if ((e = has(k)) && num(e.civ === me ? e.other : e.civ)) act(k, k === "pact" ? 2 : 3, { foe: civName(h, V, e.civ === me ? e.other : e.civ) });
    if ((e = has("held"))) act("held", 5, { city: cityName(h, V, e.city) }); if (has("exiled")) act("exiled", 9); if (has("returned")) act("returned", 9);
    if (has("famine")) act("famine", 4); if (has("plague")) act("plague", 4); if (has("golden")) act("golden", 4); if (has("wonder")) act("wonder", 3); if ((e = has("founded"))) act("founded", 4, { city: cityName(h, V, e.city) });
    for (const x of lastOrders(realm, R, V)) { if (x.do === "law" && x.on !== false && LAWSAY[x.law]) act("law", 3, { law: LAWSAY[x.law] }); if (x.do === "build" && BUILT[x.what]) act("built", 3, { built: BUILT[x.what], city: cityName(h, V, x.city) }); }
    for (const x of arr(R.changes)) { const k = str(x.key).toLowerCase(); if (!num(x.before) || !num(x.after)) continue; if (/grain/.test(k)) x.after > x.before * 1.15 ? act("full", 2) : x.after < x.before * 0.75 && act("empty", 2); if (/people|population/.test(k)) x.after > x.before * 1.1 ? act("more", 2) : x.after < x.before * 0.9 && act("fewer", 3); if (/unrest/.test(k)) x.after > x.before + 15 ? act("restless", 2) : x.after < x.before - 15 && act("calmer", 2); }
    const w = acts.map((a) => [a, a[1] * (0.5 + r())]).sort((a, b) => b[1] - a[1]).map((x) => x[0]), K = obj(u.skills), sk = ["war", "talk", "build", "learn"].filter((k) => num(K[k])).sort((a, b) => K[b] - K[a]);
    let first = null; for (const a of w) { first = deal(Object.assign({}, c, a[2]), "e" + a[0], EPI[a[0]], r); if (first) break; } if (!first) first = deal(c, "enone", EPI.none, r);
    const best = sk.length && K[sk[0]] >= 7 ? "hi_" + sk[0] : "", worst = sk.length && K[sk[sk.length - 1]] <= 3 ? "lo_" + sk[sk.length - 1] : "", which = r.pick(["quirk", "flaw", "skill"].filter((k) => k === "skill" || c[k])), tail = which !== "skill" ? deal(c, "e" + which, TAIL[which], r) : r.chance(0.8) ? deal(c, "etail", TAIL[best && worst ? (r.chance(0.5) ? best : worst) : best || worst || "none"], r) : null;
    return tidy([first, tail].filter(Boolean).join(" "));
  }

  // ---- the regent --------------------------------------------------------------------------------------------------
  function returning(o) {
    o = obj(o); const RS = arr(o.reports).map(obj), g = o.regent, reg = typeof g === "string" ? { name: g } : obj(g), seed = String(o.seed === undefined ? "aeon" : o.seed), realm = obj(o.realm), h = obj(realm.history), last = obj(RS[RS.length - 1]), from = num(obj(RS[0]).from) ? RS[0].from : null, to = num(last.to) ? last.to : null, years = num(from) && num(to) && to > from ? to - from : RS.length * 30;
    const r = rng("return:" + seed + ":" + (to || "") + ":" + RS.length), c = { seed, turn: num(to) ? Math.round(to / 30) : 0, flags: { one: RS.length < 2, long: RS.length > 1 }, years: years ? spell(years) : "some", name: str(reg.name) }, out = [];
    const used = new Set(), push = (x) => { x = x && tidy(x); if (x && !used.has(x) && words(out.join(" ")) + words(x) <= 125) { used.add(x); out.push(x); return true; } return false; };
    push(deal(c, "ro", REG.open, r));
    const ev = new Map(pickEvents(h, RS.flatMap((x) => arr(x.news)).map((n) => n.id)).map((e) => [e.id, e])), about = (n) => { const e = ev.get(n.id); return e && num(realm.player) && (e.civ === realm.player || e.other === realm.player) ? 10 : 0; }, me = str(obj(arr(h.civs).find((x) => x && x.id === realm.player)).name).replace(/^the /i, "");
    const tell = (n) => { const e = ev.get(n.id), t = str(n.text), T = str(n.title), keys = [me, e && civName(h, {}, e.other).slice(4), e && civName(h, {}, e.civ).slice(4), e && cityName(h, {}, e.city)].filter(Boolean), S = t.match(/[^.!?]+[.!?]+[”"]?(?=\s|$)/g) || [], hit = keys.length ? S.slice(0, 3).find((x) => words(x) <= 26 && keys.some((k) => x.includes(k))) : S.find((x) => words(x) <= 26); return hit ? sentence(hit) : T ? "“" + T + "”, the chronicle calls it." : ""; }, told = new Set();
    const news = RS.flatMap((x) => arr(x.news)).filter((n) => str(n.title) || str(n.text)).map((n, i) => ({ n, i, w: (num(n.weight) ? n.weight : 1) + about(n) })).filter((x) => { x.say = tell(x.n); if (!x.say || told.has(x.say)) return false; told.add(x.say); return true; }).sort((a, b) => b.w - a.w || a.i - b.i).slice(0, 2).sort((a, b) => a.i - b.i);
    news.forEach((x, i) => { const say = x.say; push(deal(Object.assign({}, c, { say }), i ? "rn2" : "rn", i ? REG.also : REG.news, r)); });
    const dead = RS.find((x) => x.rulerDied), heir = str(obj(last.ruler).name), old = dead && typeof dead.rulerDied === "object" ? str(dead.rulerDied.name) : ""; if (dead && heir && heir !== old) push(deal(Object.assign({}, c, { heir }), "rd", REG.died, r));
    const lost = RS.flatMap((x) => arr(x.lost)).map((x) => cityName(h, {}, x)), won = RS.flatMap((x) => arr(x.won)).map((x) => cityName(h, {}, x)); if (lost.length) push(deal(Object.assign({}, c, { cities: list([...new Set(lost.filter(Boolean))]) }), "rl", REG.lost, r)); if (won.length) push(deal(Object.assign({}, c, { cities: list([...new Set(won.filter(Boolean))]) }), "rw", REG.won, r));
    let did = 0; for (const x of [...RS.flatMap((y) => arr(y.orders)), ...arr(reg.orders)]) { const d = DID[x.do === "law" && x.on === false ? "unlaw" : x.do]; if (d && did < 2 && push(deal(Object.assign({}, c, { law: LAWSAY[x.law] || "", built: BUILT[x.what] || "", city: cityName(h, {}, x.city) }), "d" + x.do, d, r))) did++; }
    for (const x of RS.flatMap((y) => arr(y.answers))) if (did < 2) { const who = civName(h, {}, x.to); if (!who) continue; const why = str(x.reason).replace(/[.!?]+$/, ""); if (push(deal(Object.assign({}, c, { who, why: why && words(why) <= 24 ? "“" + why.charAt(0).toUpperCase() + why.slice(1) + (/[.!?]$/.test(str(x.reason)) ? str(x.reason).slice(-1) : ".") + "”" : "", turn: c.turn + did }), "ra" + !!x.accept, x.accept ? REG.yes : REG.no, r))) did++; }
    const ch = RS.flatMap((x) => arr(x.changes)).filter((x) => str(x.because) && KEYS[str(x.key).toLowerCase()] && num(x.before) && num(x.after) && x.before !== x.after).sort((a, b) => Math.abs(b.after / (b.before || 1) - 1) - Math.abs(a.after / (a.before || 1) - 1))[0];
    if (ch) push(deal(Object.assign({}, c, { what: KEYS[str(ch.key).toLowerCase()], way: ch.after > ch.before ? "up" : "down", why: /^[a-z]/.test(str(ch.because)) ? "Put it down to " + str(ch.because).replace(/[.!]+$/, "") + "." : sentence(ch.because) }), "rc", REG.change, r));
    push(deal(c, "rp", did ? REG.care : REG.still, r)); push(deal(c, "re", REG.end, r)); return out.join(" ");
  }

  // ---- the founding ------------------------------------------------------------------------------------------------
  const LANDS = [["island", /island|isle|atoll/], ["marsh", /marsh|wetland|delta|fen|reed|swamp/], ["river", /river|ford|confluence|stream|bend/], ["coast", /coast|bay|sea|shore|harbour|cape|gulf|beach|cove/], ["mountain", /mountain|pass|peak|ridge|highland|hill|cliff/], ["desert", /desert|oasis|dune|dry/], ["cold", /tundra|ice|cold|snow|boreal|north/], ["forest", /forest|wood|jungle|rainforest|trees/], ["plain", /plain|grass|savanna|steppe|meadow|field/]];
  function opening(o) {
    o = obj(o); const S = obj(o.setup), P = obj(o.site), seed = String(o.seed === undefined ? "aeon" : o.seed), txt = str(P.title).toLowerCase(), more = (str(P.land) + " " + str(P.biome) + " " + str(P.text).split(".")[0]).toLowerCase(), land = (LANDS.find((l) => l[1].test(txt)) || LANDS.find((l) => l[1].test(more)) || ["plain"])[0], temper = FOUND[S.temper] ? S.temper : null, r = rng("opening:" + seed + ":" + S.temper + ":" + land + ":" + (num(S.cell) ? S.cell : ""));
    const lang = obj(o.lang), wd = typeof lang.word === "function" ? str(safe(() => lang.word(r.pick(["home", "water", "fire", "here"])), "")) : "", c = { seed, turn: hash(seed + ":" + (S.cell || 0)) % 89, flags: { house: !!str(S.house), [land]: true }, people: folk(S.name) || folk(lang.name) || "the people", house: str(S.house).replace(/^(the )?house (of )?/i, ""), word: wd };
    const sc = ["food", "water", "safety", "trade"].filter((k) => num(P[k])).sort((a, b) => P[a] - P[b]), low = sc.length && P[sc[0]] < 0.45 ? sc[0] : "";
    for (let i = 0; i < 24; i++) { const d = Object.assign({}, c, { turn: c.turn + i }), p = [deal(d, "ol" + land, ARRIVE[land], r), deal(d, "ot" + temper, FOUND[temper] || FOUND.any, r), low ? deal(d, "ow" + low, LACK[low], r) : null, deal(d, "on", NAMING, r)].filter(Boolean); let s = p.join(" "), n = words(s); if (n > 90 && low) { p.splice(2, 1); s = p.join(" "); n = words(s); } if (n < 60) { const x = deal(d, "of", NIGHT, r); if (x) { p.splice(p.length - 1, 0, x); s = p.join(" "); n = words(s); } } if (n >= 60 && n <= 90) return tidy(s); }
    return tidy(fill(ARRIVE.plain[0], c, r) + " " + fill(FOUND.any[0], c, r) + " " + NIGHT[0] + " " + fill(NAMING[0], c, r));
  }

  // ---- the hour of exile -------------------------------------------------------------------------------------------
  function exile(o) {
    o = obj(o); const realm = obj(o.realm), V = obj(safe(() => realm.view(realm.player), null)), h = obj(realm.history), K = typeof o.cause === "string" ? { kind: o.cause } : obj(o.cause), t = (str(K.kind) + " " + str(K.type) + " " + str(K.title)).toLowerCase(), seed = String(o.seed === undefined ? "aeon" : o.seed);
    const kind = /revolt|rebel|uprising|unrest|coup/.test(t) ? "revolt" : /vassal|tribut/.test(t) ? "vassal" : /minor/.test(t) ? "minority" : /famine|hunger|plague|starv/.test(t) ? "famine" : /conque|war|siege|defeat|fell/.test(t) ? "conquest" : "any";
    const by = [K.civ, K.by, K.other, K.foe, obj(V.under).civ, obj(V.exile).from].map((x) => (x === realm.player ? "" : civName(h, V, x))).find(Boolean) || "", ru = str(obj(V.ruler).name), save = obj(safe(() => realm.save(), null)), house = str(obj(save.setup).house || obj(realm.setup).house).replace(/^(the )?house (of )?/i, "");
    const r = rng("exile:" + seed + ":" + kind + ":" + (num(realm.now) ? realm.now : "")), c = { seed, turn: num(realm.turn) ? realm.turn : 0, flags: { by: !!by, land: kind === "vassal" }, foe: by || "the victors", people: folk(V.name) || "your people", ruler: ru || "the head of the house", house: house ? "the house of " + house : "the house" };
    return tidy([deal(c, "x" + kind, EXILE[kind], r), deal(c, "xk", kind === "vassal" ? EXILE.under : EXILE.keep, r), deal(c, "xw", kind === "vassal" ? EXILE.bide : EXILE.way, r)].filter(Boolean).join(" "));
  }

  A.Letters = { letter, ruin, farewell, returning, opening, exile, _: { TOPICS, HINT, facts, state } };
})(typeof window !== "undefined" ? window : globalThis);
