// Plant Doctor AR: stage logic.
// One real case: tomato early blight (the fungus Alternaria solani), on a leaf photo from the PlantVillage dataset.
// The readings are fixed, realistic values for an early blight outbreak, so every student reasons about the same case.
// All words shown to students live in TEXT (English, Hindi, Punjabi). The 3D label shows numbers only,
// because the canvas font may not have Hindi or Punjabi letters.

// ---------- The case ----------
// Readings Doc takes in the field. Early blight spreads when leaves stay wet for hours in warm (24 to 29°C),
// humid weather. The soil itself is fine: moist enough, and pH 6.5 suits tomato (6.0 to 7.0).
const CASE = {
  disease: "early-blight",
  moisture: 42,   // soil moisture, %: moist enough (dry would be below 35%)
  ph: 6.5,        // soil pH: good for tomato
  temp: 27,       // air temperature, °C: warm, in early blight's favourite range
  humidity: 92,   // relative humidity of the air, %: high
  wetHours: 10,   // hours the leaves stayed wet last night (dew)
  match: [["eb", 91], ["septoria", 6], ["healthy", 3]], // Doc's camera match (set in advance in this version)
  spotted: 14,    // % of the marker leaf covered by spots, measured from the photo (make_card.py, spots.json)
};

// The biggest spots on the PlantVillage leaf (zoom bubble units, from assets/spots.json). Rings pulse on them in 3D.
const SPOTS = [
  { x: -0.054, y: -0.15, r: 0.066 }, { x: 0.138, y: 0.103, r: 0.042 }, { x: 0.006, y: 0.107, r: 0.039 },
  { x: 0.046, y: 0.305, r: 0.029 }, { x: 0.08, y: 0.219, r: 0.029 }, { x: -0.113, y: 0.006, r: 0.026 },
];

// Where things sit on the field photo card (card units: 1 wide, 0.564 tall, centre 0 0; see index.html).
const SICK_AT = "-0.238 -0.016 0.01";   // the plant with yellowing lower leaves, left row
const ROBOT_START = "0 -0.25 0.01";     // near end of the path between the rows
const ROBOT_STOP = "-0.13 -0.06 0.01";  // on the path, beside the sick plant
const ZOOM_AT = "0.2 0.04 0.08";         // where the close-up bubble floats, above the right row
const ZOOM_SCALE = "0.36 0.36 0.36";
// The bag, seen from inside the zoom bubble (bubble units), so the leaf flies out of the bubble into it.
const BAG_FROM_ZOOM = "-0.6 -0.6 -0.2";

// Google Sheet that collects answers. Set in config.js; empty means answers stay on the phone only.
const SHEET_URL = (window.PLANT_DOCTOR_SHEET_URL || "").trim();
// Optional class or school code from the link, e.g. .../plant-doctor/?class=GSSS-Mohali-7B
const CLASS_CODE = new URLSearchParams(location.search).get("class") || "";

