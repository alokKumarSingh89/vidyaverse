export interface LeaseHeartbeatOptions {
  intervalMs: number;

  renew: () => Promise<boolean>;
}

export class LeaseHeartbeat {
  private timer?: ReturnType<typeof setTimeout>;

  private activeRenewal?: Promise<void>;

  private started = false;

  private stopped = false;

  private ownershipLost = false;

  constructor(private readonly options: LeaseHeartbeatOptions) {
    if (!Number.isSafeInteger(options.intervalMs) || options.intervalMs <= 0) {
      throw new RangeError('Heartbeat interval must be a positive integer');
    }
  }

  start(): void {
    if (this.started || this.stopped) {
      return;
    }

    this.started = true;

    this.schedule();
  }

  hasLostOwnership(): boolean {
    return this.ownershipLost;
  }

  async stop(): Promise<void> {
    this.stopped = true;

    if (this.timer) {
      clearTimeout(this.timer);

      this.timer = undefined;
    }

    await this.activeRenewal;
  }

  private schedule(): void {
    if (this.stopped || this.ownershipLost) {
      return;
    }

    this.timer = setTimeout(() => {
      this.timer = undefined;

      this.activeRenewal = this.renewOnce().finally(() => {
        this.activeRenewal = undefined;

        this.schedule();
      });
    }, this.options.intervalMs);
  }

  private async renewOnce(): Promise<void> {
    try {
      const renewed = await this.options.renew();

      if (!renewed) {
        this.ownershipLost = true;
      }
    } catch {
      // Ownership cannot be confirmed when
      // the database renewal operation fails.
      this.ownershipLost = true;
    }
  }
}
