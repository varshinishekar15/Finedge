import React, { useState, useEffect } from 'react'
import { toast } from 'sonner'
import MetricsCard from '../components/MetricsCard'
import FraudRingsTable from '../components/FraudRingsTable'
import '../styles/dashboard.css'

function Dashboard({ socket }) {
  const [fraudRings, setFraudRings] = useState([])
  const [selectedRing, setSelectedRing] = useState(null)

  const [metrics, setMetrics] = useState({
    rings_detected: 0,
    total_exposure: 0,
    confidence_avg: 0,
    rings_blocked: 0,
    transactions: 0
  })

  const [loading, setLoading] = useState(false)

  useEffect(() => {
    fetchFraudRings()
    fetchMetrics()
  }, [])

  useEffect(() => {
    if (!socket) return

    socket.on('transaction_received', () => {
      fetchMetrics()
    })

    return () => {
      socket.off('transaction_received')
    }
  }, [socket])

  const fetchFraudRings = async () => {
    try {
      const response = await fetch(
        'http://localhost:3000/api/fraud-rings?limit=50'
      )
      const data = await response.json()

      setFraudRings(data.fraud_rings || [])

      if (data.fraud_rings?.length > 0) {
        setSelectedRing(data.fraud_rings[0])
      }
    } catch (error) {
      console.error(error)
    }
  }

  const fetchMetrics = async () => {
    try {
      const response = await fetch(
        'http://localhost:3000/api/dashboard/summary'
      )

      const data = await response.json()
      setMetrics(data)
    } catch (error) {
      console.error(error)
    }
  }

  const runDetection = async () => {
    setLoading(true)

    try {
      const response = await fetch(
        'http://localhost:3000/api/fraud-rings/detect',
        {
          method: 'POST'
        }
      )

      const data = await response.json()

      if (data.status === 'success') {
        toast.success('Fraud detection completed')
        fetchFraudRings()
        fetchMetrics()
      }
    } catch (error) {
      toast.error('Detection failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <h1>🛡️ FinEdge Fraud Detection Dashboard</h1>

        <button
          className="btn-primary"
          onClick={runDetection}
          disabled={loading}
        >
          {loading ? 'Running...' : 'Run Detection'}
        </button>
      </div>

      <div className="metrics-container">
        <MetricsCard
          label="Transactions"
          value={metrics.transactions}
          icon="📊"
        />

        <MetricsCard
          label="Rings Detected"
          value={metrics.rings_detected}
          icon="🎯"
        />

        <MetricsCard
          label="Total Exposure"
          value={`₹${Number(metrics.total_exposure).toLocaleString()}`}
          icon="💰"
        />

        <MetricsCard
          label="Avg Confidence"
          value={`${(metrics.confidence_avg * 100).toFixed(0)}%`}
          icon="🎲"
        />

        <MetricsCard
          label="Flagged Transactions"
          value={metrics.rings_blocked}
          icon="🚨"
        />
      </div>

      <div className="panels-container">
        <FraudRingsTable
          rings={fraudRings}
          selectedRing={selectedRing}
          onSelectRing={setSelectedRing}
        />
      </div>
    </div>
  )
}

export default Dashboard