const $ = (id) => document.getElementById(id);
const store = {
  get: (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};

let readings = null; // the CASE for this run
let stage = 0;
let lang = store.get("plantDoctorLang2", "en");
if (!["en", "hi", "pa"].includes(lang)) lang = "en";
let firstTry = [];      // per stage of this run: was the first answer right?
let firstMistake = [];  // per stage of this run: index of the first wrong option chosen, if any
let runId = "";
let shownAt = 0;        // when the current question appeared, to time answers

// ---------- What each wrong answer tells us ----------
// One entry per option, in the same order as the options in TEXT. null = the correct answer.
// The code and label go to the results sheet so a teacher or researcher can count misunderstandings.
const MISTAKES = [
  [["spots-thirst", "Thinks leaf spots mean the plant is thirsty"], null, ["ignore-signs", "Dismisses visible symptoms as dirt"]],
  [["trust-ai", "Trusts the computer's match without checking"], ["reject-ai", "Throws away the computer's evidence"], null],
  [["wrong-sensor", "Links the leaf disease to soil pH, which is normal"], null, ["spots-thirst", "Thinks the plant needs more water"]],
  [["wet-leaves", "Would wet the leaves, which feeds the fungus"], null, ["overreact", "Destroys the whole crop for a disease that can be managed"], ["wait", "Waits, though spores spread from leaf to leaf"]],
  [["one-crop", "Thinks a disease can only attack one crop"], null, ["spots-thirst", "Thinks more water helps a leaf disease"]],
];

// ---------- Words (English, Hindi, Punjabi) ----------
// Functions receive the case r = CASE so sentences can include the numbers.
// hints: one per option, shown when that wrong option is picked (null for the right one).
// It points at the clue the student missed, without giving the answer away.

const TEXT = {
  en: {
    appName: "Plant Doctor",
    tagline: "Science on Wheels · Tomato leaf disease activity",
    howTo: "Before you start",
    foot: "Runs in the phone's browser. No app to install.",
    resultsLink: "Results on this phone (for teachers)",
    aboutLink: "About tomato and early blight",
    step: "Step",
    introText: "Meet Doc, a farm robot. Doc looks after a tomato field. Today one tomato leaf has dark spots. At each step, Doc asks you what to do before it acts.",
    step1: "Put the printed tomato field photo on a table.",
    step2: "Press Start and allow the camera.",
    step3: "Point the camera at the field photo.",
    start: "Start",
    scanHint: "Point the camera at the field photo",
    sensors: { moisture: "Soil moisture", ph: "Soil pH", temp: "Air temperature", humidity: "Air humidity", wet: "Leaves wet last night" },
    tags: { ok: "OK", okTomato: "GOOD", warm: "WARM", high: "HIGH", long: "LONG" },
    hours: "h",
    matchTitle: "Doc's camera compared this leaf with dataset photos",
    matchNames: { eb: "Early blight", septoria: "Septoria leaf spot", healthy: "Healthy" },
    next: "Next",
    tryAgain: () => "Play again",
    notQuite: "Not quite.",
    soundOn: "Sound on", soundOff: "Sound off",
    voiceOn: "Doc reads aloud", voiceOff: "Reading aloud is off",
    noVoice: "This phone has no voice for this language, so Doc can't read aloud.",
    tapToHear: "Tap the bubble to hear it again",
    finish: "See summary",
    summaryTitle: "Run summary",
    firstTry: "Correct on first try",
    score: (n, total) => `${n} / ${total}`,
    outcome: () => "Result: Doc removed the spotted leaf, put it in a bag, and flagged the plant so the farmer can act early.",
    ideasTitle: "What you did",
    idea1: "Noticed ring-shaped spots on an old, lower leaf",
    idea2: "Checked the camera's dataset match with a second clue",
    idea3: "Linked warm, wet weather to the disease and chose a safe action",
    adviceTitle: "Doc's advice for the farmer",
    advice: [
      "Remove spotted lower leaves and take them out of the field.",
      "Water the soil at the base of the plant, in the morning, so the leaves stay dry.",
      "Ask the Krishi Vigyan Kendra (KVK) which fungicide to spray, and when.",
      "Next season, don't plant tomato or potato in this field.",
    ],
    learnMore: "Learn about tomato and early blight",
    thinkTitle: "Something to think about",
    explainTitle: "In your own words",
    explainQ: "Explain to a friend: how did Doc find out what was wrong with the tomato leaf, and what did it do?",
    explainHint: "There is no wrong answer. Write or speak in any language, or skip.",
    beforeTitle: "Before we start",
    beforeQ: "Before you meet Doc: how do you think a farm robot could tell that a tomato plant is sick, and what should it do?",
    beforeHint: "Just guess. There is no wrong answer. Write or speak in any language, or skip.",
    beforePlaceholder: "I think...",
    beforeSave: "Save and start",
    micStart: "Speak", micStop: "Stop",
    offlineReady: "Saved on this phone: works without internet now.",
    explainPlaceholder: "Doc found out by...",
    explainSave: "Save and see summary",
    explainSkip: "Skip",
    about: {
      title: "Tomato and early blight",
      back: "Back",
      healthy: "Healthy tomato leaf", sick: "Early blight",
      sections: [
        ["Tomato", "Tomato is one of the most grown vegetables in India, and only China grows more tomatoes than India. It grows best in warm weather (about 20 to 27°C) and in soil with a pH of 6 to 7. Tomato and potato are close relatives: they belong to the same plant family."],
        ["Early blight", "A disease caused by a fungus called Alternaria solani. It starts on old leaves near the ground: dark brown spots with rings like a target, often with yellow around them. The leaf turns yellow and falls off. The disease then moves up the plant and can also spot the stem and the fruit."],
        ["Why it spreads", "The fungus makes tiny spores. Rain splash and wind carry them from the soil and from old plant pieces onto leaves. The spores grow when leaves stay wet for many hours and the weather is warm (about 24 to 29°C) and humid."],
        ["What farmers can do", "Remove spotted lower leaves and take them out of the field. Water at the base of the plant in the morning so the leaves dry fast. Spread straw (mulch) on the soil to stop splashing. Leave space between plants for air. Don't plant tomato or potato in the same field next season. Ask the Krishi Vigyan Kendra (KVK) which fungicide to spray."],
        ["The photos", "The leaf in the close-up and these photos come from the PlantVillage dataset: 54,306 photos of healthy and sick leaves of 14 crops, including 1,000 tomato leaves with early blight and 1,591 healthy tomato leaves (Mohanty, Hughes and Salathé, 2016)."],
      ],
      teacherNote: "For teachers: in this version, Doc's camera match (91%) is set in advance to show the idea. A real model trained on these photos is planned for next semester.",
    },
    stages: [
      {
        name: "Notice",
        title: "Doc spots a sick leaf",
        text: (r) => `Doc drives along the tomato row and zooms in on a plant with yellowing lower leaves. Its camera finds an old leaf near the bottom of that plant with dark brown spots. Some spots have rings, like a target, with yellow around them. About ${r.spotted}% of the leaf is covered in spots. The new leaves at the top look green and healthy.`,
        question: () => "What does this tell me?",
        options: ["The plant is thirsty, so I should water it", "Spots with rings on an old leaf look like a disease, so I should check more", "The spots are only dirt, so I can ignore them"],
        hints: ["A thirsty plant droops and wilts all over. Do thirsty leaves get round spots with rings?", null, "Dirt would wipe off, and it would not have a yellow ring around it. What else makes spots with rings?"],
        explain: () => "Right. Round spots with rings and a yellow edge are a sign of a disease, not thirst. Doc needs more clues before it decides.",
      },
      {
        name: "Compare with photos",
        title: "Doc compares the leaf with photos",
        text: () => "Doc's camera compares this leaf with thousands of leaf photos from the PlantVillage dataset. Each photo is labelled with the leaf's disease. Doc finds the photos that look most like this leaf.",
        question: (r) => `My camera says: early blight ${r.match[0][1]}%, Septoria leaf spot ${r.match[1][1]}%, healthy ${r.match[2][1]}%. What should I do with this?`,
        options: ["Trust it fully and spray every plant in the field now", "Ignore it, because a computer can't know about plants", "Check a second clue: early blight starts on old, lower leaves, and its spots have rings"],
        hints: ["91% means likely, not certain. Spraying every plant costs money and could be a mistake. Is there a quick way to check first?", "The camera learned from thousands of real photos. Throwing that clue away makes my job harder. How can I use it carefully?", null],
        explain: () => "Right. A computer match is a strong clue, not the final answer. The spots have rings and are on an old, lower leaf, which fits early blight. Two clues agree, so Doc is more sure.",
      },
      {
        name: "Measure",
        title: "Doc measures the weather and the soil",
        text: () => "Doc pushes its probe into the soil and reads its weather sensors.",
        question: () => "The soil is moist enough, and its pH is good for tomato. Which readings explain why the fungus is spreading?",
        options: [`The soil pH of ${CASE.ph}`, `Warm air (${CASE.temp}°C), high humidity (${CASE.humidity}%) and leaves wet for ${CASE.wetHours} hours`, `The soil moisture of ${CASE.moisture}%: the plant needs more water`],
        hints: ["Tomato grows well at pH 6 to 7, so 6.5 is normal. Which readings are about the air and the leaves?", null, `${CASE.moisture}% is moist enough, and the problem is on the leaves, not the roots. What helps a fungus grow on a leaf?`],
        explain: (r) => `Right. Fungus spores grow when leaves stay wet and the air is warm and humid. Last night the leaves were wet for ${r.wetHours} hours at ${r.temp}°C: just right for early blight.`,
      },
      {
        name: "Decide and act",
        title: "What should Doc do?",
        text: () => "Doc now knows: early blight, on an old lower leaf, in warm and wet weather. Its spores spread by rain splash and wind.",
        question: () => "What should I do now?",
        options: ["Spray water on the leaves to wash the spots off", "Remove the spotted leaf, put it in a bag, and flag the plant for the farmer", "Pull out every tomato plant in the field", "Do nothing; it is only one leaf"],
        hints: ["Wet leaves helped the fungus grow. What will more water on the leaves do?", null, "Most plants are still healthy, and early blight can be controlled. Is it worth losing the whole crop?", "Spores from this leaf can splash onto other leaves and plants. What happens if I wait?"],
        explain: () => "Right. Removing the spotted leaf takes away its spores, and the bag stops them falling on the soil. The flag tells the farmer to check the plant and ask an expert about a spray. Watch Doc do it.",
      },
      {
        name: "Apply it elsewhere",
        title: "A new field",
        text: () => "Use what you learned in a new situation.",
        question: () => "Next to this field is a potato field. After a week of rain, its lower leaves have the same brown spots with rings. What should I do?",
        options: ["Nothing; potato is a different crop, so it can't be the same disease", "Flag it: the same fungus also attacks potato, and rain helps it spread", "Water the potatoes so they grow stronger"],
        hints: ["Tomato and potato are close relatives. Could one fungus attack both?", null, "After a week of rain the soil and leaves are already wet. Would more water help or harm?"],
        explain: () => "Right. The early blight fungus attacks both tomato and potato, which are close relatives. Rain splash spreads its spores, so the farmer should check the potatoes soon.",
      },
    ],
  },

  // Hindi: plain spoken Hindi for Class 6 to 8. Early blight = अगेती झुलसा, fungus = फफूँद, spores = बीजाणु.
  hi: {
    appName: "प्लांट डॉक्टर",
    tagline: "साइंस ऑन व्हील्स · टमाटर के पत्ते की बीमारी की गतिविधि",
    howTo: "शुरू करने से पहले",
    foot: "यह फ़ोन के ब्राउज़र में चलता है। कोई ऐप डाउनलोड नहीं करना है।",
    resultsLink: "इस फ़ोन के नतीजे (शिक्षकों के लिए)",
    aboutLink: "टमाटर और अगेती झुलसा के बारे में",
    step: "कदम",
    introText: "यह डॉक है, खेत में काम करने वाला रोबोट। डॉक टमाटर के खेत की देखभाल करता है। आज टमाटर के एक पत्ते पर गहरे धब्बे हैं। हर कदम पर, कुछ भी करने से पहले डॉक तुमसे पूछेगा कि उसे क्या करना चाहिए।",
    step1: "टमाटर के खेत की छपी हुई फ़ोटो मेज़ पर रखो।",
    step2: "‘शुरू करो’ दबाओ और कैमरा चलाने की अनुमति दो।",
    step3: "फ़ोन का कैमरा खेत की फ़ोटो की तरफ़ करो।",
    start: "शुरू करो",
    scanHint: "कैमरा खेत की फ़ोटो की तरफ़ करो",
    sensors: { moisture: "मिट्टी में नमी", ph: "मिट्टी का pH", temp: "हवा का तापमान", humidity: "हवा में नमी", wet: "रात में पत्ते गीले रहे" },
    tags: { ok: "ठीक", okTomato: "अच्छा", warm: "गरम", high: "ज़्यादा", long: "लंबा समय" },
    hours: "घंटे",
    matchTitle: "डॉक के कैमरे ने इस पत्ते को डेटासेट की फ़ोटो से मिलाया",
    matchNames: { eb: "अगेती झुलसा", septoria: "सेप्टोरिया पत्ती धब्बा", healthy: "स्वस्थ" },
    next: "आगे बढ़ो",
    tryAgain: () => "फिर से खेलो",
    notQuite: "हम्म, यह पूरी तरह सही नहीं है।",
    soundOn: "आवाज़ चालू", soundOff: "आवाज़ बंद",
    voiceOn: "डॉक बोलकर सुनाएगा", voiceOff: "बोलकर सुनाना बंद है",
    noVoice: "इस फ़ोन में हिंदी की आवाज़ नहीं है, इसलिए डॉक बोलकर नहीं सुना सकता।",
    tapToHear: "दोबारा सुनने के लिए बुलबुले को छुओ",
    finish: "नतीजा देखो",
    summaryTitle: "तुम्हारा नतीजा",
    firstTry: "पहली बार में सही जवाब",
    score: (n, total) => `${n} / ${total}`,
    outcome: () => "नतीजा: डॉक ने धब्बों वाला पत्ता तोड़कर थैले में डाला, और पौधे पर झंडा लगाया ताकि किसान जल्दी कदम उठा सके।",
    ideasTitle: "तुमने क्या-क्या किया",
    idea1: "पुराने, नीचे वाले पत्ते पर छल्लों वाले धब्बे देखे",
    idea2: "कैमरे के मिलान को एक और सुराग से जाँचा",
    idea3: "गरम, गीले मौसम को बीमारी से जोड़ा और सुरक्षित कदम चुना",
    adviceTitle: "किसान के लिए डॉक की सलाह",
    advice: [
      "धब्बों वाले नीचे के पत्ते तोड़कर खेत से बाहर ले जाओ।",
      "पानी पौधे की जड़ के पास, सुबह के समय दो, ताकि पत्ते सूखे रहें।",
      "कृषि विज्ञान केंद्र (KVK) से पूछो कि कौन-सी दवा कब छिड़कनी है।",
      "अगले मौसम में इस खेत में टमाटर या आलू मत लगाओ।",
    ],
    learnMore: "टमाटर और अगेती झुलसा के बारे में पढ़ो",
    thinkTitle: "इन बातों पर फिर से सोचो",
    explainTitle: "अपने शब्दों में",
    explainQ: "किसी दोस्त को समझाओ: डॉक को कैसे पता चला कि टमाटर के पत्ते को क्या हुआ है, और उसने क्या किया?",
    explainHint: "इसका कोई गलत जवाब नहीं है। किसी भी भाषा में लिखो या बोलो, या छोड़ दो।",
    beforeTitle: "शुरू करने से पहले",
    beforeQ: "डॉक से मिलने से पहले: तुम्हें क्या लगता है, खेत का रोबोट कैसे पता करेगा कि टमाटर का पौधा बीमार है, और उसे क्या करना चाहिए?",
    beforeHint: "बस अंदाज़ा लगाओ। इसका कोई गलत जवाब नहीं है। किसी भी भाषा में लिखो या बोलो, या छोड़ दो।",
    beforePlaceholder: "मुझे लगता है...",
    beforeSave: "सेव करो और शुरू करो",
    micStart: "बोलो", micStop: "रुको",
    offlineReady: "इस फ़ोन में सेव है: अब बिना इंटरनेट के भी चलेगा।",
    explainPlaceholder: "डॉक को पता चला क्योंकि...",
    explainSave: "सेव करो और नतीजा देखो",
    explainSkip: "छोड़ो",
    about: {
      title: "टमाटर और अगेती झुलसा",
      back: "वापस",
      healthy: "स्वस्थ टमाटर का पत्ता", sick: "अगेती झुलसा",
      sections: [
        ["टमाटर", "टमाटर भारत में सबसे ज़्यादा उगाई जाने वाली सब्ज़ियों में से एक है। दुनिया में सिर्फ़ चीन भारत से ज़्यादा टमाटर उगाता है। यह गरम मौसम (लगभग 20 से 27°C) में और 6 से 7 pH वाली मिट्टी में सबसे अच्छा उगता है। टमाटर और आलू एक ही पौधा-परिवार के हैं।"],
        ["अगेती झुलसा", "यह बीमारी अल्टरनेरिया सोलानी (Alternaria solani) नाम की फफूँद से होती है। यह ज़मीन के पास वाले पुराने पत्तों से शुरू होती है: निशाने जैसे छल्लों वाले गहरे भूरे धब्बे, जिनके चारों ओर अक्सर पीला रंग होता है। पत्ता पीला होकर गिर जाता है। फिर बीमारी पौधे में ऊपर बढ़ती है और तने और फल पर भी धब्बे बना सकती है।"],
        ["यह क्यों फैलती है", "फफूँद बहुत छोटे बीजाणु बनाती है। बारिश की छींटें और हवा उन्हें मिट्टी से और पुराने पौधों के टुकड़ों से पत्तों तक ले जाती हैं। जब पत्ते कई घंटे गीले रहते हैं और मौसम गरम (लगभग 24 से 29°C) और नम होता है, तब बीजाणु बढ़ते हैं।"],
        ["किसान क्या कर सकते हैं", "धब्बों वाले नीचे के पत्ते तोड़कर खेत से बाहर ले जाओ। पानी पौधे की जड़ के पास सुबह दो, ताकि पत्ते जल्दी सूख जाएँ। छींटें रोकने के लिए मिट्टी पर पुआल बिछाओ। हवा के लिए पौधों के बीच जगह छोड़ो। अगले मौसम में उसी खेत में टमाटर या आलू मत लगाओ। कौन-सी दवा छिड़कनी है, यह कृषि विज्ञान केंद्र (KVK) से पूछो।"],
        ["ये फ़ोटो", "पास से दिखने वाला पत्ता और ये फ़ोटो PlantVillage डेटासेट से हैं: 14 फ़सलों के स्वस्थ और बीमार पत्तों की 54,306 फ़ोटो, जिनमें अगेती झुलसा वाले टमाटर के 1,000 पत्ते और टमाटर के 1,591 स्वस्थ पत्ते हैं (मोहंती, ह्यूज़ और सलाथे, 2016)।"],
      ],
      teacherNote: "शिक्षकों के लिए: इस संस्करण में डॉक के कैमरे का मिलान (91%) पहले से तय है, ताकि विचार समझाया जा सके। इन फ़ोटो से सीखने वाला असली मॉडल अगले सेमेस्टर में बनाने की योजना है।",
    },
    stages: [
      {
        name: "ध्यान से देखो",
        title: "डॉक को एक बीमार पत्ता दिखा",
        text: (r) => `डॉक टमाटर की कतार के साथ-साथ चलता है। उसका कैमरा पौधे के नीचे वाले एक पुराने पत्ते पर गहरे भूरे धब्बे देखता है। कुछ धब्बों में निशाने जैसे छल्ले हैं, और उनके चारों ओर पीला रंग है। इस पत्ते का लगभग ${r.spotted}% हिस्सा धब्बों से ढका है। ऊपर के नए पत्ते हरे और स्वस्थ हैं।`,
        question: () => "इससे मुझे क्या पता चलता है?",
        options: ["पौधा प्यासा है, इसलिए मुझे पानी देना चाहिए", "पुराने पत्ते पर छल्लों वाले धब्बे किसी बीमारी जैसे लगते हैं, इसलिए मुझे और जाँच करनी चाहिए", "धब्बे बस मिट्टी हैं, इसलिए इन्हें छोड़ सकता हूँ"],
        hints: ["प्यासा पौधा पूरा मुरझा जाता है। क्या प्यास से पत्तों पर छल्लों वाले गोल धब्बे बनते हैं?", null, "मिट्टी पोंछने से हट जाती, और उसके चारों ओर पीला घेरा नहीं होता। छल्लों वाले धब्बे और किस वजह से बनते हैं?"],
        explain: () => "सही! पीले किनारे वाले, छल्लों वाले गोल धब्बे बीमारी की निशानी हैं, प्यास की नहीं। फ़ैसला करने से पहले डॉक को और सुराग चाहिए।",
      },
      {
        name: "फ़ोटो से मिलाओ",
        title: "डॉक पत्ते को फ़ोटो से मिलाता है",
        text: () => "डॉक का कैमरा इस पत्ते को PlantVillage डेटासेट की हज़ारों फ़ोटो से मिलाता है। हर फ़ोटो पर लिखा है कि उस पत्ते को कौन-सी बीमारी है। डॉक वे फ़ोटो ढूँढता है जो इस पत्ते से सबसे ज़्यादा मिलती हैं।",
        question: (r) => `मेरा कैमरा कहता है: अगेती झुलसा ${r.match[0][1]}%, सेप्टोरिया पत्ती धब्बा ${r.match[1][1]}%, स्वस्थ ${r.match[2][1]}%। मैं इसका क्या करूँ?`,
        options: ["इस पर पूरा भरोसा करूँ और अभी पूरे खेत में दवा छिड़कूँ", "इसे छोड़ दूँ, क्योंकि कंप्यूटर पौधों के बारे में नहीं जान सकता", "एक और सुराग जाँचूँ: अगेती झुलसा पुराने, नीचे वाले पत्तों से शुरू होता है, और उसके धब्बों में छल्ले होते हैं"],
        hints: ["91% का मतलब है ‘शायद’, ‘पक्का’ नहीं। हर पौधे पर दवा छिड़कना महँगा है और गलती भी हो सकती है। क्या पहले जल्दी से जाँचने का कोई तरीका है?", "कैमरे ने हज़ारों असली फ़ोटो से सीखा है। इस सुराग को फेंक देने से मेरा काम मुश्किल होगा। मैं इसे ध्यान से कैसे इस्तेमाल करूँ?", null],
        explain: () => "सही! कंप्यूटर का मिलान एक मज़बूत सुराग है, आखिरी जवाब नहीं। धब्बों में छल्ले हैं और वे पुराने, नीचे वाले पत्ते पर हैं, जो अगेती झुलसा से मेल खाता है। दो सुराग एक ही बात कहते हैं, इसलिए अब डॉक को ज़्यादा भरोसा है।",
      },
      {
        name: "नापो",
        title: "डॉक मौसम और मिट्टी को नापता है",
        text: () => "डॉक अपनी छड़ मिट्टी में डालता है और अपने मौसम वाले सेंसर पढ़ता है।",
        question: () => "मिट्टी में काफ़ी नमी है, और उसका pH टमाटर के लिए ठीक है। कौन-सी रीडिंग बताती हैं कि फफूँद क्यों फैल रही है?",
        options: [`मिट्टी का pH ${CASE.ph}`, `गरम हवा (${CASE.temp}°C), हवा में ज़्यादा नमी (${CASE.humidity}%) और ${CASE.wetHours} घंटे तक गीले पत्ते`, `मिट्टी में ${CASE.moisture}% नमी: पौधे को और पानी चाहिए`],
        hints: ["टमाटर 6 से 7 pH में अच्छा उगता है, इसलिए 6.5 ठीक है। कौन-सी रीडिंग हवा और पत्तों के बारे में हैं?", null, `${CASE.moisture}% नमी काफ़ी है, और समस्या पत्तों पर है, जड़ों में नहीं। पत्ते पर फफूँद को बढ़ने में क्या मदद करता है?`],
        explain: (r) => `सही! जब पत्ते गीले रहते हैं और हवा गरम और नम होती है, तब फफूँद के बीजाणु बढ़ते हैं। कल रात पत्ते ${r.temp}°C पर ${r.wetHours} घंटे गीले रहे: अगेती झुलसा के लिए बिल्कुल सही।`,
      },
      {
        name: "फ़ैसला करो",
        title: "डॉक को क्या करना चाहिए?",
        text: () => "अब डॉक जानता है: अगेती झुलसा है, एक पुराने नीचे वाले पत्ते पर है, और मौसम गरम और गीला है। इसके बीजाणु बारिश की छींटों और हवा से फैलते हैं।",
        question: () => "अब मुझे क्या करना चाहिए?",
        options: ["पत्तों पर पानी छिड़कूँ ताकि धब्बे धुल जाएँ", "धब्बों वाला पत्ता तोड़कर थैले में डालूँ, और पौधे पर किसान के लिए झंडा लगाऊँ", "खेत के सारे टमाटर के पौधे उखाड़ दूँ", "कुछ न करूँ, बस एक ही पत्ता तो है"],
        hints: ["गीले पत्तों से ही फफूँद बढ़ी थी। पत्तों पर और पानी डालने से क्या होगा?", null, "ज़्यादातर पौधे अभी स्वस्थ हैं, और अगेती झुलसा को काबू किया जा सकता है। क्या पूरी फ़सल खो देना ठीक है?", "इस पत्ते के बीजाणु छींटों से दूसरे पत्तों और पौधों तक जा सकते हैं। अगर मैं रुका रहूँ तो क्या होगा?"],
        explain: () => "सही! धब्बों वाला पत्ता हटाने से उसके बीजाणु भी हट जाते हैं, और थैला उन्हें मिट्टी पर गिरने से रोकता है। झंडा किसान को बताता है कि पौधे को देखे और दवा के बारे में किसी जानकार से पूछे। देखो डॉक क्या करता है।",
      },
      {
        name: "नई जगह पर सोचो",
        title: "एक नया खेत",
        text: () => "जो सीखा, उसे एक नई स्थिति में इस्तेमाल करो।",
        question: () => "इस खेत के पास आलू का खेत है। एक हफ़्ते की बारिश के बाद, उसके नीचे वाले पत्तों पर भी वैसे ही छल्लों वाले भूरे धब्बे हैं। मुझे क्या करना चाहिए?",
        options: ["कुछ नहीं, आलू अलग फ़सल है, इसलिए यह वही बीमारी नहीं हो सकती", "झंडा लगाऊँ: यही फफूँद आलू पर भी हमला करती है, और बारिश से यह फैलती है", "आलू को पानी दूँ ताकि वे मज़बूत हों"],
        hints: ["टमाटर और आलू एक ही परिवार के पौधे हैं। क्या एक फफूँद दोनों पर हमला कर सकती है?", null, "एक हफ़्ते की बारिश से मिट्टी और पत्ते पहले से गीले हैं। और पानी देने से मदद होगी या नुकसान?"],
        explain: () => "सही! अगेती झुलसा की फफूँद टमाटर और आलू दोनों पर हमला करती है, जो एक ही परिवार के पौधे हैं। बारिश की छींटें इसके बीजाणु फैलाती हैं, इसलिए किसान को जल्दी आलू देखने चाहिए।",
      },
    ],
  },

  // Punjabi (Gurmukhi). Early blight = ਅਗੇਤਾ ਝੁਲਸ ਰੋਗ, fungus = ਉੱਲੀ, spores = ਬੀਜਾਣੂ. Needs a native speaker's check.
  pa: {
    appName: "ਪਲਾਂਟ ਡਾਕਟਰ",
    tagline: "ਸਾਇੰਸ ਆਨ ਵ੍ਹੀਲਜ਼ · ਟਮਾਟਰ ਦੇ ਪੱਤੇ ਦੀ ਬਿਮਾਰੀ ਦੀ ਗਤੀਵਿਧੀ",
    howTo: "ਸ਼ੁਰੂ ਕਰਨ ਤੋਂ ਪਹਿਲਾਂ",
    foot: "ਇਹ ਫ਼ੋਨ ਦੇ ਬ੍ਰਾਊਜ਼ਰ ਵਿੱਚ ਚੱਲਦਾ ਹੈ। ਕੋਈ ਐਪ ਡਾਊਨਲੋਡ ਨਹੀਂ ਕਰਨੀ।",
    resultsLink: "ਇਸ ਫ਼ੋਨ ਦੇ ਨਤੀਜੇ (ਅਧਿਆਪਕਾਂ ਲਈ)",
    aboutLink: "ਟਮਾਟਰ ਅਤੇ ਅਗੇਤੇ ਝੁਲਸ ਰੋਗ ਬਾਰੇ",
    step: "ਕਦਮ",
    introText: "ਇਹ ਡਾਕ ਹੈ, ਖੇਤ ਵਿੱਚ ਕੰਮ ਕਰਨ ਵਾਲਾ ਰੋਬੋਟ। ਡਾਕ ਟਮਾਟਰ ਦੇ ਖੇਤ ਦੀ ਦੇਖਭਾਲ ਕਰਦਾ ਹੈ। ਅੱਜ ਟਮਾਟਰ ਦੇ ਇੱਕ ਪੱਤੇ 'ਤੇ ਗੂੜ੍ਹੇ ਧੱਬੇ ਹਨ। ਹਰ ਕਦਮ 'ਤੇ, ਕੁਝ ਵੀ ਕਰਨ ਤੋਂ ਪਹਿਲਾਂ ਡਾਕ ਤੁਹਾਨੂੰ ਪੁੱਛੇਗਾ ਕਿ ਉਸਨੂੰ ਕੀ ਕਰਨਾ ਚਾਹੀਦਾ ਹੈ।",
    step1: "ਟਮਾਟਰ ਦੇ ਖੇਤ ਦੀ ਛਪੀ ਹੋਈ ਫ਼ੋਟੋ ਮੇਜ਼ 'ਤੇ ਰੱਖੋ।",
    step2: "'ਸ਼ੁਰੂ ਕਰੋ' ਦਬਾਓ ਅਤੇ ਕੈਮਰਾ ਚਲਾਉਣ ਦੀ ਇਜਾਜ਼ਤ ਦਿਓ।",
    step3: "ਫ਼ੋਨ ਦਾ ਕੈਮਰਾ ਖੇਤ ਦੀ ਫ਼ੋਟੋ ਵੱਲ ਕਰੋ।",
    start: "ਸ਼ੁਰੂ ਕਰੋ",
    scanHint: "ਕੈਮਰਾ ਖੇਤ ਦੀ ਫ਼ੋਟੋ ਵੱਲ ਕਰੋ",
    sensors: { moisture: "ਮਿੱਟੀ ਵਿੱਚ ਨਮੀ", ph: "ਮਿੱਟੀ ਦਾ pH", temp: "ਹਵਾ ਦਾ ਤਾਪਮਾਨ", humidity: "ਹਵਾ ਵਿੱਚ ਨਮੀ", wet: "ਰਾਤ ਨੂੰ ਪੱਤੇ ਗਿੱਲੇ ਰਹੇ" },
    tags: { ok: "ਠੀਕ", okTomato: "ਵਧੀਆ", warm: "ਗਰਮ", high: "ਜ਼ਿਆਦਾ", long: "ਲੰਮਾ ਸਮਾਂ" },
    hours: "ਘੰਟੇ",
    matchTitle: "ਡਾਕ ਦੇ ਕੈਮਰੇ ਨੇ ਇਸ ਪੱਤੇ ਨੂੰ ਡੇਟਾਸੈੱਟ ਦੀਆਂ ਫ਼ੋਟੋਆਂ ਨਾਲ ਮਿਲਾਇਆ",
    matchNames: { eb: "ਅਗੇਤਾ ਝੁਲਸ ਰੋਗ", septoria: "ਸੈਪਟੋਰੀਆ ਪੱਤਾ ਧੱਬਾ", healthy: "ਤੰਦਰੁਸਤ" },
    next: "ਅੱਗੇ ਚੱਲੋ",
    tryAgain: () => "ਦੁਬਾਰਾ ਖੇਡੋ",
    notQuite: "ਹੰਮ, ਇਹ ਪੂਰੀ ਤਰ੍ਹਾਂ ਠੀਕ ਨਹੀਂ।",
    soundOn: "ਆਵਾਜ਼ ਚਾਲੂ", soundOff: "ਆਵਾਜ਼ ਬੰਦ",
    voiceOn: "ਡਾਕ ਬੋਲ ਕੇ ਸੁਣਾਏਗਾ", voiceOff: "ਬੋਲ ਕੇ ਸੁਣਾਉਣਾ ਬੰਦ ਹੈ",
    noVoice: "ਇਸ ਫ਼ੋਨ ਵਿੱਚ ਪੰਜਾਬੀ ਦੀ ਆਵਾਜ਼ ਨਹੀਂ ਹੈ, ਇਸ ਲਈ ਡਾਕ ਬੋਲ ਕੇ ਨਹੀਂ ਸੁਣਾ ਸਕਦਾ।",
    tapToHear: "ਦੁਬਾਰਾ ਸੁਣਨ ਲਈ ਬੁਲਬੁਲੇ ਨੂੰ ਛੂਹੋ",
    finish: "ਨਤੀਜਾ ਦੇਖੋ",
    summaryTitle: "ਤੁਹਾਡਾ ਨਤੀਜਾ",
    firstTry: "ਪਹਿਲੀ ਵਾਰ ਵਿੱਚ ਸਹੀ ਜਵਾਬ",
    score: (n, total) => `${n} / ${total}`,
    outcome: () => "ਨਤੀਜਾ: ਡਾਕ ਨੇ ਧੱਬਿਆਂ ਵਾਲਾ ਪੱਤਾ ਤੋੜ ਕੇ ਥੈਲੇ ਵਿੱਚ ਪਾਇਆ, ਅਤੇ ਬੂਟੇ 'ਤੇ ਝੰਡਾ ਲਾਇਆ ਤਾਂ ਜੋ ਕਿਸਾਨ ਛੇਤੀ ਕਦਮ ਚੁੱਕ ਸਕੇ।",
    ideasTitle: "ਤੁਸੀਂ ਕੀ-ਕੀ ਕੀਤਾ",
    idea1: "ਪੁਰਾਣੇ, ਹੇਠਲੇ ਪੱਤੇ 'ਤੇ ਛੱਲਿਆਂ ਵਾਲੇ ਧੱਬੇ ਦੇਖੇ",
    idea2: "ਕੈਮਰੇ ਦੇ ਮਿਲਾਨ ਨੂੰ ਇੱਕ ਹੋਰ ਸੁਰਾਗ ਨਾਲ ਜਾਂਚਿਆ",
    idea3: "ਗਰਮ, ਗਿੱਲੇ ਮੌਸਮ ਨੂੰ ਬਿਮਾਰੀ ਨਾਲ ਜੋੜਿਆ ਅਤੇ ਸੁਰੱਖਿਅਤ ਕਦਮ ਚੁਣਿਆ",
    adviceTitle: "ਕਿਸਾਨ ਲਈ ਡਾਕ ਦੀ ਸਲਾਹ",
    advice: [
      "ਧੱਬਿਆਂ ਵਾਲੇ ਹੇਠਲੇ ਪੱਤੇ ਤੋੜ ਕੇ ਖੇਤ ਤੋਂ ਬਾਹਰ ਲੈ ਜਾਓ।",
      "ਪਾਣੀ ਬੂਟੇ ਦੀ ਜੜ੍ਹ ਕੋਲ, ਸਵੇਰੇ ਦਿਓ, ਤਾਂ ਜੋ ਪੱਤੇ ਸੁੱਕੇ ਰਹਿਣ।",
      "ਕ੍ਰਿਸ਼ੀ ਵਿਗਿਆਨ ਕੇਂਦਰ (KVK) ਤੋਂ ਪੁੱਛੋ ਕਿ ਕਿਹੜੀ ਦਵਾਈ ਕਦੋਂ ਛਿੜਕਣੀ ਹੈ।",
      "ਅਗਲੇ ਮੌਸਮ ਵਿੱਚ ਇਸ ਖੇਤ ਵਿੱਚ ਟਮਾਟਰ ਜਾਂ ਆਲੂ ਨਾ ਲਾਓ।",
    ],
    learnMore: "ਟਮਾਟਰ ਅਤੇ ਅਗੇਤੇ ਝੁਲਸ ਰੋਗ ਬਾਰੇ ਪੜ੍ਹੋ",
    thinkTitle: "ਇਨ੍ਹਾਂ ਗੱਲਾਂ ਬਾਰੇ ਦੁਬਾਰਾ ਸੋਚੋ",
    explainTitle: "ਆਪਣੇ ਸ਼ਬਦਾਂ ਵਿੱਚ",
    explainQ: "ਕਿਸੇ ਦੋਸਤ ਨੂੰ ਸਮਝਾਓ: ਡਾਕ ਨੂੰ ਕਿਵੇਂ ਪਤਾ ਲੱਗਿਆ ਕਿ ਟਮਾਟਰ ਦੇ ਪੱਤੇ ਨੂੰ ਕੀ ਹੋਇਆ ਹੈ, ਅਤੇ ਉਸਨੇ ਕੀ ਕੀਤਾ?",
    explainHint: "ਇਸਦਾ ਕੋਈ ਗ਼ਲਤ ਜਵਾਬ ਨਹੀਂ। ਕਿਸੇ ਵੀ ਭਾਸ਼ਾ ਵਿੱਚ ਲਿਖੋ ਜਾਂ ਬੋਲੋ, ਜਾਂ ਛੱਡ ਦਿਓ।",
    beforeTitle: "ਸ਼ੁਰੂ ਕਰਨ ਤੋਂ ਪਹਿਲਾਂ",
    beforeQ: "ਡਾਕ ਨੂੰ ਮਿਲਣ ਤੋਂ ਪਹਿਲਾਂ: ਤੁਹਾਨੂੰ ਕੀ ਲੱਗਦਾ ਹੈ, ਖੇਤ ਦਾ ਰੋਬੋਟ ਕਿਵੇਂ ਪਤਾ ਲਾਵੇਗਾ ਕਿ ਟਮਾਟਰ ਦਾ ਬੂਟਾ ਬਿਮਾਰ ਹੈ, ਅਤੇ ਉਸਨੂੰ ਕੀ ਕਰਨਾ ਚਾਹੀਦਾ ਹੈ?",
    beforeHint: "ਬੱਸ ਅੰਦਾਜ਼ਾ ਲਾਓ। ਇਸਦਾ ਕੋਈ ਗ਼ਲਤ ਜਵਾਬ ਨਹੀਂ। ਕਿਸੇ ਵੀ ਭਾਸ਼ਾ ਵਿੱਚ ਲਿਖੋ ਜਾਂ ਬੋਲੋ, ਜਾਂ ਛੱਡ ਦਿਓ।",
    beforePlaceholder: "ਮੈਨੂੰ ਲੱਗਦਾ ਹੈ...",
    beforeSave: "ਸੇਵ ਕਰੋ ਅਤੇ ਸ਼ੁਰੂ ਕਰੋ",
    micStart: "ਬੋਲੋ", micStop: "ਰੁਕੋ",
    offlineReady: "ਇਸ ਫ਼ੋਨ ਵਿੱਚ ਸੇਵ ਹੈ: ਹੁਣ ਬਿਨਾਂ ਇੰਟਰਨੈੱਟ ਦੇ ਵੀ ਚੱਲੇਗਾ।",
    explainPlaceholder: "ਡਾਕ ਨੂੰ ਪਤਾ ਲੱਗਿਆ ਕਿਉਂਕਿ...",
    explainSave: "ਸੇਵ ਕਰੋ ਅਤੇ ਨਤੀਜਾ ਦੇਖੋ",
    explainSkip: "ਛੱਡੋ",
    about: {
      title: "ਟਮਾਟਰ ਅਤੇ ਅਗੇਤਾ ਝੁਲਸ ਰੋਗ",
      back: "ਵਾਪਸ",
      healthy: "ਤੰਦਰੁਸਤ ਟਮਾਟਰ ਦਾ ਪੱਤਾ", sick: "ਅਗੇਤਾ ਝੁਲਸ ਰੋਗ",
      sections: [
        ["ਟਮਾਟਰ", "ਟਮਾਟਰ ਭਾਰਤ ਵਿੱਚ ਸਭ ਤੋਂ ਵੱਧ ਉਗਾਈਆਂ ਜਾਣ ਵਾਲੀਆਂ ਸਬਜ਼ੀਆਂ ਵਿੱਚੋਂ ਇੱਕ ਹੈ। ਦੁਨੀਆ ਵਿੱਚ ਸਿਰਫ਼ ਚੀਨ ਭਾਰਤ ਤੋਂ ਵੱਧ ਟਮਾਟਰ ਉਗਾਉਂਦਾ ਹੈ। ਇਹ ਗਰਮ ਮੌਸਮ (ਲਗਭਗ 20 ਤੋਂ 27°C) ਵਿੱਚ ਅਤੇ 6 ਤੋਂ 7 pH ਵਾਲੀ ਮਿੱਟੀ ਵਿੱਚ ਸਭ ਤੋਂ ਵਧੀਆ ਉੱਗਦਾ ਹੈ। ਟਮਾਟਰ ਅਤੇ ਆਲੂ ਇੱਕੋ ਬੂਟਾ-ਪਰਿਵਾਰ ਦੇ ਹਨ।"],
        ["ਅਗੇਤਾ ਝੁਲਸ ਰੋਗ", "ਇਹ ਬਿਮਾਰੀ ਅਲਟਰਨੇਰੀਆ ਸੋਲਾਨੀ (Alternaria solani) ਨਾਂ ਦੀ ਉੱਲੀ ਨਾਲ ਹੁੰਦੀ ਹੈ। ਇਹ ਜ਼ਮੀਨ ਦੇ ਨੇੜੇ ਵਾਲੇ ਪੁਰਾਣੇ ਪੱਤਿਆਂ ਤੋਂ ਸ਼ੁਰੂ ਹੁੰਦੀ ਹੈ: ਨਿਸ਼ਾਨੇ ਵਰਗੇ ਛੱਲਿਆਂ ਵਾਲੇ ਗੂੜ੍ਹੇ ਭੂਰੇ ਧੱਬੇ, ਜਿਨ੍ਹਾਂ ਦੇ ਆਲੇ-ਦੁਆਲੇ ਅਕਸਰ ਪੀਲਾ ਰੰਗ ਹੁੰਦਾ ਹੈ। ਪੱਤਾ ਪੀਲਾ ਹੋ ਕੇ ਡਿੱਗ ਜਾਂਦਾ ਹੈ। ਫਿਰ ਬਿਮਾਰੀ ਬੂਟੇ ਵਿੱਚ ਉੱਪਰ ਵਧਦੀ ਹੈ ਅਤੇ ਤਣੇ ਅਤੇ ਫਲ 'ਤੇ ਵੀ ਧੱਬੇ ਪਾ ਸਕਦੀ ਹੈ।"],
        ["ਇਹ ਕਿਉਂ ਫੈਲਦਾ ਹੈ", "ਉੱਲੀ ਬਹੁਤ ਛੋਟੇ ਬੀਜਾਣੂ ਬਣਾਉਂਦੀ ਹੈ। ਮੀਂਹ ਦੇ ਛਿੱਟੇ ਅਤੇ ਹਵਾ ਉਨ੍ਹਾਂ ਨੂੰ ਮਿੱਟੀ ਤੋਂ ਅਤੇ ਪੁਰਾਣੇ ਬੂਟਿਆਂ ਦੇ ਟੁਕੜਿਆਂ ਤੋਂ ਪੱਤਿਆਂ ਤੱਕ ਲੈ ਜਾਂਦੇ ਹਨ। ਜਦੋਂ ਪੱਤੇ ਕਈ ਘੰਟੇ ਗਿੱਲੇ ਰਹਿੰਦੇ ਹਨ ਅਤੇ ਮੌਸਮ ਗਰਮ (ਲਗਭਗ 24 ਤੋਂ 29°C) ਅਤੇ ਨਮ ਹੁੰਦਾ ਹੈ, ਤਾਂ ਬੀਜਾਣੂ ਵਧਦੇ ਹਨ।"],
        ["ਕਿਸਾਨ ਕੀ ਕਰ ਸਕਦੇ ਹਨ", "ਧੱਬਿਆਂ ਵਾਲੇ ਹੇਠਲੇ ਪੱਤੇ ਤੋੜ ਕੇ ਖੇਤ ਤੋਂ ਬਾਹਰ ਲੈ ਜਾਓ। ਪਾਣੀ ਬੂਟੇ ਦੀ ਜੜ੍ਹ ਕੋਲ ਸਵੇਰੇ ਦਿਓ, ਤਾਂ ਜੋ ਪੱਤੇ ਛੇਤੀ ਸੁੱਕ ਜਾਣ। ਛਿੱਟੇ ਰੋਕਣ ਲਈ ਮਿੱਟੀ 'ਤੇ ਪਰਾਲੀ ਵਿਛਾਓ। ਹਵਾ ਲਈ ਬੂਟਿਆਂ ਵਿਚਕਾਰ ਥਾਂ ਛੱਡੋ। ਅਗਲੇ ਮੌਸਮ ਵਿੱਚ ਉਸੇ ਖੇਤ ਵਿੱਚ ਟਮਾਟਰ ਜਾਂ ਆਲੂ ਨਾ ਲਾਓ। ਕਿਹੜੀ ਦਵਾਈ ਛਿੜਕਣੀ ਹੈ, ਇਹ ਕ੍ਰਿਸ਼ੀ ਵਿਗਿਆਨ ਕੇਂਦਰ (KVK) ਤੋਂ ਪੁੱਛੋ।"],
        ["ਇਹ ਫ਼ੋਟੋਆਂ", "ਨੇੜੇ ਤੋਂ ਦਿਸਦਾ ਪੱਤਾ ਅਤੇ ਇਹ ਫ਼ੋਟੋਆਂ PlantVillage ਡੇਟਾਸੈੱਟ ਤੋਂ ਹਨ: 14 ਫ਼ਸਲਾਂ ਦੇ ਤੰਦਰੁਸਤ ਅਤੇ ਬਿਮਾਰ ਪੱਤਿਆਂ ਦੀਆਂ 54,306 ਫ਼ੋਟੋਆਂ, ਜਿਨ੍ਹਾਂ ਵਿੱਚ ਅਗੇਤੇ ਝੁਲਸ ਰੋਗ ਵਾਲੇ ਟਮਾਟਰ ਦੇ 1,000 ਪੱਤੇ ਅਤੇ ਟਮਾਟਰ ਦੇ 1,591 ਤੰਦਰੁਸਤ ਪੱਤੇ ਹਨ (ਮੋਹੰਤੀ, ਹਿਊਜ਼ ਅਤੇ ਸਲਾਥੇ, 2016)।"],
      ],
      teacherNote: "ਅਧਿਆਪਕਾਂ ਲਈ: ਇਸ ਸੰਸਕਰਣ ਵਿੱਚ ਡਾਕ ਦੇ ਕੈਮਰੇ ਦਾ ਮਿਲਾਨ (91%) ਪਹਿਲਾਂ ਤੋਂ ਤੈਅ ਹੈ, ਤਾਂ ਜੋ ਵਿਚਾਰ ਸਮਝਾਇਆ ਜਾ ਸਕੇ। ਇਨ੍ਹਾਂ ਫ਼ੋਟੋਆਂ ਤੋਂ ਸਿੱਖਣ ਵਾਲਾ ਅਸਲੀ ਮਾਡਲ ਅਗਲੇ ਸਮੈਸਟਰ ਵਿੱਚ ਬਣਾਉਣ ਦੀ ਯੋਜਨਾ ਹੈ।",
    },
    stages: [
      {
        name: "ਧਿਆਨ ਨਾਲ ਦੇਖੋ",
        title: "ਡਾਕ ਨੂੰ ਇੱਕ ਬਿਮਾਰ ਪੱਤਾ ਦਿਸਿਆ",
        text: (r) => `ਡਾਕ ਟਮਾਟਰ ਦੀ ਕਤਾਰ ਦੇ ਨਾਲ-ਨਾਲ ਚੱਲਦਾ ਹੈ। ਉਸਦਾ ਕੈਮਰਾ ਬੂਟੇ ਦੇ ਹੇਠਲੇ ਇੱਕ ਪੁਰਾਣੇ ਪੱਤੇ 'ਤੇ ਗੂੜ੍ਹੇ ਭੂਰੇ ਧੱਬੇ ਦੇਖਦਾ ਹੈ। ਕੁਝ ਧੱਬਿਆਂ ਵਿੱਚ ਨਿਸ਼ਾਨੇ ਵਰਗੇ ਛੱਲੇ ਹਨ, ਅਤੇ ਉਨ੍ਹਾਂ ਦੇ ਆਲੇ-ਦੁਆਲੇ ਪੀਲਾ ਰੰਗ ਹੈ। ਇਸ ਪੱਤੇ ਦਾ ਲਗਭਗ ${r.spotted}% ਹਿੱਸਾ ਧੱਬਿਆਂ ਨਾਲ ਢਕਿਆ ਹੈ। ਉੱਪਰਲੇ ਨਵੇਂ ਪੱਤੇ ਹਰੇ ਅਤੇ ਤੰਦਰੁਸਤ ਹਨ।`,
        question: () => "ਇਸ ਤੋਂ ਮੈਨੂੰ ਕੀ ਪਤਾ ਲੱਗਦਾ ਹੈ?",
        options: ["ਬੂਟਾ ਪਿਆਸਾ ਹੈ, ਇਸ ਲਈ ਮੈਨੂੰ ਪਾਣੀ ਦੇਣਾ ਚਾਹੀਦਾ ਹੈ", "ਪੁਰਾਣੇ ਪੱਤੇ 'ਤੇ ਛੱਲਿਆਂ ਵਾਲੇ ਧੱਬੇ ਕਿਸੇ ਬਿਮਾਰੀ ਵਰਗੇ ਲੱਗਦੇ ਹਨ, ਇਸ ਲਈ ਮੈਨੂੰ ਹੋਰ ਜਾਂਚ ਕਰਨੀ ਚਾਹੀਦੀ ਹੈ", "ਧੱਬੇ ਬੱਸ ਮਿੱਟੀ ਹਨ, ਇਸ ਲਈ ਇਨ੍ਹਾਂ ਨੂੰ ਛੱਡ ਸਕਦਾ ਹਾਂ"],
        hints: ["ਪਿਆਸਾ ਬੂਟਾ ਪੂਰਾ ਮੁਰਝਾ ਜਾਂਦਾ ਹੈ। ਕੀ ਪਿਆਸ ਨਾਲ ਪੱਤਿਆਂ 'ਤੇ ਛੱਲਿਆਂ ਵਾਲੇ ਗੋਲ ਧੱਬੇ ਬਣਦੇ ਹਨ?", null, "ਮਿੱਟੀ ਪੂੰਝਣ ਨਾਲ ਹਟ ਜਾਂਦੀ, ਅਤੇ ਉਸਦੇ ਆਲੇ-ਦੁਆਲੇ ਪੀਲਾ ਘੇਰਾ ਨਹੀਂ ਹੁੰਦਾ। ਛੱਲਿਆਂ ਵਾਲੇ ਧੱਬੇ ਹੋਰ ਕਿਸ ਕਾਰਨ ਬਣਦੇ ਹਨ?"],
        explain: () => "ਸਹੀ! ਪੀਲੇ ਕਿਨਾਰੇ ਵਾਲੇ, ਛੱਲਿਆਂ ਵਾਲੇ ਗੋਲ ਧੱਬੇ ਬਿਮਾਰੀ ਦੀ ਨਿਸ਼ਾਨੀ ਹਨ, ਪਿਆਸ ਦੀ ਨਹੀਂ। ਫ਼ੈਸਲਾ ਕਰਨ ਤੋਂ ਪਹਿਲਾਂ ਡਾਕ ਨੂੰ ਹੋਰ ਸੁਰਾਗ ਚਾਹੀਦੇ ਹਨ।",
      },
      {
        name: "ਫ਼ੋਟੋਆਂ ਨਾਲ ਮਿਲਾਓ",
        title: "ਡਾਕ ਪੱਤੇ ਨੂੰ ਫ਼ੋਟੋਆਂ ਨਾਲ ਮਿਲਾਉਂਦਾ ਹੈ",
        text: () => "ਡਾਕ ਦਾ ਕੈਮਰਾ ਇਸ ਪੱਤੇ ਨੂੰ PlantVillage ਡੇਟਾਸੈੱਟ ਦੀਆਂ ਹਜ਼ਾਰਾਂ ਫ਼ੋਟੋਆਂ ਨਾਲ ਮਿਲਾਉਂਦਾ ਹੈ। ਹਰ ਫ਼ੋਟੋ 'ਤੇ ਲਿਖਿਆ ਹੈ ਕਿ ਉਸ ਪੱਤੇ ਨੂੰ ਕਿਹੜੀ ਬਿਮਾਰੀ ਹੈ। ਡਾਕ ਉਹ ਫ਼ੋਟੋਆਂ ਲੱਭਦਾ ਹੈ ਜੋ ਇਸ ਪੱਤੇ ਨਾਲ ਸਭ ਤੋਂ ਵੱਧ ਮਿਲਦੀਆਂ ਹਨ।",
        question: (r) => `ਮੇਰਾ ਕੈਮਰਾ ਕਹਿੰਦਾ ਹੈ: ਅਗੇਤਾ ਝੁਲਸ ਰੋਗ ${r.match[0][1]}%, ਸੈਪਟੋਰੀਆ ਪੱਤਾ ਧੱਬਾ ${r.match[1][1]}%, ਤੰਦਰੁਸਤ ${r.match[2][1]}%। ਮੈਂ ਇਸਦਾ ਕੀ ਕਰਾਂ?`,
        options: ["ਇਸ 'ਤੇ ਪੂਰਾ ਭਰੋਸਾ ਕਰਾਂ ਅਤੇ ਹੁਣੇ ਪੂਰੇ ਖੇਤ ਵਿੱਚ ਦਵਾਈ ਛਿੜਕਾਂ", "ਇਸਨੂੰ ਛੱਡ ਦਿਆਂ, ਕਿਉਂਕਿ ਕੰਪਿਊਟਰ ਬੂਟਿਆਂ ਬਾਰੇ ਨਹੀਂ ਜਾਣ ਸਕਦਾ", "ਇੱਕ ਹੋਰ ਸੁਰਾਗ ਜਾਂਚਾਂ: ਅਗੇਤਾ ਝੁਲਸ ਰੋਗ ਪੁਰਾਣੇ, ਹੇਠਲੇ ਪੱਤਿਆਂ ਤੋਂ ਸ਼ੁਰੂ ਹੁੰਦਾ ਹੈ, ਅਤੇ ਉਸਦੇ ਧੱਬਿਆਂ ਵਿੱਚ ਛੱਲੇ ਹੁੰਦੇ ਹਨ"],
        hints: ["91% ਦਾ ਮਤਲਬ ਹੈ 'ਸ਼ਾਇਦ', 'ਪੱਕਾ' ਨਹੀਂ। ਹਰ ਬੂਟੇ 'ਤੇ ਦਵਾਈ ਛਿੜਕਣਾ ਮਹਿੰਗਾ ਹੈ ਅਤੇ ਗ਼ਲਤੀ ਵੀ ਹੋ ਸਕਦੀ ਹੈ। ਕੀ ਪਹਿਲਾਂ ਛੇਤੀ ਨਾਲ ਜਾਂਚਣ ਦਾ ਕੋਈ ਤਰੀਕਾ ਹੈ?", "ਕੈਮਰੇ ਨੇ ਹਜ਼ਾਰਾਂ ਅਸਲੀ ਫ਼ੋਟੋਆਂ ਤੋਂ ਸਿੱਖਿਆ ਹੈ। ਇਸ ਸੁਰਾਗ ਨੂੰ ਸੁੱਟ ਦੇਣ ਨਾਲ ਮੇਰਾ ਕੰਮ ਔਖਾ ਹੋਵੇਗਾ। ਮੈਂ ਇਸਨੂੰ ਧਿਆਨ ਨਾਲ ਕਿਵੇਂ ਵਰਤਾਂ?", null],
        explain: () => "ਸਹੀ! ਕੰਪਿਊਟਰ ਦਾ ਮਿਲਾਨ ਇੱਕ ਮਜ਼ਬੂਤ ਸੁਰਾਗ ਹੈ, ਆਖ਼ਰੀ ਜਵਾਬ ਨਹੀਂ। ਧੱਬਿਆਂ ਵਿੱਚ ਛੱਲੇ ਹਨ ਅਤੇ ਉਹ ਪੁਰਾਣੇ, ਹੇਠਲੇ ਪੱਤੇ 'ਤੇ ਹਨ, ਜੋ ਅਗੇਤੇ ਝੁਲਸ ਰੋਗ ਨਾਲ ਮੇਲ ਖਾਂਦਾ ਹੈ। ਦੋ ਸੁਰਾਗ ਇੱਕੋ ਗੱਲ ਕਹਿੰਦੇ ਹਨ, ਇਸ ਲਈ ਹੁਣ ਡਾਕ ਨੂੰ ਵੱਧ ਭਰੋਸਾ ਹੈ।",
      },
      {
        name: "ਮਾਪੋ",
        title: "ਡਾਕ ਮੌਸਮ ਅਤੇ ਮਿੱਟੀ ਨੂੰ ਮਾਪਦਾ ਹੈ",
        text: () => "ਡਾਕ ਆਪਣੀ ਛੜ ਮਿੱਟੀ ਵਿੱਚ ਪਾਉਂਦਾ ਹੈ ਅਤੇ ਆਪਣੇ ਮੌਸਮ ਵਾਲੇ ਸੈਂਸਰ ਪੜ੍ਹਦਾ ਹੈ।",
        question: () => "ਮਿੱਟੀ ਵਿੱਚ ਕਾਫ਼ੀ ਨਮੀ ਹੈ, ਅਤੇ ਉਸਦਾ pH ਟਮਾਟਰ ਲਈ ਠੀਕ ਹੈ। ਕਿਹੜੀਆਂ ਰੀਡਿੰਗਾਂ ਦੱਸਦੀਆਂ ਹਨ ਕਿ ਉੱਲੀ ਕਿਉਂ ਫੈਲ ਰਹੀ ਹੈ?",
        options: [`ਮਿੱਟੀ ਦਾ pH ${CASE.ph}`, `ਗਰਮ ਹਵਾ (${CASE.temp}°C), ਹਵਾ ਵਿੱਚ ਜ਼ਿਆਦਾ ਨਮੀ (${CASE.humidity}%) ਅਤੇ ${CASE.wetHours} ਘੰਟੇ ਤੱਕ ਗਿੱਲੇ ਪੱਤੇ`, `ਮਿੱਟੀ ਵਿੱਚ ${CASE.moisture}% ਨਮੀ: ਬੂਟੇ ਨੂੰ ਹੋਰ ਪਾਣੀ ਚਾਹੀਦਾ ਹੈ`],
        hints: ["ਟਮਾਟਰ 6 ਤੋਂ 7 pH ਵਿੱਚ ਵਧੀਆ ਉੱਗਦਾ ਹੈ, ਇਸ ਲਈ 6.5 ਠੀਕ ਹੈ। ਕਿਹੜੀਆਂ ਰੀਡਿੰਗਾਂ ਹਵਾ ਅਤੇ ਪੱਤਿਆਂ ਬਾਰੇ ਹਨ?", null, `${CASE.moisture}% ਨਮੀ ਕਾਫ਼ੀ ਹੈ, ਅਤੇ ਸਮੱਸਿਆ ਪੱਤਿਆਂ 'ਤੇ ਹੈ, ਜੜ੍ਹਾਂ ਵਿੱਚ ਨਹੀਂ। ਪੱਤੇ 'ਤੇ ਉੱਲੀ ਨੂੰ ਵਧਣ ਵਿੱਚ ਕੀ ਮਦਦ ਕਰਦਾ ਹੈ?`],
        explain: (r) => `ਸਹੀ! ਜਦੋਂ ਪੱਤੇ ਗਿੱਲੇ ਰਹਿੰਦੇ ਹਨ ਅਤੇ ਹਵਾ ਗਰਮ ਅਤੇ ਨਮ ਹੁੰਦੀ ਹੈ, ਤਾਂ ਉੱਲੀ ਦੇ ਬੀਜਾਣੂ ਵਧਦੇ ਹਨ। ਕੱਲ੍ਹ ਰਾਤ ਪੱਤੇ ${r.temp}°C 'ਤੇ ${r.wetHours} ਘੰਟੇ ਗਿੱਲੇ ਰਹੇ: ਅਗੇਤੇ ਝੁਲਸ ਰੋਗ ਲਈ ਬਿਲਕੁਲ ਸਹੀ।`,
      },
      {
        name: "ਫ਼ੈਸਲਾ ਕਰੋ",
        title: "ਡਾਕ ਨੂੰ ਕੀ ਕਰਨਾ ਚਾਹੀਦਾ ਹੈ?",
        text: () => "ਹੁਣ ਡਾਕ ਜਾਣਦਾ ਹੈ: ਅਗੇਤਾ ਝੁਲਸ ਰੋਗ ਹੈ, ਇੱਕ ਪੁਰਾਣੇ ਹੇਠਲੇ ਪੱਤੇ 'ਤੇ ਹੈ, ਅਤੇ ਮੌਸਮ ਗਰਮ ਅਤੇ ਗਿੱਲਾ ਹੈ। ਇਸਦੇ ਬੀਜਾਣੂ ਮੀਂਹ ਦੇ ਛਿੱਟਿਆਂ ਅਤੇ ਹਵਾ ਨਾਲ ਫੈਲਦੇ ਹਨ।",
        question: () => "ਹੁਣ ਮੈਨੂੰ ਕੀ ਕਰਨਾ ਚਾਹੀਦਾ ਹੈ?",
        options: ["ਪੱਤਿਆਂ 'ਤੇ ਪਾਣੀ ਛਿੜਕਾਂ ਤਾਂ ਜੋ ਧੱਬੇ ਧੋਤੇ ਜਾਣ", "ਧੱਬਿਆਂ ਵਾਲਾ ਪੱਤਾ ਤੋੜ ਕੇ ਥੈਲੇ ਵਿੱਚ ਪਾਵਾਂ, ਅਤੇ ਬੂਟੇ 'ਤੇ ਕਿਸਾਨ ਲਈ ਝੰਡਾ ਲਾਵਾਂ", "ਖੇਤ ਦੇ ਸਾਰੇ ਟਮਾਟਰ ਦੇ ਬੂਟੇ ਪੁੱਟ ਦਿਆਂ", "ਕੁਝ ਨਾ ਕਰਾਂ, ਬੱਸ ਇੱਕੋ ਪੱਤਾ ਤਾਂ ਹੈ"],
        hints: ["ਗਿੱਲੇ ਪੱਤਿਆਂ ਕਾਰਨ ਹੀ ਉੱਲੀ ਵਧੀ ਸੀ। ਪੱਤਿਆਂ 'ਤੇ ਹੋਰ ਪਾਣੀ ਪਾਉਣ ਨਾਲ ਕੀ ਹੋਵੇਗਾ?", null, "ਜ਼ਿਆਦਾਤਰ ਬੂਟੇ ਅਜੇ ਤੰਦਰੁਸਤ ਹਨ, ਅਤੇ ਅਗੇਤੇ ਝੁਲਸ ਰੋਗ ਨੂੰ ਕਾਬੂ ਕੀਤਾ ਜਾ ਸਕਦਾ ਹੈ। ਕੀ ਪੂਰੀ ਫ਼ਸਲ ਗੁਆ ਦੇਣਾ ਠੀਕ ਹੈ?", "ਇਸ ਪੱਤੇ ਦੇ ਬੀਜਾਣੂ ਛਿੱਟਿਆਂ ਨਾਲ ਦੂਜੇ ਪੱਤਿਆਂ ਅਤੇ ਬੂਟਿਆਂ ਤੱਕ ਜਾ ਸਕਦੇ ਹਨ। ਜੇ ਮੈਂ ਰੁਕਿਆ ਰਹਾਂ ਤਾਂ ਕੀ ਹੋਵੇਗਾ?"],
        explain: () => "ਸਹੀ! ਧੱਬਿਆਂ ਵਾਲਾ ਪੱਤਾ ਹਟਾਉਣ ਨਾਲ ਉਸਦੇ ਬੀਜਾਣੂ ਵੀ ਹਟ ਜਾਂਦੇ ਹਨ, ਅਤੇ ਥੈਲਾ ਉਨ੍ਹਾਂ ਨੂੰ ਮਿੱਟੀ 'ਤੇ ਡਿੱਗਣ ਤੋਂ ਰੋਕਦਾ ਹੈ। ਝੰਡਾ ਕਿਸਾਨ ਨੂੰ ਦੱਸਦਾ ਹੈ ਕਿ ਬੂਟੇ ਨੂੰ ਦੇਖੇ ਅਤੇ ਦਵਾਈ ਬਾਰੇ ਕਿਸੇ ਜਾਣਕਾਰ ਤੋਂ ਪੁੱਛੇ। ਦੇਖੋ ਡਾਕ ਕੀ ਕਰਦਾ ਹੈ।",
      },
      {
        name: "ਨਵੀਂ ਥਾਂ 'ਤੇ ਸੋਚੋ",
        title: "ਇੱਕ ਨਵਾਂ ਖੇਤ",
        text: () => "ਜੋ ਸਿੱਖਿਆ, ਉਸਨੂੰ ਇੱਕ ਨਵੀਂ ਹਾਲਤ ਵਿੱਚ ਵਰਤੋ।",
        question: () => "ਇਸ ਖੇਤ ਦੇ ਨੇੜੇ ਆਲੂ ਦਾ ਖੇਤ ਹੈ। ਇੱਕ ਹਫ਼ਤੇ ਦੇ ਮੀਂਹ ਤੋਂ ਬਾਅਦ, ਉਸਦੇ ਹੇਠਲੇ ਪੱਤਿਆਂ 'ਤੇ ਵੀ ਉਹੋ ਜਿਹੇ ਛੱਲਿਆਂ ਵਾਲੇ ਭੂਰੇ ਧੱਬੇ ਹਨ। ਮੈਨੂੰ ਕੀ ਕਰਨਾ ਚਾਹੀਦਾ ਹੈ?",
        options: ["ਕੁਝ ਨਹੀਂ, ਆਲੂ ਵੱਖਰੀ ਫ਼ਸਲ ਹੈ, ਇਸ ਲਈ ਇਹ ਉਹੀ ਬਿਮਾਰੀ ਨਹੀਂ ਹੋ ਸਕਦੀ", "ਝੰਡਾ ਲਾਵਾਂ: ਇਹੀ ਉੱਲੀ ਆਲੂ 'ਤੇ ਵੀ ਹਮਲਾ ਕਰਦੀ ਹੈ, ਅਤੇ ਮੀਂਹ ਨਾਲ ਇਹ ਫੈਲਦੀ ਹੈ", "ਆਲੂਆਂ ਨੂੰ ਪਾਣੀ ਦਿਆਂ ਤਾਂ ਜੋ ਉਹ ਮਜ਼ਬੂਤ ਹੋਣ"],
        hints: ["ਟਮਾਟਰ ਅਤੇ ਆਲੂ ਇੱਕੋ ਪਰਿਵਾਰ ਦੇ ਬੂਟੇ ਹਨ। ਕੀ ਇੱਕ ਉੱਲੀ ਦੋਵਾਂ 'ਤੇ ਹਮਲਾ ਕਰ ਸਕਦੀ ਹੈ?", null, "ਇੱਕ ਹਫ਼ਤੇ ਦੇ ਮੀਂਹ ਨਾਲ ਮਿੱਟੀ ਅਤੇ ਪੱਤੇ ਪਹਿਲਾਂ ਹੀ ਗਿੱਲੇ ਹਨ। ਹੋਰ ਪਾਣੀ ਦੇਣ ਨਾਲ ਮਦਦ ਹੋਵੇਗੀ ਜਾਂ ਨੁਕਸਾਨ?"],
        explain: () => "ਸਹੀ! ਅਗੇਤੇ ਝੁਲਸ ਰੋਗ ਦੀ ਉੱਲੀ ਟਮਾਟਰ ਅਤੇ ਆਲੂ ਦੋਵਾਂ 'ਤੇ ਹਮਲਾ ਕਰਦੀ ਹੈ, ਜੋ ਇੱਕੋ ਪਰਿਵਾਰ ਦੇ ਬੂਟੇ ਹਨ। ਮੀਂਹ ਦੇ ਛਿੱਟੇ ਇਸਦੇ ਬੀਜਾਣੂ ਫੈਲਾਉਂਦੇ ਹਨ, ਇਸ ਲਈ ਕਿਸਾਨ ਨੂੰ ਛੇਤੀ ਆਲੂ ਦੇਖਣੇ ਚਾਹੀਦੇ ਹਨ।",
      },
    ],
  },
};

const t = () => TEXT[lang];

// ---------- Doc, the robot who asks the questions ----------
// The face matches the 3D robot: blue body, dark screen, yellow eyes, red antenna light.
// Its mood (normal, happy, puzzled) is a class on the .doc element.
const DOC_SVG = `<svg viewBox="0 0 48 48" aria-hidden="true">
  <line x1="24" y1="5" x2="24" y2="12" stroke="#455a64" stroke-width="2"/>
  <circle class="light" cx="24" cy="5" r="3" fill="#e53935"/>
  <rect x="8" y="12" width="32" height="24" rx="5" fill="#1e88e5" stroke="#0d47a1" stroke-width="2"/>
  <rect x="13" y="17" width="22" height="13" rx="3" fill="#263238"/>
  <g class="eyes-n" fill="#ffeb3b"><circle cx="19" cy="23.5" r="2.6"/><circle cx="29" cy="23.5" r="2.6"/></g>
  <g class="eyes-h" stroke="#ffeb3b" stroke-width="2.2" stroke-linecap="round" fill="none"><path d="M16.5 25 q2.5 -4 5 0"/><path d="M26.5 25 q2.5 -4 5 0"/></g>
  <g class="eyes-p" stroke="#ffeb3b" stroke-width="2.2" stroke-linecap="round" fill="#ffeb3b"><circle cx="19" cy="23" r="2.2" stroke="none"/><line x1="26.5" y1="24.5" x2="31.5" y2="22.5"/></g>
  <rect x="12" y="36" width="24" height="5" rx="2" fill="#263238"/>
  <circle cx="16" cy="42" r="3.5" fill="#212121"/><circle cx="32" cy="42" r="3.5" fill="#212121"/>
</svg>`;
document.querySelectorAll(".doc").forEach((el) => (el.innerHTML = DOC_SVG));

function docMood(mood) {
  $("docFace").className = "doc " + mood;
}

// The 3D robot does a little hop.
function docHop() {
  const r = $("robot");
  r.removeAttribute("animation__hop");
  r.setAttribute("animation__hop", { property: "scale", from: "0.5 0.5 0.5", to: "0.56 0.56 0.56", dur: 160, dir: "alternate", loop: 2, easing: "easeOutQuad" });
}

// ---------- Sounds ----------
// Made in the browser with the Web Audio API, so there are no sound files to download.
let audio = null;
let soundOn = store.get("plantDoctorSound2", true);

function tone(freq, start, dur, type = "triangle", vol = 0.15) {
  const o = audio.createOscillator(), g = audio.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(vol, audio.currentTime + start);
  g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + start + dur);
  o.connect(g).connect(audio.destination);
  o.start(audio.currentTime + start);
  o.stop(audio.currentTime + start + dur);
}

