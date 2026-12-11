export type ManagedDatabaseConnection = {
  open: () => Promise<void>;
  close: () => Promise<void>;
  execute: (statements: string, transaction?: boolean) => Promise<unknown>;
  query: (statement: string, values?: unknown[]) => Promise<unknown>;
  run: (statement: string, values?: unknown[], transaction?: boolean) => Promise<unknown>;
  executeTransaction: (
    tasks: Array<{ statement: string; values?: unknown[] }>,
    isSql92?: boolean,
  ) => Promise<unknown>;
};

export type ManagedDatabaseFactory = {
  create: () => Promise<ManagedDatabaseConnection>;
  release: (connection: ManagedDatabaseConnection) => Promise<void>;
};

/**
 * Serializes work through a native database connection that exists only for
 * the duration of an operation. The connection is released even when opening,
 * schema initialization, or caller work fails.
 */
export class OnDemandDatabase {
  private operationTail: Promise<void> = Promise.resolve();
  private readonly factory: ManagedDatabaseFactory;
  private readonly initialize: (connection: ManagedDatabaseConnection) => Promise<void>;

  constructor(
    factory: ManagedDatabaseFactory,
    initialize: (connection: ManagedDatabaseConnection) => Promise<void>,
  ) {
    this.factory = factory;
    this.initialize = initialize;
  }

  run<T>(operation: (connection: ManagedDatabaseConnection) => Promise<T>): Promise<T> {
    const pending = this.operationTail.then(async () => {
      const connection = await this.factory.create();
      let operationError: unknown;
      try {
        await connection.open();
        await this.initialize(connection);
        return await operation(connection);
      } catch (error) {
        operationError = error;
        throw error;
      } finally {
        try {
          await this.factory.release(connection);
        } catch (releaseError) {
          if (operationError === undefined) throw releaseError;
        }
      }
    });
    this.operationTail = pending.then(() => undefined, () => undefined);
    return pending;
  }
}
