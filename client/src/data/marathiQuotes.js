export const MARATHI_QUOTES = {
  brandTaglines: [
    {
      marathi: "घरची चव, माऊलीची माया!",
      english: "The taste of home, the warmth of a mother's care!",
    },
    {
      marathi: "शुद्ध शाकाहारी, घरगुती आणि पौष्टिक जेवणाचे हक्काचे ठिकाण.",
      english: "Your trusted destination for 100% pure vegetarian, homestyle, and nutritious meals.",
    },
    {
      marathi: "पोटभर जेवण, मनभर समाधान — फक्त माऊली मेसमध्ये!",
      english: "A full stomach and a contented heart — only at Mauli Mess!",
    },
    {
      marathi: "आईच्या हातची चव, आता तुमच्या डब्यात.",
      english: "The authentic taste of a mother's cooking, now in your daily tiffin.",
    },
    {
      marathi: "नागपूरकरांची पहिली पसंती — घरगुती चवीची माऊली मेस.",
      english: "Nagpur's first choice — Mauli Mess for true homestyle flavor.",
    },
  ],
  emotionalHomestyle: [
    {
      marathi: "घरापासून दूर आहात? काळजी नसावी, माऊलीची माया तुमच्या पाठीशी आहे.",
      english: "Away from home? Don't worry, Mauli's maternal care is always with you.",
    },
    {
      marathi: "अन्न हे पूर्णब्रह्म — शुद्धता आणि चव हाच आमचा धर्म.",
      english: "Food is sacred — purity and taste are our core commitment.",
    },
    {
      marathi: "गरमागरम पोळी, चविष्ट भाजी आणि माऊलीची माया — परिपूर्ण जेवणाचा आनंद!",
      english: "Piping hot rotis, flavorful sabzi, and Mauli's care — the joy of a complete meal!",
    },
    {
      marathi: "केवळ पोट भरणे नाही, तर मायेने घास भरवणे हाच आमचा संकल्प.",
      english: "Not just filling stomachs, but serving every morsel with warmth and affection.",
    },
  ],
  receiptsAndAlerts: [
    {
      marathi: "आपल्या सेवेत सदैव तत्पर — माऊली मेस, नागपूर.",
      english: "Always at your service — Mauli Mess, Nagpur.",
    },
    {
      marathi: "वेळेवर डबा, घरची चव — आपला दिवस आनंदात जावो!",
      english: "On-time tiffin, homestyle taste — wishing you a wonderful day ahead!",
    },
    {
      marathi: "अन्न वाया घालवू नका, गरजेपुरतेच घ्या — अन्न हे पूर्णब्रह्म.",
      english: "Please do not waste food, take only what you need — food is sacred.",
    },
    {
      marathi: "आपला विश्वास हीच आमची खरी कमाई आहे. धन्यवाद!",
      english: "Your trust is our true reward. Thank you!",
    },
  ],
  postersAndSocial: [
    {
      marathi: "रोजचा प्रश्न 'आज जेवायला काय?' — उत्तर एकच, 'माऊली मेस'!",
      english: "The daily question 'What's for dinner today?' — only one answer, 'Mauli Mess'!",
    },
    {
      marathi: "बाहेरचं खाऊन कंटाळलात? मग आजच या माऊलीच्या पंगतीला!",
      english: "Tired of eating outside food? Join Mauli's homestyle table today!",
    },
    {
      marathi: "चव अशी जी जिभेवर रेंगाळेल, आणि माया अशी जी घराची आठवण करून देईल.",
      english: "Flavor that lingers on your palate, and warmth that reminds you of home.",
    },
  ],
};

export const HERO_MARATHI_SLIDES = [
  ...MARATHI_QUOTES.brandTaglines.map((item) => ({
    category: "Brand Tagline",
    ...item,
  })),
  ...MARATHI_QUOTES.emotionalHomestyle.map((item) => ({
    category: "Homestyle Care",
    ...item,
  })),
];