function splash(start) {
  const n = audio.sampleRate * 0.25, buf = audio.createBuffer(1, n, audio.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();
  src.buffer = buf;
  f.type = "bandpass"; f.frequency.value = 1400;
  g.gain.value = 0.35;
  src.connect(f).connect(g).connect(audio.destination);
  src.start(audio.currentTime + start);
}

const sfx = {
  hello: () => { tone(520, 0, 0.1); tone(780, 0.12, 0.14); },
  drive: () => tone(90, 0, 2.8, "sawtooth", 0.03),
  beep: () => { tone(1000, 0, 0.08, "square", 0.06); tone(1000, 0.14, 0.08, "square", 0.06); },
  right: () => { tone(660, 0, 0.12); tone(880, 0.12, 0.2); },
  wrong: () => { tone(260, 0, 0.14); tone(200, 0.15, 0.22); },
  water: () => { splash(0); splash(0.9); splash(1.8); },
  pick: () => { tone(880, 0, 0.06, "square", 0.05); tone(440, 0.08, 0.25, "triangle", 0.12); },
  flag: () => { tone(523, 0, 0.15); tone(659, 0.12, 0.15); tone(784, 0.24, 0.3); },
};

function play(name) {
  if (soundOn && audio) { try { sfx[name](); } catch (e) {} }
}

function renderSoundBtn() {
  const b = $("soundBtn");
  b.classList.toggle("off", !soundOn);
  b.setAttribute("aria-label", soundOn ? t().soundOn : t().soundOff);
  b.title = soundOn ? t().soundOn : t().soundOff;
}

$("soundBtn").onclick = () => {
  soundOn = !soundOn;
  store.set("plantDoctorSound2", soundOn);
  renderSoundBtn();
};

// ---------- Voice: Doc reads the story and questions aloud ----------
// Uses the phone's own text-to-speech (Web Speech API), so it is free and needs no sound files.
// Android phones with Google's speech engine usually have English (India), Hindi and Punjabi voices.
const VOICE_LANG = { en: "en-IN", hi: "hi-IN", pa: "pa-IN" };
const synth = window.speechSynthesis || null;
let voiceOn = store.get("plantDoctorVoice", true);
let voices = [];

function loadVoices() { if (synth) voices = synth.getVoices(); }
if (synth) {
  loadVoices();
  if (synth.addEventListener) synth.addEventListener("voiceschanged", () => { loadVoices(); renderVoiceBtn(); });
}

function pickVoice(code) {
  const want = VOICE_LANG[code].toLowerCase();
  const base = want.split("-")[0];
  const norm = (v) => v.lang.replace("_", "-").toLowerCase();
  return voices.find((v) => norm(v) === want) || voices.find((v) => norm(v).startsWith(base)) || null;
}

function hasVoice(code) {
  if (!synth) return false;
  if (!voices.length) return code === "en"; // voice list not loaded yet; English is almost always there
  return Boolean(pickVoice(code));
}

function speak(parts) {
  if (!synth || !voiceOn || !hasVoice(lang)) return;
  synth.cancel();
  const text = parts.filter(Boolean).join(" ").replace(/\bpH\b/g, lang === "en" ? "P H" : "पी एच");
  const u = new SpeechSynthesisUtterance(text);
  u.lang = VOICE_LANG[lang];
  const v = pickVoice(lang);
  if (v) u.voice = v;
  u.rate = lang === "en" ? 0.95 : 0.9;
  synth.speak(u);
}

function stopSpeaking() { if (synth) synth.cancel(); }

function renderVoiceBtn() {
  const b = $("voiceBtn");
  const available = hasVoice(lang);
  b.classList.toggle("off", !voiceOn || !available);
  const label = !available ? t().noVoice : voiceOn ? t().voiceOn : t().voiceOff;
  b.setAttribute("aria-label", label);
  b.title = label;
}

$("voiceBtn").onclick = () => {
  if (!hasVoice(lang)) { flashNote(t().noVoice); return; }
  voiceOn = !voiceOn;
  store.set("plantDoctorVoice", voiceOn);
  renderVoiceBtn();
  if (voiceOn) speakStage(); else stopSpeaking();
};

// Tap Doc's bubble to hear the question again.
$("question").onclick = () => speak([$("question").textContent]);

function flashNote(msg) {
  const n = $("note");
  n.textContent = msg;
  n.classList.remove("hidden");
  clearTimeout(flashNote.timer);
  flashNote.timer = setTimeout(() => n.classList.add("hidden"), 3500);
}

function speakStage() {
  const w = t().stages[stage];
  speak([w.title + ".", w.text(readings), w.question ? w.question(readings) : ""]);
}

// ---------- Answer log ----------
// Every answer (not only the first) is kept on the phone and, if config.js has a Sheet URL,
// sent to a Google Sheet. If there is no internet, answers wait in a queue and go later.
const deviceId = store.get("plantDoctorDevice", null) || (() => {
  const id = "d" + Math.random().toString(36).slice(2, 10);
  store.set("plantDoctorDevice", id);
  return id;
})();

function logAnswer(i, attempt, right) {
  const mistake = MISTAKES[stage][i];
  const row = {
    id: `${runId}-${stage + 1}-${attempt}`,
    time: new Date().toISOString(),
    device: deviceId,
    run: runId,
    class: CLASS_CODE,
    lang,
    stage: stage + 1,
    attempt,
    choice: String.fromCharCode(65 + i),
    choiceText: TEXT.en.stages[stage].options[i],
    correct: right,
    mistake: mistake ? mistake[0] : "",
    mistakeLabel: mistake ? mistake[1] : "",
    seconds: Math.round((Date.now() - shownAt) / 100) / 10,
    moisture: readings.moisture,
    ph: readings.ph,
    soil: readings.disease, // the case (column name kept so the Google Sheet still works)
    voice: voiceOn && hasVoice(lang),
    text: "",
  };
  saveRow(row);
}

// The open question: no right answer, the student writes or speaks anything, or skips.
// Asked before the activity (first run after Start, saved as stage 0) and after it (every run, stage 6),
// so the two answers can be compared. Attempt 0, so it never counts in the first-try results.
function logExplain(text, before) {
  saveRow({
    id: `${runId}-${before ? "before" : "after"}`, time: new Date().toISOString(), device: deviceId, run: runId, class: CLASS_CODE, lang,
    stage: before ? 0 : 6, attempt: 0, choice: text ? "written" : "skipped", choiceText: "", correct: "", mistake: "", mistakeLabel: "",
    seconds: Math.round((Date.now() - shownAt) / 100) / 10, moisture: readings.moisture, ph: readings.ph,
    soil: readings.disease, voice: voiceOn && hasVoice(lang), text,
  });
}

function saveRow(row) {
  const log = store.get("plantDoctorLog", []);
  log.push(row);
  store.set("plantDoctorLog", log.slice(-5000));
  if (SHEET_URL) {
    const q = store.get("plantDoctorQueue", []);
    q.push(row);
    store.set("plantDoctorQueue", q);
    sendQueue();
  }
}

let sending = false;
async function sendQueue() {
  if (!SHEET_URL || sending || !navigator.onLine) return;
  const q = store.get("plantDoctorQueue", []);
  if (!q.length) return;
  sending = true;
  const batch = q.slice(0, 50);
  try {
    // Apps Script does not send CORS headers, so the reply can't be read. A request that
    // reaches the network counts as sent; the script skips rows it already has (same id).
    await fetch(SHEET_URL, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ rows: batch }) });
    const ids = new Set(batch.map((r) => r.id));
    store.set("plantDoctorQueue", store.get("plantDoctorQueue", []).filter((r) => !ids.has(r.id)));
  } catch (e) {
    // offline or blocked: keep the queue and try again later
  }
  sending = false;
  if (store.get("plantDoctorQueue", []).length && navigator.onLine) setTimeout(sendQueue, 2000);
}
window.addEventListener("online", sendQueue);
setInterval(sendQueue, 60000);

