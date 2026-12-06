export type ComponentStatus = 'operational' | 'unavailable' | 'unknown';

export type SystemStatus = 'operational' | 'degraded' | 'unavailable';

export interface ComponentHealth {
  status: ComponentStatus;
  latencyMs: number | null;
}

export interface IdentitySystemHealth {
  status: SystemStatus;
  service: 'identity';
  checkedAt: string;
  components: {
    application: ComponentHealth;
    database: ComponentHealth;
    redis: ComponentHealth;
  };
}
