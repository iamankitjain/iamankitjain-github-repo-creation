import { api } from './client'

export type Account = {
  alias: string
  github_username: string
  created_at: string
}

export const accountsApi = {
  list: () => api.get<Account[]>('/accounts'),
  add: (alias: string, token: string) =>
    api.post<Account>('/accounts', { alias, token }),
  remove: (alias: string) => api.delete<void>(`/accounts/${encodeURIComponent(alias)}`),
}
