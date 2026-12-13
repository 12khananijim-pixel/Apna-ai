/**
 * Dirty Dozen Adversarial Security Test Specification for firestore.rules.
 * Validates payload invariants against firebase-blueprint.json boundaries.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  actorUid: string | null;
  path: string;
  operation: 'get' | 'list' | 'create' | 'update';
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Profile Read',
    actorUid: null,
    path: '/users/userA',
    operation: 'get',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Cross-User PII Leak',
    actorUid: 'userB',
    path: '/users/userA/private/contact',
    operation: 'get',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Cross-User Memory List',
    actorUid: 'userB',
    path: '/users/userA/memories',
    operation: 'list',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Identity Spoofing on Create',
    actorUid: 'userB',
    path: '/users/userB/memories/mem1',
    operation: 'create',
    payload: {
      userId: 'userA',
      category: 'fact',
      title: 'Spoofed',
      content: 'Attempted impersonation',
      importance: 'high',
      source: 'manual',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow Field Injection',
    actorUid: 'userA',
    path: '/users/userA',
    operation: 'create',
    payload: {
      uid: 'userA',
      displayName: 'Alex',
      isAdmin: true,
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Ghost Field on Update',
    actorUid: 'userA',
    path: '/users/userA',
    operation: 'update',
    payload: {
      subscriptionBypass: true,
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Immortal Field Tampering',
    actorUid: 'userA',
    path: '/users/userA/memories/mem1',
    operation: 'update',
    payload: {
      createdAt: '2020-01-01T00:00:00Z',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Client Timestamp Forgery',
    actorUid: 'userA',
    path: '/users/userA/messages/msg1',
    operation: 'create',
    payload: {
      userId: 'userA',
      role: 'user',
      text: 'Forged time',
      language: 'English',
      emotion: 'neutral',
      channel: 'chat',
      createdAt: '2020-01-01T00:00:00Z',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'ID Poisoning',
    actorUid: 'userA',
    path: `/users/userA/memories/${'x'.repeat(300)}`,
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Payload Exhaustion',
    actorUid: 'userA',
    path: '/users/userA/messages/msg2',
    operation: 'create',
    payload: {
      userId: 'userA',
      role: 'user',
      text: 'a'.repeat(10000),
      language: 'English',
      emotion: 'neutral',
      channel: 'chat',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Out-of-Range Personality Slider',
    actorUid: 'userA',
    path: '/users/userA',
    operation: 'update',
    payload: {
      warmth: 999,
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Subcollection Orphan Without Parent Profile',
    actorUid: 'orphanUser',
    path: '/users/orphanUser/memories/mem1',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
  },
];
