import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AppBuilderTarget,
  AppBuilderTemplate,
  AppProject,
  AssistantItem,
  ChatMessage,
  ChatMode,
  ChatThread,
  CompanionTone,
  FIELD_LIMITS,
  MemoryCategory,
  MemoryImportance,
  MemoryItem,
  MessageChannel,
  SubscriptionStatus,
  SubscriptionTier,
  SupportedLanguage,
  ThemeMode,
  ThreadMessage,
  UserPrivateInfo,
  UserProfile,
  VoiceGender,
  VoiceStyle,
} from '../types';

function clampString(value: string, max: number, fallback = ''): string {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, max);
}

function clampNumber(value: number, min = 0, max = 100): number {
  if (Number.isNaN(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts) {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return ((ts as { seconds: number }).seconds ?? 0) * 1000;
  }
  return 0;
}

export async function ensureUserDocuments(user: User, preferredName?: string): Promise<void> {
  const userPath = `users/${user.uid}`;
  const privatePath = `users/${user.uid}/private/contact`;

  try {
    const userRef = doc(db, 'users', user.uid);
    const snap = await getDoc(userRef);

    if (!snap.exists()) {
      const displayName = clampString(
        preferredName || user.displayName || user.email?.split('@')[0] || 'Friend',
        FIELD_LIMITS.displayNameMax,
        'Friend'
      );

      await setDoc(userRef, {
        uid: user.uid,
        displayName,
        companionName: 'Aria',
        preferredLanguage: 'English' as SupportedLanguage,
        theme: 'dark' as ThemeMode,
        tone: 'loving' as CompanionTone,
        voiceStyle: 'warm' as VoiceStyle,
        voiceGender: 'female' as VoiceGender,
        memoryConsent: true,
        warmth: 92,
        humor: 68,
        romance: 82,
        intelligence: 90,
        subscriptionTier: 'free' as SubscriptionTier,
        subscriptionStatus: 'active' as SubscriptionStatus,
        micEnabled: true,
        cameraEnabled: false,
        notificationsAuthorized: false,
        assistantActionsEnabled: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const data = snap.data() as Partial<UserProfile>;
      if (data.voiceGender === undefined || data.memoryConsent === undefined) {
        await updateDoc(userRef, {
          displayName: clampString(data.displayName || 'Friend', FIELD_LIMITS.displayNameMax, 'Friend'),
          preferredLanguage: data.preferredLanguage || 'English',
          theme: data.theme || 'dark',
          voiceGender: data.voiceGender || 'female',
          memoryConsent: data.memoryConsent !== undefined ? data.memoryConsent : true,
          updatedAt: serverTimestamp(),
        });
      }
    }

    const privateRef = doc(db, 'users', user.uid, 'private', 'contact');
    const privateSnap = await getDoc(privateRef);
    if (!privateSnap.exists()) {
      await setDoc(privateRef, {
        uid: user.uid,
        email: clampString(user.email ?? '', FIELD_LIMITS.emailMax, ''),
        phoneNumber: clampString(user.phoneNumber ?? '', FIELD_LIMITS.phoneMax, ''),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${userPath} | ${privatePath}`);
  }
}

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void,
  onError?: (err: Error) => void
): () => void {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snapshot) => {
      onData(snapshot.exists() ? (snapshot.data() as UserProfile) : null);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped as Error);
      }
    }
  );
}

export function subscribePrivateInfo(
  uid: string,
  onData: (info: UserPrivateInfo | null) => void
): () => void {
  const path = `users/${uid}/private/contact`;
  return onSnapshot(
    doc(db, 'users', uid, 'private', 'contact'),
    (snapshot) => {
      onData(snapshot.exists() ? (snapshot.data() as UserPrivateInfo) : null);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeMemories(
  uid: string,
  onData: (items: MemoryItem[]) => void
): () => void {
  const path = `users/${uid}/memories`;
  const q = query(collection(db, 'users', uid, 'memories'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<MemoryItem, 'id'>) }))
        .sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeThreads(
  uid: string,
  onData: (threads: ChatThread[]) => void
): () => void {
  const path = `users/${uid}/threads`;
  const q = query(collection(db, 'users', uid, 'threads'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<ChatThread, 'id'>) }))
        .sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeThreadMessages(
  uid: string,
  threadId: string,
  onData: (messages: ThreadMessage[]) => void
): () => void {
  const path = `users/${uid}/threads/${threadId}/messages`;
  const q = query(
    collection(db, 'users', uid, 'threads', threadId, 'messages'),
    where('userId', '==', uid)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<ThreadMessage, 'id'>) }))
        .sort((a, b) => toMillis(a.createdAt) - toMillis(b.createdAt));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createThread(
  uid: string,
  input: { title: string; mode: ChatMode; language: string }
): Promise<string> {
  const path = `users/${uid}/threads`;
  try {
    const ref = await addDoc(collection(db, 'users', uid, 'threads'), {
      userId: uid,
      title: clampString(input.title, FIELD_LIMITS.threadTitleMax, 'New Chat'),
      mode: input.mode,
      language: clampString(input.language, 40, 'English'),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateThreadTitle(
  uid: string,
  threadId: string,
  title: string,
  language: string
): Promise<void> {
  const path = `users/${uid}/threads/${threadId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'threads', threadId), {
      title: clampString(title, FIELD_LIMITS.threadTitleMax, 'Conversation'),
      language: clampString(language, 40, 'English'),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteThread(uid: string, threadId: string): Promise<void> {
  const path = `users/${uid}/threads/${threadId}`;
  try {
    const q = query(
      collection(db, 'users', uid, 'threads', threadId, 'messages'),
      where('userId', '==', uid)
    );
    const snap = await getDocs(q);
    for (let i = 0; i < snap.docs.length; i += 400) {
      const batch = writeBatch(db);
      snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
    await deleteDoc(doc(db, 'users', uid, 'threads', threadId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addThreadMessage(
  uid: string,
  threadId: string,
  input: {
    role: 'user' | 'assistant';
    text: string;
    language: string;
    emotion: string;
    channel: MessageChannel;
    sources?: string[];
  }
): Promise<string> {
  const path = `users/${uid}/threads/${threadId}/messages`;
  try {
    const cleanSources = (input.sources ?? []).slice(0, 8).map((s) => String(s).slice(0, 400));
    const ref = await addDoc(collection(db, 'users', uid, 'threads', threadId, 'messages'), {
      userId: uid,
      threadId,
      role: input.role,
      text: clampString(input.text, FIELD_LIMITS.threadMessageMax, '...'),
      language: clampString(input.language, 40, 'English'),
      emotion: clampString(input.emotion, 40, 'helpful'),
      channel: input.channel,
      sources: cleanSources,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateThreadMessageText(
  uid: string,
  threadId: string,
  messageId: string,
  text: string
): Promise<void> {
  const path = `users/${uid}/threads/${threadId}/messages/${messageId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'threads', threadId, 'messages', messageId), {
      text: clampString(text, FIELD_LIMITS.threadMessageMax, '...'),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteThreadMessage(
  uid: string,
  threadId: string,
  messageId: string
): Promise<void> {
  const path = `users/${uid}/threads/${threadId}/messages/${messageId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'threads', threadId, 'messages', messageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeMessages(
  uid: string,
  onData: (items: ChatMessage[]) => void
): () => void {
  const path = `users/${uid}/messages`;
  const q = query(collection(db, 'users', uid, 'messages'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<ChatMessage, 'id'>) }))
        .sort((a, b) => toMillis(a.createdAt) - toMillis(b.createdAt));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeAssistantItems(
  uid: string,
  onData: (items: AssistantItem[]) => void
): () => void {
  const path = `users/${uid}/assistantItems`;
  const q = query(collection(db, 'users', uid, 'assistantItems'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<AssistantItem, 'id'>) }))
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function updateProfilePreferences(
  uid: string,
  data: {
    displayName: string;
    preferredLanguage: SupportedLanguage;
    theme: ThemeMode;
    voiceGender?: VoiceGender;
    memoryConsent?: boolean;
  }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = {
      displayName: clampString(data.displayName, FIELD_LIMITS.displayNameMax, 'Friend'),
      preferredLanguage: data.preferredLanguage,
      theme: data.theme,
      updatedAt: serverTimestamp(),
    };
    if (data.voiceGender) payload.voiceGender = data.voiceGender;
    if (typeof data.memoryConsent === 'boolean') payload.memoryConsent = data.memoryConsent;
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updatePrivateContact(
  uid: string,
  data: { email: string; phoneNumber: string }
): Promise<void> {
  const path = `users/${uid}/private/contact`;
  try {
    await updateDoc(doc(db, 'users', uid, 'private', 'contact'), {
      email: clampString(data.email, FIELD_LIMITS.emailMax, ''),
      phoneNumber: clampString(data.phoneNumber, FIELD_LIMITS.phoneMax, ''),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updatePersonalitySettings(
  uid: string,
  data: {
    companionName: string;
    tone: CompanionTone;
    voiceStyle: VoiceStyle;
    voiceGender?: VoiceGender;
    warmth: number;
    humor: number;
    romance: number;
    intelligence: number;
  }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = {
      companionName: clampString(data.companionName, FIELD_LIMITS.companionNameMax, 'Aria'),
      tone: data.tone,
      voiceStyle: data.voiceStyle,
      warmth: clampNumber(data.warmth),
      humor: clampNumber(data.humor),
      romance: clampNumber(data.romance),
      intelligence: clampNumber(data.intelligence),
      updatedAt: serverTimestamp(),
    };
    if (data.voiceGender) payload.voiceGender = data.voiceGender;
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updatePrivacyPermissions(
  uid: string,
  data: {
    micEnabled: boolean;
    cameraEnabled: boolean;
    notificationsAuthorized: boolean;
    assistantActionsEnabled: boolean;
    memoryConsent?: boolean;
  }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = {
      micEnabled: Boolean(data.micEnabled),
      cameraEnabled: Boolean(data.cameraEnabled),
      notificationsAuthorized: Boolean(data.notificationsAuthorized),
      assistantActionsEnabled: Boolean(data.assistantActionsEnabled),
      updatedAt: serverTimestamp(),
    };
    if (typeof data.memoryConsent === 'boolean') {
      payload.memoryConsent = data.memoryConsent;
    }
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateSubscriptionPlan(
  uid: string,
  subscriptionTier: SubscriptionTier,
  subscriptionStatus: SubscriptionStatus = 'active'
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      subscriptionTier,
      subscriptionStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function addMemory(
  uid: string,
  input: {
    category: MemoryCategory;
    title: string;
    content: string;
    importance: MemoryImportance;
    source: 'manual' | 'ai_extracted';
  }
): Promise<void> {
  const path = `users/${uid}/memories`;
  try {
    await addDoc(collection(db, 'users', uid, 'memories'), {
      userId: uid,
      category: input.category,
      title: clampString(input.title, FIELD_LIMITS.memoryTitleMax, 'Personal note'),
      content: clampString(input.content, FIELD_LIMITS.memoryContentMax, 'Saved detail'),
      importance: input.importance,
      source: input.source,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMemory(
  uid: string,
  memoryId: string,
  input: {
    category: MemoryCategory;
    title: string;
    content: string;
    importance: MemoryImportance;
  }
): Promise<void> {
  const path = `users/${uid}/memories/${memoryId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'memories', memoryId), {
      category: input.category,
      title: clampString(input.title, FIELD_LIMITS.memoryTitleMax, 'Personal note'),
      content: clampString(input.content, FIELD_LIMITS.memoryContentMax, 'Saved detail'),
      importance: input.importance,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeMemory(uid: string, memoryId: string): Promise<void> {
  const path = `users/${uid}/memories/${memoryId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'memories', memoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addChatMessage(
  uid: string,
  input: {
    role: 'user' | 'assistant';
    text: string;
    language: string;
    emotion: string;
    channel: MessageChannel;
  }
): Promise<void> {
  const path = `users/${uid}/messages`;
  try {
    await addDoc(collection(db, 'users', uid, 'messages'), {
      userId: uid,
      role: input.role,
      text: clampString(input.text, FIELD_LIMITS.messageTextMax, '...'),
      language: clampString(input.language, 40, 'English'),
      emotion: clampString(input.emotion, 40, 'calm'),
      channel: input.channel,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function clearConversationHistory(uid: string): Promise<void> {
  const path = `users/${uid}/messages`;
  try {
    const q = query(collection(db, 'users', uid, 'messages'), where('userId', '==', uid));
    const snapshot = await getDocs(q);
    for (let i = 0; i < snapshot.docs.length; i += 400) {
      const batch = writeBatch(db);
      snapshot.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }

    const tq = query(collection(db, 'users', uid, 'threads'), where('userId', '==', uid));
    const threadSnap = await getDocs(tq);
    for (const threadDoc of threadSnap.docs) {
      await deleteThread(uid, threadDoc.id);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addAssistantItem(
  uid: string,
  input: {
    itemType: 'reminder' | 'note';
    title: string;
    details: string;
    dueAt?: string;
  }
): Promise<void> {
  const path = `users/${uid}/assistantItems`;
  try {
    await addDoc(collection(db, 'users', uid, 'assistantItems'), {
      userId: uid,
      itemType: input.itemType,
      title: clampString(input.title, FIELD_LIMITS.assistantTitleMax, 'Untitled'),
      details: clampString(input.details, FIELD_LIMITS.assistantDetailsMax, ''),
      dueAt: clampString(input.dueAt ?? '', FIELD_LIMITS.assistantDueMax, ''),
      completed: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleAssistantItemCompleted(
  uid: string,
  itemId: string,
  completed: boolean
): Promise<void> {
  const path = `users/${uid}/assistantItems/${itemId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'assistantItems', itemId), {
      completed: Boolean(completed),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeAssistantItem(uid: string, itemId: string): Promise<void> {
  const path = `users/${uid}/assistantItems/${itemId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'assistantItems', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeAppProjects(
  uid: string,
  onData: (projects: AppProject[]) => void
): () => void {
  const path = `users/${uid}/appProjects`;
  const q = query(collection(db, 'users', uid, 'appProjects'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<AppProject, 'id'>) }))
        .sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createAppProject(
  uid: string,
  input: {
    name: string;
    target: AppBuilderTarget;
    template: AppBuilderTemplate;
    language: SupportedLanguage;
    prompt: string;
    description: string;
    htmlCode: string;
    nativeCode: string;
    packageName: string;
  }
): Promise<string> {
  const path = `users/${uid}/appProjects`;
  try {
    const cleanPkg = clampString(
      input.packageName.toLowerCase().replace(/[^a-z0-9._]/g, ''),
      FIELD_LIMITS.appPackageMax,
      'com.apnaai.app'
    );
    const ref = await addDoc(collection(db, 'users', uid, 'appProjects'), {
      userId: uid,
      name: clampString(input.name, FIELD_LIMITS.appNameMax, 'Untitled App'),
      target: input.target,
      template: input.template,
      language: input.language,
      prompt: clampString(input.prompt, FIELD_LIMITS.appPromptMax, 'Custom app'),
      description: clampString(input.description, FIELD_LIMITS.appDescriptionMax, ''),
      htmlCode: clampString(input.htmlCode, FIELD_LIMITS.appCodeMax, '<!doctype html><html><body></body></html>'),
      nativeCode: (input.nativeCode ?? '').slice(0, FIELD_LIMITS.appCodeMax),
      packageName: cleanPkg.length >= 3 ? cleanPkg : 'com.apnaai.app',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAppProject(
  uid: string,
  projectId: string,
  input: {
    name: string;
    target: AppBuilderTarget;
    template: AppBuilderTemplate;
    language: SupportedLanguage;
    prompt: string;
    description: string;
    htmlCode: string;
    nativeCode: string;
    packageName: string;
  }
): Promise<void> {
  const path = `users/${uid}/appProjects/${projectId}`;
  try {
    const cleanPkg = clampString(
      input.packageName.toLowerCase().replace(/[^a-z0-9._]/g, ''),
      FIELD_LIMITS.appPackageMax,
      'com.apnaai.app'
    );
    await updateDoc(doc(db, 'users', uid, 'appProjects', projectId), {
      name: clampString(input.name, FIELD_LIMITS.appNameMax, 'Untitled App'),
      target: input.target,
      template: input.template,
      language: input.language,
      prompt: clampString(input.prompt, FIELD_LIMITS.appPromptMax, 'Custom app'),
      description: clampString(input.description, FIELD_LIMITS.appDescriptionMax, ''),
      htmlCode: clampString(input.htmlCode, FIELD_LIMITS.appCodeMax, '<!doctype html><html><body></body></html>'),
      nativeCode: (input.nativeCode ?? '').slice(0, FIELD_LIMITS.appCodeMax),
      packageName: cleanPkg.length >= 3 ? cleanPkg : 'com.apnaai.app',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAppProject(uid: string, projectId: string): Promise<void> {
  const path = `users/${uid}/appProjects/${projectId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'appProjects', projectId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteAllUserData(uid: string): Promise<void> {
  const basePath = `users/${uid}`;
  try {
    const tq = query(collection(db, 'users', uid, 'threads'), where('userId', '==', uid));
    const threadSnap = await getDocs(tq);
    for (const threadDoc of threadSnap.docs) {
      await deleteThread(uid, threadDoc.id);
    }

    const subcollections = ['memories', 'messages', 'assistantItems', 'appProjects'] as const;
    for (const sub of subcollections) {
      const q = query(collection(db, 'users', uid, sub), where('userId', '==', uid));
      const snap = await getDocs(q);
      for (let i = 0; i < snap.docs.length; i += 400) {
        const batch = writeBatch(db);
        snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    }
    const privateRef = doc(db, 'users', uid, 'private', 'contact');
    const privateSnap = await getDoc(privateRef);
    if (privateSnap.exists()) {
      await deleteDoc(privateRef);
    }
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, basePath);
  }
}
