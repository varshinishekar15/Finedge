import React from 'react'

function Header({ alertCount }) {
  return (
    <header
      style={{
        background: '#1A1F3A',
        padding: '15px 25px',
        color: 'white',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderBottom: '1px solid #2D3748'
      }}
    >
      <h2 style={{ margin: 0 }}>🛡️ FinEdge</h2>
      <div style={{ fontSize: '14px' }}>
        🔔 Alerts: <span style={{ fontWeight: 'bold', color: alertCount > 0 ? '#FF6B6B' : '#4ADE80' }}>{alertCount}</span>
      </div>
    </header>
  )
}

export default Header
