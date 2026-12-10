type LocalText = readonly [string, string];

interface InspectionItem {
  title: LocalText;
  description: LocalText;
}

export const inspectionContent: Record<
  string,
  InspectionItem
> = {
  Sun: {
    title: ['Sun', 'सूर्य'],
    description: [
      'The star at the centre of our solar system. Its gravity keeps the planets in orbit.',
      'हमारे सौरमंडल का केंद्रीय तारा। इसका गुरुत्वाकर्षण ग्रहों को कक्षा में बनाए रखता है।',
    ],
  },
  Mercury: {
    title: ['Mercury', 'बुध'],
    description: [
      'The smallest planet and the closest planet to the Sun.',
      'सूर्य के सबसे निकट स्थित सबसे छोटा ग्रह।',
    ],
  },
  Venus: {
    title: ['Venus', 'शुक्र'],
    description: [
      'A rocky planet with a dense atmosphere and extremely high surface temperatures.',
      'घने वायुमंडल और अत्यधिक सतही तापमान वाला चट्टानी ग्रह।',
    ],
  },
  Earth: {
    title: ['Earth', 'पृथ्वी'],
    description: [
      'Our home planet and the only planet currently known to support life.',
      'हमारा गृह ग्रह और वर्तमान में जीवन वाला एकमात्र ज्ञात ग्रह।',
    ],
  },
  Mars: {
    title: ['Mars', 'मंगल'],
    description: [
      'A rocky planet known for its reddish surface caused by iron oxides.',
      'लौह ऑक्साइड के कारण लाल दिखाई देने वाला चट्टानी ग्रह।',
    ],
  },
  Jupiter: {
    title: ['Jupiter', 'बृहस्पति'],
    description: [
      'The largest planet in the solar system and a gas giant.',
      'सौरमंडल का सबसे बड़ा ग्रह और एक गैसीय दानव।',
    ],
  },
  Saturn: {
    title: ['Saturn', 'शनि'],
    description: [
      'A gas giant surrounded by a prominent system of icy and rocky rings.',
      'बर्फ और चट्टानों के प्रमुख वलयों से घिरा गैसीय ग्रह।',
    ],
  },
  Uranus: {
    title: ['Uranus', 'अरुण'],
    description: [
      'An ice giant with an unusually tilted axis of rotation.',
      'असामान्य रूप से झुके घूर्णन अक्ष वाला बर्फीला विशाल ग्रह।',
    ],
  },
  Neptune: {
    title: ['Neptune', 'वरुण'],
    description: [
      'The outermost recognised planet, known for its powerful winds.',
      'सौरमंडल का सबसे बाहरी मान्यता प्राप्त ग्रह, तेज हवाओं के लिए प्रसिद्ध।',
    ],
  },
  Oxygen: {
    title: ['Oxygen', 'ऑक्सीजन'],
    description: [
      'The central atom in a water molecule, bonded to two hydrogen atoms.',
      'जल अणु का केंद्रीय परमाणु, दो हाइड्रोजन परमाणुओं से जुड़ा हुआ।',
    ],
  },
  Hydrogen: {
    title: ['Hydrogen', 'हाइड्रोजन'],
    description: [
      'A water molecule contains two hydrogen atoms bonded to one oxygen atom.',
      'जल अणु में दो हाइड्रोजन परमाणु एक ऑक्सीजन परमाणु से जुड़े होते हैं।',
    ],
  },
  Bond: {
    title: ['Bond angle', 'बंध कोण'],
    description: [
      'The H–O–H bond angle in a water molecule is approximately 104.5 degrees.',
      'जल अणु में H–O–H बंध कोण लगभग 104.5 डिग्री होता है।',
    ],
  },
  Driver: {
    title: ['Driving gear', 'चालक गियर'],
    description: [
      'The 20-tooth driving gear transfers rotational motion to the driven gear.',
      '20 दाँत वाला चालक गियर दूसरे गियर को घूर्णन गति देता है।',
    ],
  },
  Driven: {
    title: ['Driven gear', 'चालित गियर'],
    description: [
      'The 12-tooth driven gear rotates in the opposite direction at a higher angular speed.',
      '12 दाँत वाला चालित गियर विपरीत दिशा में अधिक कोणीय गति से घूमता है।',
    ],
  },
  Ratio: {
    title: ['Speed ratio', 'गति अनुपात'],
    description: [
      'The ideal driven-to-driver angular speed ratio is 20/12, approximately 1.67.',
      'आदर्श चालित और चालक कोणीय गति का अनुपात 20/12, लगभग 1.67 है।',
    ],
  },
};

export const inspectionGroups = {
  space: [
    'Sun',
    'Mercury',
    'Venus',
    'Earth',
    'Mars',
    'Jupiter',
    'Saturn',
    'Uranus',
    'Neptune',
  ],
  chemistry: [
    'Oxygen',
    'Hydrogen',
    'Bond',
  ],
  engineering: [
    'Driver',
    'Driven',
    'Ratio',
  ],
} as const;
