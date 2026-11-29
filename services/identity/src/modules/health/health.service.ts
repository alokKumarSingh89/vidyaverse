import { Injectable } from '@nestjs/common';

export interface LivenessResponse {
  status: 'ok';
  service: string;
  timestamp: string;
  uptimeSeconds: number;
}

@Injectable()
export class HealthService {
  getLiveness(): LivenessResponse {
    return {
      status: 'ok',
      service: 'identity',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
    };
  }
}