// ---------- 3D helpers ----------

function animate(el, name, prop, to, dur, extra = {}) {
  el.removeAttribute("animation__" + name);
  el.setAttribute("animation__" + name, Object.assign({ property: prop, to: to, dur: dur, easing: "easeInOutQuad" }, extra));
}

const show = (id, on) => $(id).setAttribute("visible", on);

// Red rings that pulse on the biggest spots of the leaf in the zoom bubble (positions measured by make_card.py).
function buildSpots() {
  const box = $("spotRings");
  SPOTS.forEach((s, i) => {
    const ring = document.createElement("a-ring");
    ring.setAttribute("radius-inner", s.r);
    ring.setAttribute("radius-outer", s.r + 0.01);
    ring.setAttribute("color", "#e53935");
    ring.setAttribute("material", "shader: flat; side: double; transparent: true; opacity: 0.9");
    ring.setAttribute("position", `${s.x} ${s.y} 0.04`);
    ring.setAttribute("animation__pulse", { property: "scale", from: "1 1 1", to: "1.25 1.25 1", dur: 700, dir: "alternate", loop: true, delay: i * 120 });
    box.appendChild(ring);
  });
}

function resetScene() {
  const r = $("robot");
  ["drive", "turn", "hop"].forEach((n) => r.removeAttribute("animation__" + n));
  r.setAttribute("position", ROBOT_START);
  r.setAttribute("rotation", "0 0 90");
  $("probe").setAttribute("position", "0.1 0.03 0.07");
  const g = $("leafGroup");
  ["lift", "away", "shrink"].forEach((n) => g.removeAttribute("animation__" + n));
  g.setAttribute("position", "0 0 0");
  g.setAttribute("scale", "1 1 1");
  show("leafGroup", true);
  const z = $("zoom");
  ["grow", "move"].forEach((n) => z.removeAttribute("animation__" + n));
  z.setAttribute("position", SICK_AT);
  z.setAttribute("scale", "0.02 0.02 0.02");
  ["leafGone", "spotRings", "scanBeam", "bag", "flag", "readingLabel", "zoom", "zoomLine", "sickRing"].forEach((id) => show(id, false));
  $("readings").classList.add("hidden");
  $("match").classList.add("hidden");
}

