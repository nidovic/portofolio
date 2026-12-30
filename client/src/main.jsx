import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './styles.css'
import './i18n.js'
import App from './App.jsx'
import { AuthProvider } from './contexts/AuthContext.jsx'
import { PortfolioDataProvider } from './contexts/PortfolioDataContext.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <PortfolioDataProvider>
          <App />
        </PortfolioDataProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
