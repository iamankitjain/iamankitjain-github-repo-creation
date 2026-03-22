import { api } from './client'

export type CreateRepoResult = {
  html_url: string
  clone_url: string
  ssh_url: string
}

export type RepoInfo = {
  account_alias: string
  name: string
  full_name: string
  description: string | null
  private: boolean
  html_url: string
  stars: number
  language: string | null
  updated_at: string
  default_branch: string
}

export const reposApi = {
  create: (payload: {
    account_alias: string
    repo_name: string
    private: boolean
    description?: string
  }) => api.post<CreateRepoResult>('/repos', payload),
  list: () => api.get<RepoInfo[]>('/repos'),
}
