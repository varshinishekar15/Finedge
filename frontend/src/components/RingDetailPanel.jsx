import React from 'react'

function RingDetailPanel({ ring, onRefresh }) {
  if (!ring) {
    return (
      <div style={{ padding: '20px', color: '#64748b' }}>
        <p>Select a fraud ring to view details</p>
      </div>
    )
  }

  return (
    <div style={{ padding: '20px' }}>
      <div style={{ marginBottom: '20px', padding: '15px', background: '#1e293b', borderRadius: '8px' }}>
        <h3 style={{ margin: '0 0 10px 0' }}>{ring.cluster_id}</h3>
        <p style={{ margin: '5px 0', fontSize: '14px' }}>
          <strong>Type:</strong> {ring.fraud_type}
        </p>
        <p style={{ margin: '5px 0', fontSize: '14px' }}>
          <strong>Members:</strong> {ring.member_count}
        </p>
        <p style={{ margin: '5px 0', fontSize: '14px' }}>
          <strong>Fraud Score:</strong>{' '}
          <span style={{
            padding: '2px 6px',
            background: ring.fraud_score > 80 ? '#DC2626' : '#F59E0B',
            borderRadius: '4px'
          }}>
            {ring.fraud_score}
          </span>
        </p>
        <p style={{ margin: '5px 0', fontSize: '14px' }}>
          <strong>Exposure:</strong> ₹{ring.estimated_exposure || 0}
        </p>
        <p style={{ margin: '5px 0', fontSize: '14px' }}>
          <strong>Status:</strong> {ring.investigation_status}
        </p>
      </div>

      <button
        onClick={onRefresh}
        style={{
          padding: '10px 20px',
          background: '#3B82F6',
          color: 'white',
          border: 'none',
          borderRadius: '6px',
          cursor: 'pointer',
          width: '100%'
        }}
      >
        🔄 Refresh
      </button>
    </div>
  )
}

export default RingDetailPanel
