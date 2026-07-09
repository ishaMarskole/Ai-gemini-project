import { useEffect, useRef, useState } from 'react'
import './App.css'
import { API_KEY, CHAT_STARTER, URL } from './constants'

const getFallbackReply = (text) => {
  const normalizedText = text.toLowerCase()

  if (normalizedText.includes('hello') || normalizedText.includes('hi')) {
    return 'Hello! I am currently running in demo mode. Add a valid Gemini API key to enable live responses.'
  }

  if (normalizedText.includes('weather')) {
    return 'I can help with weather questions once the live AI service is connected.'
  }

  return 'I am currently running in demo mode. Add your Gemini API key in the .env file to enable real responses.'
}

const App = () => {
  const [messages, setMessages] = useState([
    {
      id: 1,
      text: CHAT_STARTER,
      sender: 'assistant',
    },
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const chatBoxRef = useRef(null)

  useEffect(() => {
    if (chatBoxRef.current) {
      chatBoxRef.current.scrollTop = chatBoxRef.current.scrollHeight
    }
  }, [messages, loading])

  const handleSubmit = async (event) => {
    event.preventDefault()

    const trimmedInput = input.trim()
    if (!trimmedInput || loading) {
      return
    }

    const userMessage = {
      id: Date.now(),
      text: trimmedInput,
      sender: 'user',
    }

    const nextMessages = [...messages, userMessage]
    setMessages(nextMessages)
    setInput('')
    setLoading(true)

    try {
      if (!API_KEY) {
        throw new Error('Missing API key')
      }

      const conversation = nextMessages
        .slice(-10)
        .map((message) => ({
          role: message.sender === 'user' ? 'user' : 'model',
          parts: [{ text: message.text }],
        }))

      const response = await fetch(`${URL}${API_KEY}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: conversation,
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 500,
          },
        }),
      })

      if (!response.ok) {
        let apiError = 'The AI service returned an unexpected error.'
        try {
          const errorBody = await response.json()
          apiError = errorBody?.error?.message || apiError
        } catch {
          apiError = 'The AI service returned an unexpected error.'
        }

        throw new Error(apiError)
      }

      const data = await response.json()
      const assistantReply =
        data?.candidates?.[0]?.content?.parts?.[0]?.text ||
        'I could not generate a reply at the moment.'

      setMessages([
        ...nextMessages,
        {
          id: Date.now() + 1,
          text: assistantReply,
          sender: 'assistant',
        },
      ])
    } catch (error) {
      let fallbackMessage = 'The live AI service is unavailable right now.'

      if (error.message === 'Missing API key') {
        fallbackMessage =
          'No Gemini API key is configured yet. Add VITE_GEMINI_API_KEY to your .env file to enable live responses.'
      } else if (error.message.includes('quota')) {
        fallbackMessage =
          'The free-tier API quota has been used up for now. Please wait a bit or use a paid Gemini plan to continue chatting.'
      } else if (error.message.includes('429')) {
        fallbackMessage =
          'The AI service is temporarily rate-limited. Please wait a moment and try again.'
      } else {
        fallbackMessage = `The live AI service is unavailable right now. ${error.message}`
      }

      setMessages([
        ...nextMessages,
        {
          id: Date.now() + 2,
          text: fallbackMessage || getFallbackReply(trimmedInput),
          sender: 'assistant',
        },
      ])
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="container">
      <h1>AI Assistant</h1>
      <p>Ask anything and receive a response instantly.</p>

      <div className="chat-box" ref={chatBoxRef}>
        {messages.map((message) => (
          <div key={message.id} className={`message ${message.sender}`}>
            {message.text}
          </div>
        ))}
        {loading && <div className="message assistant">Thinking...</div>}
      </div>

      <form className="input-row" onSubmit={handleSubmit}>
        <input
          type="text"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Type your message..."
          disabled={loading}
        />
        <button type="submit" disabled={loading}>
          {loading ? 'Sending...' : 'Send'}
        </button>
      </form>
    </div>
  )
}

export default App
