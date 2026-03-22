import { useState, useEffect } from 'react'
import { accountsApi, Account } from '../api/accounts'
import Input from '../components/ui/Input'
import Button from '../components/ui/Button'

export default function SettingsPage() {
  const [accounts, setAccounts] = useState<Account[]>([])
  const [accountsLoading, setAccountsLoading] = useState(true)
  const [accountsError, setAccountsError] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [alias, setAlias] = useState('')
  const [token, setToken] = useState('')
  const [adding, setAdding] = useState(false)
  const [addError, setAddError] = useState('')

  const fetchAccounts = () => {
    setAccountsLoading(true)
    setAccountsError('')
    accountsApi
      .list()
      .then(setAccounts)
      .catch((err) =>
        setAccountsError(err instanceof Error ? err.message : 'Failed to load accounts')
      )
      .finally(() => setAccountsLoading(false))
  }

  useEffect(() => { fetchAccounts() }, [])

  const openModal = () => {
    setAlias('')
    setToken('')
    setAddError('')
    setShowModal(true)
  }

  const closeModal = () => {
    setShowModal(false)
    setAddError('')
  }

  const handleAdd = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!alias.trim() || !token.trim()) return
    setAdding(true)
    setAddError('')
    try {
      const newAccount = await accountsApi.add(alias.trim(), token.trim())
      setAccounts((prev) => [...prev, newAccount])
      closeModal()
    } catch (err) {
      setAddError(err instanceof Error ? err.message : 'Failed to add account')
    } finally {
      setAdding(false)
    }
  }

  const handleRemove = async (aliasToRemove: string) => {
    try {
      await accountsApi.remove(aliasToRemove)
      setAccounts((prev) => prev.filter((a) => a.alias !== aliasToRemove))
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to remove account')
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Settings</h1>
      </div>

      {/* GitHub Accounts section */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-200">GitHub Accounts</h2>
          <button
            onClick={openModal}
            className="flex items-center gap-1.5 text-sm text-indigo-400 hover:text-indigo-300 transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            Add Account
          </button>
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
          <div className="text-center py-16 border border-dashed border-gray-800 rounded-lg">
            <p className="text-gray-500 text-sm mb-3">No accounts added yet.</p>
            <button onClick={openModal} className="text-indigo-400 text-sm hover:underline">
              Add your first account
            </button>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {accounts.map((account) => (
              <li
                key={account.alias}
                className="flex items-center justify-between bg-gray-900 border border-gray-800 rounded-lg px-4 py-3"
              >
                <div>
                  <p className="font-medium text-white">{account.alias}</p>
                  <p className="text-sm text-gray-400">@{account.github_username}</p>
                </div>
                <Button variant="danger" onClick={() => handleRemove(account.alias)}>
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Add Account modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
          onClick={(e) => { if (e.target === e.currentTarget) closeModal() }}
        >
          <div className="w-full max-w-md bg-gray-900 border border-gray-700 rounded-xl shadow-2xl p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-semibold text-white">Add GitHub Account</h3>
              <button
                onClick={closeModal}
                className="text-gray-500 hover:text-gray-300 transition-colors"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleAdd} className="flex flex-col gap-4">
              <Input
                label="Alias"
                placeholder="e.g. Personal, Work"
                value={alias}
                onChange={(e) => setAlias(e.target.value)}
                required
              />
              <Input
                label="Personal Access Token"
                type="password"
                placeholder="ghp_..."
                value={token}
                onChange={(e) => setToken(e.target.value)}
                required
              />
              <p className="text-xs text-gray-500">
                Token needs the <code className="text-gray-400">repo</code> scope.
                It is never returned after saving.
              </p>
              {addError && <p className="text-sm text-red-400">{addError}</p>}
              <div className="flex items-center justify-end gap-3 mt-1">
                <button
                  type="button"
                  onClick={closeModal}
                  className="text-sm text-gray-400 hover:text-gray-200 transition-colors"
                >
                  Cancel
                </button>
                <Button type="submit" loading={adding}>
                  Add Account
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
