import React, { useState, useEffect } from 'react'
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import { Toaster, toast } from 'sonner'
import { io } from 'socket.io-client'

import Dashboard from './pages/Dashboard'
import FraudRingDetail from './pages/FraudRingDetail'
import Settings from './pages/Settings'
import Header from './components/Header'
import './App.css'

function App() {
  const [socket, setSocket] = useState(null)
  const [alerts, setAlerts] = useState([])

  useEffect(() => {
    const newSocket = io('http://localhost:3000', {
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: 5
    })

    newSocket.on('connect', () => {
      console.log('✅ Connected to FinEdge Backend')
      toast.success('Connected to FinEdge')
    })

    newSocket.on('disconnect', () => {
      console.log('❌ Disconnected from backend')
      toast.error('Connection lost')
    })

    newSocket.on('fraud_alert', (data) => {
      setAlerts(prev => [data, ...prev].slice(0, 10))
      toast.error(`🚨 Fraud Ring Detected: ${data.cluster_id}`)
    })

    newSocket.on('agent_progress', (data) => {
      console.log(`🤖 ${data.agent}: ${data.status}`)
      toast.info(`${data.agent} completed`)
    })

    setSocket(newSocket)

    return () => newSocket.disconnect()
  }, [])

  return (
    <Router>
      <div className="app">
        <Header alertCount={alerts.length} />
        <main className="main-content">
          <Routes>
            <Route path="/" element={<Dashboard socket={socket} />} />
            <Route path="/fraud-rings/:ringId" element={<FraudRingDetail socket={socket} />} />
            <Route path="/settings" element={<Settings />} />
          </Routes>
        </main>
        <Toaster position="top-right" />
      </div>
    </Router>
  )
}

export default App
