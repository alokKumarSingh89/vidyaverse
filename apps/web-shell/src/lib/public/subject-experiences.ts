type LocalText = readonly [string, string];

export interface SubjectExperience {
  image: string;
  theme: string;
  concept: LocalText;
  experiences: readonly LocalText[];
}

export const subjectFilters = [
  {
    id: 'all',
    en: 'All subjects',
    hi: 'सभी विषय',
    subjects: [],
  },
  {
    id: 'math',
    en: 'Mathematics',
    hi: 'गणित',
    subjects: ['math'],
  },
  {
    id: 'languages',
    en: 'Languages',
    hi: 'भाषाएँ',
    subjects: ['english', 'hindi'],
  },
  {
    id: 'science',
    en: 'Science',
    hi: 'विज्ञान',
    subjects: ['physics', 'chemistry', 'biology', 'science'],
  },
  {
    id: 'social',
    en: 'Social Studies',
    hi: 'सामाजिक अध्ययन',
    subjects: ['geography', 'history'],
  },
  {
    id: 'technology',
    en: 'Technology & Engineering',
    hi: 'प्रौद्योगिकी और अभियांत्रिकी',
    subjects: ['computer-science', 'engineering'],
  },
  {
    id: 'business',
    en: 'Business & Economics',
    hi: 'व्यवसाय और अर्थशास्त्र',
    subjects: ['business-economics'],
  },
];

export const subjectExperiences: Record<string, SubjectExperience> = {
  math: {
    image: 'mathematics',
    theme: 'indigo',
    concept: ['See mathematics in motion', 'गणित को गति में देखें'],
    experiences: [
      ['Interactive geometry', 'इंटरैक्टिव ज्यामिति'],
      ['3D shapes', 'त्रिआयामी आकृतियाँ'],
      ['Visual equations', 'दृश्य समीकरण'],
    ],
  },
  english: {
    image: 'english',
    theme: 'blue',
    concept: ['Discover the power of language', 'भाषा की शक्ति समझें'],
    experiences: [
      ['Visual storytelling', 'दृश्य कहानी'],
      ['Grammar activities', 'व्याकरण गतिविधियाँ'],
      ['Vocabulary exploration', 'शब्दावली की खोज'],
    ],
  },
  hindi: {
    image: 'hindi',
    theme: 'amber',
    concept: ['Experience language and literature', 'भाषा और साहित्य का अनुभव'],
    experiences: [
      ['Interactive stories', 'इंटरैक्टिव कहानियाँ'],
      ['Grammar discovery', 'व्याकरण की खोज'],
      ['Reading activities', 'पठन गतिविधियाँ'],
    ],
  },
  physics: {
    image: 'physics',
    theme: 'blue',
    concept: ['Discover the laws of nature', 'प्रकृति के नियम समझें'],
    experiences: [
      ['Motion and forces', 'गति और बल'],
      ['Electric circuits', 'विद्युत परिपथ'],
      ['Light and optics', 'प्रकाश और प्रकाशिकी'],
    ],
  },
  chemistry: {
    image: 'chemistry',
    theme: 'violet',
    concept: ['Explore the molecular world', 'आणविक संसार की खोज'],
    experiences: [
      ['Molecular structures', 'आणविक संरचनाएँ'],
      ['Atomic models', 'परमाणु मॉडल'],
      ['Virtual experiments', 'आभासी प्रयोग'],
    ],
  },
  biology: {
    image: 'biology',
    theme: 'green',
    concept: ['Discover the science of life', 'जीवन विज्ञान की खोज'],
    experiences: [
      ['Cell structures', 'कोशिका संरचनाएँ'],
      ['Human anatomy', 'मानव शरीर रचना'],
      ['Ecosystem exploration', 'पारिस्थितिकी तंत्र'],
    ],
  },
  geography: {
    image: 'geography',
    theme: 'teal',
    concept: ['Explore our changing planet', 'बदलती पृथ्वी की खोज'],
    experiences: [
      ['Interactive maps', 'इंटरैक्टिव मानचित्र'],
      ['Landform models', 'स्थलरूप मॉडल'],
      ['Climate visualisation', 'जलवायु दृश्यांकन'],
    ],
  },
  history: {
    image: 'history',
    theme: 'amber',
    concept: ['Experience the stories of civilisation', 'सभ्यताओं की कहानियाँ'],
    experiences: [
      ['Interactive timelines', 'इंटरैक्टिव समयरेखा'],
      ['Historical environments', 'ऐतिहासिक परिवेश'],
      ['Cultural exploration', 'सांस्कृतिक खोज'],
    ],
  },
  'computer-science': {
    image: 'computer-science',
    theme: 'indigo',
    concept: ['Understand how technology works', 'तकनीक की कार्यप्रणाली समझें'],
    experiences: [
      ['Algorithm visualisation', 'एल्गोरिदम दृश्यांकन'],
      ['Data structures', 'डेटा संरचनाएँ'],
      ['Interactive coding', 'इंटरैक्टिव कोडिंग'],
    ],
  },
  engineering: {
    image: 'engineering',
    theme: 'teal',
    concept: ['Discover how things are built', 'निर्माण की प्रक्रिया समझें'],
    experiences: [
      ['Mechanical systems', 'यांत्रिक प्रणालियाँ'],
      ['Structural models', 'संरचनात्मक मॉडल'],
      ['Design experiments', 'डिज़ाइन प्रयोग'],
    ],
  },
  'business-economics': {
    image: 'business-economics',
    theme: 'green',
    concept: ['Understand decisions and markets', 'निर्णय और बाज़ार समझें'],
    experiences: [
      ['Market simulations', 'बाज़ार सिमुलेशन'],
      ['Financial concepts', 'वित्तीय अवधारणाएँ'],
      ['Business scenarios', 'व्यावसायिक परिदृश्य'],
    ],
  },
};
