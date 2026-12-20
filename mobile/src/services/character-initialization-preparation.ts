import { randomUUID } from 'expo-crypto';

import type { CharacterInitializationPreparedValues } from './character-initialization.types';

export function prepareCharacterInitializationValues(): CharacterInitializationPreparedValues {
  const createdAt = new Date().toISOString();

  return {
    ids: {
      characterId: randomUUID(),
      contactId: randomUUID(),
      characterProfileId: randomUUID(),
      characterProfileHistoryId: randomUUID(),
      conversationId: randomUUID(),
      rootBranchId: randomUUID(),
      worldbookId: randomUUID(),
      characterDiaryId: randomUUID(),
      modelConfigId: randomUUID(),
    },
    timestamps: {
      createdAt,
      updatedAt: createdAt,
    },
  };
}
