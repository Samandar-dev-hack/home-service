import { MutationCache, QueryCache, QueryClient, type DefaultOptions } from '@tanstack/react-query';
import { ApiError } from './client';

export const ME_KEY = ['me'];

const SESSION_CODES = ['UNAUTHENTICATED', 'PASSWORD_CHANGE_REQUIRED', 'ACCOUNT_SUSPENDED'];

export function createQueryClient(defaultOptions?: DefaultOptions): QueryClient {
  const onError = (error: unknown) => {
    if (error instanceof ApiError && SESSION_CODES.includes(error.code)) {
      void client.invalidateQueries({ queryKey: ME_KEY });
    }
  };
  const client: QueryClient = new QueryClient({
    defaultOptions,
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
  });
  return client;
}
