import React from 'react'

function MetricsCard({ label, value, icon }) {
  return (
    <div
      style={{
        padding: '20px',
        background: '#1e293b',
        borderRadius: '10px',
        border: '1px solid #334155',
        textAlign: 'center',
        minWidth: '150px'
      }}
    >
      <div style={{ fontSize: '32px', marginBottom: '10px' }}>{icon}</div>
      <h4 style={{ margin: '0 0 10px 0', color: '#94a3b8', fontSize: '14px' }}>{label}</h4>
      <h2 style={{ margin: 0, color: '#fff', fontSize: '28px' }}>{value}</h2>
    </div>
  )
}

export default MetricsCard
