import type { LocalText } from '@/lib/public/catalog';

export type ExplorationId = 'space' | 'chemistry' | 'engineering';

export interface ExplorationExperience {
  id: ExplorationId;
  category: LocalText;
  title: LocalText;
  description: LocalText;
  insight: LocalText;
  properties: readonly {
    label: LocalText;
    value: string;
  }[];
}

export const explorationExperiences: readonly ExplorationExperience[] = [
  {
    id: 'space',
    category: ['Astronomy', 'खगोल विज्ञान'],
    title: ['Solar system', 'सौर मंडल'],
    description: [
      'Explore the arrangement of planets around the Sun.',
      'सूर्य के चारों ओर ग्रहों की व्यवस्था देखें।',
    ],
    insight: [
      'Planets orbit the Sun at different distances and speeds.',
      'ग्रह अलग-अलग दूरी और गति से सूर्य की परिक्रमा करते हैं।',
    ],
    properties: [
      { label: ['Planets', 'ग्रह'], value: '8' },
      { label: ['Central star', 'केंद्रीय तारा'], value: '1' },
    ],
  },
  {
    id: 'chemistry',
    category: ['Chemistry', 'रसायन विज्ञान'],
    title: ['Water molecule', 'जल का अणु'],
    description: [
      'Rotate a molecular model and explore its atomic structure.',
      'आणविक मॉडल को घुमाएँ और उसकी परमाणु संरचना देखें।',
    ],
    insight: [
      'A water molecule contains two hydrogen atoms and one oxygen atom.',
      'जल के अणु में दो हाइड्रोजन और एक ऑक्सीजन परमाणु होता है।',
    ],
    properties: [
      { label: ['Formula', 'सूत्र'], value: 'H₂O' },
      { label: ['Bond angle', 'बंध कोण'], value: '104.5°' },
    ],
  },
  {
    id: 'engineering',
    category: ['Engineering', 'अभियांत्रिकी'],
    title: ['Mechanical gears', 'यांत्रिक गियर'],
    description: [
      'Explore how connected gears transfer rotational motion.',
      'देखें कि जुड़े हुए गियर घूर्णन गति कैसे स्थानांतरित करते हैं।',
    ],
    insight: [
      'Meshing external gears rotate in opposite directions.',
      'आपस में जुड़े बाहरी गियर विपरीत दिशाओं में घूमते हैं।',
    ],
    properties: [
      { label: ['Driver teeth', 'चालक के दाँत'], value: '20' },
      { label: ['Driven teeth', 'चालित के दाँत'], value: '12' },
    ],
  },
];
