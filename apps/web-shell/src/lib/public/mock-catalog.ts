import type { PublicCatalog, PublicCatalogProvider } from './catalog';

const catalog: PublicCatalog = {
  levels: [
    {
      id: 'early',
      title: ['Early learning', 'प्रारंभिक शिक्षा'],
      description: ['LKG–UKG', 'एलकेजी–यूकेजी'],
      pilot: false,
    },
    {
      id: 'primary',
      title: ['Primary school', 'प्राथमिक विद्यालय'],
      description: ['Classes 1–5', 'कक्षा 1–5'],
      pilot: false,
    },
    {
      id: 'middle',
      title: ['Middle school', 'मध्य विद्यालय'],
      description: ['Classes 6–8', 'कक्षा 6–8'],
      pilot: true,
    },
    {
      id: 'secondary',
      title: ['Secondary school', 'माध्यमिक विद्यालय'],
      description: ['Classes 9–10', 'कक्षा 9–10'],
      pilot: false,
    },
    {
      id: 'senior-secondary',
      title: ['Senior secondary', 'उच्च माध्यमिक विद्यालय'],
      description: ['Classes 11–12', 'कक्षा 11–12'],
      pilot: false,
    },
    {
      id: 'degree',
      title: ['Undergraduate', 'स्नातक'],
      description: ['Degree studies', 'स्नातक अध्ययन'],
      pilot: false,
    },
    {
      id: 'masters',
      title: ['Master’s', 'स्नातकोत्तर'],
      description: ['Advanced studies', 'उच्च अध्ययन'],
      pilot: false,
    },
  ],
  subjects: [
    {
      id: 'math',
      title: ['Mathematics', 'गणित'],
      description: ['Explore shapes and mathematical reasoning.', 'आकृतियाँ और गणितीय तर्क समझें।'],
      pilot: true,
    },
    {
      id: 'english',
      title: ['English', 'अंग्रेज़ी'],
      description: ['Explore language and stories.', 'भाषा और कहानियाँ समझें।'],
      pilot: true,
    },
    {
      id: 'hindi',
      title: ['Hindi', 'हिंदी'],
      description: ['Explore literature and grammar.', 'साहित्य और व्याकरण समझें।'],
      pilot: true,
    },
    {
      id: 'science',
      title: ['Science', 'विज्ञान'],
      description: ['Explore the natural world.', 'प्रकृति को समझें।'],
      pilot: false,
    },
  ],
};

export const mockCatalogProvider: PublicCatalogProvider = {
  getCatalog: () => catalog,
};
