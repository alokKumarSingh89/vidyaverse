export interface DemoTopic {
  readonly title: string;
  readonly concepts: readonly string[];
}

export const DEMO_CURRICULUM_TOPICS: Readonly<Record<string, readonly DemoTopic[]>> = {
  EARLY_NUMERACY: [
    {
      title: 'Counting and Numbers',
      concepts: ['Counting objects', 'Recognizing numbers', 'Comparing quantities'],
    },
    {
      title: 'Early Arithmetic',
      concepts: ['Adding objects', 'Removing objects', 'Number patterns'],
    },
  ],

  SHAPES_AND_COLORS: [
    {
      title: 'Discovering Shapes',
      concepts: ['Circles', 'Triangles', 'Squares and rectangles'],
    },
    {
      title: 'Discovering Colors',
      concepts: ['Primary colors', 'Mixing colors', 'Sorting by color'],
    },
  ],

  MATHEMATICS: [
    {
      title: 'Geometry',
      concepts: ['Understanding angles', 'Properties of triangles', 'Area and perimeter'],
    },
    {
      title: 'Numbers and Arithmetic',
      concepts: ['Place value', 'Understanding fractions', 'Decimal numbers'],
    },
  ],

  SCIENCE: [
    {
      title: 'Matter and Materials',
      concepts: ['States of matter', 'Changes of state', 'Properties of materials'],
    },
    {
      title: 'Motion and Energy',
      concepts: ['Speed and velocity', 'Force and motion', 'Forms of energy'],
    },
  ],

  ENGINEERING_MATHEMATICS: [
    {
      title: 'Linear Algebra',
      concepts: ['Vectors', 'Matrix operations', 'Eigenvalues and eigenvectors'],
    },
    {
      title: 'Calculus',
      concepts: ['Limits', 'Differentiation', 'Integration'],
    },
  ],

  ENGINEERING_MECHANICS: [
    {
      title: 'Statics',
      concepts: ['Force systems', 'Moments', 'Equilibrium'],
    },
    {
      title: 'Dynamics',
      concepts: ['Linear motion', 'Rotational motion', 'Work and energy'],
    },
  ],

  ADVANCED_PHYSICS: [
    {
      title: 'Quantum Mechanics',
      concepts: ['Wave functions', 'Quantum operators', 'Schrodinger equation'],
    },
    {
      title: 'Electromagnetism',
      concepts: ['Electric fields', 'Magnetic fields', 'Maxwell equations'],
    },
  ],

  RESEARCH_METHODOLOGY: [
    {
      title: 'Research Foundations',
      concepts: ['Research questions', 'Literature reviews', 'Research hypotheses'],
    },
    {
      title: 'Research Design',
      concepts: ['Sampling methods', 'Data collection', 'Research ethics'],
    },
  ],
};

export const DEMO_CURRICULUM_VARIANTS = [
  {
    code: 'FOUNDATION',
    title: 'Foundation',
    description: 'Foundational concepts and guided learning.',
  },
  {
    code: 'VISUAL',
    title: 'Visual Learning',
    description: 'Visual explanations and conceptual exploration.',
  },
  {
    code: 'PRACTICE',
    title: 'Practice and Application',
    description: 'Applied learning and structured practice.',
  },
] as const;
