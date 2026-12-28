import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from './App'
import { initializeDB } from './services/store'
import './styles/index.css'

const qc = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } } })

const root = createRoot(document.getElementById('root')!)

async function start() {
  root.render(<main className="container-x py-16"><p role="status">Opening the demo workspace…</p></main>)
  try { await initializeDB() }
  catch (error) {
    root.render(<main className="container-x space-y-4 py-16">
      <h1 className="text-2xl font-semibold">PostgreSQL demo workspace unavailable</h1>
      <p role="alert">{(error as Error).message} Start PostgreSQL and the local Spring Boot backend, then try again.</p>
      <button type="button" className="rounded-full bg-maroon px-5 py-2 text-white" onClick={() => void start()}>Try again</button>
    </main>)
    return
  }
  root.render(
    <StrictMode>
      <QueryClientProvider client={qc}>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </QueryClientProvider>
    </StrictMode>,
  )
}

void start()