// The label above the robot is drawn on a canvas, so it needs no font from the internet.
function drawLabel(text) {
  const c = $("labelCanvas"), g = c.getContext("2d");
  g.clearRect(0, 0, c.width, c.height);
  g.fillStyle = "rgba(255,255,255,0.92)";
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#1b5e20";
  g.font = "600 40px 'Roboto Mono', monospace";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, c.width / 2, c.height / 2 + 2);
  const mesh = $("readingText").getObject3D("mesh");
  if (mesh && mesh.material.map) mesh.material.map.needsUpdate = true;
  show("readingLabel", true);
}

// Sensor tiles in the panel: soil readings are fine (green), weather readings favour the fungus (amber).
function showReadings() {
  const r = readings, w = t();
  const rows = [
    ["moisture", `${r.moisture}%`, "ok", "ok"],
    ["ph", r.ph.toFixed(1), "okTomato", "ok"],
    ["temp", `${r.temp}°C`, "warm", "alert"],
    ["humidity", `${r.humidity}%`, "high", "alert"],
    ["wet", `${r.wetHours} ${w.hours}`, "long", "alert"],
  ];
  $("readings").innerHTML = rows.map(([k, v, tag, cls]) =>
    `<div class="meter"><span class="label">${w.sensors[k]}</span><span class="value"><b>${v}</b> <span class="tag ${cls}">${w.tags[tag]}</span></span></div>`).join("");
  $("readings").classList.remove("hidden");
  drawLabel(`${r.temp}°C  ${r.humidity}%  ${r.wetHours}h`);
}

