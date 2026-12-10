import type {
  LearningPreviewProvider,
} from './contracts';

import { learningConcepts } from './fixtures';

export const mockLearningPreviewProvider:
  LearningPreviewProvider = {
    kind: 'scripted',

    listConcepts() {
      return learningConcepts;
    },

    getConcept(id) {
      const concept = learningConcepts.find(
        (item) => item.id === id,
      );

      if (!concept) {
        throw new Error(
          'Unknown learning concept: ' + id,
        );
      }

      return concept;
    },
  };
