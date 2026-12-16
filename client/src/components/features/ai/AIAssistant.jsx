import { useState } from 'react'
import { Title, State, useMonth } from '../../ui/Workspace'
import { useData } from '../../../hooks/useData'
import api, { explain } from '../../../services/api'
import toast from 'react-hot-toast'
export default function Assistant() {
  const [month, picker] = useMonth(),
    [id, choose] = useState(''),
    [text, set] = useState(''),
    [busy, wait] = useState(false)
  const history = useData('/ai/conversations'),
    chat = useData(id ? '/ai/conversations/' + encodeURIComponent(id) : null)
  async function send(e) {
    e.preventDefault()
    wait(true)
    try {
      const r = await api.post(
        '/ai/chat',
        { message: text, month, conversationId: id || undefined },
        { timeout: 38000 },
      )
      choose(r.data.conversationId)
      set('')
      history.retry()
      chat.retry()
    } catch (e) {
      toast.error(explain(e))
    } finally {
      wait(false)
    }
  }
  return (
    <>
      <Title
        sub="Monthly facts from your ledger. Optional AI suggestions are estimates."
        actions={picker}
      >
        AI assistant
      </Title>
      <section className="card stack">
        <State source={history} />
        <div className="flexline">
          <select
            className="grow"
            aria-label="Conversation"
            disabled={busy}
            value={id}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">New conversation</option>
            {history.data?.conversations.map((c) => (
              <option key={c.conversationId} value={c.conversationId}>
                {c.title}
              </option>
            ))}
          </select>
          {id && (
            <button
              className="btn"
              disabled={busy}
              onClick={async () => {
                if (confirm('Remove this conversation from your history?'))
                  try {
                    await api.delete('/ai/conversations/' + encodeURIComponent(id))
                    choose('')
                    history.retry()
                  } catch (e) {
                    toast.error(explain(e))
                  }
              }}
            >
              Remove
            </button>
          )}
        </div>
        {id && <State source={chat} />}
        {id &&
          chat.data?.conversation.messages.map((x) => (
            <div className="bubble" key={x._id}>
              <b>
                {x.role === 'user'
                  ? 'You'
                  : x.apiUsed === 'groq'
                    ? 'Ledger + Groq'
                    : 'Local calculation'}
              </b>
              <p>{x.content}</p>
            </div>
          ))}
        <p>
          When configured, Groq receives your question, income and expense totals and leading category.
          Leave out personal details.
        </p>
        <form className="stack" onSubmit={send}>
          <label>
            Ask about {month}
            <input
              required
              maxLength={1000}
              placeholder="Where did I spend the most?"
              value={text}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          <button disabled={busy} className="btn primary">
            {busy ? 'Preparing summary…' : 'Send'}
          </button>
        </form>
      </section>
    </>
  )
}
