import { IsIn } from 'class-validator';

import { CurriculumVersionParamDto } from '../../curriculum-version/dto/curriculum-version-param.dto.js';

import {
  PUBLICATION_ACTION,
  type PublicationAction,
} from '../constants/publication-action.constants.js';

export class PublicationActionParamDto extends CurriculumVersionParamDto {
  @IsIn(Object.values(PUBLICATION_ACTION))
  action!: PublicationAction;
}
