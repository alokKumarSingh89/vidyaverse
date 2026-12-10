import type {
  LearningConcept,
  LocalText,
} from './contracts';

function text(en: string, hi: string): LocalText {
  return { en, hi };
}

export const learningConcepts: readonly LearningConcept[] = [
  {
    id: 'fractions',
    subject: text('Mathematics', 'गणित'),
    title: text('Understanding fractions', 'भिन्न को समझें'),
    question: text(
      'How do fractions work?',
      'भिन्न कैसे काम करते हैं?',
    ),
    explanation: text(
      'A fraction represents part of a whole. Divide a circle into four equal pieces. Selecting three pieces gives us three-fourths, written as 3/4.',
      'भिन्न किसी पूर्ण वस्तु के एक भाग को दर्शाता है। एक वृत्त को चार बराबर भागों में बाँटें। तीन भाग चुनने पर हमें 3/4 मिलता है।',
    ),
    takeaway: text(
      'The denominator counts equal parts. The numerator counts selected parts.',
      'हर कुल बराबर भागों की संख्या और अंश चुने हुए भागों की संख्या बताता है।',
    ),
    steps: [
      text('Start with one whole circle.', 'एक पूरे वृत्त से शुरू करें।'),
      text('Divide it into four equal parts.', 'इसे चार बराबर भागों में बाँटें।'),
      text('Select three parts to represent 3/4.', '3/4 दर्शाने के लिए तीन भाग चुनें।'),
    ],
    practice: {
      question: text(
        'Which fraction represents three out of four equal parts?',
        'चार बराबर भागों में से तीन भाग कौन-सा भिन्न दर्शाता है?',
      ),
      options: [
        text('1/4', '1/4'),
        text('3/4', '3/4'),
        text('1/2', '1/2'),
      ],
      correctIndex: 1,
      feedback: text(
        'Three selected parts out of four equal parts make 3/4.',
        'चार बराबर भागों में से तीन चुने हुए भाग 3/4 बनाते हैं।',
      ),
    },
  },
  {
    id: 'water',
    subject: text('Chemistry', 'रसायन विज्ञान'),
    title: text('The water molecule', 'जल का अणु'),
    question: text(
      'What is a water molecule?',
      'जल का अणु क्या है?',
    ),
    explanation: text(
      'Water is made of molecules. Each water molecule contains one oxygen atom bonded to two hydrogen atoms. Its chemical formula is H₂O.',
      'जल अणुओं से बना है। प्रत्येक जल अणु में एक ऑक्सीजन और दो हाइड्रोजन परमाणु होते हैं। इसका रासायनिक सूत्र H₂O है।',
    ),
    takeaway: text(
      'The H–O–H bond angle is approximately 104.5 degrees.',
      'H–O–H का बंध कोण लगभग 104.5 डिग्री है।',
    ),
    steps: [
      text('Find the central oxygen atom.', 'केंद्रीय ऑक्सीजन परमाणु पहचानें।'),
      text('Locate the two hydrogen atoms.', 'दो हाइड्रोजन परमाणु पहचानें।'),
      text('Observe the bent molecular shape.', 'अणु की मुड़ी हुई आकृति देखें।'),
    ],
    practice: {
      question: text(
        'How many hydrogen atoms are in one water molecule?',
        'एक जल अणु में कितने हाइड्रोजन परमाणु होते हैं?',
      ),
      options: [
        text('One', 'एक'),
        text('Two', 'दो'),
        text('Three', 'तीन'),
      ],
      correctIndex: 1,
      feedback: text(
        'H₂O contains two hydrogen atoms and one oxygen atom.',
        'H₂O में दो हाइड्रोजन और एक ऑक्सीजन परमाणु होता है।',
      ),
    },
  },
  {
    id: 'earth',
    subject: text('Astronomy', 'खगोल विज्ञान'),
    title: text('Day and night', 'दिन और रात'),
    question: text(
      'Why do we have day and night?',
      'दिन और रात क्यों होते हैं?',
    ),
    explanation: text(
      'Earth rotates around its axis. The side facing the Sun receives sunlight, while the opposite side experiences night. A solar day lasts approximately 24 hours.',
      'पृथ्वी अपने अक्ष पर घूमती है। सूर्य की ओर वाले भाग में दिन और विपरीत भाग में रात होती है। एक सौर दिन लगभग 24 घंटे का होता है।',
    ),
    takeaway: text(
      'Earth’s rotation causes the daily cycle of daylight and darkness.',
      'पृथ्वी का घूर्णन दिन और रात के चक्र का कारण है।',
    ),
    steps: [
      text('Identify the Sun as the light source.', 'सूर्य को प्रकाश स्रोत के रूप में पहचानें।'),
      text('Observe the illuminated side of Earth.', 'पृथ्वी के प्रकाशित भाग को देखें।'),
      text('Rotate Earth and follow a marked location.', 'पृथ्वी को घुमाकर चिह्नित स्थान को देखें।'),
    ],
    practice: {
      question: text(
        'What causes the regular cycle of day and night?',
        'दिन और रात का नियमित चक्र किस कारण होता है?',
      ),
      options: [
        text('Earth’s rotation', 'पृथ्वी का घूर्णन'),
        text('Cloud movement', 'बादलों की गति'),
        text('The Moon’s shadow', 'चंद्रमा की छाया'),
      ],
      correctIndex: 0,
      feedback: text(
        'Earth rotates, bringing different locations into and out of sunlight.',
        'पृथ्वी के घूर्णन से अलग-अलग स्थान सूर्य के प्रकाश में आते और बाहर जाते हैं।',
      ),
    },
  },
  {
    id: 'nouns',
    subject: text('English', 'अंग्रेज़ी'),
    title: text('Discover nouns', 'संज्ञा को पहचानें'),
    question: text(
      'What is a noun?',
      'संज्ञा क्या है?',
    ),
    explanation: text(
      'A noun names a person, place, thing or idea. In the sentence “The student reads a book”, student and book are nouns.',
      'संज्ञा किसी व्यक्ति, स्थान, वस्तु या विचार का नाम है। “The student reads a book” में student और book संज्ञाएँ हैं।',
    ),
    takeaway: text(
      'A noun identifies what or whom a sentence is about.',
      'संज्ञा किसी व्यक्ति, वस्तु, स्थान या विचार की पहचान कराती है।',
    ),
    steps: [
      text('Read the example sentence.', 'उदाहरण वाक्य पढ़ें।'),
      text('Identify the person and the object.', 'व्यक्ति और वस्तु पहचानें।'),
      text('Select the words that are nouns.', 'संज्ञा वाले शब्द चुनें।'),
    ],
    practice: {
      question: text(
        'Which of these words is a noun?',
        'इनमें से कौन-सा शब्द संज्ञा है?',
      ),
      options: [
        text('Quickly', 'Quickly'),
        text('Beautiful', 'Beautiful'),
        text('Book', 'Book'),
      ],
      correctIndex: 2,
      feedback: text(
        'Book names an object, so it is a noun.',
        'Book एक वस्तु का नाम है, इसलिए यह संज्ञा है।',
      ),
    },
  },
];
