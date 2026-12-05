import type { StudentIdentity } from "./me";

export function createStudentIdentityStore(fetchIdentity: () => Promise<StudentIdentity | null>) {
  let value: StudentIdentity | null = null;
  let revision = 0;
  let signedOut = false;
  let pending: Promise<StudentIdentity | null> | null = null;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach(listener => listener());
  const remember = (next: StudentIdentity) => {
    if (signedOut) return;
    const previous = value?.id === next.id ? value : null;
    const merged = {
      ...next,
      ...(next.titleName === undefined && previous ? { titleName: previous.titleName } : {}),
      ...(next.canAccessAlgorithmFinal === undefined && previous?.canAccessAlgorithmFinal !== undefined
        ? { canAccessAlgorithmFinal: previous.canAccessAlgorithmFinal } : {}),
    };
    if (previous && previous.displayName === merged.displayName && previous.avatarUrl === merged.avatarUrl &&
      previous.titleName === merged.titleName && previous.canAccessAlgorithmFinal === merged.canAccessAlgorithmFinal) return;
    revision++;
    value = merged;
    notify();
  };
  const seed = (next: StudentIdentity) => {
    if (!value || value.id !== next.id) remember(next);
    else if ((value.titleName === undefined && next.titleName !== undefined) ||
      (value.canAccessAlgorithmFinal === undefined && next.canAccessAlgorithmFinal !== undefined)) {
      remember({
        ...value,
        titleName: value.titleName === undefined ? next.titleName : value.titleName,
        canAccessAlgorithmFinal: value.canAccessAlgorithmFinal ?? next.canAccessAlgorithmFinal,
      });
    }
  };
  const clear = () => {
    signedOut = true;
    revision++;
    value = null;
    notify();
  };
  const load = (force = false): Promise<StudentIdentity | null> => {
    if (signedOut) return Promise.resolve(null);
    if (pending) return pending;
    if (!force && value && value.titleName !== undefined && value.canAccessAlgorithmFinal !== undefined) return Promise.resolve(value);
    const startedRevision = revision;
    let request: Promise<StudentIdentity | null>;
    try { request = fetchIdentity(); } catch { return Promise.resolve(value); }
    let superseded = false;
    pending = Promise.resolve(request).then(next => {
      superseded = revision !== startedRevision;
      if (!superseded) {
        if (next) remember(next);
        else clear();
      }
      return value;
    }).catch(error => {
      if (revision === startedRevision && error?.status === 401) clear();
      return value;
    }).finally(() => {
      pending = null;
      if (superseded && value && !signedOut && (value.titleName === undefined || value.canAccessAlgorithmFinal === undefined)) void load();
    });
    return pending;
  };
  return {
    getSnapshot: () => value,
    isSignedOut: () => signedOut,
    getServerSnapshot: () => null,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    remember, seed, load, clear,
  };
}
export type StudentIdentityStore = ReturnType<typeof createStudentIdentityStore>;
