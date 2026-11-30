import {AccountStore} from '../account-store.mjs';

// Give an isolated authority an existing account without opening public registration.
export async function seedAccount(database,origin,credentials) {
  const store = new AccountStore(database);
  try {
    const {token,recoveryCode} = await store.register(credentials,origin);
    store.logout(token,origin);
    return {recoveryCode};
  } finally { store.close(); }
}
