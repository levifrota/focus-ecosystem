import {
  applyFocusProgress,
  commitTransition,
  watchActiveSession,
  type TransitionStep,
} from '@focus/firebase';
import type { ActiveSession, FocusRecord } from '@focus/core';
import { db } from './firebase';
import { timeZone } from './device';

export type { TransitionStep };

export const applyProgress = (uid: string, record: FocusRecord) =>
  applyFocusProgress(db, uid, record, timeZone());

export const watchSession = (
  uid: string,
  deviceId: string,
  onChange: (session: ActiveSession) => void,
  onError?: (error: Error) => void,
) => watchActiveSession(db, uid, deviceId, onChange, onError);

export const commit = (uid: string, deviceId: string, now: number, step: TransitionStep) =>
  commitTransition(db, uid, deviceId, { now, timeZone: timeZone() }, step);
