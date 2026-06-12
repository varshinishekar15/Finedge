import React from 'react'

function FraudRingsTable({ rings = [], selectedRing, onSelectRing }) {
  return (
    <div className="panel panel-table" style={{ flex: 1 }}>
      <h2>📋 Detected Fraud Rings</h2>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #334155' }}>
              <th style={{ padding: '12px', textAlign: 'left', color: '#94a3b8' }}>Cluster ID</th>
              <th style={{ padding: '12px', textAlign: 'left', color: '#94a3b8' }}>Type</th>
              <th style={{ padding: '12px', textAlign: 'left', color: '#94a3b8' }}>Members</th>
              <th style={{ padding: '12px', textAlign: 'left', color: '#94a3b8' }}>Score</th>
              <th style={{ padding: '12px', textAlign: 'left', color: '#94a3b8' }}>Status</th>
            </tr>
          </thead>
          <tbody>
            {rings.length === 0 ? (
              <tr>
                <td colSpan="5" style={{ padding: '20px', textAlign: 'center', color: '#64748b' }}>
                  No fraud rings detected yet. Run detection to get started.
                </td>
              </tr>
            ) : (
              rings.map((ring) => (
                <tr
                  key={ring.id}
                  onClick={() => onSelectRing(ring)}
                  style={{
                    borderBottom: '1px solid #334155',
                    background: selectedRing?.id === ring.id ? '#1e293b' : 'transparent',
                    cursor: 'pointer',
                    transition: 'background 0.2s'
                  }}
                >
                  <td style={{ padding: '12px' }}>{ring.cluster_id}</td>
                  <td style={{ padding: '12px' }}>{ring.fraud_type}</td>
                  <td style={{ padding: '12px' }}>{ring.member_count}</td>
                  <td style={{ padding: '12px' }}>
                    <span style={{
                      padding: '4px 8px',
                      background: ring.fraud_score > 80 ? '#DC2626' : ring.fraud_score > 50 ? '#F59E0B' : '#10B981',
                      borderRadius: '4px',
                      fontSize: '12px'
                    }}>
                      {ring.fraud_score}
                    </span>
                  </td>
                  <td style={{ padding: '12px', fontSize: '12px' }}>{ring.investigation_status}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default FraudRingsTable
