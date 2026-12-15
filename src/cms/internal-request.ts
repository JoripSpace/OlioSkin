import type { UserActor } from '../types.ts';

// Only requests constructed by the frontend inside this Worker can share this state.
export const internalCmsRequests = new WeakMap<Request, {
  enabledModuleIds: ReadonlySet<string>;
  userSession: Promise<UserActor | null> | undefined;
}>();
