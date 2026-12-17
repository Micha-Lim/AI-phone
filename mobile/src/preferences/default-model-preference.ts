import AsyncStorage from '@react-native-async-storage/async-storage';

export const DEFAULT_MODEL_PREFERENCE_STORAGE_KEY = '@ai-phone/default-model-preference/v1';

export interface DefaultModelPreference {
  provider_code: string;
  model_id: string;
}

export class DefaultModelPreferenceStorageError extends Error {
  readonly cause: unknown;

  constructor(
    readonly operation: 'read' | 'write' | 'clear',
    cause: unknown,
  ) {
    super(`Default model preference storage ${operation} failed.`);
    this.name = new.target.name;
    this.cause = cause;
  }
}

export class DefaultModelPreferenceFormatError extends Error {
  readonly cause: unknown;

  constructor(message: string, cause?: unknown) {
    super(message);
    this.name = new.target.name;
    this.cause = cause;
  }
}

export class DefaultModelPreferenceValidationError extends Error {
  constructor() {
    super('provider_code and model_id must be strings.');
    this.name = new.target.name;
  }
}

export async function getDefaultModelPreference(): Promise<DefaultModelPreference | null> {
  let storedValue: string | null;
  try {
    storedValue = await AsyncStorage.getItem(DEFAULT_MODEL_PREFERENCE_STORAGE_KEY);
  } catch (error) {
    throw new DefaultModelPreferenceStorageError('read', error);
  }

  if (storedValue === null) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(storedValue);
  } catch (error) {
    throw new DefaultModelPreferenceFormatError(
      'Stored default model preference is not valid JSON.',
      error,
    );
  }

  if (
    !isRecord(parsed) ||
    typeof parsed.provider_code !== 'string' ||
    typeof parsed.model_id !== 'string'
  ) {
    throw new DefaultModelPreferenceFormatError(
      'Stored default model preference must contain string provider_code and model_id fields.',
    );
  }

  return {
    provider_code: parsed.provider_code,
    model_id: parsed.model_id,
  };
}

export async function saveDefaultModelPreference(
  preference: DefaultModelPreference,
): Promise<void> {
  if (
    preference === null ||
    typeof preference !== 'object' ||
    typeof preference.provider_code !== 'string' ||
    typeof preference.model_id !== 'string'
  ) {
    throw new DefaultModelPreferenceValidationError();
  }

  const value = JSON.stringify({
    provider_code: preference.provider_code,
    model_id: preference.model_id,
  });

  try {
    await AsyncStorage.setItem(DEFAULT_MODEL_PREFERENCE_STORAGE_KEY, value);
  } catch (error) {
    throw new DefaultModelPreferenceStorageError('write', error);
  }
}

export async function clearDefaultModelPreference(): Promise<void> {
  try {
    await AsyncStorage.removeItem(DEFAULT_MODEL_PREFERENCE_STORAGE_KEY);
  } catch (error) {
    throw new DefaultModelPreferenceStorageError('clear', error);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