// Doc's camera match against the dataset (set in advance in this version; see README).
function showMatch() {
  const w = t();
  $("match").innerHTML = `<span class="label">${w.matchTitle}</span>` + readings.match.map(([k, p], i) =>
    `<div class="mrow${i === 0 ? " top" : ""}"><span>${w.matchNames[k]}</span><div class="bar"><div style="width:${p}%"></div></div><b>${p}%</b></div>`).join("");
  $("match").classList.remove("hidden");
  drawLabel(`EARLY BLIGHT ${readings.match[0][1]}%`);
}

// Stage 4, after the right answer: Doc picks the spotted leaf, drops it in the bag, and plants a flag.
function removeLeaf() {
  const g = $("leafGroup");
  show("spotRings", false);
  show("bag", true);
  animate(g, "lift", "position", "0 0 0.18", 800);
  setTimeout(() => {
    show("leafGone", true);
    animate(g, "away", "position", BAG_FROM_ZOOM, 900);
    animate(g, "shrink", "scale", "0.12 0.12 0.12", 900);
    play("pick");
  }, 850);
  setTimeout(() => { show("leafGroup", false); show("sickRing", false); show("flag", true); play("flag"); }, 1900);
}

// ---------- Stages ----------
// What moves and which answer is right. The words for each stage are in TEXT.

