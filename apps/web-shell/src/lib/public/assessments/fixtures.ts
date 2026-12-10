import type {
  AssessmentDefinition,
  LocalText,
} from './contracts';

function text(en: string, hi: string): LocalText {
  return { en, hi };
}

export const sampleAssessment: AssessmentDefinition = {
  id: 'foundation-preview-v1',

  title: text(
    'Foundation challenge',
    'बुनियादी ज्ञान चुनौती',
  ),

  durationSeconds: 300,

  questions: [
    {
      id: 'triangle-area',
      subject: 'mathematics',

      prompt: text(
        'Find the area of a triangle with a base of 8 cm and a height of 6 cm.',
        '8 सेमी आधार और 6 सेमी ऊँचाई वाले त्रिभुज का क्षेत्रफल ज्ञात करें।',
      ),

      options: [
        text('48 cm²', '48 सेमी²'),
        text('24 cm²', '24 सेमी²'),
        text('14 cm²', '14 सेमी²'),
        text('28 cm²', '28 सेमी²'),
      ],

      correctIndex: 1,

      explanation: text(
        'Area = 1/2 × base × height = 1/2 × 8 × 6 = 24 cm².',
        'क्षेत्रफल = 1/2 × आधार × ऊँचाई = 1/2 × 8 × 6 = 24 सेमी²।',
      ),

      visual: 'triangle',
    },
    {
      id: 'equivalent-fraction',
      subject: 'mathematics',

      prompt: text(
        'Which fraction is equivalent to 1/2?',
        'कौन-सा भिन्न 1/2 के बराबर है?',
      ),

      options: [
        text('2/3', '2/3'),
        text('1/4', '1/4'),
        text('2/4', '2/4'),
        text('3/4', '3/4'),
      ],

      correctIndex: 2,

      explanation: text(
        'Multiplying both numerator and denominator of 1/2 by 2 gives 2/4.',
        '1/2 के अंश और हर दोनों को 2 से गुणा करने पर 2/4 मिलता है।',
      ),

      visual: 'fraction',
    },
    {
      id: 'english-noun',
      subject: 'english',

      prompt: text(
        'Which word is a noun?',
        'इनमें से कौन-सा अंग्रेज़ी शब्द संज्ञा है?',
      ),

      options: [
        text('Quickly', 'Quickly'),
        text('Beautiful', 'Beautiful'),
        text('Very', 'Very'),
        text('Book', 'Book'),
      ],

      correctIndex: 3,

      explanation: text(
        'Book names an object, so it is a noun.',
        'Book एक वस्तु का नाम है, इसलिए यह संज्ञा है।',
      ),
    },
    {
      id: 'percentage',
      subject: 'mathematics',

      prompt: text(
        'What is 15% of 200?',
        '200 का 15 प्रतिशत कितना है?',
      ),

      options: [
        text('15', '15'),
        text('30', '30'),
        text('45', '45'),
        text('60', '60'),
      ],

      correctIndex: 1,

      explanation: text(
        '15/100 × 200 = 30.',
        '15/100 × 200 = 30।',
      ),
    },
    {
      id: 'hindi-noun',
      subject: 'hindi',

      prompt: text(
        'Identify the noun in the Hindi sentence: राम पढ़ता है।',
        'राम पढ़ता है। इस वाक्य में संज्ञा पहचानें।',
      ),

      options: [
        text('राम', 'राम'),
        text('पढ़ता', 'पढ़ता'),
        text('है', 'है'),
        text('None of these', 'इनमें से कोई नहीं'),
      ],

      correctIndex: 0,

      explanation: text(
        'राम is the name of a person and is therefore a proper noun.',
        'राम एक व्यक्ति का नाम है, इसलिए यह व्यक्तिवाचक संज्ञा है।',
      ),
    },
  ],
};
