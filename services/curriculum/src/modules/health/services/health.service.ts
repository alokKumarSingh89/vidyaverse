import { Injectable } from '@nestjs/common';

export interface LivenessResponse {
  readonly status: 'ok';
  readonly service: 'curriculum';
  readonly timestamp: string;
}

@Injectable()
export class HealthService {
  liveness(): LivenessResponse {
    return {
      status: 'ok',
      service: 'curriculum',
      timestamp: new Date().toISOString(),
    };
  }
}