const stages = [
  {
    enter: () => {
      resetScene();
      animate($("robot"), "drive", "position", ROBOT_STOP, 2600);
      play("drive");
      setTimeout(() => animate($("robot"), "turn", "rotation", "0 0 180", 600), 2600);
      // Doc spots the sick plant in the field, then zooms in on its spotted leaf.
      setTimeout(() => { show("sickRing", true); play("beep"); }, 3200);
      setTimeout(() => {
        show("zoom", true);
        animate($("zoom"), "move", "position", ZOOM_AT, 1300);
        animate($("zoom"), "grow", "scale", ZOOM_SCALE, 1300);
      }, 3900);
      setTimeout(() => { show("zoomLine", true); show("spotRings", true); play("beep"); }, 5300);
    },
    correct: 1,
  },
  {
    enter: () => {
      show("scanBeam", true);
      setTimeout(() => { showMatch(); play("beep"); }, 1500);
    },
    correct: 2,
  },
  {
    enter: () => {
      show("scanBeam", false);
      $("match").classList.add("hidden");
      animate($("probe"), "down", "position", "0.1 0.08 0.03", 1200);
      setTimeout(() => { showReadings(); play("beep"); }, 1300);
    },
    correct: 1,
  },
  {
    enter: () => {
      $("probe").setAttribute("position", "0.1 0.03 0.07");
      $("readings").classList.add("hidden");
      show("readingLabel", false);
    },
    correct: 1,
    onRight: removeLeaf,
  },
  {
    enter: () => {},
    correct: 1,
    replay: true,
  },
];

// ---------- Rendering ----------

function applyStaticText() {
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t()[el.dataset.i18n];
  });
  document.querySelectorAll("[data-lang]").forEach((b) => b.classList.toggle("on", b.dataset.lang === lang));
  $("question").title = t().tapToHear;
  if (!$("explain").classList.contains("hidden")) renderExplain();
  if (!$("about").classList.contains("hidden")) renderAbout();
  renderSoundBtn();
  renderVoiceBtn();
}

