import type {
  Locale,
} from '@/lib/i18n/public-messages';

export type FaqCategory =
  | 'all'
  | 'learning'
  | 'technology'
  | 'parents'
  | 'getting-started';

type LocalizedText = Record<Locale, string>;

export interface FaqItem {
  id: string;
  category: Exclude<FaqCategory, 'all'>;
  question: LocalizedText;
  answer: LocalizedText;
}

export const faqCategories: readonly {
  id: FaqCategory;
  label: LocalizedText;
}[] = [
  {
    id: 'all',
    label: {
      en: 'All questions',
      hi: 'सभी प्रश्न',
    },
  },
  {
    id: 'learning',
    label: {
      en: 'Learning',
      hi: 'शिक्षा',
    },
  },
  {
    id: 'technology',
    label: {
      en: 'Technology',
      hi: 'तकनीक',
    },
  },
  {
    id: 'parents',
    label: {
      en: 'For parents',
      hi: 'अभिभावकों के लिए',
    },
  },
  {
    id: 'getting-started',
    label: {
      en: 'Getting started',
      hi: 'शुरुआत करें',
    },
  },
];

export const faqItems: readonly FaqItem[] = [
  {
    id: 'about-vidyaverse',
    category: 'learning',
    question: {
      en: 'What is VidyaVerse?',
      hi: 'VidyaVerse क्या है?',
    },
    answer: {
      en: 'VidyaVerse is an interactive education platform being developed to help learners understand concepts through visual lessons, interactive objects, experiments and simulations rather than relying only on textbooks.',
      hi: 'VidyaVerse एक इंटरैक्टिव शिक्षा मंच है, जिसे दृश्य पाठ, इंटरैक्टिव वस्तुओं, प्रयोगों और सिमुलेशन के माध्यम से विषयों को समझने में सहायता करने के लिए विकसित किया जा रहा है।',
    },
  },
  {
    id: 'pilot-scope',
    category: 'learning',
    question: {
      en: 'Who is the planned pilot for?',
      hi: 'प्रारंभिक कार्यक्रम किसके लिए है?',
    },
    answer: {
      en: 'The planned initial scope focuses on CBSE/NCERT Classes 6–8, covering Mathematics, English and Hindi. Additional subjects, education boards and learning stages are part of the longer-term roadmap.',
      hi: 'प्रारंभिक योजना CBSE/NCERT की कक्षा 6 से 8 तक गणित, अंग्रेज़ी और हिंदी पर केंद्रित है। अन्य विषय, शिक्षा बोर्ड और शैक्षिक स्तर भविष्य की योजना में शामिल हैं।',
    },
  },
  {
    id: 'education-levels',
    category: 'learning',
    question: {
      en: 'Will VidyaVerse support university education?',
      hi: 'क्या VidyaVerse विश्वविद्यालय स्तर की शिक्षा प्रदान करेगा?',
    },
    answer: {
      en: 'The long-term product vision covers education from LKG through Master’s degree, including school education, undergraduate learning and postgraduate subjects. These capabilities will be introduced progressively.',
      hi: 'दीर्घकालिक योजना एलकेजी से स्नातकोत्तर तक की शिक्षा को शामिल करती है। विद्यालय, स्नातक और स्नातकोत्तर स्तर की सुविधाएँ चरणबद्ध तरीके से विकसित की जाएँगी।',
    },
  },
  {
    id: 'interactive-models',
    category: 'technology',
    question: {
      en: 'Can I interact with 2D and 3D learning models?',
      hi: 'क्या मैं 2D और 3D मॉडल के साथ प्रयोग कर सकता हूँ?',
    },
    answer: {
      en: 'The public website includes interactive educational demonstrations. Supported 3D experiences allow you to rotate, zoom and explore models using a compatible browser. These are illustrative experiences, not complete curriculum lessons.',
      hi: 'सार्वजनिक वेबसाइट पर इंटरैक्टिव शैक्षिक डेमो उपलब्ध हैं। समर्थित ब्राउज़र में आप 3D मॉडल को घुमा सकते हैं, ज़ूम कर सकते हैं और समझ सकते हैं। ये नमूना अनुभव हैं, संपूर्ण पाठ्यक्रम नहीं।',
    },
  },
  {
    id: 'ai-availability',
    category: 'technology',
    question: {
      en: 'Is AI live?',
      hi: 'क्या एआई लाइव है?',
    },
    answer: {
      en: 'No. The public AI learning demonstration uses prepared educational responses. Live AI explanations, personalized assistance and additional language capabilities are planned for later development.',
      hi: 'नहीं। सार्वजनिक एआई डेमो में पूर्वनिर्धारित शैक्षिक उत्तर उपयोग किए जाते हैं। लाइव एआई व्याख्या, व्यक्तिगत सहायता और अतिरिक्त भाषाएँ भविष्य की योजना में शामिल हैं।',
    },
  },
  {
    id: 'device-requirements',
    category: 'technology',
    question: {
      en: 'Do I need special hardware or a VR headset?',
      hi: 'क्या विशेष हार्डवेयर या VR हेडसेट आवश्यक है?',
    },
    answer: {
      en: 'The initial experience is browser-first. A compatible desktop, laptop, tablet or mobile browser can access supported demonstrations. Some 3D experiences depend on device graphics capabilities. Dedicated VR and XR experiences are planned for future phases.',
      hi: 'प्रारंभिक अनुभव ब्राउज़र आधारित है। समर्थित कंप्यूटर, लैपटॉप, टैबलेट या मोबाइल ब्राउज़र से डेमो देखे जा सकते हैं। कुछ 3D अनुभव डिवाइस की ग्राफिक्स क्षमता पर निर्भर हैं। VR और XR भविष्य की योजना में शामिल हैं।',
    },
  },
  {
    id: 'parent-progress',
    category: 'parents',
    question: {
      en: 'Can parents monitor their child’s progress?',
      hi: 'क्या अभिभावक बच्चे की प्रगति देख सकते हैं?',
    },
    answer: {
      en: 'The parent dashboard demonstrates planned learning progress, subject performance, assessment reports and learning recommendations using fictional data. Access to real student records will require appropriate authentication and authorization.',
      hi: 'अभिभावक डैशबोर्ड काल्पनिक डेटा के माध्यम से अध्ययन प्रगति, विषयवार प्रदर्शन, मूल्यांकन और सुझावों का नमूना दिखाता है। वास्तविक विद्यार्थी रिकॉर्ड के लिए उचित प्रमाणीकरण और अनुमति आवश्यक होगी।',
    },
  },
  {
    id: 'parent-language',
    category: 'parents',
    question: {
      en: 'Can parents understand lessons in their own language?',
      hi: 'क्या अभिभावक अपनी भाषा में पाठ समझ सकते हैं?',
    },
    answer: {
      en: 'English and Hindi are the initial interface languages. The parent demonstration includes prepared bilingual explanations. Live translation and additional language support are planned future capabilities.',
      hi: 'अंग्रेज़ी और हिंदी प्रारंभिक इंटरफ़ेस भाषाएँ हैं। अभिभावक डेमो में पूर्वनिर्धारित द्विभाषी व्याख्याएँ शामिल हैं। लाइव अनुवाद और अतिरिक्त भाषाएँ भविष्य की सुविधाएँ हैं।',
    },
  },
  {
    id: 'competitions',
    category: 'getting-started',
    question: {
      en: 'Are competitions currently available?',
      hi: 'क्या प्रतियोगिताएँ अभी उपलब्ध हैं?',
    },
    answer: {
      en: 'The public website includes illustrative assessment and competition experiences. Live competitions, scheduled examinations and reward programs are planned future capabilities. No actual prizes are awarded through these demonstrations.',
      hi: 'सार्वजनिक वेबसाइट पर मूल्यांकन और प्रतियोगिताओं के नमूना अनुभव हैं। लाइव प्रतियोगिताएँ, निर्धारित परीक्षाएँ और पुरस्कार कार्यक्रम भविष्य की योजना में हैं। इन डेमो में वास्तविक पुरस्कार नहीं दिए जाते हैं।',
    },
  },
  {
    id: 'pricing',
    category: 'getting-started',
    question: {
      en: 'How much does VidyaVerse cost?',
      hi: 'VidyaVerse की कीमत कितनी है?',
    },
    answer: {
      en: 'The public demonstrations can be explored without purchasing a subscription. Pricing and subscription plans for the complete learning platform have not yet been announced.',
      hi: 'सार्वजनिक डेमो बिना सदस्यता खरीदे देखे जा सकते हैं। संपूर्ण शिक्षा मंच की कीमत और सदस्यता योजनाएँ अभी घोषित नहीं की गई हैं।',
    },
  },
  {
    id: 'registration',
    category: 'getting-started',
    question: {
      en: 'How can I get started?',
      hi: 'मैं शुरुआत कैसे कर सकता हूँ?',
    },
    answer: {
      en: 'Explore the interactive demonstrations on this website or visit the registration page. The availability of authenticated learning features will depend on the product’s development and release stage.',
      hi: 'इस वेबसाइट पर इंटरैक्टिव डेमो देखें या पंजीकरण पृष्ठ पर जाएँ। लॉग इन के बाद उपलब्ध सुविधाएँ उत्पाद के विकास और रिलीज़ चरण पर निर्भर करेंगी।',
    },
  },
];
