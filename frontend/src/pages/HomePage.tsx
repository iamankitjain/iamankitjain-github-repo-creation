import { useState, useEffect } from 'react'
import { accountsApi, Account } from '../api/accounts'
import { reposApi, CreateRepoResult } from '../api/repos'
import Input from '../components/ui/Input'
import Select from '../components/ui/Select'
import Button from '../components/ui/Button'

export default function HomePage() {
  const [accounts, setAccounts] = useState<Account[]>([])
  const [accountsLoading, setAccountsLoading] = useState(true)
  const [accountsError, setAccountsError] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [selectedAlias, setSelectedAlias] = useState('')
  const [repoName, setRepoName] = useState('')
  const [description, setDescription] = useState('')
  const [isPrivate, setIsPrivate] = useState(true)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<CreateRepoResult | null>(null)
  const [error, setError] = useState('')

  const fetchAccounts = () => {
    setAccountsLoading(true)
    setAccountsError('')
    accountsApi
      .list()
      .then((list) => {
        setAccounts(list)
        if (list.length > 0) setSelectedAlias(list[0].alias)
      })
      .catch((err) =>
        setAccountsError(err instanceof Error ? err.message : 'Failed to load accounts')
      )
      .finally(() => setAccountsLoading(false))
  }

  useEffect(() => { fetchAccounts() }, [])

  const openModal = () => {
    setRepoName('')
    setDescription('')
    setIsPrivate(true)
    setError('')
    if (accounts.length > 0) setSelectedAlias(accounts[0].alias)
    setShowModal(true)
  }

  const closeModal = () => {
    setShowModal(false)
    setError('')
  }

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!repoName.trim()) return
    setLoading(true)
    setError('')
    try {
      const data = await reposApi.create({
        account_alias: selectedAlias,
        repo_name: repoName.trim(),
        private: isPrivate,
        description: description.trim() || undefined,
      })
      setResult(data)
      closeModal()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold">Create a Repository</h1>
          <p className="text-sm text-gray-500 mt-1">Set up a new GitHub repo with branch protection and CODEOWNERS.</p>
        </div>
        {!accountsLoading && !accountsError && accounts.length > 0 && (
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

      {accountsLoading ? (
        <p className="text-gray-500 text-sm">Loading accounts...</p>
      ) : accountsError ? (
        <div className="flex items-center gap-3">
          <p className="text-red-400 text-sm">{accountsError}</p>
          <button onClick={fetchAccounts} className="text-indigo-400 text-sm hover:underline">
            Retry
          </button>
        </div>
      ) : accounts.length === 0 ? (
        <div className="text-center py-20 border border-dashed border-gray-800 rounded-xl">
          <p className="text-gray-400 text-sm mb-2">No GitHub accounts configured.</p>
          <a href="/settings" className="text-indigo-400 text-sm hover:underline">
            Add an account in Settings
          </a>
        </div>
      ) : result ? (
        <div className="bg-green-900/20 border border-green-700/30 rounded-xl p-6">
          <p className="text-green-400 font-semibold mb-1">Repository created!</p>
          <a
            href={result.html_url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-indigo-400 hover:underline text-sm break-all"
          >
            {result.html_url}
          </a>
          <div className="mt-4">
            <button
              onClick={() => { setResult(null); openModal() }}
              className="text-sm text-gray-400 hover:text-white transition-colors"
            >
              Create another →
            </button>
          </div>
        </div>
      ) : (
        <div className="text-center py-20 border border-dashed border-gray-800 rounded-xl">
          <p className="text-gray-500 text-sm mb-3">Ready to create a repository.</p>
          <button onClick={openModal} className="text-indigo-400 text-sm hover:underline">
            Click New Repository to get started
          </button>
        </div>
      )}

      {/* Create Repo modal */}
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

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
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

              {error && <p className="text-sm text-red-400">{error}</p>}

              <div className="flex items-center justify-end gap-3 mt-1">
                <button
                  type="button"
                  onClick={closeModal}
                  className="text-sm text-gray-400 hover:text-gray-200 transition-colors"
                >
                  Cancel
                </button>
                <Button type="submit" loading={loading}>
                  Create Repository
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
