// Aeon culture: languages, sigils, myths and the chronicle's voice. Deterministic, no DOM.
(function (root) {
  const A = (root.AEON = root.AEON || {});
  const rng = A.rng, hash = A.hash;

  /* ------------------------------------------------------------------ *
   *  1. LANGUAGES
   *  Words are strings of one-character phonemes; spelling happens last,
   *  so sound changes are plain regular expressions over sounds.
   * ------------------------------------------------------------------ */
  // S sh, Z zh, T th, D dh, x kh, G gh, N ng, Y ny, L lh, c ts, C ch, J dj, j y, Q tl; vowels a e i o u, O ö, U ü, E ae
  const VOW = "aeiouOUE", V = "[" + VOW + "]", isV = (ch) => VOW.indexOf(ch) >= 0;

  // on: onsets (repeats weigh more), cl: clusters, co: codas, v: vowels, di: diphthongs, w: [open, closed] tendency,
  // two: share of two-syllable roots, end: name endings, folk: endings for peoples
  const TYPES = [
    { id: "liquid", on: "l l r r n n m s v t d f T", cl: "", co: "n l r s", v: "a e i o e", di: "ia ea ie io", shut: 0.35, two: 0.6, end: "iel a en ara is eth ano", folk: "i ani en", note: "liquids and light endings" },
    { id: "throat", on: "k k g x r z t d b h S m n l", cl: "kr gr", co: "k x r z g m rk", v: "a a u o", di: "", shut: 0.75, two: 0.45, end: "ak ur az okh um ar", folk: "ur ak ukh", note: "sounds made far back in the throat" },
    { id: "island", on: "p t t k k m m n h l l w v", cl: "", co: "", v: "a a e i o u", di: "ai ao au ei oa ua", shut: 0, two: 0.85, end: "na li hea ko lani mu", folk: "a i oa", note: "every syllable left open" },
    { id: "north", on: "s t k v h f g b d r l m n T", cl: "sk st br dr gr kr tr hr sv", co: "r n k l s rn ld nd rk lf", v: "a e i o u O U", di: "ei au", shut: 0.8, two: 0.3, end: "ar i un vald ey rik a", folk: "ir ing ar", note: "crowded consonants and rounded vowels" },
    { id: "steppe", on: "k t b d g s S j C m n b", cl: "", co: "k n r l m S z t", v: "a e i o u O U", di: "", shut: 0.6, two: 0.6, harmony: true, end: "an ek ur ay bek in", folk: "ar uk an", note: "vowels that match within a word" },
    { id: "drum", on: "N n m t k b w j s mb nd Ng d l", cl: "", co: "", v: "a a e i o u", di: "", shut: 0, two: 0.9, end: "we ba ndi si to mbe", folk: "ba we na", note: "nasals leaning on stops" },
    { id: "birch", on: "z s v d t p k m n l r S C Z", cl: "zv sl vl br dr sm kr", co: "v n k d l S r m", v: "a e i o u", di: "", shut: 0.5, two: 0.55, end: "mir a ek ava an ush", folk: "ani ichi ov", note: "buzzing clusters at the front of words" },
    { id: "hiss", on: "s s S c z T f h t k m n l r", cl: "st sk", co: "s S T x n", v: "i e a u", di: "ie", shut: 0.5, two: 0.6, end: "is esh ath i ze", folk: "ith esh i", note: "a long family of hisses" },
    { id: "lake", on: "Q c k S t m n p w C j", cl: "", co: "k l n S c", v: "a a e i o", di: "", shut: 0.5, two: 0.7, end: "tli an oc el in tzin", folk: "eka ani ek", note: "tl and tz, spoken quickly" },
    { id: "glen", on: "k g t d b r l n m w f h L", cl: "br kr gl dr", co: "n r D L x l s", v: "a e i o u", di: "ai ei ua oe", shut: 0.65, two: 0.4, end: "wen an yr ach on eth", folk: "in ach on", note: "soft breathy consonants after stressed vowels" },
    { id: "root", on: "S s t q k m n r l h b d z", cl: "", co: "r l m n b d S t h", v: "a a i u e", di: "", shut: 0.6, two: 0.75, end: "im a ur iya ad el", folk: "im i ati", note: "consonants carry the sense, vowels carry the mood" },
    { id: "reed", on: "k s t n h m r j w g z d S C", cl: "", co: "n", v: "a i u e o", di: "ai ei", shut: 0.18, two: 0.85, end: "ka mi ro ne ta ko", folk: "ro ji ken", note: "even beats, almost no final consonants" },
    { id: "velvet", on: "b v m w p l j n l m", cl: "bl pl", co: "l m n v", v: "u o e a O", di: "ou ue oi", shut: 0.4, two: 0.6, end: "elle om ou une avo", folk: "oun el ou", note: "made mostly with the lips" },
    { id: "crag", on: "k v g z t r d m S c b l", cl: "kv gv zv tk mt dg", co: "r l n b k d", v: "a e i o u", di: "", shut: 0.4, two: 0.55, end: "eli iz adze ari uk", folk: "eli uri iz", note: "consonants stacked like dry stone" }
  ];

  const ORTHO = {
    plain: { S: "sh", Z: "zh", T: "th", D: "dh", x: "kh", G: "gh", N: "ng", Y: "ny", L: "lh", c: "ts", C: "ch", J: "j", j: "y", Q: "tl", O: "ö", U: "ü", E: "ae" },
    glen: { S: "sh", Z: "j", T: "th", D: "dd", x: "ch", G: "gh", N: "ng", Y: "ny", L: "ll", c: "ts", C: "tch", J: "j", j: "i", Q: "tl", O: "oe", U: "y", E: "ae", k: "c" },
    lake: { S: "x", Z: "zh", T: "th", D: "dh", x: "h", G: "gh", N: "ng", Y: "ny", L: "ll", c: "tz", C: "ch", J: "j", j: "y", Q: "tl", O: "eo", U: "eu", E: "ae" },
    velvet: { S: "ch", Z: "j", T: "th", D: "dh", x: "kh", G: "gh", N: "ng", Y: "gn", L: "lh", c: "ts", C: "tch", J: "dj", j: "y", Q: "tl", O: "eu", U: "u", E: "ae" }
  };
  // ending spellings above are written in plain letters; turn them into phonemes
  const toPh = (s) => s.replace(/tzin/, "cin").replace(/tl/g, "Q").replace(/tz|ts/g, "c").replace(/sh/g, "S").replace(/ch/g, "C").replace(/kh/g, "x").replace(/th/g, "T").replace(/dh/g, "D").replace(/y/g, "j").replace(/q/g, "k");
  const toEnd = (s) => toPh(s).replace(/j$/, "i");

  // [id, description, function(phonemes)]
  const R = (re, to) => (w) => w.replace(re, to);
  const mapv = (from, to) => (m) => to[from.indexOf(m)];
  const syl = (w) => (w.match(new RegExp(V + "+", "g")) || []).length;
  const CHANGES = [
    ["soften", "p, t, k between vowels softened to b, d, g", R(new RegExp("(" + V + ")([ptk])(?=" + V + ")", "g"), (m, a, b) => a + mapv("ptk", "bdg")(b))],
    ["breathe", "p, t, k became f, th, kh", R(/(^|[^sfTx])([ptk])/g, (m, a, b) => a + mapv("ptk", "fTx")(b))],
    ["melt", "b, d, g between vowels melted to v, dh, y", R(new RegExp("(" + V + ")([bdg])(?=" + V + ")", "g"), (m, a, b) => a + mapv("bdg", "vDj")(b))],
    ["harden", "b, d, g hardened to p, t, k", R(/[bdg]/g, mapv("bdg", "ptk"))],
    ["palatal", "k and t before i and e became ch", R(/[kt](?=[ieUO])/g, "C")],
    ["hush", "s before a front vowel became sh", R(/s(?=[ieUO])/g, "S")],
    ["clip", "final vowels fell away", (w) => (syl(w) > 1 ? w.replace(new RegExp("([^" + VOW + "Nmbdgw])" + V + "$"), "$1") : w)],
    ["round", "a rounded to o", R(/a(?![iu])/g, "o")],
    ["lift", "e and o rose to i and u", R(/[eo](?![iuea])/g, mapv("eo", "iu"))],
    ["lower", "i and u sank to e and o", R(/[iu]/g, mapv("iu", "eo"))],
    ["break", "i and u in first syllables broke into ei and ou", R(new RegExp("^([^" + VOW + "]*)([iu])(?!" + V + ")"), (m, a, b) => a + (b === "i" ? "ei" : "ou"))],
    ["umlaut", "a and o leaned forward before a following i", R(new RegExp("([aou])([^" + VOW + "]{1,2})(?=i)", "g"), (m, a, b) => mapv("aou", "eOU")(a) + b)],
    ["sigh", "s at the front of words weakened to h", R(new RegExp("^s(?=" + V + ")"), "h")],
    ["hdrop", "h was lost everywhere", R(/h/g, "")],
    ["rhotic", "s and z between vowels turned to r", R(new RegExp("(" + V + ")[sz](?=" + V + ")", "g"), "$1r")],
    ["lvowel", "l before a consonant dissolved into u", R(new RegExp("([aeo])l(?=[^" + VOW + "])", "g"), "$1u")],
    ["rtol", "r merged into l", R(/r/g, "l")],
    ["wtov", "w stiffened to v", R(/w/g, "v")],
    ["flat", "ng flattened to n", R(/Ng|N/g, "n")],
    ["sk", "sk and st at the front of words became sh", R(/^s[kt]/, "S")],
    ["nasal", "final n was swallowed", (w) => (syl(w) > 1 ? w.replace(new RegExp("(" + V + ")n$"), "$1") : w)],
    ["mono", "ai and au shrank to e and o", (w) => w.replace(/ai/g, "e").replace(/au/g, "o")],
    ["affric", "t and d before u and o became ts and z", R(/[td](?=[uo])/g, mapv("td", "cz"))],
    ["devoice", "final b, d, g, z lost their voice", R(/[bdgzv]$/, mapv("bdgzv", "ptksf"))]
  ];

  const UGLY = ("fuck shit cunt nig fag kike spic chink gook coon rape rapi piss cum dick cock anus anal arse poop porn nazi hitler kkk slut whore twat wank jizz penis vagin boob butt turd crap bitch paki negr negro homo dyke tard klan jew allah jesus krist christ islam buddh semen puta merd scheis fick hure fotz kurv pizd blya culo cazz dildo fart puke shat phuk fuk cox kok suck sukk tits kunt kunn nazz gypsy muslim satan yahw jehov moham muham krishn shiva hamas isis taliban viagra bastard moron idiot kaff kafir pedo paedo incest lynch dago wop slave holocaust pusi pussi shyt nutsa bollo bimbo horni orgi molest").split(" ");
  const UGLY_EXACT = new Set("ass tit titi poo pee pipi kaka caca doodoo sex jap spaz gay les hoe ho kot kak abo wog sod git nob knob bum rod dong wang pube moist lust anu ani hero zero loser liar thug hobo tofu soda sofa sushi sumo taxi menu guru solo polo bingo pizza pasta latte mocha kiwi lemon melon salad banana panda koala tuna camera karate pyjama robot radio video disco bikini judo yoga nana them then than none many they were have hate shame lame gore hell kill die dead lol lmao wtf omg bra mein pis popo sega lul kut pik nono dodo mama papa dada".split(" "));
  // real peoples, places and faiths, plus famous invented ones
  const REAL = new Set(("roma rome paris london berlin iran iraq mali peru cuba oman india china japan korea nepal laos chad togo benin niger kenya sudan congo ghana libya egypt syria israel turkey russia poland serbia croatia ukraine france spain italy malta cyprus greece hellas athens sparta troy persia media parthia babylon sumer akkad ur uruk elam assur kish mari ebla tyre sidon goa delhi agra lima quito cusco inca maya aztec toltec olmec navajo hopi lakota sioux cree apache cherokee inuit sami saami maori hawai hawaii samoa tonga fiji tahiti bali java timor sumatra borneo manila seoul tokyo osaka kyoto nara nagoya kobe hanoi hue saigon dhaka lahore karachi kabul herat balkh samarkand bukhara tashkent astana baku tbilisi yerevan ankara izmir konya adana aleppo homs amman petra gaza jaffa haifa mecca medina riyad aden sanaa dubai doha cairo giza luxor tunis tripoli rabat fez oran dakar accra lagos kano abuja luanda harare lusaka nairobi mombasa kigali kampala oslo bergen malmo turku riga vilna minsk kiev kyiv lviv praha wien bern basel geneva milan turin genoa pisa siena napoli bari lisbon porto madrid sevilla toledo leon lugo vigo oviedo cadiz malaga brest nantes lyon lille metz nice cannes tours york bath kent essex wales cymru eire dublin cork derry moscow perm omsk tomsk kazan ufa saudi arab arabi arabia kurd kurdi tatar mongol manchu uygur uighur tibet han hui yao miao zulu xhosa hausa igbo ibo yoruba fulani tutsi hutu masai maasai berber tuareg bantu somali oromo amhara tamil telugu bengali punjabi hindi hindu sikh jain parsi zion sinai judah judea samaria canaan aram slav slavi serb croat czech slovak sloven magyar hun huni goth vandal frank saxon angle jute viking dane finn finni sweden suomi latvia lett balt celt gaul breton basque catalan roman romani latin latini tuscan sabine etrusc greek turk turki uzbek kazakh kirghiz tajik pashto baloch sindhi nepali burma thai siam khmer viet malay tagalog moro ainu ryukyu papua texas ohio iowa utah idaho maine kansas alaska canada mexico panama haiti brazil chile bolivia uruguay narnia mordor gondor rohan shire hobbit elvis zelda hyrule westeros essos dothraki kamala obama putin stalin lenin mao trump biden modi merkel mandela gandhi tesla toyota nokia ikea sony adidas maria anna elena sara lara nina tina lisa mira karen kevin alan omar ali hassan sinan tamara marina diana natali leona ronaldo messi mikasa naruto pikachu vegan burka sari sake taliba salem salami tokelau tuvalu nauru palau kiribati niue somalia eritrea malawi namibia zambia angola gabon rwanda burundi uganda tanzania algeria morocco tunisia lebanon jordan kuwait qatar yemen bahrain pakistan bangladesh bhutan myanmar vietnam cambodia mongolia taiwan albania bosnia kosovo macedonia bulgaria romania moldova hungary austria slovenia estonia lithuania finland norway denmark iceland ireland scotland england belgium andorra monaco").split(" "));
  const REAL_LONG = [...REAL].filter((w) => w.length >= 6);
  const bare = (s) => s.toLowerCase().normalize("NFD").replace(/[^a-z]/g, "");
  function clean(s) { // is this invented word safe to print?
    const w = bare(s);
    if (UGLY_EXACT.has(w) || REAL.has(w)) return false;
    for (let i = 0; i < UGLY.length; i++) if (w.indexOf(UGLY[i]) >= 0) return false;
    for (let i = 0; i < REAL_LONG.length; i++) if (w.indexOf(REAL_LONG[i]) >= 0) return false;
    return !/(.)\1\1/.test(w);
  }

  // Tongue-twisters and stutters: legal, but nobody would keep such a name.
  function clumsy(s) {
    const w = bare(s).replace(/kh/g, "x").replace(/sh/g, "q").replace(/th/g, "0").replace(/ch/g, "1").replace(/ng/g, "2").replace(/dd/g, "3").replace(/ll/g, "l").replace(/ts|tz/g, "4").replace(/gh/g, "5");
    if (/[^aeiouy]{4}/.test(w) || /([^aeiouy][aeiouy]+)\1/.test(w) || /[xq01345]{2}/.test(w)) return true;
    const seen = {}; let breathy = 0;
    for (const c of w) {
      if ("aeiouy".indexOf(c) < 0 && (seen[c] = (seen[c] || 0) + 1) > 2) return true;
      if ("xq015".indexOf(c) >= 0 && ++breathy > 2) return true;
    }
    return false;
  }

  // Make a phoneme string sayable: no hiatus pile-ups, no impossible consonant runs.
  const LIQ = "rlwjv";
  function tidy(w) {
    w = w.replace(/n(?=[pbmf])/g, "m").replace(/m(?=[tdkgsSzcC])/g, "n").replace(/N(?=[td])/g, "n");
    let o = "", run = 0, vr = 0;
    for (let i = 0; i < w.length; i++) {
      const c = w[i], p = o[o.length - 1];
      if (isV(c)) {
        if (p === c) continue;
        if (++vr > 2) continue;
        run = 0; o += c;
      } else {
        vr = 0;
        if (p === c) continue;
        const next = w[i + 1];
        if (run >= 2) continue;
        if (run === 1 && next && !isV(next) && LIQ.indexOf(next) < 0 && !(o.length === 1)) continue;
        // sibilant pile-ups and awkward pairs
        if (run === 1 && "sSzZTDcCxGQ".indexOf(p) >= 0 && "sSzZTDcCxGhQ".indexOf(c) >= 0) continue;
        if (run === 1 && c === "h") continue;
        if (run === 1 && p === "h") { o = o.slice(0, -1) + c; continue; }
        if (run === 1 && !next && !(("rln".indexOf(p) >= 0 && "tdkgsnmfSTxz".indexOf(c) >= 0) || (p === "s" && "tk".indexOf(c) >= 0) || (p + c === "Ng"))) continue;
        run++; o += c;
      }
    }
    // word-initial clusters must rise toward the vowel
    o = o.replace(/^([rlmnjwhN])([^aeiouOUE])/, (m, a, b) => (("mb nd Ng mt hr").indexOf(a + b) >= 0 && (a + b).length === 2 ? m : b));
    return o;
  }

  const MEANINGS = {
    settle: ["town", "hold", "house", "gate", "market", "hill", "well", "hearth"],
    river: ["river", "water", "ford", "bend", "bank", "town"], coast: ["harbour", "shore", "bay", "sand", "town", "hold"],
    mountain: ["mountain", "peak", "stone", "pass", "hold", "tooth"], forest: ["wood", "clearing", "tree", "grove", "town"],
    desert: ["sand", "well", "dune", "waste", "salt"], plain: ["field", "grass", "town", "meadow", "road"],
    ocean: ["sea", "deep", "salt", "tide"], range: ["mountain", "spine", "tooth", "wall"],
    continent: ["land", "earth", "home"], island: ["island", "rock", "nest"]
  };
  const MODS = ("white black red grey blue old new high low long cold warm bright dark quiet broken deep dry sweet bitter small great lost first last hidden " +
    "wolf bear fox horse crow hawk eel ox deer owl bee snake goat salmon oak reed thorn apple moss flax ash honey iron copper salt smoke fire star moon sun rain snow wind frost thunder bone bread " +
    "king mother widow smith thief guest seven three nine drum lamp mirror sleep song winter morning evening").split(" ");

  function subset(r, list, keep) {
    const u = [...new Set(list)], kept = u.filter(() => r.chance(keep));
    const ok = kept.length >= Math.min(4, u.length) ? kept : u;
    return list.filter((x) => ok.indexOf(x) >= 0);
  }

  function createLanguage(seed, parent) {
    seed = "lang:" + seed;
    const r = rng(seed), split = (s) => (s ? s.split(" ") : []);
    const P = parent && parent._ ? parent._ : null;
    const T = P ? P.type : r.pick(TYPES);
    const L = { type: T, seed };
    let changes = [];
    if (P) {
      Object.assign(L, { order: r.chance(0.12) ? !P.order : P.order, link: P.link, ortho: P.ortho, joint: P.joint, stress: r.chance(0.2) ? r.pick(STRESS) : P.stress, depth: P.depth + 1 });
    } else {
      L.on = subset(r, split(T.on), 0.8).map(toPh);
      L.cl = subset(r, split(T.cl), 0.75);
      L.co = subset(r, split(T.co), 0.7);
      let vs = [...new Set(split(T.v))];
      if (!T.harmony && vs.length > 4 && r.chance(0.55)) vs.splice(r.int(1, vs.length - 1), 1);
      L.v = vs.concat(vs[0], r.pick(vs));
      L.di = subset(r, split(T.di), 0.6);
      L.pCl = L.cl.length ? r.range(0.12, 0.4) : 0;
      L.pDi = L.di.length ? r.range(0.06, 0.22) : 0;
      L.shut = L.co.length ? Math.min(0.9, T.shut * r.range(0.75, 1.25)) : 0;
      L.end = split(T.end).map(toEnd).filter(() => r.chance(0.8));
      if (L.end.length < 3) L.end = split(T.end).map(toEnd);
      L.folk = toEnd(r.pick(split(T.folk)));
      L.order = r.chance(0.6); // true: modifier first
      L.link = r.pick(vs);
      L.joint = r.chance(0.78) ? "" : r.chance(0.6) ? " " : "-";
      L.ortho = T.id === "glen" ? "glen" : T.id === "lake" ? "lake" : T.id === "velvet" ? "velvet" : "plain";
      L.stress = r.pick(STRESS);
      L.depth = 0;
    }
    const memo = new Map();

    function syllable(q, first, last) {
      let on = q.chance(L.pCl) && first ? q.pick(L.cl) : q.pick(L.on);
      if (first && q.chance(0.1)) on = "";
      const v = q.chance(L.pDi) ? q.pick(L.di) : q.pick(L.v);
      let co = q.chance(L.shut * (last ? 1 : 0.55)) ? q.pick(L.co) : "";
      if (!last && co.length > 1) co = co[0];
      return on + v + co;
    }
    const FRONT = { a: "e", o: "O", u: "U" }, BACK = { e: "a", O: "o", U: "u", i: "a" };
    function harmonise(w) {
      if (!T.harmony) return w;
      const m = w.match(/[aeiouOU]/);
      if (!m) return w;
      const front = "eiOU".indexOf(m[0]) >= 0;
      let seen = false;
      return w.replace(/[aeiouOU]/g, (c) => { if (!seen) { seen = true; return c; } return front ? FRONT[c] || c : BACK[c] || c; });
    }
    // proto(key, n): a fresh root of n syllables, inherited through every ancestor's sound changes
    function proto(key, n) {
      if (P) return evolve(P.proto(key, n));
      const q = rng(L.seed + ":" + key);
      let w = "";
      for (let i = 0; i < n; i++) w += syllable(q, i === 0, i === n - 1);
      w = tidy(harmonise(w));
      if (w.length < 2) w += L.on[0] + L.v[0];
      return w;
    }
    function evolve(w) {
      const before = w;
      for (const c of changes) w = c[2](w);
      w = tidy(w);
      return w.length < 2 || !syl(w) ? before : w;
    }
    function rootOf(m) {
      let k = memo.get(m);
      if (k) return k;
      if (P && hash(seed + ":borrow:" + m) % 100 >= 9) k = evolve(P.root(m)); // nine in a hundred words are replaced outright
      if (!k || !clean(spell(k))) for (let t = 0; t < 30; t++) {
        const q = rng(seed + ":n:" + m + t);
        k = proto("w:" + (P ? seed : "") + m + ":" + t, q.chance(T.two) ? 2 : 1);
        if (k.length >= 2 && clean(spell(k)) && spell(k).length > 1) break;
      }
      memo.set(m, k);
      return k;
    }
    function spell(w) {
      const o = ORTHO[L.ortho];
      let s = "";
      for (let i = 0; i < w.length; i++) {
        const c = w[i];
        if (L.ortho === "glen" && c === "k" && (i === w.length - 1 || "ieOU".indexOf(w[i + 1]) >= 0)) { s += "k"; continue; }
        s += o[c] || c;
      }
      return s.replace(/iy/g, "iy").replace(/([aeou])i(?=[aeou])/g, "$1y").replace(/ngg/g, "ng").replace(/(sh|th|kh|ch|gh|dh)h/g, "$1").replace(/tcht/g, "tch").replace(/ii/g, "i").replace(/yi$/, "y").replace(/uy(?=[^aeiou])/g, "ui");
    }
    function join(a, b) {
      if (isV(a[a.length - 1]) && isV(b[0])) a = a.slice(0, -1);
      else if (!isV(a[a.length - 1]) && b.length > 1 && !isV(b[0]) && !isV(b[1])) a += L.link;
      return tidy(a + b);
    }
    const shorten = (w) => { // wear a root down to its first syllable
      const m = w.match(new RegExp("^[^" + VOW + "]*" + V + "+[^" + VOW + "]?"));
      return m ? m[0] : w;
    };
    const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
    const title = (s) => cap(s).replace(/([ -])([^ -])/g, (m, a, b) => a + b.toUpperCase());
    const fits = (s, lo, hi) => { const n = s.replace(/[ -]/g, "").length; return n >= lo && n <= hi && clean(s) && !clumsy(s) && !/^.[ -]|[ -].$/.test(s); };

    function place(key, hint) {
      const id = "place:" + (hint || "") + ":" + key;
      let got = memo.get(id);
      if (got) return got;
      for (let t = 0; t < 30; t++) {
        const q = rng(seed + ":" + id + ":" + t), roll = q();
        let name, gloss;
        if (roll < 0.74) {
          const head = q.pick((hint && MEANINGS[hint]) || MEANINGS.settle);
          let mod = q.pick(MODS); if (mod === head) mod = "old";
          let a = rootOf(L.order ? mod : head), b = rootOf(L.order ? head : mod);
          if (syl(a) + syl(b) > 4 || a.length + b.length > 9) { if (a.length >= b.length) a = shorten(a); else b = shorten(b); }
          name = L.joint && q.chance(0.8) ? spell(a) + L.joint + cap(spell(b)) : spell(join(a, b));
          gloss = mod + " " + head;
          if (syl(a) + syl(b) < 2) continue;
        } else if (roll < 0.88) { // named after somebody
          const head = q.pick(MEANINGS.settle), who = proto("p:" + key + t, 1);
          let h = rootOf(head); if (syl(h) > 2) h = shorten(h);
          name = spell(join(who, h));
          gloss = "someone's " + head;
        } else { // a name older than the dictionary
          name = spell(proto("old:" + key + t, q.int(2, 3)));
          gloss = "";
        }
        if (fits(name, 4, 12)) { got = { name: title(name), gloss }; break; }
      }
      if (!got) got = { name: cap(spell(proto("oldest:" + key, 2)).slice(0, 12)), gloss: "" };
      memo.set(id, got);
      return got;
    }
    function person(key) {
      const id = "person:" + key;
      let got = memo.get(id);
      if (got) return got;
      for (let t = 0; t < 30; t++) {
        const q = rng(seed + ":" + id + t);
        const w = baseName(id + t, q);
        got = cap(spell(w));
        if (syl(w) >= 2 && syl(w) <= 4 && fits(got, 3, 10)) break;
      }
      memo.set(id, got);
      return got;
    }
    function baseName(k, q) { // stem plus a traditional ending, passed down the family tree
      if (P) return evolve(P.baseName(k, q));
      const stem = proto(k, q.chance(T.shut ? 0.35 : 0.6) ? 2 : 1);
      return harmonise(join(stem, q.pick(L.end)));
    }
    function folkName(k, q) {
      if (P) return evolve(P.folkName(k, q));
      return harmonise(join(proto(k, q.chance(T.shut ? 0.45 : 0.7) ? 2 : 1), L.folk));
    }
    function people(key) {
      const id = "people:" + key;
      let got = memo.get(id);
      if (got) return got;
      for (let t = 0; t < 40; t++) {
        const w = folkName(id + seed + t, rng(seed + ":" + id + t));
        got = cap(spell(w));
        if (syl(w) >= 2 && fits(got, 4, 10) && !/s$/.test(got)) break;
      }
      memo.set(id, got);
      return got;
    }

    L.proto = proto; L.root = rootOf; L.baseName = baseName; L.folkName = folkName;
    if (P) { // choose changes that really alter this family's words
      const probes = ["river", "white", "mother", "fire", "stone", "sea", "bread", "king", "old", "house", "star", "wolf", "salt", "home", "wood", "moon"].map((m) => P.root(m));
      const pool = CHANGES.map((c) => ({ c, k: r(), hit: probes.filter((w) => c[2](w) !== w).length })).filter((o) => o.hit >= 2).sort((a, b) => b.k * Math.min(b.hit, 7) - a.k * Math.min(a.hit, 7));
      const want = r.int(3, 5), used = new Set();
      const CLASH = { soften: "stops", breathe: "stops", melt: "stops", harden: "stops", lift: "height", lower: "height", break: "height" };
      for (const o of pool) {
        const g = CLASH[o.c[0]] || o.c[0];
        if (used.has(g)) continue;
        used.add(g); changes.push(o.c);
        if (changes.length >= want) break;
      }
      changes.sort((a, b) => CHANGES.indexOf(a) - CHANGES.indexOf(b));
    }
    L.changes = changes;

    let name = "";
    for (let t = 0; t < 30; t++) {
      const q = rng(seed + ":self" + t);
      const w = P ? evolve(tidy(P.selfStem(t + ":" + seed, q))) : tidy(selfStem(t + ":" + seed, q));
      name = cap(spell(w));
      if (syl(w) >= 2 && syl(w) <= 4 && fits(name, 4, 10)) break;
    }
    function selfStem(k, q) { return P ? evolve(P.selfStem(k, q)) : harmonise(join(proto("self" + k, q.chance(0.25) ? 2 : 1), q.pick(L.end))); }
    L.selfStem = selfStem;

    let phonology;
    if (P) phonology = "Descended from " + parent.name + ": " + changes.slice(0, 3).map((c) => c[1]).join("; ") + ".";
    else phonology = cap(T.note) + ". " + (L.shut === 0 ? "No syllable ends in a consonant. " : "") + cap(numWord(new Set(L.v).size)) + " vowels, " + new Set(L.on).size + " consonants at the front of words; " + L.stress + ".";

    return {
      name, phonology, parentName: P ? parent.name : null, depth: L.depth,
      word: (m) => { m = String(m).toLowerCase(); return spell(rootOf(m)); },
      placeName: (key, hint) => place(key, hint).name,
      placeMeaning: (key, hint) => place(key, hint).gloss, // "white river", or "" when nobody remembers
      personName: (key) => person(key),
      peopleName: (key) => people(key),
      _: L
    };
  }
  const STRESS = ["stress falls on the first syllable", "stress falls on the last syllable", "stress falls on the last syllable but one", "every syllable gets equal weight"];

  const ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
  const TENS = ", , twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
  function numWord(n) {
    if (n < 20) return ONES[n];
    if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? "-" + ONES[n % 10] : "");
    return ONES[Math.floor(n / 100)] + " hundred";
  }

  /* ------------------------------------------------------------------ *
   *  2. SIGILS: a shaped field, sometimes parted, one bold charge.
   * ------------------------------------------------------------------ */
  const f1 = (n) => (Math.round(n * 10) / 10).toString();
  const polar = (rad, deg, cx, cy) => { const a = ((deg - 90) * Math.PI) / 180; return f1((cx || 0) + Math.cos(a) * rad) + " " + f1((cy || 0) + Math.sin(a) * rad); };
  function toHsl(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || "") || /^#?([0-9a-f]{6})$/i.exec(String(hex || "").replace(/^#?(.)(.)(.)$/, "$1$1$2$2$3$3")) || [0, "a8763e"];
    const n = parseInt(m[1], 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
    const hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo, l = (hi + lo) / 2;
    const h = !d ? 0 : hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l];
  }
  function fromHsl(h, s, l) {
    h = ((h % 360) + 360) % 360; const k = s * Math.min(l, 1 - l);
    const f = (n) => { const q = (n + h / 30) % 12; return Math.round(255 * (l - k * Math.max(-1, Math.min(q - 3, 9 - q, 1)))).toString(16).padStart(2, "0"); };
    return "#" + f(0) + f(8) + f(4);
  }
  const star = (n, R1, R2, off) => { let d = ""; for (let i = 0; i < n * 2; i++) d += (i ? "L" : "M") + polar(i % 2 ? R2 : R1, (i * 180) / n + (off || 0)); return d + "Z"; };
  const spin = (n, inner, off) => { let s = ""; for (let i = 0; i < n; i++) s += '<g transform="rotate(' + f1((i * 360) / n + (off || 0)) + ')">' + inner + "</g>"; return s; };
  const FIELDS = [
    "M32 2.5A29.5 29.5 0 1 1 31.99 2.5Z",
    "M6 5H58V31C58 46 46 56 32 61.5C18 56 6 46 6 31Z",
    "M32 2L58 17V47L32 62L6 47V17Z",
    "M32 1.5L62.5 32L32 62.5L1.5 32Z",
    "M7 60V28A25 25 0 0 1 57 28V60Z",
    "M32 3C40 3 44 9 44 14C44 17 45 20 50 20C55 20 61 24 61 32C61 40 55 44 50 44C45 44 44 47 44 50C44 55 40 61 32 61C24 61 20 55 20 50C20 47 19 44 14 44C9 44 3 40 3 32C3 24 9 20 14 20C19 20 20 17 20 14C20 9 24 3 32 3Z",
    "M20 4H44L60 20V44L44 60H20L4 44V20Z",
    "M5 6C14 9 23 8 32 3C41 8 50 9 59 6V34C59 47 46 57 32 62C18 57 5 47 5 34Z",
    "M32 2.5C52 16 60 27 60 38C60 52 47 61.5 32 61.5C17 61.5 4 52 4 38C4 27 12 16 32 2.5Z"
  ];
  // how much room each field gives a charge, and where its visual centre lies
  const ROOM = [[1, 32], [0.92, 29.5], [0.98, 32], [0.74, 32], [0.92, 33], [0.84, 32], [1, 32], [0.9, 31.5], [0.86, 37]];
  const PARTS = { // a second tone behind the charge
    pale: "M32 0H64V64H32Z", fess: "M0 32H64V64H0Z", bend: "M0 0L64 64H0Z", quarter: "M32 0H64V32H32ZM0 32H32V64H0Z",
    chevron: "M0 64V56L32 26L64 56V64Z", pile: "M8 0H56L32 58Z", band: "M0 22H64V42H0Z", pillar: "M22 0H42V64H22Z",
    saltire: "M0 0H11L32 21L53 0H64V11L43 32L64 53V64H53L32 43L11 64H0V53L21 32L0 11Z"
  };
  // charges are drawn about 0,0 within a radius of 19. c charge tone, k field tone (for cuts), a accent
  const CHARGES = {
    sun: (q, c, k, a) => { const n = q.int(4, 8) * 2; return '<path d="' + star(n, 19, q.range(9, 12)) + '" fill="' + c + '"/><circle r="' + f1(q.range(4, 6.5)) + '" fill="' + (q.chance(0.5) ? k : a) + '"/>'; },
    petals: (q, c, k, a) => { const n = q.int(3, 8), w = f1(Math.min(9, 25 / n + 2.2)); return spin(n, '<path d="M0 -3C' + w + " -8 " + w + " -15 0 -19.5C-" + w + " -15 -" + w + ' -8 0 -3Z" fill="' + c + '"/>') + '<circle r="3.4" fill="' + a + '"/>'; },
    moons: (q, c, k, a) => { const n = q.pick([1, 1, 2]); if (n === 1) return '<path d="M8 -15.5A17 17 0 1 0 8 15.5A16.5 16.5 0 0 1 8 -15.5Z" fill="' + c + '" transform="rotate(' + q.pick([0, 90, -45, 180]) + ')"/><path d="' + star(q.pick([4, 5, 6, 8]), 6, 2.4) + '" fill="' + a + '" transform="translate(6 0)"/>'; return spin(n, '<path d="M-10.5 -12A10.5 10.5 0 1 0 10.5 -12A11.5 11.5 0 0 1 -10.5 -12Z" fill="' + c + '"/>') + '<circle r="3" fill="' + a + '"/>'; },
    tree: (q, c, k, a) => { let s = '<path d="M-2 19V-14H2V19Z" fill="' + c + '"/>'; const n = q.int(3, 4); for (let i = 0; i < n; i++) { const y = 10 - i * 7.5, w = 16 - i * 3; s += '<path d="M-' + w + " " + (y - 7) + "Q-" + (w - 1) + " " + y + " 0 " + (y + 2) + "Q" + (w - 1) + " " + y + " " + w + " " + (y - 7) + '" fill="none" stroke="' + c + '" stroke-width="3.2" stroke-linecap="round"/>'; } return s + '<circle cy="-17" r="3" fill="' + a + '"/>'; },
    peaks: (q, c, k, a) => '<path d="M-20 15L-8 -8L-2 2L6 -15L20 15Z" fill="' + c + '"/><path d="M6 -15L11 -4.4L7.5 -1.5L4.5 -5L1 -2.8L0.7 -4Z" fill="' + k + '"/>' + (q.chance(0.6) ? '<circle cx="-9" cy="-14" r="3.4" fill="' + a + '"/>' : ""),
    waves: (q, c, k, a) => { let s = ""; const n = q.int(3, 4); for (let i = 0; i < n; i++) { const y = (i - (n - 1) / 2) * 9; s += '<path d="M-20 ' + f1(y) + "q5 -7 10 0t10 0t10 0t10 0" + '" fill="none" stroke="' + (i === 0 && n === 4 ? a : c) + '" stroke-width="3.8" stroke-linecap="round"/>'; } return s; },
    eye: (q, c, k, a) => '<path d="M-20 0Q0 -21 20 0Q0 21 -20 0Z" fill="' + c + '"/><circle r="7.4" fill="' + k + '"/><circle r="' + f1(q.range(2.6, 4)) + '" fill="' + a + '"/>' + (q.chance(0.5) ? '<path d="M-9 -15L-6 -11M0 -18V-13M9 -15L6 -11" stroke="' + c + '" stroke-width="2.6" stroke-linecap="round"/>' : ""),
    tower: (q, c, k, a) => '<path d="M-12 18V-8H-14V-17H-8.5V-13H-3V-17H3V-13H8.5V-17H14V-8H12V18Z" fill="' + c + '"/><path d="M-4 18V8A4 4 0 0 1 4 8V18Z" fill="' + k + '"/>' + (q.chance(0.5) ? '<circle cy="-3.5" r="2.4" fill="' + a + '"/>' : ""),
    wheel: (q, c, k, a) => { const n = q.pick([4, 5, 6, 8]); return '<circle r="16.6" fill="none" stroke="' + c + '" stroke-width="4"/>' + spin(n, '<path d="M-1.5 0H1.5V-15H-1.5Z" fill="' + c + '"/>') + '<circle r="4.6" fill="' + a + '"/>'; },
    knot: (q, c, k, a) => { const line = (shape) => shape.replace("/>", ' fill="none" stroke="' + k + '" stroke-width="7"/>') + shape.replace("/>", ' fill="none" stroke="' + c + '" stroke-width="3.6"/>'); return q.chance(0.5) ? '<g transform="rotate(45)">' + line('<rect x="-18" y="-7.5" width="36" height="15" rx="6"/>') + line('<rect x="-7.5" y="-18" width="15" height="36" rx="6"/>') + '</g><circle r="3" fill="' + a + '"/>' : spin(3, line('<circle cy="-8.6" r="9"/>')) + '<circle r="2.8" fill="' + a + '"/>'; },
    antlers: (q, c, k, a) => { const h = '<path d="M0 17C1 8 3 5 8 1C14 -4 15 -10 14 -18M10.5 -1C15 -2 18 -5 19.5 -10M5.5 3.5C6 -3 5 -8 3.5 -13" fill="none" stroke="' + c + '" stroke-width="3.3" stroke-linecap="round"/>'; return h + '<g transform="scale(-1 1)">' + h + '</g><path d="M0 9L4.5 15L0 21L-4.5 15Z" fill="' + a + '"/>'; },
    serpent: (q, c, k, a) => '<path d="M-6 18C10 18 14 11 7 6C1 2 -13 3 -12 -5C-11 -13 5 -9 8 -15" fill="none" stroke="' + c + '" stroke-width="5.4" stroke-linecap="round"/><path d="M4 -19L15 -18L12 -9Z" fill="' + c + '"/><circle cx="10" cy="-15.4" r="1.4" fill="' + k + '"/><circle cx="-13" cy="12" r="2.6" fill="' + a + '"/><circle cx="12" cy="-1" r="2.6" fill="' + a + '"/>',
    fish: (q, c, k, a) => { const f = '<path d="M-13 0Q-2 -9.5 10 -1.2L18 -6.5V6.5L10 1.2Q-2 9.5 -13 0Z" fill="' + c + '"/><circle cx="-6.5" cy="-1" r="1.5" fill="' + k + '"/>'; return q.chance(0.5) ? '<g transform="translate(0 -8.5)">' + f + '</g><g transform="translate(0 8.5) rotate(180)">' + f + "</g>" : spin(3, '<g transform="translate(1.5 -11) scale(.86)">' + f + "</g>") + '<circle r="2.4" fill="' + a + '"/>'; },
    bird: (q, c, k, a) => '<path d="M0 -17L3.4 -12.5C9 -15 15 -14 20 -18C20 -6 13 1 6 3L9.5 17L0 12L-9.5 17L-6 3C-13 1 -20 -6 -20 -18C-15 -14 -9 -15 -3.4 -12.5Z" fill="' + c + '"/><path d="M0 -6L3.4 -1L0 4L-3.4 -1Z" fill="' + a + '"/>',
    keys: (q, c, k, a) => { const f = '<circle cy="-12" r="5" fill="none" stroke="' + c + '" stroke-width="3.4"/><path d="M-1.7 -7H1.7V19H-1.7ZM1.7 10H7.5V13H1.7ZM1.7 15.5H6V18.5H1.7Z" fill="' + c + '"/>'; return q.chance(0.5) ? '<g transform="scale(1.12)">' + f + "</g>" + '<circle cy="-13.4" r="2" fill="' + a + '"/>' : '<g transform="rotate(38)">' + f + '</g><g transform="scale(-1 1) rotate(38)">' + f + "</g>"; },
    rings: (q, c, k, a) => { let s = ""; const gap = q.int(40, 110), n = 3; for (let i = 0; i < n; i++) { const R0 = 18 - i * 5.8, off = i * q.pick([90, 120, 180]); s += '<path d="M' + polar(R0, gap / 2 + off) + "A" + f1(R0) + " " + f1(R0) + " 0 1 1 " + polar(R0, 360 - gap / 2 + off) + '" fill="none" stroke="' + c + '" stroke-width="3.4" stroke-linecap="round"/>'; } return s + '<circle r="2.6" fill="' + a + '"/>'; },
    flame: (q, c, k, a) => '<path d="M1 -20C3 -11 14 -6 13.5 6C13 14 7 19 0 19C-7 19 -13.5 14 -13.5 6C-13.5 0 -10 -3 -8 -8C-6 -5 -5 -4 -4 -3C-3 -9 -2 -14 1 -20Z" fill="' + c + '"/><path d="M0.5 -2C2 3 7 5 6.6 10.5C6.4 14 3.5 16 0 16C-3.5 16 -6.4 14 -6.4 10.5C-6.4 6 -1 4 0.5 -2Z" fill="' + (q.chance(0.5) ? k : a) + '"/>',
    chevrons: (q, c, k, a) => { let s = ""; const n = 3, up = q.chance(0.5) ? 1 : -1; for (let i = 0; i < n; i++) s += '<path d="M-17 ' + f1(up * (9 - i * 9.5 + 4)) + "L0 " + f1(up * (-3 - i * 9.5 + 4)) + "L17 " + f1(up * (9 - i * 9.5 + 4)) + '" fill="none" stroke="' + (i === 1 ? a : c) + '" stroke-width="4.6" stroke-linejoin="miter"/>'; return s; },
    maze: (q, c, k, a) => '<path d="M0 0H5V5H-6V-6H11V11H-12V-12H17V17H-18V-18H6" fill="none" stroke="' + c + '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" transform="scale(' + (q.chance(0.5) ? "-.93" : ".93") + ' .93) rotate(' + q.pick([0, 90, 180, 270]) + ')"/>',
    grain: (q, c, k, a) => { let s = '<path d="M0 20V-10" stroke="' + c + '" stroke-width="2.6"/>'; for (let i = 0; i < 4; i++) { const y = 8 - i * 7; s += '<path d="M1 ' + y + "C2 " + (y - 7) + " 7 " + (y - 9) + " 11 " + (y - 10) + "C11 " + (y - 3) + " 7 " + y + " 1 " + y + 'Z" fill="' + (i % 2 ? a : c) + '"/>'; s += '<path d="M-1 ' + y + "C-2 " + (y - 7) + " -7 " + (y - 9) + " -11 " + (y - 10) + "C-11 " + (y - 3) + " -7 " + y + " -1 " + y + 'Z" fill="' + (i % 2 ? a : c) + '"/>'; } return '<g transform="translate(0 1)">' + s + '<ellipse cy="-17" rx="2.6" ry="4.6" fill="' + c + '"/></g>'; },
    hourglass: (q, c, k, a) => '<path d="M-14 -18H14L2.6 0L14 18H-14L-2.6 0Z" fill="' + c + '"/><path d="M-7.6 -13.8H7.6L0 -3Z" fill="' + k + '"/><circle cx="-15" r="2.8" fill="' + a + '"/><circle cx="15" r="2.8" fill="' + a + '"/>',
    compass: (q, c, k, a) => '<path d="' + star(4, 20, 4.6) + '" fill="' + c + '"/><path d="' + star(4, 12, 4.2, 45) + '" fill="' + a + '"/><circle r="2.8" fill="' + k + '"/>',
    cells: (q, c, k, a) => { const hex = (x, y, col) => '<path transform="translate(' + f1(x) + " " + f1(y) + ')" d="M0 -6.6L5.7 -3.3V3.3L0 6.6L-5.7 3.3V-3.3Z" fill="' + col + '"/>'; let s = hex(0, 0, a); const skip = q.int(0, 6); for (let i = 0; i < 6; i++) if (i !== skip) { const g = ((i * 60) * Math.PI) / 180; s += hex(Math.cos(g) * 12.8, Math.sin(g) * 12.8, c); } return s; },
    comb: (q, c, k, a) => { let s = '<path d="M-18 -9Q0 -24 18 -9V-2H-18Z" fill="' + c + '"/>'; const n = q.int(4, 6); for (let i = 0; i < n; i++) s += '<path d="M' + f1(-16 + (i * 32) / (n - 1)) + ' -3V17" stroke="' + c + '" stroke-width="3.2" stroke-linecap="round"/>'; return s + '<circle cy="-9.4" r="2.7" fill="' + a + '"/>'; },
    ladder: (q, c, k, a) => { let s = '<path d="M-9 20V-19M9 20V-19" stroke="' + c + '" stroke-width="3.6" stroke-linecap="round"/>'; for (let i = 0; i < 4; i++) s += '<path d="M-9 ' + (13 - i * 8.6) + 'H9" stroke="' + (i === 3 ? a : c) + '" stroke-width="3.2"/>'; return s; }
  };
  const CHARGE_IDS = Object.keys(CHARGES);
  function sigil(seed, color) {
    const q = rng("sigil:" + seed), uid = "sg" + hash("sigil:" + seed + color).toString(36);
    let [h, s, l] = toHsl(color);
    s = Math.min(s, 0.82);
    const tint = (dl, ds, dh) => fromHsl(h + (dh || 0), Math.max(0, Math.min(1, s * (ds == null ? 1 : ds))), Math.max(0.04, Math.min(0.96, dl)));
    const cream = tint(0.91, 0.55, 8), deep = tint(0.16, 0.8, -8), mid = tint(Math.max(0.36, Math.min(0.56, l))), dusk = tint(Math.max(0.24, Math.min(0.4, l * 0.68)), 1, -6), pale = tint(0.72, 0.85, 6);
    const S = q.pick([
      { f: mid, p: dusk, c: cream, a: deep, e: cream }, { f: dusk, p: mid, c: cream, a: pale, e: pale },
      { f: deep, p: dusk, c: pale, a: cream, e: mid }, { f: cream, p: pale, c: dusk, a: mid, e: dusk }
    ]);
    const fi = q.int(0, FIELDS.length - 1), F = FIELDS[fi], room = ROOM[fi];
    const part = q.chance(0.5) ? q.pick(Object.keys(PARTS)) : null;
    const charge = CHARGES[q.pick(CHARGE_IDS)];
    let out = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true"><defs><clipPath id="' + uid + '"><path d="' + F + '"/></clipPath></defs>';
    out += '<path d="' + F + '" fill="' + S.f + '"/><g clip-path="url(#' + uid + ')">';
    if (part) out += '<path d="' + PARTS[part] + '" fill="' + S.p + '"/>';
    else if (q.chance(0.3)) out += '<g transform="translate(32 ' + room[1] + ')">' + spin(q.pick([8, 12]), '<path d="M0 0L' + "-5 -48L5 -48" + 'Z" fill="' + S.p + '"/>') + "</g>";
    out += '<path d="' + F + '" fill="none" stroke="' + S.e + '" stroke-width="' + (q.chance(0.5) ? 5 : 3.6) + '"/>';
    if (q.chance(0.3)) out += '<path d="' + F + '" fill="none" stroke="' + S.f + '" stroke-width="2" transform="translate(32 ' + room[1] + ') scale(.9) translate(-32 -' + room[1] + ')" opacity=".55"/>';
    out += "</g>";
    out += '<g transform="translate(32 ' + room[1] + ") scale(" + f1(room[0] * 10) / 10 + ')">' + charge(q, S.c, S.f, S.a) + "</g></svg>";
    return out;
  }

  /* ------------------------------------------------------------------ *
   *  3. THE CHRONICLE
   *  Templates: {a|b} alternatives (nestable), {#3-30} a number in words, {P} the people, {A} their adjective,
   *  {O} {B} the same for the other party, {C} the city, {L} the language, {who} {who2} their people, {foe} the
   *  other side's person, {he} {him} {his} for {who}, {w:x} their word for x, {beast} etc. shared pools.
   *  Conditions sit before "|": war+ (trait high), war- (low), >4000 <3000 (year), kin / root (has parent or not),
   *  big (weight 4+), k:iron (discovery key). A token whose data is missing rules the line out by itself.
   * ------------------------------------------------------------------ */
  const POOLS = {
    beast: "goat ox mule goose heron donkey ram sow crane magpie".split(" "),
    crop: "barley millet beans lentils onions turnips rye squash".split(" "),
    goods: ["salt", "needles", "dried fish", "blue glass", "rope", "lamp oil", "pickled plums", "tin", "beeswax", "good knives", "red cloth", "millstones"],
    odd: ["a ladder", "a cooking pot", "half a boat", "a door", "a very small bell", "somebody's left boot", "a cage with no bird in it", "a jar of teeth", "a drum with a patched skin"],
    kin: "aunt uncle grandmother brother-in-law nephew cousin stepmother godfather".split(" "),
    trade: "potter tanner baker ferryman weaver beekeeper roofer dyer cooper shepherd midwife".split(" "),
    trades: "potters tanners bakers ferrymen weavers beekeepers roofers dyers coopers shepherds midwives".split(" ")
  };

  const BANK = {
    birth: {
      t: ["{P} begin", "The first of {P}", "A name for {P}", "{P}, more or less", "Enter {P}", "Smoke from one hill", "The camp that stayed", "Kin, by declaration", "kin| {P} go their own way", "kin| A new name for old cousins", "Nobody's idea: {P}", "{who} draws a line"],
      l: [
        "{P} began as {#6-40} families who could not agree on where to spend the winter, and so stopped moving.",
        "Nobody decided to become {P}. One spring the {tents|shelters|windbreaks} were simply not taken down.",
        "The first thing {P} owned in common was a {well|goat|grain pit|quarrel}. The second was a name.",
        "A dry {year|decade} pushed several clans toward the same water. They counted heads, disliked the total, and gave it a name anyway: {P}.",
        "kin| They had been somebody else's {cousins|shepherds|taxpayers|younger sons} for generations. This year they began to call themselves {P}, and to correct people who forgot.",
        "{who} drew a line in the {mud|ash|sand} with a heel and said that everyone on this side of it was kin. {P} still argue over where the line was.",
        "Smoke rose from the same {hollow|hillside|bend in the track} every evening for a year. Passing herders worked out that {P} meant to stay.",
        "There is a word in {L}, “{w:home}”, for any place you would walk back to in the rain. {P} date themselves from the first use of it.",
        "Before this there were {hunters|grandmothers|fishers}, feuds and borrowed fire. After it there were {P}.",
        "What made a people of {P} was {burying their dead to face the same way|one way of knotting rope|a song with too many verses|a shared dread of owls|the habit of eating at noon}.",
        "Three {stubborn|widowed|barefoot} {sisters|brothers} stand at the beginning of {P}, by most accounts. The accounts differ on whether the three ever spoke to one another.",
        "Founding {P} took one afternoon. Agreeing on who had done it took {#40-90} years.",
        "kin| {P} left the old country with its songs, its seed corn and most of its grudges.",
        ">4500| Old {walls|towers|cellars} stood all around when {P} set up house. They took the better stones and asked few questions about the rest.",
        "<2500| There were few people in the world and most of them were cold. A few hundred who were slightly less so became {P}.",
        "{P} enter the record as a complaint. Somebody upstream had built a {fish trap|fence|dam} and would not take it down.",
        "A child was born, a {beast} died, and a field was planted, all inside one week. {P} count their days from it.",
        "At {C} the tents were traded for walls, and whoever was inside the walls that night became {P}.",
        "sea+| Boats were pulled up for repairs and never quite went back in. That is how {P} came by a shore, and later by a name.",
        "dev+| First they raised an altar, then they noticed they had no houses. {P} have kept roughly that order of business ever since.",
        "war+| The earliest count of {P} was made by someone planning to fight them. The count was low.",
        "mer+| Two trails crossed, and someone put down a blanket and sold {goods} on it. {P} grew up around the blanket.",
        "inv+| {who} found a way to {bank a fire overnight|keep grain from sprouting|carry water without spilling it}, and people came to see how it was done. Those who stayed became {P}.",
        "Ask how it started and you will be told about a {beast}. It lay down here and would not get up, and {P} are the descendants of the people who waited.",
        "kin >1500| It was a polite departure. The letter announcing {P} to their former rulers thanked them for everything and gave no address."
      ],
      x: [
        "Their first law concerned {goats|ladders|borrowed tools|shouting after dark}.", "They numbered about {#2-9} hundred, counting babies.", "Within a generation they had a boundary, a feud and a favourite soup.",
        "It did not look like much from the next ridge.", "The children assumed it had always been so.", "Their word for stranger, “{w:stranger}”, came to mean guest about a century later.",
        "war+| Every household kept a spear by the door and a second one for visitors.", "sea+| They slept badly anywhere out of earshot of water.", "dev+| They thanked something before every meal, though it took years to settle what.", "inv+| They took things apart from the start, and put most of them back.",
        "war-| They had no weapons worth the name, and hoped nobody would ask.", "mer+| They could already count higher than they needed to."
      ]
    },
    city: {
      t: ["{C} is founded", "The first roof at {C}", "{C}", "A wall around {C}", "Someone stays at {C}", "Streets for {C}", "{C}, population {#30-90}", "The well at {C}", "{C} appears on the map", "Foundations at {C}", "{A} settlers at {C}", "What {C} means", "A town of {P}", "The {trades} arrive first", "New ground", "A market with houses"],
      l: [
        "{C} started with a {well|kiln|brewhouse|sheepfold} and a disagreement about who should {dig it deeper|sweep it|pay for it}.",
        "A {trade} built the first house at {C}, badly. The second house was built to face away from it.",
        "{P} laid out {C} with {rope|pegs and string|a borrowed plough}, straight as you like, except at the corner where somebody's {beast} was asleep.",
        "Settlers came to {C} for the {soil|clay|timber|grazing} and stayed because the cart had broken.",
        "The site of {C} was chosen by {who}, who liked the view. {A} engineers have been apologising to the drains ever since.",
        "{#20-90} people spent the first winter at {C}. By spring there were fewer of them, and they owned everything.",
        "“{C}” was meant to be a temporary name.",
        "Every founder of {C} brought a bag of earth from home and emptied it at the crossroads. Nothing will grow there, but nobody has the heart to pave it.",
        "What {C} had was {shade|dry cellars|a good echo|clean water} and no neighbours. {P} thought that enough to build on.",
        "{A} records note the founding of {C} in one line, between a {beast} and a debt.",
        "They burned the scrub, waited for the ground to cool, and marked out {C} with their heels.",
        "On the maps {C} is a dot. On the day it was founded it was {#6-19} tents, a {trade} and a dog that belonged to no one.",
        "Two {brothers|sisters|cousins} founded {C} and never agreed on which of them was buried under the gate.",
        "A crossroads became a stall, the stall got a roof, and the roof got neighbours. By the time anyone thought to ask permission it was {C}.",
        "dev+| {C} was planned from the shrine outward. The shrine had {#2-9} doors, and the town had one latrine.",
        "dev+| {who} dreamed of a town with a red gate, {no shadows|no stairs|a well in every yard} and {singing roofs|free bread|warm streets}, and woke up issuing instructions. {C} has the gate, at least.",
        "war+| {P} built the walls of {C} first and then considered what to put inside them.",
        "war+| {C} began as a camp for {#2-9} hundred soldiers. Their laundry became a district, and their card games became a bank.",
        "war-| No one thought to give {C} a wall. A low hedge was planted, mostly for the birds.",
        "sea+| {C} was settled by people who judged land by how fast they could leave it. They kept their {oars|ropes|sea chests} by the door for a generation.",
        "mer+| Before {C} had a street it had a price list.",
        "mer+| {C} opened for business in {season}, and only later for living in. The first permanent resident was a man who missed the last cart.",
        "inv+| The streets of {C} were numbered from the start, on a system {who} took to the grave.",
        "inv+| {C} was somebody's experiment. {who} wanted to know how many people could share one {well|bakehouse|chimney}, and the answer turned out to be a town.",
        "<2500| Nobody had a word for a place with so many {doors|chimneys|strangers} in it, so {P} just said {C}.",
        "<3000| {C} was mud, wattle and optimism. Rain took all three in the first year, and {P} put them up again.",
        ">4500| Digging the first cellar in {C}, {trades} struck an older floor, and under it an older one. They stopped digging and built upward.",
        ">6500| {C} was surveyed, chartered and taxed before a single house stood there. The first resident to arrive was the assessor.",
        ">7000| The plan for {C} showed wide avenues, a concert hall and {#200-800} young trees. The trees were delivered.",
        "There was a perfectly good town nearby. {P} founded {C} because of the people in it.",
        "Old {trades} will tell you {C} was built on a bet. They will not tell you who won.",
        "When the wind is right you can smell {bread|tar|onions|wet wool} from the ridge. That is how newcomers found {C}, and how {P} knew they had founded something.",
        "The oldest object in {C} is {odd}, left by {a surveyor|the first family|somebody passing through}. It has its own room now.",
        "{who} was sent out to find {a lost herd|a shorter road|better clay} and founded {C} rather than go home and admit it.",
        "In {L} the name {C} is a small joke about {the smell|the founder's ears|an old argument}. It stops being funny after about a century.",
        "{C} came about by arithmetic: too many {sons|cousins|goats} and too little field. {P} drew lots, and the losers got a city."
      ],
      x: [
        "The first baby born there was named after the {well|weather|midwife}.", "A {beast} was {buried|walled up|released} for luck.", "There was a queue at the gate by {season}.", "The {trades} arrived within a month, as they do.",
        "It had a graveyard before it had a school.", "Someone planted a {pear|fig|walnut|plum} tree. It outlived the street.", "The second generation complained that it had been nicer before.", "Rents were discussed.",
        "One early street is still called {the Wrong Way|Goat's Regret|Wet Corner|Aunt's Elbow}.", "dev+| The bell came later, and by popular demand was moved further off.", "war+| Boys drilled in the square with {brooms|roof laths}.", "mer+| Credit was available from the second day.",
        "sea+| Half the roofs were upturned hulls.", "The word on the gate, “{w:welcome}”, was misspelled and has been kept that way."
      ]
    },
    war: {
      t: ["War with {O}", "{P} against {O}", "The {Goat|Ferry|Orchard|Ladder|Salt|Bridge|Hat|Dowry} War", "The War of the {Three Wells|Two Aunts|Broken Seal|Wrong Letter|Long Hedge|Empty Chair}", "March on {O}", "A border moves", "Spears in {season}", "The {#4-90} days", "What the quarrel cost", "{who} rides out", "{A} and {B} dead", "Fighting near {C}", "The {trades} are called up"],
      l: [
        "The war with {O} began over a {ford|dowry|stray herd|toll bridge|well} and had forgotten it within {#2-9} weeks.",
        "{P} marched against {O} in {season}, singing. They came back in small groups and did not sing.",
        "{A} accounts say {O} started it. {B} accounts say the same of {P}, in almost the same words.",
        "Both armies prayed for rain. It rained on both.",
        "For {#3-40} days {P} and {O} fought for a hill that neither has visited since.",
        "{who} promised to be home before the {crop} came in. The {crop} rotted, and so did the peace party.",
        "The first to die in the war against {O} was a {trade} who had gone out to ask what the noise was.",
        "An envoy came home from {O} without {his ears|his horse|the reply|his hat}. {P} considered this an answer.",
        "On paper it was {#2-9} thousand {A} spears against {#2-9} thousand {B}. In the field it was mud, and cousins shouting each other's names.",
        "{who} and {foe} had once {shared a tutor|courted the same person|hunted together|traded recipes}. Now each led an army, and each knew how the other cheated.",
        "When {O} closed the road to {A} carts, {P} opened it again with axes.",
        "The {B} word for what happened that {season} is “{v:harvest}”. The {A} word is “{w:mistake}”.",
        "war+| {P} had not fought anyone in {#3-9} years and were starting to feel unwell. {O} lived closest.",
        "war+| Every {A} child could draw a map of {O} by the age of six. This year the map was used.",
        "war-| {P} had to look up how it was done. They went to war with {O} carrying {hay forks|roof poles|their grandfathers' helmets}, and were surprised by how well it worked.",
        "sea+| {A} ships burned {B} ships in a bay too small for either fleet. For a month the fishermen there caught only {rope|buttons|sandals}.",
        "dev+| {P} asked for a sign before attacking {O}. They were given a {beast}, facing the wrong way, and attacked regardless.",
        "mer+| {P} costed the war against {O} beforehand and found it would pay for itself by {season}. The figures left out the widows.",
        "inv+| The {A} side brought a new {engine|kind of bow|throwing arm} to the war with {O}. It killed its inventor first and then worked perfectly.",
        "<3000| A few hundred on each side met where the grass had been trampled the year before. {P} and {O} threw stones, then spears, then went home to count.",
        ">6000| The guns on the {A} side could be heard {#2-9} valleys away. In {B} kitchens people put a hand on the cups to stop them ringing.",
        ">7500| The war with {O} was announced at breakfast by {A} loudspeakers and expected to be over by the holidays. No one had said which holidays.",
        "At {C} the gates were shut, the wells were guarded, and the price of {crop} tripled by evening. War with {O} had reached the kitchen.",
        "big| Whole villages of {P} and {O} went to the same battle, and the villages are not on later maps.",
        "{P} went to war that year against a neighbour whose name was later scratched out of the record. The scratches are quite deep.",
        "Raids became reprisals, and the reprisals were given numbers. By {season} {P} called it a war, since a war at least has an end.",
        "{A} mothers hid their sons in {barrels|haylofts|bread ovens}. The recruiters, who had mothers too, knew where to look.",
        "It was a small war, unless you were in it. {P} lost {#2-9} hundred and a good deal of their sense of humour.",
        "The generals of {P} had a plan with {#4-12} parts. Part one went well.",
        "Someone moved a boundary stone in the night. By {season} {P} had buried {#2-9} hundred people beside it, and the stone was back where it started.",
        "Farmers ploughing there still turn up {buckles|teeth|arrowheads|spoons}. That was the year {P} fought from {season} until the food ran out.",
        "{A} soldiers were told it would be {a short walk|over by the new moon|mostly shouting}. They were issued with {one blanket|half a loaf|a spoon} each."
      ],
      x: [
        "The crows did well.", "Ballads were composed, chiefly by people who had stayed at home.", "Afterwards there was a shortage of {trades}.", "Both sides claimed it, and both sides buried it.",
        "A {trade} on one side and a {trade2} on the other kept trading {goods} throughout.", "The list of the dead was read aloud and took until dark.", "Mothers on either side of the line used the same lullaby.", "No one could later find the letter that had started it.",
        "war+| Several people enjoyed it, and said so for the rest of their lives.", "dev+| The priests explained the outcome in advance, both ways.", "mer+| Rope and bandages doubled in price.", "A dog walked home from the battlefield and arrived before the news.",
        "Prisoners were exchanged one for one, with a {beast} to make up the difference.", ">6000| The photographs were not published." , "{who} never spoke of it, and stopped eating {crop}."
      ]
    },
    conquest: {
      t: ["{C} falls", "{C} changes hands", "New flags over {C}", "{P} take {C}", "The keys of {C}", "some| {O} lose ground", "The gate at {C}", "Tax day in {C}", "{A} boots in {C}", "A city swallowed", "The other side of the wall", "Same bread, new coins"],
      l: [
        "{C} fell to {P} on a {market day|washing day|feast day}. The {trades} raised their prices and learned a second set of greetings.",
        "{P} took {C} by the {east|goose|kitchen|coal} gate, which someone had left unbarred. The someone was given a house.",
        "The siege of {C} lasted {#3-19} months. {P} brought ladders, and in the end what they needed was bread.",
        "{foe} handed over the keys of {C} on a cushion. The keys did not fit anything, a fact {P} discovered after the speeches.",
        "By noon there were {A} soldiers asleep in the {baths|granary|law courts} of {C}. By {season} some of them were married.",
        "some| {O} lost {C} and went on printing it on their maps for {#30-90} years, in a slightly smaller hand.",
        "{A} officials entered {C}, counted the {chimneys|geese|spoons}, and declared it had always been theirs.",
        "Every street in {C} was given a {A} name. People went on saying “past the old {well|bakery|tannery}”, and got home just the same.",
        "The statue in the square at {C} was given a new head. {P} are said to have used a good likeness, though the arms are still waving at {O}.",
        "In {C} they had a song about how the walls could never be taken. {P} asked to hear it, and learned the chorus.",
        "The {B} garrison marched out through one gate as {P} came in at another. Both columns were told to keep left.",
        "Land that {O} had ploughed for {#4-19} generations was {A} by {season}. The {beast} in the field was not informed.",
        "{P} pushed their border forward by {#2-9} days' walk. It ran through a {barn|wedding|graveyard|kitchen}, so an exception was made.",
        "A conquest looks tidy from a distance. Up close, {P} were standing in a stranger's kitchen, wondering where the cups were kept.",
        "{A} law arrived on a Tuesday, in {#2-6} carts. The old laws were used to light the stoves.",
        "The conquered were promised that nothing would change. {P} then changed the {calendar|weights|spelling|tax year}.",
        "war+| {P} took it because it was there and they were awake.",
        "war+| {who} had the gates carried home to stand in a garden, where {he} could look at them. {P} got the rest.",
        "war-| {P} had come only to complain. The defenders misread the size of the crowd and surrendered.",
        "mer+| {P} bought the debts of the town first and the guards second. The third day hardly needed any soldiers.",
        "dev+| {A} priests walked in ahead of the army and blessed {the walls|the wells|the livestock} while the owners watched. The temples kept their roofs and lost their names.",
        "sea+| At dawn there were {#20-90} {A} sails off {C}. At dusk there were as many {A} captains arguing over the good houses.",
        "inv+| {who} had worked out exactly how much {water|smoke|mirror glass} it takes to open a city. The gatekeepers came out coughing, and asked how it was done.",
        ">6500| The occupation of {C} ran on forms. A person needed {#3-7} of them to cross the street, and {P} had printed only two.",
        "Schoolchildren were taught that they were {A} now. Grandmothers taught them the rest after supper."
      ],
      x: [
        "The bakers opened at the usual hour.", "Some families buried their silver. Some of it is still there.", "The first new decree concerned hats.", "Half the garrison was homesick within the month.", "People learned which language to be stupid in.",
        "Resistance took the form of {bad directions|weak beer|slow clocks|over-salted soup}.", "Marriages did what the soldiers could not.", "The old anthem survived as a skipping rhyme.", "war+| The heads were taken down after a week, because of the smell.", "mer+| Both currencies were accepted, at a rate that favoured nobody present.",
        "dev+| The gods were merged, with some awkwardness about the wives.", "A {trade} refused to stand up, and a story grew around the chair.", "The {B} word for neighbour, “{v:neighbour}”, dropped out of public use."
      ]
    },
    peace: {
      t: ["Peace with {O}", "The Treaty of the {Ox|Two Chairs|Wet Tent|Shared Loaf|Borrowed Pen}", "{P} and {O} stop", "An end to it", "Terms", "The border stones", "Swords into hinges", "A wedding instead", "{who} and {foe} shake hands", "Quiet on the road", "Enough", "The long table"],
      l: [
        "{P} and {O} made peace in a tent, in the rain, with one interpreter between them who later admitted to improvising.",
        "Peace with {O} took {#3-19} days to agree. Most of that went on the seating.",
        "The treaty has {#9-40} clauses. {Eleven|Seven|Nine} of them are about goats.",
        "Neither {P} nor {O} could remember who had held the disputed {mill|meadow|bridge} first, so they agreed to neglect it jointly.",
        "{who} and {foe} ate from one dish, each waiting for the other to swallow first. The peace held.",
        "It ended because the {trades} on both sides stopped turning up.",
        "{O} sent {#2-9} hundred prisoners home, fatter than they had left. {P}, embarrassed, returned theirs with shoes.",
        "The word “{w:peace}” is borrowed. {P} took it from {O} along with the terms, having had no need of one before.",
        "They melted down the {swords|cannon|helmets} and cast {a bell|a gong|one very large bell}. It has a flat tone, and {P} are fond of it.",
        "A wedding was arranged between the two houses. The couple had not met, and by all accounts were the only two people in the hall enjoying themselves.",
        "Peace arrived like a guest who has the wrong day. {P} had nothing ready for it, and let it in.",
        "There was no victory to announce, so {P} announced a holiday.",
        "The old soldiers signed first. The young ones, who had missed the worst of it, needed persuading.",
        "The border was marked with {white stones|pear trees|empty barrels}, and each side was to replace what the other side lost. {P} still send a man out every {season}.",
        "war+| {P} signed, and spent the next year walking around their own houses, picking things up and putting them down.",
        "war-| {P} had been drafting this peace since the first day of the war. They had to change only the date.",
        "mer+| It was the insurers who settled it. {P} found that a war with {O} cost more per day than {O} were worth.",
        "dev+| Oaths were sworn on {bones|bread|a holy spring|an unusually calm bull}, in both faiths, twice, in case.",
        "sea+| The fleets met to fight and were becalmed for {#4-12} days. By the end of it the crews were swapping {pickles|songs|tobacco}, and no one could be got to fire.",
        "inv+| {who} proposed settling the matter by {a bridge-building contest|a race|a very long board game}. It is still being played, and nobody has been killed.",
        ">6000| The papers were signed in {#3-7} copies, with {#3-7} pens. The pens are in museums. The copies disagree.",
        "At {C} the gates stood open after dark for the first time in {#9-40} years. Nobody came in, and people stayed up to watch nobody come in.",
        "Someone read out the names of the dead from both sides in one list, in order of age. After that the terms went quickly.",
        "<3000| Two old women sat down in the middle of the field and would not move. {P} count this as the first treaty."
      ],
      x: [
        "The widows were not consulted.", "It was expected to last {#3-9} years and lasted longer.", "Children were sent across the line to learn the other table manners.", "Several poets had to find other work.", "For a while everyone was very careful with the word “our”.",
        "A road was opened, then an inn, then a second inn to spite the first.", "Nobody cheered, but shutters were opened.", "war+| The armourers took up {locks|ladles|clocks}.", "mer+| The first cart crossed within the hour.", "dev+| The date became a fast, and later a feast.",
        "In {C} they rang the bells until someone asked them to stop.", "That night the frontier dogs barked at nothing, out of habit.", "The two sides still tell different jokes about it."
      ]
    },
    plague: {
      t: ["The {Coughing|Grey|Sleeping|Quiet|Sweating|Spotted} Year", "Sickness among {P}", "Chalk on the doors", "The fever in {C}", "Empty beds", "{who} counts the dead", "The {Grey|Blue|Shaking|Third} Fever", "Shutters", "No bells", "What the ship brought", "A bad {spring|summer|autumn|winter}", "The short list"],
      l: [
        "The fever came in with the {wool|rats|pilgrims|second-hand coats}. By {season} {P} had run out of {planks|gravediggers|white cloth}.",
        "First the {beasts} sickened, then the people who fed them, then the people who had said it was only the {beasts}.",
        "It began as a cough in the {trades}' quarter. {P} blamed the {comet|well|foreigners|onions}, in that order, and the cough went on.",
        "One in {#3-9} died. In small houses that is a number, and in large families it is a choice of chairs.",
        "{who} went from door to door with {vinegar|broth|a bell|clean water} for {#30-80} days and did not catch it. {He} was never able to say why, and disliked being asked.",
        "Every door in {C} was marked with chalk. Rain washed the marks off in the third week, and no one went out to put them back.",
        "The doctors of {P} disagreed about the cause and died of the same thing.",
        "Bells were rung for each death until the ringers asked to be excused.",
        "{L} has {#4-9} words for a cough. Most of them date from this year.",
        "It took the strong and left the old, who had not expected to be needed. All that {season} {P} were governed by grandmothers.",
        "Someone wrote a list of the dead on the wall of {C}, neatly, with room left at the bottom.",
        "Three weeks after the first death {P} closed the roads. The sickness had used them in the first.",
        "dev+| {P} prayed together in the largest building they had, shoulder to shoulder. It was the wrong thing to do, and they did it with great courage.",
        "dev+| The temples filled, then the temple gardens. {A} priests gave the last rites from {ladders|boats|the far side of the street}.",
        "inv+| {who} noticed that the {brewers|laundresses|coppersmiths} were not dying and asked them what they drank. It was the first useful question in {#4-9} months.",
        "sea+| A ship drifted in with its sails set and nobody at the tiller. {P} went aboard to help.",
        "mer+| The markets stayed open because {P} could not imagine them shut. The fever paid in full.",
        "war+| An army of {#2-9} thousand was mustered and never left camp. It lost to the latrines.",
        "<3000| There was no name for it, so nobody could tell the next village what was coming. {P} just stopped answering when called.",
        ">6500| The authorities published a chart. The line on it went up through {season}, and {P} learned to read charts.",
        "big| Whole streets went quiet in the order the water ran. {P} lost more people in a year than in all their wars.",
        "The smell of {burnt juniper|lime|vinegar} still makes {A} grandmothers put a hand over a child's mouth. They could not tell you why.",
        "There were no weddings that {season}. There were a great many adoptions.",
        "A game survives among {A} children in which everyone falls down. The rules were set this year."
      ],
      x: [
        "The {trades} never recovered their numbers, or their prices.", "Those who lived were paid better, and felt odd about it.", "Foxes were seen in the market.", "{A} houses have been built with wider windows ever since.", "Afterwards nobody would buy a second-hand {coat|bed|flute}.",
        "The harvest stood in the fields, in excellent condition.", "dev+| Several gods were quietly retired.", "inv+| {who} drew a map of it, house by house, and stared at the map for years.", "The word for luck, “{w:luck}”, went out of fashion.", "By the thaw it had gone, without having been cured by anyone.",
        "People came out blinking and looked to see who else had.", "Somebody fed all the orphaned cats. It was never found out who."
      ]
    },
    famine: {
      t: ["The hungry {spring|summer|autumn|winter}", "No rain for {P}", "The year of {bark bread|thin soup|empty jars|sold spoons}", "Bark bread", "The price of {crop}", "Dust", "Seed corn", "Hunger in {C}", "The third bad harvest", "The granary doors", "Rats, then no rats", "What was eaten"],
      l: [
        "The {crop} failed, then the {crop2} planted to replace it. {P} ate the seed, knowing what that meant.",
        "It did not rain on {P} for {#7-19} months. When it did, it washed the fields into the {ditch|next valley|sea}.",
        "A loaf in {C} cost {a day's wages|a silver spoon|a good coat} in {season} and could not be had at all by the thaw.",
        "{P} learned to make bread from {acorns|bark|reeds|thistle roots}. The recipe has come down to us, with a note saying not to.",
        "Fields that had fed {P} for {#4-19} generations had simply been asked once too often. The soil came up grey and blew away.",
        "The granary at {C} was opened with some ceremony. It contained {a broom|mice|an apology|forged receipts}.",
        "{who} divided the last of the {crop} with a {thimble|spoon|playing card} so that no one could complain. No one did, which frightened {him}.",
        "Locusts, {A} farmers said, sound like rain. For one second everybody was happy.",
        "In {season} {P} sold their jewellery, and after that their doors.",
        "The young went looking for work and the old said they were not hungry. Both were lying to be kind.",
        "{L} keeps a special tense for that year. It is used for things one did and would not do.",
        "Snow fell on the {crop} in what should have been summer. {P} put on their coats and went out to look at it.",
        "Even the {beasts} were let into the houses, for a time, and then there were none.",
        "mer+| There was food, at a price, and the price went for a walk. {P} watched carts of {crop} leave for places that could pay.",
        "mer+| {who} bought up all the {crop} in {season} and was a rich {corpse|exile|penitent} by the thaw.",
        "war+| The army was fed first. {P} noticed, and for once so did the army.",
        "dev+| A fast was proclaimed, which {P} agreed was tactful.",
        "sea+| Even the fish had gone elsewhere. {A} boats came home with {weed|empty nets|one old boot}, and somebody boiled that.",
        "inv+| {who} built a {pump|canal|seed drill} that would have saved everyone, and finished it {#2-9} weeks after the rains came back.",
        "<3000| {P} followed the herds, and the herds did not know where they were going either.",
        ">6500| The ministry reported a record harvest. {P} read the news and went out to look for nettles.",
        "big| Of every {#4-9} families that shut the door that autumn, one opened it in spring. {P} do not name children in the hungry months any more.",
        "A {trade} was caught stealing {crop} and brought before a judge, who asked where {crop} could be found.",
        "Hunger is quiet. Travellers among {P} that year wrote mostly about how polite everyone was."
      ],
      x: [
        "The cats knew first.", "Rain came in {season}, and people stood in it with their mouths open.", "A saying survives: “Count the jars, then count the cousins.”", "Some walked away and founded nothing, and are not in this book.", "Ever since, {A} hosts have watched your plate too closely.",
        "The next year's harvest was superb. There were not enough hands to bring it in.", "dev+| The offerings on the altar kept vanishing, and no priest reported it.", "Weddings that year were paid for in {turnips|firewood|promises}.", "No one has ever admitted what was in the soup.", "They keep one jar sealed in every house now. It is not to be mentioned to guests.",
        "The word for enough, “{w:enough}”, has been said quietly from then on."
      ]
    },
    discovery: {
      t: ["{P} work it out", "{who} notices something", "An accident, repeated", "How it is done", "k:?| {D}", "k:?| {D} comes to {P}", "k:?| {A} {D}", "k:?| The trouble with {D}", "The useful mistake", "Sparks, notes, burns", "The thing in {C}", "Before and after"],
      l: [
        "k:fire| {who} carried a coal home from a burning tree, in {a clay cup|a horn|wet bark}, and had {#3-9} friends by nightfall.",
        "k:fire| {P} found that fire could be kept like an animal: fed, watched, and never quite trusted.",
        "k:fire| The night got shorter for {P} once they could make a small sun and argue around it. Cooking came later, by accident, and was forgiven.",
        "k:fire| Somebody rubbed two sticks together out of boredom. {P} stopped being cold and started staying up late.",
        "k:farming| {P} threw out some seeds with the rubbish and came back the next year to find dinner growing there. They have bent their backs over it since.",
        "k:farming| {who} would not eat the last of the grain and buried it, to general outrage. By {season} there was more of it than anyone could count.",
        "k:farming| Farming gave {P} bread, beer, toothache and landlords, roughly in that order.",
        "k:farming| {A} women had known for years where the good grasses grew, and began, without telling anyone, to help.",
        "k:bronze| Two soft metals, melted together, made a hard one. {P} tried the same trick with {clans|soups|marriages}, with less success.",
        "k:bronze| {who} dropped tin in the copper and was shouted at until it cooled. The shouting stopped when somebody tested the edge.",
        "k:bronze| {A} smiths poured the first bronze into the shape of {a knife|an axe|a small goat}. The second and third were also knives.",
        "k:bronze| {P} now had a metal that would hold an edge, and within a year they had things that needed cutting.",
        "k:writing| {P} invented writing in order to record who owed whom a {beast}. Poetry got in later, through the margins.",
        "k:writing| The oldest thing written in {L} is a complaint about {short measures|bad copper|a neighbour's drains}. It has not been resolved.",
        "k:writing| {who} pressed a reed into wet clay, looked at the mark, and said what it said. For the first time among {P} the dead could interrupt.",
        "k:writing| Once {P} could write things down they began to forget them. It seemed a fair exchange.",
        "k:sail| {who} hung a {blanket|goatskin|bedsheet} on a pole to dry, and the boat left without {him}. {P} saw at once what it was for.",
        "k:sail| {P} had rowed for {#9-60} generations with the wind at their backs, cursing it. This was the year someone put up a cloth.",
        "k:sail| Under sail, a {A} crew could now get lost {#3-9} times faster.",
        "k:sail| The wind, which had only ever taken {A} roofs, was put to work.",
        "k:iron| Iron was everywhere, once {P} knew how hot to be. Kings had owned the bronze, but any farmer could own this.",
        "k:iron| It took {who} {#30-90} spoiled blooms and both eyebrows, and then there was iron.",
        "k:iron| {A} iron was ugly, cheap and did not break. The bronze gods were left where they were, looking rather formal.",
        "k:iron| A red stone that stained the hands turned out to have ploughs in it, and nails, and the next {#9-40} wars. {P} built the furnaces taller.",
        "k:philosophy| {who} asked a {baker|general|priest} what {he} meant by “good” and the conversation is still going on. {P} have built chairs for it.",
        "k:philosophy| {P} had enough to eat and time to sit down, and somebody asked whether the table was really there.",
        "k:philosophy| A school opened in {C} that taught nothing but questions. Parents complained that the children came home with them.",
        "k:philosophy| It was proved among {P} that nothing can be known for certain. The proof was considered very convincing.",
        "k:print| {who} cut the letters separately, so that they could be used again. Within {#3-9} years {P} had cheap prayer books, cheap almanacs and cheap insults.",
        "k:print| The first {A} printed book was {a grammar|a book of hymns|a tide table}, and it had {#4-60} mistakes in it. Now everyone had the same mistakes.",
        "k:print| The copyists of {P} said print would never have the warmth of handwriting. They said so in a pamphlet.",
        "k:print| Rumour had always moved among {P} at walking pace. With print it could be in {#4-12} towns by breakfast.",
        "k:steam| {who} watched a pot lid jump and thought of {mines|mills|a brother-in-law who pumped water}. {P} have smelled of coal ever since.",
        "k:steam| The first {A} engine was the size of a chapel and could do the work of {#9-40} horses, mostly the work of moving its own coal.",
        "k:steam| {P} taught water to push. The rivers went brown, the nights went orange, and nobody was ever late in quite the old way again.",
        "k:steam| When the engine at {C} started, the {beasts} ran for the hills. The {trades} watched them go and thought about it.",
        "k:electricity| {who} made a frog's leg kick, then a needle turn, then a whole street in {C} gasp. {P} threw out their candles too soon and had to buy them back.",
        "k:electricity| For all of history night had belonged to {owls|thieves|the moon}. {P} ran a wire to it.",
        "k:electricity| The first lamp in the {A} capital was left on for {#3-9} days because nobody dared to touch the switch.",
        "k:electricity| {P} found that lightning, taken in very small sips, will ring a bell. They put bells on everything.",
        "k:flight| {who} flew for {#9-50} seconds and landed in {a hedge|the duck pond|somebody's laundry}. {P} have not looked at a hill the same way since.",
        "k:flight| The {trades} of {C} came out to watch a machine fail to fly, as usual. It is said that you could hear the hats come off.",
        "k:flight| {P} had always drawn their gods with wings. When the first {A} pilot came down {he} reported cloud, cold and a leaking glove.",
        "k:flight| From the air the borders could not be seen. The {A} pilots mentioned this when they landed, and were given maps.",
        "k:space| {P} set fire to a very tall building and it left. {who} was in the top of it, holding {a photograph|a bag of seed|a pencil on a string}.",
        "k:space| The rocket went up from the plain where the first {A} herds had grazed. A {beast} looked up, and then went on eating.",
        "k:space| {who} looked back, covered the whole world with one thumb, and then moved the thumb away quite quickly.",
        "k:space| After all those thousands of years of looking at the lights, {P} went to see what they were. They are further apart than they look.",
        "It was {who} who noticed, by {leaving a pan on the fire|dropping it|doing it backwards|falling asleep at work}. {P} have a holiday for the discovery and none for the {#30-90} years of trying.",
        "The new method was kept secret for {#2-9} days, which for {P} is a record.",
        "“{w:new}”, said {who}, which in {L} means both “new” and “careful”. {P} were the first and did not pay attention to the second.",
        "{A} elders held that if the thing were possible their grandparents would have done it. Their grandchildren were already doing it behind the barn.",
        "The idea had been around for a while with nobody to feed it. {P} took it in.",
        "What {P} had now, their neighbours would have in a generation. For a generation, though, it was very pleasant.",
        "inv+| {P} filled {#9-40} workshops with failures and then, in the corner of one, there it was. The failures were sold off as {garden ornaments|doorstops|art}.",
        "dev+| The priests of {P} examined the thing, prayed over it, and announced that it had been in the scriptures all along.",
        "mer+| {who} showed it to a {trade}, who asked what it did. The next visitor asked what it cost, and {P} never looked back.",
        "war+| It was invented for {drying fish|watering gardens|amusing a sick child}. {A} generals had other ideas by the weekend.",
        "Nobody knows who first did it. {P} have put up a statue to be on the safe side, with a face that could be anyone's.",
        "A {trade} showed a neighbour, the neighbour told a {kin}, and by {season} every one of {P} claimed to have thought of it first."
      ],
      x: [
        "Several fingers were lost.", "Old people said it would not last.", "The inventor's {kin} got the money.", "Children understood it at once.", "k:?| There was a brief fashion for naming daughters after it.", "Somebody asked what it was for, and was not answered.",
        "war+| A sharper version followed.", "dev+| It was blessed, then regulated.", "mer+| It could be bought by {season}, with a guarantee of sorts.", "sea+| Every port had heard of it within the year.", "The word for impossible, “{w:impossible}”, was kept for other uses.", "It has never been uninvented, though people have tried."
      ]
    },
    wonder: {
      t: ["The Great {Stair|Clock|Library|Bell|Dome|Mirror|Garden} of {C}", "The {A} {Colossus|Causeway|Observatory|Gate|Lighthouse}", "{who} finishes it", "Something to look up at", "Scaffolding down", "{#30-90} years of dust", "Too big to be useful", "The top stone", "The wonder at {C}", "{P} build upward"],
      l: [
        "{P} spent {#20-90} years on a {tower|dome|stairway} that goes nowhere and can be seen from everywhere. No one has asked for the money back.",
        "The great library of {C} opened with {#2-9} thousand books and one rule, about {soup|candles|whispering}.",
        "The architect was {who}, who died {#2-9} weeks before the last stone was set and so never heard what people said about the windows.",
        "{who} wanted {his} name on it and was refused. It is spelled out in the drains, which are also very fine.",
        "At {C} they raised a bell so large that it was rung only once. {A} babies born that day are said to be slightly deaf and very calm.",
        "It has {#200-900} steps. {P} say one of them is wrong, and will not tell you which.",
        "{A} masons cut a face into the cliff. It was meant to look stern, but the stone had its own ideas, and it looks like someone trying to remember a word.",
        "They planted a garden on the roofs of {C}, tier over tier, with a stream lifted up to it by {#20-90} patient {beasts}.",
        "The thing took so long that the great-grandchildren of the diggers carved the doors. {P} had changed their minds about the god by then, and altered the ears.",
        "Travellers describe it {#3-9} different ways and agree only that they sat down.",
        "Nobody needed a {bridge|lighthouse|hall} that size. {P} built it, and then grew until they did.",
        "Inside the dome a whisper on one side can be heard on the other. {A} couples go there to quarrel properly.",
        "dev+| {P} built a house for their god with {#90-900} pillars and no chair. Services are held standing, in some awe and some discomfort.",
        "war+| It is made of captured {shields|cannon|helmets}, melted and poured. On hot days, {P} say, it ticks.",
        "mer+| The merchants of {P} paid for it by subscription. Every donor is listed on the base in order of generosity, and families still walk visitors round to the back.",
        "sea+| {P} set a light on the last rock, {#40-90} fathoms of stone with a fire on top. Sailors who had never prayed took to nodding at it.",
        "inv+| {who} built {C} a clock that shows the hour, the tide, the phase of the moon and, by a small door, a wooden {beast}. Everyone waits for the {beast}.",
        ">6500| It was all steel and glass, and {P} could see themselves in it. On windy nights the top {#9-40} floors sway, and the cleaners sing.",
        "<3000| {P} dragged {#9-60} stones over {#9-60} miles of hills and stood them on end. They had a reason. It must have been a very good one.",
        "The quarry it came out of is now a lake, and {A} children learn to swim in the exact shape of the thing they can see on the hill.",
        "{who} was asked what it was for. {he} said, “Wait until the evening.” {P} have been waiting there most evenings since."
      ],
      x: [
        "The stonecutters signed their work underneath, where only {#1-3} people have looked.", "There is a cat that lives there. There has always been a cat.", "The cost was announced {#40-90} years later, when it was safe.", "Pigeons approved.", "Sheep still graze where the workers' huts were.", "Imitations went up elsewhere, all slightly too short.",
        "{who} asked to be buried facing it.", ">5500| Postcards do it no justice, and neither did the coins.", "dev+| Miracles followed, at a respectable rate.", "mer+| Within a year you could buy a small one made of soap.", "{A} schoolchildren are taken to see it and remember the {sandwiches|echo|gift stall}.", "At dusk it goes the colour of {bread|apricots|old brass}, and people stop talking."
      ]
    },
    voyage: {
      t: ["Past the edge of the map", "{who} sails", "The long way round", "The {Heron|Second Wife|Good Intention|Patient Goose|Lamplighter|Borrowed Time} puts out", "{#20-90} days of water", "A coast nobody had drawn", "{P} go looking", "What {who} brought back", "Following the birds", "The wrong ocean", "Salt pork and stars"],
      l: [
        "{who} set out with {#2-7} ships and came back with one, {#20-60} strangers' words for water, and a {bird|fruit|limp} no one could identify.",
        "The {Heron|Second Wife|Good Intention|Patient Goose|Lamplighter} left with {#30-90} {A} sailors aboard and a cook who had lied about being a cook.",
        "{P} followed a line of migrating {geese|cranes|terns} out of sight of land, on the theory that birds do not do it for fun.",
        "Beyond the last island on the {A} charts someone had drawn a monster. {who} sailed through it and found good anchorage.",
        "They ran out of water, then of biscuits, then of things to say. On day {#40-90} a {A} lookout smelled {pine|smoke|wet earth|flowers}.",
        "An expedition left {C} to find the end of the world. It found a beach with footprints on it.",
        "{who} mapped {#2-9} hundred miles of coast and named the headlands after {his} creditors.",
        "What {P} had taken for a rival fleet on the horizon was a range of mountains.",
        "The log of the voyage is mostly weather. On one page {who} has written “saw a light under the water, very large, going the other way”, and then more weather.",
        "They were greeted on the far shore with {fruit|spears|a speech|polite confusion}. {P} replied with beads, and both sides felt they had got the better of it.",
        "Walking was how {P} did it, over {#3-9} passes and a frozen river, with the canoe on their heads in case.",
        "Of the {#30-90} who left {C}, {#3-19} came back. They had trouble with ceilings afterwards.",
        "sea+| {P} no longer thought of the sea as the edge of anything. It was the road, and the land was where one stopped for onions.",
        "sea+| {A} navigators lay down in the hull to feel the swell with their backs. They found an island that way, at night, in fog.",
        "sea-| {P} were not sailors, and the voyage of {who} did nothing to change that. {he} did, however, arrive.",
        "mer+| {who} was sent to find a shorter way to the {spice|tin|silk|amber} and found a longer way to nothing much. Investors were told it was scenic.",
        "dev+| {A} pilgrims put to sea without a rudder, trusting to be steered. They were gone {#3-9} years and say that they were.",
        "inv+| {who} carried a new {compass|clock|star table} aboard and trusted it over {his} own stomach. {P} knew where they were for the first time, and it was not where they had thought.",
        "war+| Officially it was exploration. {P} had packed {#9-60} crates of spears.",
        "<3000| One raft, {#6-14} people, a covered fire and a {beast}. {P} still tell children that the horizon was closer then.",
        ">6500| The ship had engines, a string quartet and {#3-9} kinds of cheese. {who} stood at the rail each night, wishing it would go wrong a little.",
        "It took {who} {#3-9} years to go around the world and arrive home from the wrong side. The {beast} did not recognise {him}, but the {kin} did."
      ],
      x: [
        "The charts were a state secret and could be bought in any tavern.", "A song about it has {#20-60} verses, of which {#2-5} are true.", "{who} never slept indoors again.", "Somebody had carved a name on a rock there already.", "New words entered {L}, most of them for fish.", "The ship's cat was given a pension.",
        "Two men had stayed behind on purpose.", "mer+| The second voyage was fully insured.", "dev+| Missionaries booked the next sailing.", "The seeds they brought back grew into something blue, and everyone was afraid to eat it.", "The widows of the others were paid in {pepper|shells|instalments}.", "sea+| Every child in port wanted to be cabin boy, including the mayor's."
      ]
    },
    schism: {
      t: ["Two calendars", "{P} divide", "The {Left|Barefoot|Sober|Inner|Washed|Candle} Party", "A matter of one {word|vowel|finger|feast day}", "{who} walks out", "The quarrel over the {bread|hat|bell|door}", "Two of everything", "Neighbours, no longer", "The same prayer, shouted", "The {A} split", "Half the choir", "{C} takes sides"],
      l: [
        "{P} split over whether the {bread should be blessed|candle should be lit|bell should be rung|dead should be counted} before sunrise or after. Neighbours stopped sharing a well.",
        "It started with a spelling. One half of {P} wrote the holy name with a {tail|dot|second vowel}, and the other half would not read it.",
        "{who} walked out of the council with {#2-9} supporters and somebody else's hat. By {season} {he} had {#2-9} thousand and a flag.",
        "Families in {C} drew a chalk line down the middle of the table. In some houses it was only taken down for funerals.",
        "Two heirs, one chair. The lawyers of {P} proposed a wider chair, and were ignored.",
        "The easterners among {P} thought the westerners were soft. The westerners thought the easterners were damp. It would have been funny without the {bonfires|barricades|informers}.",
        "Each side accused the other of having changed, and each was right.",
        "For a year {P} had {two calendars|two popes|two parliaments|two new years}. Debtors made careful use of both.",
        "The breakaways took the {north bank|upper town|orchards}, the good {beasts} and the last verse of the anthem.",
        "What began as an argument in a {tavern|choir|bathhouse} in {C} ended with customs officers on a bridge.",
        "{O} went their own way this year. They had been {P} for {#5-19} generations and could still finish one another's proverbs.",
        "The announcement that {O} were now a separate people was made in perfect {A}, with the {A} accent, by someone's {kin}.",
        "{who} preached that everyone should {give away their furniture|marry for love|stop bowing|eat with the left hand}. Half of {P} did, and the other half moved the furniture against the door.",
        "dev+| There were {#40-90} articles of the faith, and {P} disagreed on the {ninth|fourth|last}. The first was about loving one another.",
        "dev+| Two processions met in a narrow street in {season}, carrying the same saint. Neither would go backwards.",
        "war+| The regiments chose sides by {birthplace|wages|whoever had the kitchen}. {A} officers who had messed together aimed high, at first.",
        "mer+| The split was carried out like a bankruptcy. {P} made two lists and argued longest over {goods}.",
        "inv+| {who} published a table proving the elders wrong. It was correct, and so {he} had to leave, with about a third of {P}.",
        "<3000| One night a third of the fires were on the other side of the river. By {season} they had their own word for fire.",
        ">6500| Both halves of {P} held a vote on whether to stay together. Both halves won.",
        "Nobody can now explain the quarrel to an outsider in under an hour. {P} on either side of it still cross the road."
      ],
      x: [
        "Marriages across the line needed {a permit|a ladder|two priests}.", "The dog went with whoever had the food.", "Each kept half of the archive, which is why neither can prove anything.", "The dictionaries grew apart.", "They went on using the same swear words.", "Moderates on both sides were disliked equally.",
        "The old men who had begun it made up on their deathbeds, too late to be useful.", "dev+| Both groups expect to meet the other in the afterlife, further down.", "mer+| The traders printed two sets of labels.", "war+| It was understood that this was not finished.", "Outsiders could never tell them apart, and learned not to say so.", "In {L} the word for brother, “{w:brother}”, picked up a second meaning."
      ]
    },
    golden: {
      t: ["The good years", "{P} at noon", "Lamps in {C}", "Nothing much went wrong", "The long {summer|afternoon|table}", "The age of {who}", "Silk and drains", "{P} are happy, briefly", "Full granaries", "The {A} century", "Music from open windows", "When {C} was the world"],
      l: [
        "For {#30-90} years nothing terrible happened to {P}. It is astonishing what people will do with that.",
        "{C} had street lamps, public baths and {#3-19} rival schools of poetry, which fought on Thursdays.",
        "You could leave a {silver cup|ripe melon|sleeping child} on a wall in {C} and find it there in the evening. People from elsewhere refused to believe this and were invited to try.",
        "{who} governed {P} so sensibly that there are almost no stories about it.",
        "A {trade} in {C} owned {#3-19} books and had opinions on all of them.",
        "The roofs of {P} were mended, the roads were level, and the old died of old age. Historians usually turn this page quickly.",
        "Everyone worth painting was painted, and then the painters ran out of nobility and began on {fishwives|bakers|dogs|onions}. Those are the pictures we still look at.",
        "The {crop} came in heavy {#7-15} years running, and {P} spent the surplus on {fountains|theatres|astronomers|sleeves}.",
        "{L} was spoken from one end of the known road to the other, mainly by people asking for credit.",
        "What did {P} do with their good fortune? They built drains, wrote comedies, and grew a {pear|rose|tulip} that takes {#9-20} years to flower.",
        "Children in {C} complained of boredom, a thing not previously recorded.",
        "The word “{w:enough}” was carved over the granary door. {P} meant it kindly.",
        "war+| {A} soldiers grew stout and took up gardening. The parade ground produced excellent {crop}.",
        "war-| {P} spent on orchestras what others spend on walls. For {#30-80} years it was a sound investment.",
        "mer+| A letter of credit from {P} was good in {#20-60} cities. Their coins had {a smiling king|a fish|an ear of barley} on them, and were seldom bitten.",
        "mer+| {A} caravans went out with {goods} and came back with giraffes, musicians and gossip.",
        "sea+| So many {A} masts stood in harbour that swallows nested in them, and sailings had to be arranged around the chicks.",
        "dev+| The temples of {P} were full, clean and well lit, and the sermons were short.",
        "inv+| {who} opened a workshop in {C} where anyone could come and break things. Within {#9-30} years half the machines in the world had been made there, some on purpose.",
        "<3000| The herds were fat, the raiders were elsewhere, and {P} had time to paint the insides of their caves with animals running.",
        ">6500| Wages rose, coughs fell, and {P} were given {a day|two days} off in every seven. Bandstands were built to deal with it.",
        "People who had been young then became unbearable about it later. {P} had, to be fair, lived through something rare: {#20-60} quiet harvests in a row.",
        "It is hard to catch a golden age in the act. {P} mostly noticed that the bread was good, and that visitors stayed on."
      ],
      x: [
        "The poets complained of having no subject.", "Nobody thought to write down how it was done.", "Even the cats were fat.", "The {trades} had a choir, and it was not bad.", "Later ages measured everything against it and came up short by about a hand.", "Funerals were well attended and nearly cheerful.",
        "Some cracks were noted, and plastered.", "war+| The swords were kept polished, for the light.", "dev+| Several saints date from this time, all of them good cooks.", "mer+| Beggars gave change.", "inv+ >4500| The patent office needed a second floor.", "A glass from that time still turns up now and then, thin as breath, without a chip."
      ]
    },
    collapse: {
      t: ["The end of {P}", "{P} are gone", "Grass in the streets", "The last {A} {king|census|winter|letter}", "The lights of {C}", "What was left of {P}", "Nobody to lock the gate", "{A} dust", "The roads close", "After {P}", "A silence where {P} were", "{who}, the last"],
      l: [
        "Nobody announced the end of {P}. The {tax men|lamplighters|post riders} stopped coming, and after a while people noticed the quiet.",
        "The last ruler of {P} was {who}, who reigned over {a palace|one street|a bridge|{#9-40} guards} and signed decrees until the ink ran out.",
        "In {C} the {beasts} moved into the {law courts|council chamber|baths} and proved no worse at it.",
        "It took {#30-90} generations to make {P} and about {#9-40} years to stop.",
        "They had survived plague, war and their own cousins. What finished {P} was {a run of dry summers|unpaid soldiers|bad coin|the price of grain}, and that everyone was tired.",
        "Roofs went first, for firewood. Then the doors, and then the people of {C}, a cart at a time, in no particular order.",
        "The final entry in the {A} annals reads “{Rain|Wind from the east|Three geese}”. The rest of the roll is blank and of excellent quality.",
        "{P} did not die out. They went to live with {relatives|strangers|whoever had food}, changed their hats, and in {#2-4} generations could not have told you who {P} were.",
        "Someone went on winding the great clock in {C} for {#9-30} years after there was anyone to be late.",
        "The treasury was opened and found to contain {receipts|a sleeping guard|sand|{#4-19} keys}. {P} went home, those who had one.",
        "When the end came {P} were in the middle of repairing a {bridge|theatre|bath house}. The tools are still there, laid out in order of size.",
        "A law was passed in {C} forbidding anyone to leave. The people who passed it left the same night.",
        "Only the {geese|bees|vines} kept to the {A} borders after that. They had been there first.",
        "war+| {P} had enemies on every side, and had put them all there personally. The gates of the last fort were opened from inside, by the cook.",
        "dev+| {A} priests kept the flame burning for {#20-60} years with nobody at the service. Then it rained in.",
        "mer+| One morning nobody would take {A} money. By {season} nobody would take {A} promises, and there had never been much else holding it up.",
        "sea+| The {A} fleet put out in {season} to look for somewhere better and did not write.",
        "inv+| The machines of {P} ran on for a time without them. The last pump at the last mine stopped on a clear, warm evening.",
        "war-| {P} ended politely. They swept the floors, left the keys on the table, and walked off in {#3-7} directions.",
        ">6500| The broadcasts from {C} went on for {#3-30} weeks, chiefly music. Then somebody said good night, and that was that.",
        "<3000| The fires on the ridge were not lit one {season}. Shepherds of another people found the hearths, and the small shoes.",
        "Later peoples found {A} walls and decided giants had made them. {P} averaged about five feet.",
        "Ask three scholars why {P} fell and you will get {#4-9} reasons, all of them true and none of them what it felt like."
      ],
      x: [
        "Their word for tomorrow, “{w:tomorrow}”, survives in a counting rhyme.", "Shepherds use the palace as a windbreak.", "The {trades} kept working as long as there was one customer.", "A few of the songs got out.", "Their recipe for {flatbread|plum brandy|glue} is still in use, credited to somebody else.", "It is a good place for owls now.",
        "Treasure hunters have been disappointed there ever since.", "dev+| Their god is not known to have commented.", "war+| The neighbours celebrated, then looked at each other.", "mer+| The debts outlived everybody.", "An old {trade} in the hills spoke the language until {he2} died, chiefly to the {beast}.", "Nothing was carved on the last milestone.", "They left {odd} on the steps, and nobody has moved it."
      ]
    },
    prophet: {
      t: ["The {trade} who heard", "{who} comes down the hill", "A voice in the {well|oven|reeds|wall}", "{who} speaks", "The barefoot years", "What {who} saw", "Good news, loudly", "The book of {who}", "{C} listens", "A stranger with a stool", "Followers", "The sermon in the {rain|sheepfold|fish market}"],
      l: [
        "{who}, a {trade}, came out of the hills after {#30-60} days with sunburn and {#5-12} instructions.",
        "A voice told {who} to go to {C} and tell everyone to {stop|share|sit down|be kind to animals}. {he} pointed out that no one would listen, and was told that this was understood.",
        "{who} said the world would end in {season}. When it did not, {he} said that this proved it had been listening, and {P} came over in thousands.",
        "The new teaching among {P} was simple enough to fit on a {spoon|loaf|coin}: {feed whoever is at the door|owe nothing|nobody is lost, only late|the dead can hear you, so be interesting}.",
        "Nobody had taken much notice of {who} until the {beasts} did. They stood in a ring and listened, and then {P} did too.",
        "{who} could not read and dictated {#90-900} pages without a pause. The scribe added the commas and is worshipped in {#2-5} villages.",
        "They laughed at {who} in {C}, then they arrested {him}, then they asked quietly for a copy.",
        "On the {third|seventh|ninth} night a {trade} named {who} gave away {his} house, {his} boots and {his} name. {P} kept the name.",
        "“I have only one thing to tell you”, said {who}, and spoke for {#3-11} hours. {P} remember it as brief.",
        "The authorities offered {who} a choice of {exile|a pension|silence}. {he} asked for a chair and a cup of water, and went on talking.",
        "Miracles were claimed for {who}: a mended leg, a full jar, a quarrel ended between two sisters. {P} find the last hardest to believe.",
        "{who} taught that God is a {guest|smaller thing than you think|question|left-handed weaver}. It was a relief to many, and an offence to the upholsterers of the temple.",
        "dev+| {P} already had {#90-900} gods and found room for one who said there was only one.",
        "dev-| {P} were not a believing people, and {who} did not ask them to believe anything. {he} asked them to {sweep|sing|listen|be quiet}. It was irritatingly effective.",
        "war+| {who} walked between two lines of {A} spearmen, sat down, and started to peel an onion. No order in the manuals covered it.",
        "mer+| {who} went through the market at {C} asking all the traders what they would keep if they could keep one thing. Business was slow for a month.",
        "sea+| The sailors brought the teaching first. {who} had spent {#4-19} days on a plank, talking to someone.",
        "inv+| {who} had been a maker of {lenses|locks|clocks}, and preached like one: if a thing cannot be opened, look for who shut it. {P} are still turning that over.",
        "<3000| {who} put red mud on {his} face and spoke in the voice of {the river|a dead elk|everyone's grandmother}. {P} did what it said, and the hunting improved.",
        ">6500| {who} began on street corners and was soon on every wireless set {P} owned. The crackle was thought to be holy.",
        "There were {#4-13} disciples, and after {who} died there were {#4-13} accounts. {P} chose the one with the best ending.",
        "She was {#9-14} years old and herded {beasts}. {P} moved their capital because of a dream she had, and it was, everyone admits, a better spot."
      ],
      x: [
        "Relics were on sale before the body was cold.", "The {kin} of the prophet always said there was more to it.", "It cost several people their lives and several thousand their loneliness.", "The first followers were {trades}, widows and one confused tax collector.", "Statues show a tall figure. Everyone who was there said short.", "Scholars have since explained what was meant.",
        "war+| Within a century armies were marching under those gentle words.", "dev+| Shrines went up at every place where the prophet had sat down.", "mer+| Candle prices never came down again.", "In {L} the teaching is called “{w:way}”, which is also the word for a goat track.", "The old priests came round to it once they were shown the seating plan.", "The {beast} was made a saint as well."
      ]
    },
    disaster: {
      t: ["d:quake| The ground moves", "sudden| The night of the long roar", "d:volcano| {C} under ash", "d:flood| Water where {C} was", "d:volcano| The mountain wakes", "sudden| Before breakfast", "sudden| The day the {bells|dogs|birds} went first", "A hole in the year", "The {A} calamity", "Red sky", "d:quake| After the shaking", "{P} dig"],
      l: [
        "d:quake| The ground shook for about as long as it takes to say a short prayer. In {C} {#200-900} chimneys came down, and every clock stopped at the same time.",
        "d:quake| The {beasts} would not go into the barns that evening. {P} laughed at them until a little after midnight.",
        "d:quake| {P} had built in stone, to last. The people in tents felt a wobble and went back to sleep.",
        "d:volcano| A mountain that {P} had been grazing {beasts} on for {#20-90} generations turned out to be something else.",
        "d:volcano| Ash fell on {P} like snow, warm, for {#3-9} days. People swept it off their steps, to begin with.",
        "d:flood| The water rose at night without any noise. {P} woke with it at the bed frame, and the {beast} swimming in the kitchen.",
        "d:flood| It rained for {#20-50} days. {P} moved upstairs, then to the roof, then to whatever floated.",
        "d:flood| {who} saw {his} own house go past, with the lamp still lit.",
        "d:fire| A pan of {fat|glue|jam} in a {trade}'s kitchen burned down {#2-9} thousand houses. {P} could read by it from the next valley.",
        "d:fire| The fire in {C} jumped the wall, then the square, then the {canal|market|graveyard}. It stopped, for reasons of its own, at a {bakery|chapel|kennel}.",
        "d:storm| The wind took the roofs off {C} in alphabetical order, or so the {trades} claim. By morning there were boats in the orchards.",
        "d:storm| {P} name their storms after unpopular {kins}. This one was named {who}, and nobody has been called it since.",
        "d:star| A light crossed the sky, brighter than noon, and {P} counted {#4-30} breaths before the sound came. A forest lay down all at once, pointing away.",
        "d:wave| The sea drew back a long way, and children ran out to pick up the fish. {P} teach a different game now.",
        "d:frost| Birds fell out of the air frozen, in what the calendar called spring. {P} burned the calendar, and then the furniture.",
        "d:drought| The rains did not come, and then it was the year in which the rains did not come. {P} dug their wells {#3-9} times deeper and named the new depth after {who}.",
        "d:drought| Rivers went first to stones and then to a line on the map. {A} ferrymen sat on their boats in the dust, out of habit.",
        "d:drought| The clouds came over {P} every evening, looked, and moved on. By {season} people had stopped waving.",
        "d:frost| The sea froze as far out as anyone would walk. {P} met on the ice, sold each other {goods}, and tried not to look down.",
        "sudden| There was a before and there was an after. In {C} they were separated by {#20-90} seconds.",
        "sudden| By evening {P} had lost {#2-9} towns and were passing buckets, bread and blankets along a line of people who had not been speaking to each other.",
        "sudden| The old maps of {P} had to be corrected. A hill was missing, and there was a lake with a {weathervane|bell tower|line of chimneys} in it.",
        "sudden dev+| {P} asked the priests what they had done to deserve it. The priests, whose own roof was in the street, said they would get back to them.",
        "inv+| {who} had written {#3-9} letters warning about it. They were found later, filed under {gardens|poetry|miscellaneous}.",
        "sudden mer+| The warehouses went, with everything in them. For {#3-9} weeks {P} walked about in a wind that smelled of {cinnamon|burnt sugar|coffee|wine}.",
        "d:wave| {#40-90} {A} ships were found up a hill, lined up quite neatly. Two of them are still lived in.",
        "war+| {A} troops were called out against it, and stood in ranks, not knowing where to point anything.",
        ">6500| The warning system of {P} worked perfectly. It rang in a room where {the operator had gone for tea|the door was locked|everyone was already under the desk}.",
        "<3000| {P} say the world turned over in its sleep that year. They moved to the other side of the hill, so as not to be in the way."
      ],
      x: [
        "Rebuilding began on the third day, with a {soup kitchen|gallows|census}.", "sudden| A baby was found in {a drawer|a flour bin|an apple tree}, furious and unhurt.", "sudden| The survivors argued about where the street had been.", "sudden| They found the dog. It had been guarding a door with no house.", "People slept outdoors for a year, and some never went back in.", "Strangers sent {blankets|sermons|onions}, and a few came themselves.",
        "The new town was laid out with wider streets and was never as well liked.", "dev+| The one idol left standing had its popularity transformed.", "mer+| Timber merchants wore black and did well.", "inv+| The houses that came after had crossed beams and bad windows.", "The place name for it, “{w:grief}”, is on no official map.", "On the anniversary they put out the lamps and stand still for as long as it lasted."
      ]
    },
    trade: {
      t: ["{P} trade with {O}", "The {salt|amber|tin|silk|onion|wool} road", "{goods^}, mostly", "Weights and measures", "A handshake at {C}", "The first cart from {O}", "What {O} wanted", "Fair price", "Caravans", "The {B} quarter", "The market opens", "{who} drives a bargain", "Two languages, one price"],
      l: [
        "{P} sent {goods} to {O} and got back {goods2}. Each side thought the other had been robbed, which is how you know it was fair.",
        "The road between {P} and {O} was a goat track until the {goats|smugglers} were joined by {bankers|bishops|honeymooners}.",
        "{who} and {foe} had no language in common and a great deal of {goods}. They settled a price by {hopping|holding hands under a cloth|drawing in the dust|sighing}, and the method became standard.",
        "It was {goods} that {P} wanted. {O} had not known until then that anyone would pay for that sort of thing.",
        "Trade with {O} opened in {season}, with {#3-30} carts, {#2-9} interpreters and a fight about {weights|parking|the word for dozen}.",
        "A {B} quarter grew up in {C}: {#9-60} houses, one temple, and a kitchen that {A} officials visited far more often than their duties required.",
        "{L} borrowed the word “{v:price}” from {O}, along with {numbers|the fork|the habit of paying later}.",
        "{A} children wore {B} cloth, {B} children sucked {A} sweets, and the two armies were discreetly reduced.",
        "The ledgers of {C} for this year list {goods}, {goods2}, {#2-9} parrots and “one philosopher, damaged”.",
        "Every {season} the caravans came through {C}, and for {#5-12} days nobody there could sleep, park a cart or feel poor.",
        "{P} began to strike coins with the same weight on both sides of the hills. It put a number of thumbs out of work.",
        "For a sack of {crop} you could now have {goods}. A {trade}'s {kin} could now have ideas.",
        "{A} merchants found they could sell {goods} to people who already had plenty, by putting a small picture on it.",
        "A fair was held in {season}, in a field that belonged to nobody. {P} came with {goods} and left with news, fleas and sons-in-law.",
        "Nothing changed hands at first. {P} left {goods} on a rock, went away, came back and found {goods2} there instead. It went on like that for {#5-30} years before anyone waved.",
        "sea+| {A} hulls came home low in the water, smelling of {pepper|oranges|cedar|dried fish}. The harbour gulls learned the timetable.",
        "sea+| A {A} captain could buy {goods} in one port, sell in {#2-6} others, and be cheated in all of them in the local style.",
        "mer+| {P} had no word for a gift that did not also mean “{w:deposit}”. {#20-90} caravans a year went out on that understanding.",
        "mer+| {who} never left {C} and owned a share in every {ox cart|ferry|camel} between there and the horizon. {he} travelled by {signature|abacus|messenger}.",
        "war+| It annoyed the generals that {P} could simply buy what they had been planning to take.",
        "dev+| The pilgrim road paid for itself. {P} sold {candles|sandals|splinters of the true door} by the gross.",
        "inv+| {who} sold {#2-9} hundred {locks|spectacles|water clocks} abroad in a year. They stopped working after three, and {he} sold the repairs.",
        "<2500| A shell from a far coast was found in an inland {A} grave, {#200-900} miles from any wave. It had passed through a great many hands, all of them kind enough to pass it on.",
        ">6500| {A} goods went out by the trainload, in crates stamped with a {anchor|elephant|eagle}. Somewhere a village that had made its own {soap|hats|spoons} for a thousand years stopped."
      ],
      x: [
        "The customs house was the first two-storey building most people had seen.", "Smugglers were consulted on the best route.", "Prices were posted, then argued with.", "Recipes travelled faster than the goods.", "There was a shared table at the inn, and by {season} a shared set of jokes.", "Someone counterfeited it within the month.", "A cough came along too, but that is another entry.",
        "war+| Spies travelled free.", "mer+| Interest was charged, and then discovered to be fascinating.", "dev+| Two sets of gods were painted on the same tailgate.", "d:sea| The lighthouse keeper took a small percentage.", "The scales are still in {C}, and still slightly off.", "It did more for peace than the treaties had."
      ]
    }
  };
  const more = (type, part, list) => BANK[type][part].push(...list);
  more("city", "t", ["town| A new town", "town| {P} build", "town| Streets", "town| Smoke, then chimneys"]);
  more("city", "l", [
    "town| {P} founded a town that {season}, and argued about its name for so long that the mapmaker gave up and drew a circle.",
    "town| A new town went up around a {well|kiln|brewhouse}. The {trades} came first and took the corners.",
    "town| Where there had been a camp there were now {#30-90} roofs and a rule about dogs.",
    "town| Nobody planned the place. {P} kept adding one more house for one more {kin}.",
    "town| Stakes were hammered in, string was run between them, and a {beast} walked through it all. {P} built along the string as they found it.",
    "town| It rained on the day the foundations were dug. {P} called this lucky and looked for higher ground the next morning.",
    "town| {#20-90} families, a {trade} and a locked box came over the hill with everything they owned. By {season} there was a street.",
    "town| The town was founded twice, since the first time nobody had brought a {hammer|rope|witness}.",
    "town| Every new place needs a reason, and {P} gave three: {clay|grazing|timber}, clean water, and distance from their relatives.",
    "town| Before the first roof was on, somebody had opened a {tavern|stall|ledger}. {P} still consider that person the founder.",
    "town| Old hearths were found under the turf, cold for longer than anyone could say. {P} lit theirs on top.",
    "town| Two carts broke an axle on the same bend in the same week. {P} mended neither, and so there is a town there."
  ]);
  more("war", "l", [
    "solo| Drums were heard over the ridge for {#3-9} nights. On the next, {P} went up to see, with torches and most of their young men.",
    "solo| {P} fought that year, and the reasons given were {honour|cattle|a well|an insult at a wedding}. The cattle at least could be counted."
  ]);
  more("peace", "t", ["solo| {P} go home", "solo| The fighting stops"]);
  more("peace", "l", [
    "solo| {P} buried their weapons under a {pear|walnut|thorn} tree and told everyone where, so that nobody could be the first to go and look.",
    "solo| The last arrow of the war is said to have missed. {P} keep it in a box.",
    "solo| One morning the sentries of {P} were told to go home, and stood about for a while before they did.",
    "solo| {#9-30} old enemies sat in one room until the {soup|candle|firewood} ran out. {P} got a peace out of it, and a recipe."
  ]);
  more("conquest", "l", [
    "town| {P} took the high ground, then the low ground, then the {trades}. After that it was theirs in every way that could be written down.",
    "town| Boundary stones were dug up by night and planted again further out. {P} had grown.",
    "town| A valley woke up {A}. The rooster was the first to be told.",
    "town| Riders came with a paper that nobody could read. It said the land belonged to {P}, and the riders waited while this was understood."
  ]);
  more("trade", "t", ["The {salt|amber|tin|silk|onion} carts", "{goods^} for {goods2}"]);
  more("trade", "l", [
    "solo| Strangers came down the road with {goods} and an honest expression. {P} bought the {goods}.",
    "solo| {P} opened a market every ninth day, and by the third one people were travelling {#2-9} days to be overcharged at it.",
    "solo| A {trade} set out with {goods} on a {beast} and came back a year later with {goods2}, a limp and a second language."
  ]);
  more("birth", "l", [
    "It is hard to say when a crowd becomes a people. With {P} it was probably the night they all told the same lie to a {tax collector|passing chief|travelling priest}.",
    "Some arrived from the north with {beasts}, some from the south with {goods}. By {season} they had stopped asking one another where they were from, and were {P}.",
    "{P} say they were lost, and that the place where they stopped being lost is home.",
    "One {kin} would not go a step further. The rest put down their bundles to argue, and {P} are still there.",
    "A name was needed for the {festival|treaty|gravestone}, and somebody said {P}. It could easily have been something else.",
    "They shared {goods}, then a wall, then a cemetery. After the cemetery it was hard to pretend they were not {P}."
  ]);
  more("birth", "x", [
    "The first winter was discussed for centuries.", "Their enemies were chosen later, with some care.", "An early proverb of theirs runs: “{Count the goats twice|A neighbour is a kind of weather|Ask the cook}.”", "They were good at {soup|fences|funerals} from the beginning.", "Nobody wrote any of this down at the time, and it shows.",
    "The oldest song they have is about {a missing cow|cold feet|somebody's mother}.", "For now they owned what they could carry, plus one {beast}.", "Everyone was related by the third generation, and behaved accordingly.", "The place had one drawback, which they discovered in {season}."
  ]);
  more("birth", "t", ["A quarrel with a view", "The night they stopped walking", "{P} light their fires", "Tents, then walls", "One {beast}, many cousins", "Counting heads"]);
  more("city", "l", [
    "{C} grew around a tree that nobody was allowed to cut. The tree is gone, and the street still bends.",
    "First came the {goats|charcoal burners|exiles}, then the {trades}, and then a sign saying {C}.",
    "{P} needed somewhere to put {their grain|their old people|the army|the extra cousins}. They put them in {C}.",
    "It is said that {who} threw a {hat|spear|shoe} and built {C} where it landed. The throw was apparently a poor one.",
    "“Only for the summer”, they said of {C}, unrolling their bedding.",
    "Somebody dug for {water|tin|a buried aunt} and found good clay. {C} is what became of the clay.",
    "{C} has {#3-9} founding legends, and the {trades} each keep their own. The drains support none of them.",
    "The first winter in {C} was spent in one long house, {#30-90} people and their {beasts}. This is thought to explain the thickness of the walls that came later.",
    "A surveyor put {C} on the wrong side of the hill. By the time {P} noticed, there was a {bakery|school|cemetery}.",
    "To begin with {C} was a name for {a smell of smoke|a place to change oxen|a bad corner on the road}. Then it had roofs."
  ]);
  more("city", "x", [
    "The founders' initials are under the {bridge|altar|third step}.", "There were {#2-6} taverns before there was a doctor.", "Lost travellers were a large part of the early population.", "The first theft was of {a ladder|a hen|the town seal}.", "Dogs settled the boundaries before the council did.",
    "The mud there is remembered with something like love.", "By the second year it had a {rival|debt|ghost}.", "Its first festival honoured the {plough|ferry|cook}, and ran a day over.", "Not one of the original houses is left, but the arguments are.", "The {kins} came to visit, and had to be given houses.", "Swallows took to the eaves at once, which was held to be a compliment.", "An early census gives {#200-900} people and one bear."
  ]);
  more("city", "t", ["{C} gets a name", "Pegs and string at {C}", "{C}, for the time being", "The {trade}'s house at {C}", "Mud and good intentions", "{C}: the first winter", "Roofs at {C}", "Why {C} is there", "A dot on the map", "The gate goes up at {C}", "Moving to {C}"]);
  more("war", "l", [
    "{P} sent {O} a {dead fish|broken spear|very short poem}. War followed within the month.",
    "What {O} called a hunting party {P} called an invasion. There were certainly a lot of hunters.",
    "{who} dreamed of victory, and {P} set out the next morning without breakfast.",
    "In the first week {P} took {#3-9} villages from {O}. In the second week they gave most of them back.",
    "The cavalry of {P} charged magnificently at {what turned out to be a hedge|a flock of sheep in mist|the wrong army}. Somebody won, later on, with shovels.",
    "Winter came down on both camps. The sentries of {P} and {O} lit one fire between them and put it out before the officers were up.",
    "Letters home from {A} soldiers ask for {socks|onions|news of the cow}. They do not mention {O} at all.",
    "{A} strategy was to go round the marsh. {B} strategy was to wait for them to try it.",
    "A bridge was built, burned, built and burned. {P} and {O} between them lost {#2-9} hundred people over a river you could wade.",
    "{O} had the numbers, {P} had the hill, and the hill had no water."
  ]);
  more("war", "x", [
    "The {beasts} were eaten in the end.", "One village changed sides {#4-11} times and kept a set of both flags.", "A truce was called for the harvest, and kept.", "The maps were wrong on both sides, in different places.", "The bravest act of it was a {cook|stable boy|widow}'s, and went unrewarded.", "Somebody's {kin} grew rich on boots.",
    "For years afterwards {trades} would not work with their backs to a door.", "A field there has never been ploughed since, though no one forbids it.", "Children played at it before it was over.", "The generals dined together afterwards and compared notes.", "It is remembered chiefly for the weather.", "They came home to find that the hens had stopped laying."
  ]);
  more("war", "t", ["The hill nobody wanted", "Boots, mud, trumpets", "{P} march", "A quarrel with {O}", "{O} at the gates", "The burning of the {bridges|barns|boats}", "Bad blood in {season}", "What the drums said", "Two armies, one river", "The {#2-9} thousand", "Letters from the front", "Crows"]);
  more("conquest", "l", [
    "{who} rode into {C} on a borrowed horse, to modest cheering. {P} had supplied the crowd as well.",
    "The surrender of {C} was written out in {A} and in {B}. The two versions differ about the {taxes|bells|orchards}.",
    "When {P} came over the wall at {C} they found the {trades} at work, who asked them to wipe their feet.",
    "The new governor of {C} asked for a list of everyone who might make trouble. He was brought the census.",
    "{O} had left a garrison of {#20-90} to hold the place. {P} found them playing cards and let them finish the hand.",
    "A people can be conquered in an afternoon. {P} spent the following {#20-80} years finding out what they had conquered.",
    "The flag came down, another went up, and the washing stayed on the line. {P} had arrived.",
    "It was done with {#3-9} thousand soldiers and one bribe. {P} have statues of the soldiers."
  ]);
  more("conquest", "x", [
    "The old mayor became the new mayor, with a different hat.", "The archives burned for {#2-6} days.", "Cooks moved between the two peoples faster than the clerks did.", "In the villages it was some years before anyone heard.", "The new masters found the beds too short.", "A curfew was declared, and lovers got faster on their feet.", "The victory arch was built from the paving of the road home.", "There are two words there for “please” to this day.", "The conquerors asked for the local wine, and that was the beginning of the end of them.", "Old maps were collected and burned, except for the ones in attics.", "A generation later the best {A} poets all came from there."
  ]);
  more("conquest", "t", ["The border jumps", "{A} law", "Somebody else's kitchen", "Ladders and bread", "The day the signs changed", "{P} move in", "The surrender", "A larger map", "What {P} now owned", "The governor's first list", "Terms for the losers"]);
  more("peace", "l", [
    "The war had cost {P} {#3-9} thousand people and got them a {swamp|hill|tollbooth}. They offered it back, and {O} would not have it.",
    "A child wandered across the lines after a {beast}, and nobody fired. {P} and {O} were talking by evening.",
    "The negotiators of {P} and {O} were locked in without {food|chairs|their advisers}. They were quick.",
    "Neither side would say “surrender”. {P} and {O} settled on “rest”.",
    "{who} threw {his} sword in the river as a gesture. It was fished out, cleaned and returned, and {he} had to do it again.",
    "Peace broke out on the {left|eastern|cold} flank first. {P} at headquarters heard of it from the cooks."
  ]);
  more("peace", "x", [
    "The hostages had to be asked twice to go home.", "The treaty was copied onto {goatskin|copper|a cathedral wall}, where it could be ignored by everyone.", "For {#3-9} years the drums were used to store {crop}.", "The first joint project was a {ferry|gallows|cookbook}.", "It was signed on a barrel, and the barrel is in a museum.", "Farmers went back to their fields with long rakes, carefully.", "A generation grew up that thought helmets were for {hens|flowers|carrying plums}.", "One soldier in the hills did not hear about it for {#9-30} years.", "Mostly people slept.", "{A} widows and the widows of the other side have met there every {season} since.", "The musicians had learned both anthems and played neither."
  ]);
  more("peace", "t", ["The bell with a flat tone", "Prisoners walk home", "No more than was needed", "Rest", "{P} put it down", "The hundredth clause", "Shared soup", "The helmets are planted with beans", "Nothing to report"]);
  more("plague", "l", [
    "{P} had a cure for it, made of {onions|mercury|pigeon|prayer}, which finished off the ones who were getting better.",
    "The ferrymen would not cross. {P} on either bank shouted the names of the dead over the water each evening.",
    "It killed {#2-9} kings in a single {season}. {P} ended up with a {kin} of the royal cook, who was rather good.",
    "A stranger was blamed, naturally. {P} drove {#3-19} strangers out, and the fever stayed.",
    "Some shut themselves in and some danced. {P} who did both had the same luck as {P} who did neither.",
    "There was a smell first, sweetish, like {pears|wet hay|old flowers}. {P} threw out {the fruit|the bedding|everything that had ever been a flower}, and it stayed.",
    "The grave diggers of {P} asked for higher wages, and got them, and did not live to spend them."
  ]);
  more("plague", "x", [
    "Beds were burned that had been in families for {#3-9} generations.", "The schools reopened with the desks further apart.", "People remembered who had brought soup.", "Letters were held over smoke before anyone would read them.", "Grass came up between the paving stones, very green.", "There was a glut of {shoes|cradles|fiddles}.", "A law about wells was passed, and is still the best one they have.", "The rich went to their country houses and took it with them.", "Nobody shook hands for {#20-60} years.", "Songs from that time stop in the middle.", "Every family has a story about the one who opened the window.", "The survivors were very kind, or very drunk."
  ]);
  more("plague", "t", ["The breath of the {well|market|harbour}", "Smoke and vinegar", "Every third house", "The physicians disagree", "White cloth", "The empty school", "Grass in the market", "A cough in the {trades}' quarter", "The orphans' year"]);
  more("famine", "l", [
    "There was a wedding among {P} that {season} with one {egg|onion|carp} for {#20-60} guests. It was carved with great skill.",
    "Three harvests failed, and the third was the fault of the first two. {P} had eaten the {plough oxen|seed|farmers' patience}.",
    "First the inns of {P} stopped serving seconds. Then they stopped being inns.",
    "The rain came at the wrong time, in the wrong place, and fell sideways. The {crop} went black in the ear.",
    "Parents among {P} told their children it was a game, to see who could eat slowest.",
    "A blight got into the {crop}. It smelled of {mushrooms|cellars|wet dog}, and {A} farmers can still pick out that smell at a hundred paces.",
    "{P} walked to where there was said to be food. They met people coming the other way for the same reason."
  ]);
  more("famine", "x", [
    "Belts were remade from saddles, and then the saddles were gone too.", "The mill turned with nothing in it, to keep people's spirits up.", "Thieves were let off with a warning and a crust.", "Someone kept a {rose bush|canary|pet snail} alive through all of it.", "Portraits of that generation show large eyes.", "The poor had some practice at it, and taught the rich.", "No dogs barked by the end.", "Every garden wall in the country leaned a little from being climbed.", "The tax was collected in full.", "There are still pots of dried {crop} in the walls of old houses, found by builders.", "A bowl left at a stranger's door was never spoken of by either side."
  ]);
  more("famine", "t", ["Acorns", "One spoon each", "The empty mill", "What the jars held", "A thin wedding", "Walking to where the food was", "The blight", "Counting spoons", "Snow on the {crop}"]);
  more("discovery", "x", [
    "The neighbours came to laugh and stayed to take notes.", "The first one blew up.", "It was drawn on a tablecloth, and the tablecloth was washed.", "Two people claimed it, and their descendants do not speak.", "A guild was formed to stop anyone else from doing it.", "For a while it was used mainly to impress visitors.", "It made {#2-9} trades unnecessary and {#9-30} new ones exhausting.", "The {kin} said it was dangerous, and was right.", "Within the year someone had used it to cheat at cards.", "No one noticed on the day itself. It was a {Tuesday|wet afternoon|feast day}.", "The notes are in a museum, with a soup stain on the important page.", "The old way is still better, according to people who have not tried it since."
  ]);
  more("discovery", "l", [
    "A problem that had annoyed {P} for {#9-60} generations was solved between breakfast and noon. They spent the afternoon feeling foolish.",
    "Someone among {P} did a thing by mistake, and then, which is the rarer talent, did it again.",
    "{who} was looking for {a way to turn lead into gold|a lost earring|a cure for snoring}. What {he} found was of more use to {P}, and paid worse."
  ]);
  more("discovery", "t", ["k:?| {P} and {D}", "k:?| {D}, at last", "k:?| First {D}", "The {kin} said it would never work", "Burnt fingers", "Second attempt", "Between breakfast and noon", "It works", "A stain on the page", "The guild objects"]);
  more("wonder", "l", [
    "Three rulers of {P} died before it was finished, and each had moved the stairs.",
    "The plans called for marble. {P} used what they had, which was {brick|basalt|stubbornness}, and it has lasted longer than marble would.",
    "{#2-9} thousand people hauled on the ropes, and somebody among {P} was paid just to sing. The song sets the height of every step.",
    "Seen from below it seems to lean. Seen from above, say the {trades} who mend it, it is the rest of {A} country that leans.",
    "{P} meant to stop at a sensible height. There is a mark on the wall where the sensible height was.",
    "The last stone would not fit. {who} had it turned upside down, and {P} have admired the detail ever since."
  ]);
  more("wonder", "x", [
    "Birds changed their route.", "{#4-30} workers are inside the walls, and are remembered on a small plaque.", "Lightning has struck it {#9-60} times and seems to enjoy it.", "The guides make up the dates.", "You can still see a thumbprint in the mortar.", "Enemies who came to burn it took off their hats first.", "The scaffolding was so good that people were sorry to see it go.", "It was paid for with a tax on {salt|windows|beards}, which is still collected.", "A child asked if it could be made to move."
  ]);
  more("wonder", "t", ["Three rulers and a staircase", "The sensible height", "Ropes, songs, stone", "What the tax on {salt|beards|windows} bought", "{P} show off", "Seen from everywhere", "The last stone", "A very large idea", "The architect's funeral", "Stone by stone"]);
  more("voyage", "l", [
    "Nobody among {P} believed there was anything out there. {#20-60} of them went to make sure.",
    "A map bought in a tavern showed an island. {P} fitted out {#2-5} ships, sailed for {#30-80} days, and found the man who had drawn it, stranded.",
    "The far country had {blue lizards|bells in the trees|no word for war|rain that fell warm}. {P} at home preferred to hear about the prices.",
    "The rudder broke in the first month and {P} went where the sea was going. They have since described this as a plan.",
    "They took {goods} to trade, {crop} to plant and a {beast} for luck. {P} at the far end were asked mainly about the {beast}.",
    "For {#9-30} nights running the travellers of {P} saw stars that were on nobody's chart. They named them after food."
  ]);
  more("voyage", "x", [
    "On the way home nobody could agree which way was home.", "The {kin} had already sold the furniture.", "One passenger had been counted twice, and one not at all.", "Several maps improved, and several marriages.", "The {beast} came back fatter.", "They had left a flag there, and it was put to use as a tablecloth.", "It was a year before the taste of salt went away.", "Later ships looked for the place and could not find it.", "The youngest of them lived to be very old and told it differently each time.", "They brought home a disease, a dance and a kind of bean."
  ]);
  more("voyage", "t", ["Stars on nobody's chart", "The far beach", "One ship back", "A plan, in hindsight", "Out", "Blue lizards", "Where the birds were going", "The cook who could not cook", "Footprints"]);
  more("schism", "l", [
    "The two halves of {P} agreed on everything except who should say so.",
    "A comma was moved in the law of {P}. {#2-9} hundred people died of it.",
    "At the great meeting {P} shouted until {season}. Those on the left side of the hall went home by the left road, and that was the frontier.",
    "{P} had put off the argument for {#40-90} years out of politeness. It had not improved with keeping.",
    "One {kin} said a thing at a funeral that could not be unsaid. Within the year {P} had two capitals.",
    "The young wanted to change {the hymns|the hats|the inheritance laws|everything}, and the old wanted to be asked. {P} came apart along the dinner table.",
    "Nobody left {P}, strictly speaking. Each half expelled the other on the same afternoon."
  ]);
  more("schism", "x", [
    "The good silver was sawn in half.", "Both kept the same holiday, on different days, with the same cake.", "The {trades} went on lending each other tools after dark.", "Spies had an easy time of it, being related.", "A wall was built. Boys were on top of it by the evening.", "There was one bell between them, and it was left silent.", "They agreed never to mention it, and have mentioned nothing else since.", "The cemetery is shared, for now.", "Signposts were turned round at night.", "Cats crossed freely."
  ]);
  more("schism", "t", ["The comma", "Left road, right road", "A thing said at a funeral", "Two capitals", "Saws and silver", "The larger half", "Expelled, both", "Chalk on the table", "The family no longer dines together"]);
  more("golden", "l", [
    "People moved to {P} for the {soup|music|plumbing}, and wrote home that it was all true.",
    "The hospitals of {P} were free, the bridges were painted, and there were arguments in the newspapers, or whatever they had, about {birdsong|vowels|the correct way to slice a pear}.",
    "Thieves among {P} complained of a lack of locks.",
    "{who} wrote {#9-60} plays in those years. {P} hissed at most of them, and knew them by heart.",
    "Even the prisons had gardens. {P} let a man out early, in one case, for his {marrows|roses|bees}.",
    "In those days a {trade} among {P} could retire at fifty and be a nuisance until ninety.",
    "Strangers were asked three questions: where from, how long, and have you eaten. {P} listened only to the third answer.",
    "The army of {P} was mostly a band."
  ]);
  more("golden", "x", [
    "It cannot have been as good as all that, but the plates were beautiful.", "The bill came later, addressed to the grandchildren.", "Everyone was a little vain, and with reason.", "There was a shortage of things to be brave about.", "The tax collector was invited to weddings.", "Good ink was cheap, which is why we know so much about it.", "People argued late with the windows open.", "The old thought it had gone too far, and took second helpings.", ">2500| Clocks from that century still keep time.", "Dentists did well.", "Those born into it thought it was the weather."
  ]);
  more("golden", "t", ["A band with an army", "Have you eaten", "The century of good soup", "Bread and arguments", "Open windows", "Peaches", "The bill comes later", "Gardens in the prisons", "A quiet harvest", "Everything mended"]);
  more("collapse", "l", [
    "The capital of {P} was evacuated in good order, apart from the {library|zoo|old king}.",
    "In the last year of {P} there were {#4-9} emperors and one working {bridge|well|oven}. People were loyal to the last of these.",
    "{P} sent for help in {#3-9} directions. One messenger came back, with a bill.",
    "The fields of {P} went to thistle, then to birch, then to {boar|deer|wolves}. It took less time than building the granary had.",
    "Somebody had to be the last of {P}. It was a woman who sold {eggs|candles|thread}, and she had no idea.",
    "Great powers are supposed to fall with a crash. {P} came down like plaster, a bit at a time, on people who were eating.",
    "The soldiers of {P} were paid in land, {most of it under water|which belonged to someone else|as yet unconquered}, and one morning they went to look at the land."
  ]);
  more("collapse", "x", [
    "Goats got into the archive.", "Neighbours moved the border stones in, a yard each night.", "For {#30-90} years beggars there wore very good coats.", "Their measurements are still used for {rope|coffins|horses}.", "Nobody rang anything.", "Somewhere a clerk finished the day's filing.", "The roads outlasted everyone who knew where they went.", "Good doors turned up in farmhouses for miles around.", "Poets who had never been there wept over it for centuries.", "The rain came in, first politely.", "Children found a crown and used it for {marbles|catching frogs|a goat}."
  ]);
  more("collapse", "t", ["Thistle, birch, {boar|deer|wolves}", "The woman who sold eggs", "Plaster", "The last messenger", "Four emperors and a bridge", "{P} stop", "Good coats, no bread", "Goats in the archive", "The long goodnight", "What the rain did"]);
  more("prophet", "l", [
    "A shepherd from the edge of {A} country began to answer questions that nobody had asked yet. People came with new ones and went home quiet.",
    "An old woman of {P} stopped speaking for {#7-20} years. When she started again there were {#2-9} hundred people waiting at the door.",
    "Someone stood up in the market of {P} and said, “You could all just stop.” It was the way it was said.",
    "The child did not cry when it was born, {P} say. It looked around the room and sighed.",
    "A beggar told {P} that the god they were looking for was at the back of the queue. A great many people turned round.",
    "It was a bad year, and {P} were ready to listen to anyone. They were lucky in who turned up.",
    "The ferryman refused all payment and asked each passenger for one true sentence. {P} came from {#4-12} days away to be rowed across.",
    "A hermit of {P} was pulled out of a cave against his will and asked for advice. He told them to put him back, and this has been interpreted.",
    "The teacher left no writings, only {#9-30} sayings and a very worn pair of sandals. {P} have divided the sandals."
  ]);
  more("prophet", "x", [
    "The rich were moved, and stayed rich.", "Three cities claim the birthplace, and {#2-6} the grave.", "Bakers made a loaf in the shape of it.", "The jokes were left out of the official version.", "A rule was added later about hats.", "Everyone was gentle for about {#5-20} weeks.", "The sick were not all healed, but they were all visited.", "It was the questions people kept, more than the answers.", "The first doubters were given good seats.", "A council met to decide what had been said."
  ]);
  more("prophet", "t", ["The back of the queue", "One true sentence", "Sandals", "You could all just stop", "The hermit is disturbed", "A very quiet crowd", "Sayings", "Red mud", "The {trade}'s last customer", "The hill and the crowd"]);
  more("disaster", "l", [
    "sudden| It lasted less than an hour. {P} have been describing it ever since.",
    "The wells went {warm|sour|dry} on the Monday. By the Thursday {P} knew why.",
    "sudden| Half of {P} ran uphill and half ran down. Only one of these was right, and there had been no way of telling.",
    "sudden| {who} went back for the {beast}, which had already left. The rest of the town met them both on the road.",
    "sudden| The birds left first, then the rats, then a {trade} with a bad feeling. {P} still pay the {trade}'s family a small pension.",
    "sudden| People remember what they were holding. Among {P} it was mostly {bread|a child|a door handle|a spoon}."
  ]);
  more("disaster", "x", [
    "sudden| The clocks were left at the hour it happened.", "For weeks the only thing for sale was {nails|rope|soup}.", "sudden| A choir was heard singing under the {rubble|mud|ash}, and was dug out, still in tune.", "Rivals shared a tent and found they snored alike.", "The official count was rounded down.", "sudden| Good soil came of it, in about {#80-90} years.", "They rebuilt in the same place, since that was where they lived.", "Wedding dresses were cut up for bandages.", "The mayor was seen carrying water, and was re-elected for life.", "sudden| Strange fish were found for miles.", "{A} children have a rhyme for what to grab first."
  ]);
  more("disaster", "t", ["What they were holding", "sudden| Uphill or down", "The birds left first", "sudden| Less than an hour", "The wells turn", "A line of buckets", "The official count", "d:storm| Boats in the orchard", "Everything, everywhere, wet or burning"]);
  more("trade", "l", [
    "The first {A} trader to reach {O} was robbed. The second brought the robbers {goods}, and that was the start of it.",
    "{O} would not take coin. They took {goods}, at arm's length, and gave {goods2} for it, and {P} went home delighted.",
    "Between {P} and {O} lay {#4-12} days of bad road and {#3-7} toll gates. The onions arrived with opinions.",
    "A shop opened in {C} that sold nothing made within {#2-9} hundred miles. The queue went round the well.",
    "{P} weighed honestly, and the {B} traders weighed honestly, and the scales did not agree. A third scale was sent for.",
    "By the end of the year you could find {A} {crop} in {B} soup, and no going back."
  ]);
  more("trade", "x", [
    "Inns along the way learned to water the beer in two currencies.", "The donkeys knew the route better than the drivers.", "Everyone had a cousin in the business by {season}.", "Not all of the {goods} turned out to be genuine.", "Old enemies turned out to have excellent {cheese|carpenters|manners}.", "The road was swept, for the first time in its life.", "It was the {kins} who did the real bargaining.", "Boredom was reduced on both sides.", "Fashions in hats became alarming.", "Bandits formed an association and published their rates.", "Words came with it, unpacked last."
  ]);
  more("trade", "t", ["The third scale", "Toll gates", "A shop in {C}", "{goods^} at arm's length", "The honest thumb", "The robbers' share", "{A} {crop} in {B} soup", "Packed in straw", "Every ninth day", "The donkeys know the way", "An exchange"]);

  const DISC = { fire: "fire", farming: "farming", bronze: "bronze", writing: "writing", sail: "sail", iron: "iron", philosophy: "philosophy", print: "print", steam: "steam", electricity: "electricity", flight: "flight", space: "space" };
  const PLURAL = { ox: "oxen", goose: "geese" }, plural = (w) => PLURAL[w] || w + "s";
  const SEASONS = ["spring", "early spring", "summer", "late summer", "autumn", "late autumn", "winter", "midwinter"];
  const TRAIT = { war: "warlike", sea: "seafaring", dev: "devout", inv: "inventive", mer: "mercantile" };

  // --- template compiler: text -> nested segments, plus the conditions it needs
  const NEEDS = { O: "other", B: "other", C: "city", L: "lang", foe: "foe", who: "who", who2: "who", he: "who", him: "who", his: "who", himself: "who" };
  function compile(src) {
    const t = { need: new Set(), cond: [], src };
    const m = /^([a-zA-Z0-9+\-:<>? ]+)\| /.exec(src);
    if (m) { t.cond = m[1].trim().split(/\s+/); src = src.slice(m[0].length); }
    let i = 0;
    function seq(depth) { // returns list of alternatives, each a segment list
      const alts = [[]]; let lit = "";
      const flush = () => { if (lit) alts[alts.length - 1].push(lit); lit = ""; };
      while (i < src.length) {
        const ch = src[i++];
        if (ch === "{") { flush(); alts[alts.length - 1].push(group()); }
        else if (ch === "}" && depth) { flush(); return alts; }
        else if (ch === "|" && depth) { flush(); alts.push([]); }
        else lit += ch;
      }
      flush(); return alts;
    }
    function group() {
      const alts = seq(1);
      if (alts.length > 1) return { alt: alts };
      const s = alts[0][0] || "", n = /^#(\d+)-(\d+)$/.exec(s);
      if (n) return { num: [+n[1], +n[2]] };
      const w = /^([wv]):(.+)$/.exec(s);
      if (w) { t.need.add(w[1] === "w" ? "word" : "oword"); return { word: w[2], other: w[1] === "v" }; }
      if (NEEDS[s]) t.need.add(NEEDS[s]);
      return { tok: s };
    }
    t.seg = seq(0)[0];
    t.need = [...t.need];
    t.len = (src.match(/[.?!]”?(?= |$)/g) || []).length;
    return t;
  }
  const BOOK = {};
  for (const k in BANK) BOOK[k] = { t: BANK[k].t.map(compile), l: BANK[k].l.map(compile), x: BANK[k].x.map(compile) };

  function allowed(t, c) {
    for (const n of t.need) if (!c.has[n]) return false;
    for (const s of t.cond) {
      if (s === "kin") { if (!c.kin) return false; }
      else if (s === "root") { if (c.kin) return false; }
      else if (s === "sudden") { if (/^(drought|cold|frost)$/.test(c.kind)) return false; }
      else if (s === "some") { if (c.kind === "annexed") return false; } // the losers are still about
      else if (s === "town") { if (c.has.city) return false; } // for entries where nobody recorded the place
      else if (s === "solo") { if (c.has.other) return false; }
      else if (s === "big") { if (!(c.weight >= 4)) return false; }
      else if (s[0] === "<") { if (c.year >= +s.slice(1)) return false; }
      else if (s[0] === ">") { if (c.year <= +s.slice(1)) return false; }
      else if (s[1] === ":") { const v = s.slice(2); if (s[0] === "k" ? (v === "?" ? !c.key : c.key !== v) : c.kind && c.kind !== v) return false; }
      else if (s === "sea+" && c.kind === "land") return false;
      else { const v = c.traits[TRAIT[s.slice(0, 3)]]; if (typeof v !== "number" || (s[3] === "+" ? v < 0.58 : v > 0.35)) return false; }
    }
    return true;
  }
  function pool(c, name) { // {crop} is the same crop all through one entry; {crop2} is a different one
    if (c.memo[name]) return c.memo[name];
    const second = name.endsWith("2"), base = second ? name.slice(0, -1) : name;
    if (second) pool(c, base);
    let v;
    const list = base === "season" ? SEASONS : POOLS[base];
    if (!list) return "";
    do v = c.q.pick(list); while (second && v === c.memo[base]);
    return (c.memo[name] = v);
  }
  function who(c, second) {
    const id = second ? "who2" : "who";
    if (!c.memo[id]) { c.memo[id] = c.lang.personName(c.id + id); c.memo.she = c.q.chance(0.5); }
    return c.memo[id];
  }
  function token(c, s) {
    switch (s) {
      case "P": return c.P; case "A": return c.A; case "O": return c.O; case "B": return c.B; case "C": return c.C;
      case "L": return c.lang.name; case "D": return DISC[c.key] || c.key;
      case "who": return who(c); case "who2": return who(c, 1); case "foe": return c.otherLang.personName(c.id + "foe");
      case "he": case "He": who(c); return c.memo.she ? "she" : "he";
      case "him": who(c); return c.memo.she ? "her" : "him";
      case "his": who(c); return c.memo.she ? "her" : "his";
      case "himself": who(c); return c.memo.she ? "herself" : "himself";
      case "he2": return c.q.chance(0.5) ? "she" : "he";
      case "beasts": return plural(pool(c, "beast")); case "kins": return pool(c, "kin") === "brother-in-law" ? "brothers-in-law" : c.memo.kin + "s";
      case "goods^": { const g = pool(c, "goods"); return g[0].toUpperCase() + g.slice(1); }
      default: return c.extra && c.extra[s] !== undefined ? c.extra[s] : pool(c, s);
    }
  }
  function render(seg, c) {
    let s = "";
    for (const g of seg) {
      if (typeof g === "string") s += g;
      else if (g.alt) s += render(g.alt[Math.floor(c.q() * g.alt.length)], c);
      else if (g.num) { let n = c.q.int(g.num[0], g.num[1]); if (n >= 100) n = Math.round(n / 100) * 100; s += numWord(n); }
      else if (g.word) s += (g.other ? c.otherLang : c.lang).word(g.word);
      else s += token(c, g.tok);
    }
    return s;
  }
  const UP = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  function polish(s) {
    s = s.replace(/'/g, "’").replace(/\b([Aa]) (?=[aeiouAEIOUÖÜ])(?!one\b|uni|use|eu)/g, "$1n ");
    return UP(s.replace(/([.?!]|\.”) ([a-zöü])/g, (m, a, b) => a + " " + b.toUpperCase()));
  }

  // Stateless variety: a shuffled deck is dealt across the years, or over event ids when there are some, so entries of one type close in time draw
  // different cards, and nothing depends on the order of calls. A caller that knows an entry's ordinal within its
  // type may pass it as ctx.n (or event.n); then the deck is dealt card by card and repeats become rare.
  const decks = new Map(), RANK = 3;
  function deal(c, list, salt) {
    const n = list.length, slot = c.nth >= 0 ? c.nth : c.rank >= 0 ? Math.floor(c.rank / RANK) : Math.floor(c.year / 90), block = Math.floor(slot / n), key = c.world + salt + block;
    let d = decks.get(key);
    if (!d) {
      const q = rng("deck:" + key); d = list.map((_, i) => i);
      for (let i = n - 1; i > 0; i--) { const j = Math.floor(q() * (i + 1)); const t = d[i]; d[i] = d[j]; d[j] = t; }
      if (decks.size > 4000) decks.clear();
      decks.set(key, d);
    }
    let at = (slot % n) + (c.nth >= 0 ? 0 : (hash(c.id) % 3) * Math.floor(n / 3));
    for (let i = 0; i < n; i++) { // if a card does not suit, look half a deck away, so its twin is far off in time
      const t = list[d[(at + (i ? (n >> 1) + i - 1 : 0)) % n]]; if (allowed(t, c)) return t;
    }
    if (allowed(list[d[(at + (n >> 1) + n - 1) % n]], c)) return list[d[(at + (n >> 1) + n - 1) % n]];
    return null;
  }

  const strip = (s) => String(s).replace(/^the\s+/i, "").trim();
  const FOLK = ["valley", "river", "hill", "marsh", "salt", "plains"];
  const label = (o) => (o && typeof o.name === "string" && o.name.trim() ? strip(o.name) : "");
  const usable = (l) => (l && typeof l.word === "function" && typeof l.personName === "function" && l.name ? l : null);
  function describe(event, ctx) {
    const ev = event || {}; ctx = ctx || {};
    const type = BOOK[ev.type] ? ev.type : "golden";
    const civ = ctx.civ || null, other = ctx.other || null, city = ctx.city || null, seed = ctx.seed === undefined ? "" : String(ctx.seed);
    const year = +(ctx.year !== undefined ? ctx.year : ev.year) || 0, nth = ctx.n !== undefined ? ctx.n : ev.n;
    const id = seed + ":" + type + year + ":" + (ev.id === undefined ? "" : ev.id) + ":" + (civ && civ.id !== undefined ? civ.id : "") + ":" + (city && city.id !== undefined ? city.id : "") + ":" + (other && other.id !== undefined ? other.id : "");
    const q = rng("say:" + id);
    const lang = usable(ctx.lang) || usable(civ && civ.lang), otherLang = usable(ctx.otherLang) || usable(other && other.lang);
    const a = label(civ), b = label(other), cn = city && typeof city.name === "string" ? city.name.trim() : "";
    const folk = q.pick(FOLK);
    const c = {
      rank: typeof ev.id === "number" ? ev.id : -1, nth: nth >= 0 ? Math.floor(nth) : -1, q, id, year, lang, otherLang, memo: typeof ev.person === "string" && ev.person ? { who: ev.person, she: q.chance(0.5) } : {}, world: seed.split(":")[0], weight: ev.weight || 0,
      P: a ? "the " + a : "the " + folk + " people", A: a || folk, O: "the " + b, B: b, C: cn,
      traits: (civ && civ.traits) || {}, kin: civ && civ.parent !== null && civ.parent !== undefined,
      key: ev.key || ctx.key || (ev.discovery && ev.discovery.key) || "", kind: (ev.kind || ctx.kind || "").replace(/^cold$/, "frost").replace(/^earthquake$/, "quake").replace(/^(tsunami)$/, "wave"),
      has: { other: !!b && b !== a, city: !!cn, lang: !!lang, who: !!lang || !!ev.person, word: !!lang, foe: !!otherLang && !!b, oword: !!otherLang && !!b && otherLang !== lang }
    };
    if (c.key && !DISC[c.key]) c.key = "";
    const book = BOOK[type];
    let leads = book.l;
    if (type === "discovery" && c.key && q.chance(0.85)) leads = leads.filter((t) => t.cond.indexOf("k:" + c.key) >= 0); // the thing itself, usually
    const lead = deal(c, leads, type + "l" + (leads === book.l ? "" : c.key)) || deal(c, book.l, type + "l");
    if (type === "disaster" && !c.kind) { const d = lead.cond.find((x) => x[1] === ":"); c.kind = d ? d.slice(2) : "unnamed"; } // keep title and tail to the same calamity
    let text = render(lead.seg, c);
    if (lead.len < 3 && q.chance(lead.len === 1 ? 0.85 : 0.5)) {
      const x = deal(c, book.x, type + "x");
      if (x) text += " " + render(x.seg, c);
    }
    const title = render((deal(c, book.t, type + "t") || book.t[0]).seg, c);
    return { title: polish(title), text: polish(text) };
  }

  /* ------------------------------------------------------------------ *
   *  4. MYTHS: whole little stories, furnished from the land they come from.
   *  ground, animal (singular), stuff, plant, hard (a bad season), sky (weather), high (features), work (a food)
   * ------------------------------------------------------------------ */
  const LAND = {
    sea: { ground: ["the reef", "the tideline", "the shallows"], animal: ["cuttlefish", "seal", "heron", "crab"], stuff: ["wet sand", "coral", "black mussel shell"], plant: ["kelp", "eelgrass", "samphire"], hard: ["the year the tide stayed out", "the long fog"], sky: ["fog", "spray"], high: ["islands", "sandbars"], work: ["smoked eel", "crab broth"] },
    ice: { ground: ["the ice", "the white shore"], animal: ["seal", "white bear", "raven"], stuff: ["blue ice", "whalebone", "old snow"], plant: ["lichen", "ice moss"], hard: ["the night that lasted a season", "the winter without a middle"], sky: ["sleet", "a green light"], high: ["glaciers", "icebergs"], work: ["seal fat", "warm blubber"] },
    tundra: { ground: ["the frozen moss", "the flat country"], animal: ["reindeer", "snow owl", "lemming", "musk ox"], stuff: ["antler", "frozen peat", "frost"], plant: ["cloudberry", "dwarf willow", "lichen"], hard: ["the double winter", "the summer that was only a Tuesday"], sky: ["drizzle", "hard frost"], high: ["frost heaves", "low hills"], work: ["marrow soup", "sour milk"] },
    boreal: { ground: ["the pine floor", "the dark wood"], animal: ["wolverine", "elk", "lynx", "woodpecker"], stuff: ["resin", "birch bark", "pine root"], plant: ["bilberry", "horsetail", "tree moss"], hard: ["the winter of axes", "the snow above the doors"], sky: ["snow", "blue dusk"], high: ["ridges", "bogs"], work: ["birch porridge", "bear stew"] },
    temperate: { ground: ["the leaf mould", "the oak wood"], animal: ["badger", "boar", "jay", "hare"], stuff: ["clay", "oak bark", "beech ash"], plant: ["bramble", "fern", "foxglove"], hard: ["the autumn that would not finish", "the wet hundred days"], sky: ["rain", "mist"], high: ["valleys", "hills"], work: ["acorn bread", "mushroom soup"] },
    grass: { ground: ["the grass", "the open plain"], animal: ["horse", "lark", "marmot", "crane"], stuff: ["horsehair", "sod", "yellow dust"], plant: ["feather grass", "wild onion", "thistle"], hard: ["the white wind", "the summer of burnt grass"], sky: ["wind", "hail"], high: ["ridges", "dry gullies"], work: ["mare's milk", "flatbread"] },
    desert: { ground: ["the sand", "the gravel waste"], animal: ["scorpion", "camel", "sand fox", "lizard"], stuff: ["salt", "red dust", "sun-dried clay"], plant: ["thornbush", "bitter melon", "saltbush"], hard: ["the nine years without a cloud", "the long noon"], sky: ["dust", "heat"], high: ["dunes", "canyons"], work: ["dates", "ash bread"] },
    savanna: { ground: ["the red earth", "the yellow grass"], animal: ["hyena", "elephant", "hornbill", "tortoise"], stuff: ["termite clay", "red ochre", "baobab wood"], plant: ["acacia", "wild sorghum", "gourd vine"], hard: ["the season of cracked mud", "the drought of flies"], sky: ["dry lightning", "warm rain"], high: ["flat-topped hills", "waterholes"], work: ["millet beer", "groundnut stew"] },
    jungle: { ground: ["the forest floor", "the green dark"], animal: ["jaguar", "tapir", "tree frog", "parrot"], stuff: ["river mud", "rubber sap", "rotten wood"], plant: ["strangler fig", "orchid", "liana"], hard: ["the rain that forgot to stop", "the year of ants"], sky: ["steam", "warm rain"], high: ["rivers", "ravines"], work: ["cassava", "fermented fruit"] },
    mountain: { ground: ["the scree", "the high pasture"], animal: ["ibex", "eagle", "marmot", "snow leopard"], stuff: ["slate", "quartz", "cold iron"], plant: ["juniper", "gentian", "edelweiss"], hard: ["the winter of three avalanches", "the year the pass stayed shut"], sky: ["thunder", "thin air"], high: ["peaks", "passes"], work: ["goat cheese", "barley tea"] },
    marsh: { ground: ["the mud", "the reeds"], animal: ["bittern", "otter", "eel", "frog"], stuff: ["black peat", "reed pith", "grey mud"], plant: ["bulrush", "bog myrtle", "water lily"], hard: ["the summer of sinking", "the great damp"], sky: ["mist", "midges"], high: ["pools", "tussocks"], work: ["eel pie", "boiled reed"] }
  };
  const landOf = (n) => { n = String(n || "").toLowerCase(); return LAND[/ocean|sea|reef|coast/.test(n) ? "sea" : /tundra/.test(n) ? "tundra" : /ice|glac|polar/.test(n) ? "ice" : /boreal|taiga|pine/.test(n) ? "boreal" : /rainf|jungle|tropic/.test(n) ? "jungle" : /forest|wood/.test(n) ? "temperate" : /savan/.test(n) ? "savanna" : /desert|waste/.test(n) ? "desert" : /mount|peak|high/.test(n) ? "mountain" : /wet|marsh|swamp|bog/.test(n) ? "marsh" : "grass"]; };

  const TALES = [
    [["The Loan", "What {god} Owed", "A World on Credit"], "{god} made the world on credit. {he} borrowed light from the {animal}, weight from the {stuff}, and time from nobody, which was the mistake. When the lenders came, {god} had only {ground} and two people asleep on it. “Take the people,” {he} said. “They are not finished, but they can work.” {P} have been paying ever since: the {animal} by getting up early, the {stuff} by carrying it, and time at the end, in full."],
    [["The Seam", "Why the Sky Is Up There", "{god} Cuts the Sky"], "The sky used to lie on {ground}, and everyone walked bent. {god}, who had a bad back, cut the two apart with a {fishbone|flint|goose quill} and held up the sky until {his} arms turned to {stuff}. Something had been living in the seam. It fell out in pieces, wet and complaining, and {god} named each piece after a thing {he} missed: sleep, soup, shade, sister. Those were the first families of {P}. On clear nights you can see the stitches."],
    [["The {animal^}'s Question", "The Answer", "Nine Ages of Thinking"], "In the beginning there was a {animal}, and it was bored. It asked {ground} a question, and {ground} took nine ages to think. Meanwhile {high} rose, {plant} grew over the {animal}, and the {animal} forgot what it had asked. The answer came anyway. It climbed out of the {stuff} on two legs, looked about, and wanted to know where breakfast was. {P} are that answer. Nobody has recovered the question, though it is thought to have been short."],
    [["One Shadow Between Two", "The Torn Shadow", "{god} and {god2}"], "Two sisters, {god} and {god2}, had one shadow between them. {god} wore it by day. {god2} slept on it by night. Then came {hard}, and {god2} would not give it back. They pulled, the shadow tore, and the scraps blew across {ground} and stood up. Each scrap was a person. That is why {P} are cold alone and warm in a crowd, and why they return borrowed things quickly, with something small to eat on top."],
    [["The Pot That Boiled Over", "What Stuck to the Pan", "{god} Leaves the Fire"], "{god} was making a pot, not a world. {he} dug some {stuff}, spat in it, and set it by the fire. Then a {animal} called out and {he} went to look. By the time {he} came back the pot had boiled over. The froth was cloud, and what ran down the side was water. What had burnt to the bottom was {P}, who are hard to scrub out. {god} is still looking for the lid. That is the noise you hear before {rain|a storm}."],
    [["The Only Name", "How the {animal^} Laughed", "The Girl Called Nothing"], "At first only the {animal} had a name. It kept the name in its mouth and never spoke, for fear of losing it. A girl called nothing at all tickled it with a stalk of {plant}. The {animal} laughed, the name fell out and broke, and everything ran to grab a piece: {ground}, the {sky}, the stars, the girl. Hers was the smallest. She made it do for all her children. {P} still do not laugh in front of a {animal}, out of tact."],
    [["{god} Loses Count", "The Twelfth Chair", "Counting to Eleven"], "{god} counted the world into being, and it was going well until eleven. One was {ground}. Two was the {animal}. Somewhere after seven a gnat flew into {his} ear and {he} lost {his} place, which is why there is far too much {stuff} and only one moon. People came right at the end, when {god} was guessing. {P} leave an empty seat at every table for whoever should have been twelfth."],
    [["The Lamp Below", "Through the Ceiling", "The Man Who Went Back for His Hat"], "{P} used to live underneath, in a country like this one with the lamp turned low. One day old {god} heard scratching on the ceiling. It was a {animal}, digging. {he} put a hand up through the hole and felt {sky}, which none of them had a word for, so they all climbed out to see. The hole closed on the last man, who had gone back for his hat. At new year they knock on {ground}. Some years something knocks back."],
    [["The Long Hunt", "Under the {animal^}", "The Animal Asleep"], "The world is a {animal} that {god} failed to catch. {he} chased it through the dark, before there was any ground, for so long that both forgot who was hunting. At last it lay down. Its ribs became {high}, its breath became {sky}, and {plant} came up through its coat. {god} sat against its side, ashamed, and wept, and the tears got up and were {P}. When the earth shakes they say “easy, easy”, as you would to any animal having a dream."],
    [["The Wind Goes to Law", "The Case of the {stuff^}", "The First Judge"], "The wind sued the {stuff} for standing in its way. There was no judge, so they made one out of {plant} and breath, and called it a person. The case ran long. The judge got hungry, then lonely, so they made another, and those two made the rest. {god} was the first of these and never gave a verdict. {P} hold that the case is still open, and that everybody will be allowed to go home when it closes."],
    [["A Hole in the Sack", "Dropped Early", "The Better Country Further On"], "{god} carried the peoples of the world in a sack and set each one down in its proper country. At {ground} the sack had a hole, and {P} fell out early. {god} noticed a day later and came back. By then they had lit a fire, named the {animal}, and begun a quarrel, and it seemed rude to interfere. Their true country is a little further on. It is said to have less {sky} and better {work}. No one has gone to check."],
    [["The Swallowed Stone", "When Nobody Died", "Too Many Grandmothers"], "Nobody died at first, and it was unbearable. {ground} filled up with grandmothers. {god} went to the {animal}, who knew about endings, and asked for one. The {animal} gave {him} a pebble and said it had to be swallowed by somebody who was not afraid. {god} looked round at everyone, and then swallowed it {himself}. Out of the place where {he} lay came {plant}, the first there ever was. {P} carry it to funerals and walk home talking."],
    [["The Song Before Throats", "Looking for a Throat", "The Missing Verse"], "There was a song before there was anyone to sing it. It went about in the dark over {ground}, looking for a throat. It tried the {animal} and came out as a growl. It tried the {stuff} and came out as an echo. So it made {god}, who was mostly throat, and who sang until other people appeared to ask {him} to stop. {P} say one verse was left out. Babies arrive knowing it, and are talked out of it."],
    [["The Moon's Neighbours", "Holding the Blanket", "The Rope Let Down"], "The moon used to live on {ground} with everybody else, in a house, with debts. Her name was {god}. During {hard} she climbed up to look for a lost {animal}, saw how small the quarrels were from there, and stayed. Once a month she lets down a rope and then thinks better of it. {P} are descended from the neighbours who stood below, holding out a blanket in case she jumped. Their arms are tired. They have not put it down."],
    [["Two at the Thaw", "The Secret of {god} and {god2}", "“I Thought You Did”"], "First came {hard}. Then, since even that gets tired, came a morning, and {god} and {god2} were sitting in it with one bowl of {work} between them and no memory of having met. “Did you make all this?” asked one. “I thought you did,” said the other. They looked at the {high}, and at the {animal}, which was looking at them. They agreed to say nothing. {P} are their children and keep the secret badly, with drums, once a year."],
    [["The Stone Behind the Heart", "The Boy With Dirt in His Teeth", "What {god} Planted"], "Every {animal} carries a small white stone behind the heart. {god} found the first one and planted it in {stuff}, expecting a {animal}. What came up was a boy with dirt in his teeth, who asked for water and then for a story. {god} knew only one. It was about a girl who came over {ground} in {sky}, and when it ended she was standing there. {P} say every story well finished makes one more person somewhere."],
    [["The House Before the Weather", "Someone to Blame", "The Door of {god}"], "{god} built a house before there was anything to keep out. Feeling foolish, {he} made {sky}. Then {he} made a {animal} to scratch at the door, and then, of course, a door. Each thing needed another, and by evening there were {high}, {plant} and toothache. The last thing {he} made was somebody to blame. {P} accept this with fair grace. They build their doors facing east, so as to see early what will be needed next."],
    [["The Practice World", "In the Thumbprints", "{god}'s First Try"], "This is the practice world. {god} made it in an afternoon to see how {stuff} would hold, and pressed a thumb into it here and there, which is where the low places come from. {he} put in a {animal} for scale. Then {he} went off to make the real one, somewhere behind the stars. {P} were never part of the plan. They grew in the thumbprints, like {plant}. They are fond of the place, and hope the real one is going badly."],
    [["The Borrowed Skin", "What the {animal^} Wore", "{god} Lends a Coat"], "The {animal} was the first to have a skin, and it was proud of it. {god} came by in {hard}, all bones, and asked to borrow the skin for one night. The {animal} is still waiting. It stands at the edge of {ground} after dark, very thin and quite patient. {P} are what {god} looked like in the morning, warm for the first time and unable to look anyone in the eye. They leave {work} out on the step. It is not a gift. It is interest."],
    [["The Weaver's Mistake", "One Dropped Stitch", "The Blue Thread"], "Old {god} wove {ground} out of {plant}, sitting with {his} back to the dark. Whatever {he} wove was so: {high}, the {animal}, the smell of {work}. Near the edge {he} dropped a stitch, and a draught came in, and with it voices. {he} put {his} eye to the hole. The voices put their eyes to it from the other side. They were {P}, and they asked what was keeping {him}. Nobody has mended the hole. The dead go out by it, sideways."]
  ];
  const MYTH_END = {
    warlike: ["{god} left them a spear and no instructions. {P} have taken this as an instruction.", "When a child is born, {P} show it a blade first and a spoon second.", "They add that {god} is buried under the best field of whoever they are fighting.", "The part with the shouting is always acted out, and somebody always loses a tooth.", "Their soldiers carry a pinch of {stuff} in one boot, to remember it by."],
    peaceful: ["There is a part about a battle, which is told quickly and with the lamp turned down.", "No one in the story carries a weapon. {P} did not notice this until a visitor asked.", "If two people are quarrelling when it is told, the teller stops and waits."],
    seafaring: ["Their dead are sent off in boats with one day's food, since nobody is sure of the distance.", "No sailor will say the name of {god} on deck. They say “the landlord” instead.", "They learn it on the water. On land, they say, it comes out smaller.", "{P} pour the first cup of anything over the side.", "The boats are painted with an eye, so that {god} can see where {his} people have got to."],
    devout: ["Every seventh evening the story is told without its ending, so that {god} will have to come and supply it.", "It is told kneeling. The good knees go at the front.", "Whoever yawns has to tell it next.", "The priests know a second half, and will say only that it is longer.", "There are {#9-40} approved versions, and a lamp is kept lit for each."],
    inventive: ["Children who ask how it was done are given a tool. Children who ask why are given a biscuit and sent outside.", "Someone has built a model of it, which works, up to a point.", "There is a diagram. It has been corrected {#3-9} times.", "{P} think it could have been done with fewer parts."],
    mercantile: ["The telling is free. The ending costs a small coin.", "{P} have kept the receipt, and will show it to you.", "Two versions exist, and the longer one is dearer.", "They consider it the first known contract, and a bad one.", "They swear by {god} when selling, and by nobody when buying."],
    coastal: ["The sea, in this account, is what was left in the bucket.", "The sea is not explained. It was there already, and it was not asked.", "The tide goes out twice a day to look for {god}, and comes back without news.", "Shells are said to be the parts that did not fit."],
    plain: ["It is told in {season}, and never to the end if there is an old person asleep in the room.", "The old tell it to the young with one detail wrong, to see who is listening.", "That is the short version."]
  };
  const TALES_C = TALES.map((t) => ({ t: t[0].map(compile), l: compile(t[1]) }));
  const ENDS_C = {}; for (const k in MYTH_END) ENDS_C[k] = MYTH_END[k].map(compile);
  const count = (s) => s.split(/\s+/).length;
  function myth(ctx) {
    ctx = ctx || {};
    const id = "myth:" + ctx.seed + ":" + (ctx.people || ""), q = rng(id), lang = usable(ctx.lang);
    const land = landOf(ctx.biomeName), extra = {};
    for (const k in land) extra[k] = q.pick(land[k]);
    extra["animal^"] = UP(extra.animal); extra["stuff^"] = UP(extra.stuff);
    const people = ctx.people ? strip(typeof ctx.people === "string" ? ctx.people : ctx.people.name || "") : "";
    const c = { q, id, year: +ctx.year || 0, lang, otherLang: null, memo: {}, traits: ctx.traits || {}, extra, P: people ? "the " + people : "the people", A: people || "local", O: "", B: "", C: "" };
    let g1, g2;
    if (lang) { g1 = lang.personName(id + "god"); for (let i = 0; i < 9 && (!g2 || g2 === g1); i++) g2 = lang.personName(id + "god2" + i); }
    extra.god = g1 || "Old Ember"; extra.god2 = g2 && g2 !== g1 ? g2 : "Little Ash";
    c.memo.who = extra.god; c.memo.she = q.chance(0.5);
    const tale = TALES_C[q.int(0, TALES_C.length - 1)];
    let text = render(tale.l.seg, c);
    const T = c.traits, opts = [];
    for (const k in TRAIT) if (T[TRAIT[k]] >= 0.58) opts.push([TRAIT[k], T[TRAIT[k]] + q() * 0.3]);
    if (typeof T.warlike === "number" && T.warlike < 0.25) opts.push(["peaceful", 0.8 + q() * 0.3]);
    if (ctx.coastal) opts.push(["coastal", 0.7 + q() * 0.5]);
    opts.sort((a, b) => b[1] - a[1]); opts.push(["plain", 0]);
    for (const o of opts.slice(0, 2)) {
      const add = render(q.pick(ENDS_C[o[0]]).seg, c);
      if (count(text) + count(add) <= 118 && !(o[0] === "plain" && opts.length > 1)) text += " " + add;
    }
    return { title: polish(render(q.pick(tale.t).seg, c)), text: polish(text) };
  }


  A.Culture = { createLanguage, sigil, myth, describe, clean };
})(typeof window !== "undefined" ? window : globalThis);