function renderDots() {
  $("dots").innerHTML = stages
    .map((_, i) => `<span class="dot ${i < stage ? "done" : i === stage ? "now" : ""}"></span>`)
    .join("");
}

// Shows the current stage's words and buttons. runEnter is false when only the language changed,
// so the 3D scene keeps its place.
function render(runEnter = true) {
  const s = stages[stage];
  const w = t().stages[stage];
  renderDots();
  $("stageName").textContent = `${t().step} ${stage + 1}/${stages.length} · ${w.name}`;
  $("title").textContent = w.title;
  $("text").textContent = w.text(readings);
  $("feedback").textContent = "";
  $("feedback").className = "";
  $("options").innerHTML = "";
  $("question").textContent = "";
  if (runEnter) docMood("");
  $("docSays").classList.toggle("hidden", !w.question);

  const next = $("nextBtn");
  next.classList.toggle("hidden", Boolean(w.question));
  next.textContent = s.replay ? t().finish : t().next;

  if (w.question) {
    $("question").textContent = w.question(readings);
    let attempts = 0;
    let solved = false;
    if (runEnter) shownAt = Date.now();
    w.options.forEach((label, i) => {
      const b = document.createElement("button");
      b.textContent = label;
      b.onclick = () => {
        if (solved) return;
        const right = i === s.correct;
        attempts += 1;
        if (attempts === 1) {
          firstTry[stage] = right;
          if (!right) firstMistake[stage] = i;
        }
        logAnswer(i, attempts, right);
        b.className = right ? "right" : "wrong";
        if (right) {
          solved = true;
          if (s.onRight) s.onRight();
          $("feedback").textContent = w.explain(readings);
          $("feedback").className = "ok";
          next.classList.remove("hidden");
          docMood("happy");
          docHop();
          play("right");
        } else {
          $("feedback").textContent = `${t().notQuite} ${w.hints[i]}`;
          $("feedback").className = "no";
          docMood("puzzled");
          play("wrong");
        }
        speak([$("feedback").textContent]);
      };
      $("options").appendChild(b);
    });
  }
  if (runEnter) {
    s.enter();
    // Let the drive or probe sound start first, then Doc speaks.
    setTimeout(speakStage, 400);
  }
}

document.querySelectorAll("[data-lang]").forEach((b) => {
  b.onclick = () => {
    if (b.dataset.lang === lang) return;
    lang = b.dataset.lang;
    store.set("plantDoctorLang2", lang);
    stopSpeaking();
    applyStaticText();
    if (readings && !$("panel").classList.contains("hidden")) {
      render(false);
      if (!$("readings").classList.contains("hidden")) showReadings();
      if (!$("match").classList.contains("hidden")) showMatch();
    }
    if (!$("finale").classList.contains("hidden")) renderFinale();
    if (!hasVoice(lang) && voiceOn && readings) flashNote(t().noVoice);
  };
});

$("nextBtn").onclick = () => {
  if (stages[stage].replay) {
    showExplain(false);
  } else {
    stage = Math.min(stage + 1, stages.length - 1);
    render();
  }
};

// ---------- Explain in your own words (optional) ----------

let explainBefore = false; // true while the "before" question is showing

function renderExplain() {
  const b = explainBefore;
  $("explainTitle").textContent = b ? t().beforeTitle : t().explainTitle;
  $("explainQ").textContent = b ? t().beforeQ : t().explainQ;
  $("explainHint").textContent = b ? t().beforeHint : t().explainHint;
  $("explainText").placeholder = b ? t().beforePlaceholder : t().explainPlaceholder;
  $("explainSave").textContent = b ? t().beforeSave : t().explainSave;
  $("explainSkip").textContent = t().explainSkip;
  renderMic();
  if (b) $("stageName").textContent = t().beforeTitle;
}

function showExplain(before) {
  explainBefore = before;
  $("panel").classList.add("hidden");
  $("explain").classList.remove("hidden");
  $("explainText").value = "";
  renderExplain();
  shownAt = Date.now();
  speak([$("explainQ").textContent, $("explainHint").textContent]);
}

function finishExplain(text) {
  stopSpeaking();
  stopMic();
  logExplain(text.trim(), explainBefore);
  $("explain").classList.add("hidden");
  if (explainBefore) {
    explainBefore = false;
    $("panel").classList.remove("hidden");
    render();
  } else {
    showFinale();
  }
}

// ---------- Speak instead of typing ----------
// Uses the phone's speech recognition (Chrome on Android). It needs internet; without it,
// or on phones that don't support it, the button stays hidden and students type instead.
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition || null;
let rec = null;

function renderMic() {
  $("micBtn").classList.toggle("hidden", !Recognition || !navigator.onLine);
  $("micBtn").classList.toggle("on", Boolean(rec));
  $("micLabel").textContent = rec ? t().micStop : t().micStart;
}

function stopMic() { if (rec) { rec.stop(); rec = null; renderMic(); } }

$("micBtn").onclick = () => {
  if (rec) { stopMic(); return; }
  stopSpeaking();
  rec = new Recognition();
  rec.lang = VOICE_LANG[lang];
  rec.interimResults = false;
  rec.onresult = (e) => {
    const said = Array.from(e.results).map((x) => x[0].transcript).join(" ").trim();
    const box = $("explainText");
    box.value = (box.value ? box.value.trim() + " " : "") + said;
  };
  rec.onend = () => { rec = null; renderMic(); };
  rec.onerror = () => { rec = null; renderMic(); };
  try { rec.start(); } catch (e) { rec = null; }
  renderMic();
};
$("explainSave").onclick = () => finishExplain($("explainText").value);
$("explainSkip").onclick = () => finishExplain("");

// ---------- Summary ----------

function renderFinale() {
  const n = firstTry.filter(Boolean).length;
  $("finaleScore").textContent = t().score(n, stages.length);
  $("finaleOutcome").textContent = t().outcome(readings);
  $("againBtn").textContent = t().tryAgain(readings);
  // For every question missed on the first try, repeat the hint for the idea the student picked.
  const think = [];
  firstMistake.forEach((i, s) => { if (i !== undefined) think.push(t().stages[s].hints[i]); });
  $("thinkBox").classList.toggle("hidden", think.length === 0);
  $("thinkList").innerHTML = "";
  think.forEach((h) => { const li = document.createElement("li"); li.textContent = h; $("thinkList").appendChild(li); });
  $("adviceList").innerHTML = "";
  t().advice.forEach((h) => { const li = document.createElement("li"); li.textContent = h; $("adviceList").appendChild(li); });
  $("learnBtn").textContent = t().learnMore;
}

// ---------- About tomato and early blight ----------
// Opened from the start screen and from the summary. Words are in TEXT[lang].about.

function renderAbout() {
  const a = t().about;
  $("aboutTitle").textContent = a.title;
  $("aboutClose").textContent = a.back;
  const esc = (x) => String(x).replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[c]));
  $("aboutBody").innerHTML =
    `<div class="pics"><figure><img src="assets/dataset/healthy.jpg" alt=""><figcaption>${esc(a.healthy)}</figcaption></figure>` +
    `<figure><img src="assets/dataset/early-blight-main.jpg" alt=""><figcaption>${esc(a.sick)}</figcaption></figure></div>` +
    a.sections.map(([h, p]) => `<h3>${esc(h)}</h3><p>${esc(p)}</p>`).join("") +
    `<p class="muted">${esc(a.teacherNote)}</p>`;
}

function openAbout() {
  stopSpeaking();
  renderAbout();
  $("about").classList.remove("hidden");
  $("about").scrollTop = 0;
}

$("aboutLink").onclick = (e) => { e.preventDefault(); openAbout(); };
$("learnBtn").onclick = openAbout;
$("aboutClose").onclick = () => $("about").classList.add("hidden");

function showFinale() {
  renderFinale();
  $("panel").classList.add("hidden");
  $("finale").classList.remove("hidden");
  speak([$("finaleOutcome").textContent, t().firstTry + ":", $("finaleScore").textContent]);
}

function newRun(askBefore = false) {
  readings = CASE;
  firstTry = [];
  firstMistake = [];
  runId = deviceId + "-" + Date.now().toString(36);
  stage = 0;
  if (askBefore) showExplain(true);
  else render();
}

$("againBtn").onclick = () => {
  $("finale").classList.add("hidden");
  $("panel").classList.remove("hidden");
  newRun();
};

// ---------- Results on this phone (for teachers and researchers) ----------
// Counts first answers per question and the most common misunderstandings, from the phone's own log.

function csvCell(v) {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function renderResults() {
  const log = store.get("plantDoctorLog", []);
  const first = log.filter((r) => r.attempt === 1);
  const runs = new Set(log.map((r) => r.run)).size;
  const queued = store.get("plantDoctorQueue", []).length;
  let html = `<p class="muted">${runs} run(s), ${log.length} answer(s) on this phone.` +
    (SHEET_URL ? ` ${queued} waiting to upload.` : " Not linked to a Google Sheet yet (see config.js).") + "</p>";
  TEXT.en.stages.forEach((st, s) => {
    const rows = first.filter((r) => r.stage === s + 1);
    const right = rows.filter((r) => r.correct).length;
    const counts = {};
    rows.filter((r) => !r.correct).forEach((r) => { counts[r.mistakeLabel] = (counts[r.mistakeLabel] || 0) + 1; });
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    html += `<div class="res"><div class="res-head"><b>${s + 1}. ${st.name}</b><span>${rows.length ? Math.round((100 * right) / rows.length) : 0}% right first try (${right}/${rows.length})</span></div>`;
    html += top.length ? "<ul>" + top.map(([k, n]) => `<li>${n} × ${k}</li>`).join("") + "</ul>" : `<p class="muted">No mistakes yet.</p>`;
    html += "</div>";
  });
  // Before and after answers in the student's own words, paired by run.
  const esc = (x) => String(x).replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[c]));
  const opens = log.filter((r) => r.stage === 0 || r.stage === 6);
  const byRun = {};
  opens.forEach((r) => { (byRun[r.run] = byRun[r.run] || {})[r.stage === 0 ? "before" : "after"] = r.text || ""; });
  const pairs = Object.values(byRun).filter((p) => p.before || p.after);
  const nb = opens.filter((r) => r.stage === 0 && r.text).length, na = opens.filter((r) => r.stage === 6 && r.text).length;
  html += `<div class="res"><div class="res-head"><b>In your own words: before and after</b><span>${nb} before, ${na} after</span></div>`;
  html += pairs.length ? pairs.slice(-8).reverse().map((p) => `<div class="pair"><p><b>Before:</b> ${p.before ? esc(p.before) : "<i>skipped</i>"}</p><p><b>After:</b> ${p.after ? esc(p.after) : "<i>skipped</i>"}</p></div>`).join("") : `<p class="muted">Nothing written yet.</p>`;
  html += "</div>";
  $("resultsBody").innerHTML = html;
}

$("resultsLink").onclick = (e) => { e.preventDefault(); renderResults(); $("results").classList.remove("hidden"); };
$("resultsClose").onclick = () => $("results").classList.add("hidden");
$("resultsCsv").onclick = () => {
  const log = store.get("plantDoctorLog", []);
  if (!log.length) return;
  const cols = [...new Set(log.flatMap((r) => Object.keys(r)))];
  const csv = [cols.join(",")].concat(log.map((r) => cols.map((c) => csvCell(r[c])).join(","))).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv" }));
  a.download = `plant-doctor-answers-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
};
$("resultsSend").onclick = () => { sendQueue(); setTimeout(renderResults, 1500); };
$("resultsClear").onclick = () => {
  if ($("resultsClear").dataset.sure !== "1") {
    $("resultsClear").dataset.sure = "1";
    $("resultsClear").textContent = "Tap again to delete";
    return;
  }
  store.set("plantDoctorLog", []);
  $("resultsClear").dataset.sure = "";
  $("resultsClear").textContent = "Delete answers on this phone";
  renderResults();
};

// ---------- Start ----------

applyStaticText();
sendQueue();

const sceneEl = document.querySelector("a-scene");

sceneEl.addEventListener("loaded", () => {
  buildSpots();

  const target = $("target");
  target.addEventListener("targetFound", () => { $("scanHint").classList.add("hidden"); play("hello"); });
  target.addEventListener("targetLost", () => $("scanHint").classList.remove("hidden"));
});

$("startBtn").onclick = () => {
  // Browsers only allow sound after a tap, so the audio starts here.
  try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audio = null; }
  loadVoices();
  renderVoiceBtn();
  $("intro").classList.add("hidden");
  $("topbar").classList.remove("hidden");
  $("panel").classList.remove("hidden");
  $("scanHint").classList.remove("hidden");
  sceneEl.systems["mindar-image-system"].start();
  newRun(true);
};

// ---------- Offline ----------
// sw.js stores the app on the phone after the first visit (needs https, e.g. GitHub Pages, or localhost).
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").then(() => navigator.serviceWorker.ready)
    .then(() => $("offlineReady").classList.remove("hidden"))
    .catch(() => {});
}
