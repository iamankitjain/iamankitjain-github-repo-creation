import { useState, useEffect } from 'react'
import { accountsApi, Account } from '../api/accounts'
import { reposApi, RepoInfo, CreateRepoResult } from '../api/repos'
import Input from '../components/ui/Input'
import Select from '../components/ui/Select'
import Button from '../components/ui/Button'

export default function ViewReposPage() {
  const [repos, setRepos] = useState<RepoInfo[]>([])
  const [reposLoading, setReposLoading] = useState(true)
  const [reposError, setReposError] = useState('')
  const [filter, setFilter] = useState<'all' | 'public' | 'private'>('all')

  const [accounts, setAccounts] = useState<Account[]>([])
  const [showModal, setShowModal] = useState(false)
  const [selectedAlias, setSelectedAlias] = useState('')
  const [repoName, setRepoName] = useState('')
  const [description, setDescription] = useState('')
  const [isPrivate, setIsPrivate] = useState(true)
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState('')
  const [createResult, setCreateResult] = useState<CreateRepoResult | null>(null)

  const fetchRepos = () => {
    setReposLoading(true)
    setReposError('')
    reposApi
      .list()
      .then(setRepos)
      .catch((err) => setReposError(err instanceof Error ? err.message : 'Failed to load repos'))
      .finally(() => setReposLoading(false))
  }

  useEffect(() => {
    fetchRepos()
    accountsApi.list().then((list) => {
      setAccounts(list)
      if (list.length > 0) setSelectedAlias(list[0].alias)
    })
  }, [])

  const openModal = () => {
    setRepoName('')
    setDescription('')
    setIsPrivate(true)
    setCreateError('')
    setCreateResult(null)
    if (accounts.length > 0) setSelectedAlias(accounts[0].alias)
    setShowModal(true)
  }

  const closeModal = () => {
    setShowModal(false)
    setCreateError('')
  }

  const handleCreate = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!repoName.trim()) return
    setCreating(true)
    setCreateError('')
    try {
      const data = await reposApi.create({
        account_alias: selectedAlias,
        repo_name: repoName.trim(),
        private: isPrivate,
        description: description.trim() || undefined,
      })
      setCreateResult(data)
      setRepos((prev) => [{
        account_alias: selectedAlias,
        name: repoName.trim(),
        full_name: `${selectedAlias}/${repoName.trim()}`,
        description: description.trim() || null,
        private: isPrivate,
        html_url: data.html_url,
        stars: 0,
        language: null,
        updated_at: new Date().toISOString(),
        default_branch: 'main',
      }, ...prev])
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setCreating(false)
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Repositories</h1>
          {!reposLoading && !reposError && (
            <p className="text-sm text-gray-500 mt-0.5">{repos.length} repo{repos.length !== 1 ? 's' : ''}</p>
          )}
        </div>
        {accounts.length > 0 && (
          <button
            onClick={openModal}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium rounded-lg transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            New Repository
          </button>
        )}
      </div>

      {/* Filter buttons */}
      {!reposLoading && !reposError && repos.length > 0 && (
        <div className="flex items-center gap-2 mb-4">
          {(['all', 'public', 'private'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors capitalize ${
                filter === f
                  ? 'bg-indigo-600 text-white'
                  : 'bg-gray-800 text-gray-400 hover:text-white'
              }`}
            >
              {f === 'all'
                ? `All (${repos.length})`
                : f === 'public'
                ? `Public (${repos.filter((r) => !r.private).length})`
                : `Private (${repos.filter((r) => r.private).length})`}
            </button>
          ))}
        </div>
      )}

      {reposLoading ? (
        <p className="text-gray-500 text-sm">Loading repositories...</p>
      ) : reposError ? (
        <div className="flex items-center gap-3">
          <p className="text-red-400 text-sm">{reposError}</p>
          <button onClick={fetchRepos} className="text-indigo-400 text-sm hover:underline">
            Retry
          </button>
        </div>
      ) : repos.length === 0 ? (
        <div className="text-center py-20 border border-dashed border-gray-800 rounded-xl">
          <p className="text-gray-500 text-sm mb-3">No repositories yet.</p>
          {accounts.length > 0 && (
            <button onClick={openModal} className="text-indigo-400 text-sm hover:underline">
              Create your first repository
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {repos.filter((r) => filter === 'all' || (filter === 'private') === r.private).map((repo) => (
            <div
              key={repo.full_name}
              className="bg-gray-900 border border-gray-800 rounded-lg p-4 hover:border-gray-700 transition-colors"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <a
                      href={repo.html_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-white hover:text-indigo-400 transition-colors"
                    >
                      {repo.name}
                    </a>
                    <span
                      className={`text-xs px-1.5 py-0.5 rounded border ${
                        repo.private
                          ? 'border-yellow-800 text-yellow-500'
                          : 'border-green-800 text-green-500'
                      }`}
                    >
                      {repo.private ? 'Private' : 'Public'}
                    </span>
                  </div>
                  {repo.description && (
                    <p className="text-sm text-gray-400 mb-2">{repo.description}</p>
                  )}
                  <div className="flex items-center gap-4 text-xs text-gray-500">
                    {repo.language && <span>{repo.language}</span>}
                    {repo.stars > 0 && <span>★ {repo.stars}</span>}
                    <span>Updated {new Date(repo.updated_at).toLocaleDateString()}</span>
                    <span className="text-gray-600">branch: {repo.default_branch}</span>
                  </div>
                </div>
                <span className="text-xs px-2 py-1 bg-gray-800 rounded text-gray-400 shrink-0">
                  {repo.account_alias}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* New Repository modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
          onClick={(e) => { if (e.target === e.currentTarget) closeModal() }}
        >
          <div className="w-full max-w-md bg-gray-900 border border-gray-700 rounded-xl shadow-2xl p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-semibold text-white">New Repository</h3>
              <button
                onClick={closeModal}
                className="text-gray-500 hover:text-gray-300 transition-colors"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {createResult ? (
              <div className="flex flex-col gap-4">
                <div className="bg-green-900/20 border border-green-700/30 rounded-lg p-4">
                  <p className="text-green-400 font-medium text-sm mb-1">Repository created!</p>
                  <a
                    href={createResult.html_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-indigo-400 hover:underline text-sm break-all"
                  >
                    {createResult.html_url}
                  </a>
                </div>
                <div className="flex items-center justify-end gap-3">
                  <button
                    onClick={() => setCreateResult(null)}
                    className="text-sm text-indigo-400 hover:underline"
                  >
                    Create another
                  </button>
                  <Button onClick={closeModal}>Done</Button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleCreate} className="flex flex-col gap-4">
                <Select
                  label="GitHub Account"
                  value={selectedAlias}
                  onChange={(e) => setSelectedAlias(e.target.value)}
                  options={accounts.map((a) => ({
                    value: a.alias,
                    label: `${a.alias} (@${a.github_username})`,
                  }))}
                />
                <Input
                  label="Repository Name"
                  placeholder="my-new-repo"
                  value={repoName}
                  onChange={(e) => setRepoName(e.target.value)}
                  required
                />
                <Input
                  label="Description (optional)"
                  placeholder="What's this repo for?"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPrivate}
                    onChange={(e) => setIsPrivate(e.target.checked)}
                    className="w-4 h-4 accent-indigo-500"
                  />
                  <span className="text-sm text-gray-300">Private repository</span>
                </label>
                {createError && <p className="text-sm text-red-400">{createError}</p>}
                <div className="flex items-center justify-end gap-3 mt-1">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="text-sm text-gray-400 hover:text-gray-200 transition-colors"
                  >
                    Cancel
                  </button>
                  <Button type="submit" loading={creating}>
                    Create Repository
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
