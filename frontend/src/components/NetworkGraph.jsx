import React, { useEffect, useState } from 'react'

function NetworkGraph({ fraudRings = [], selectedRing, onSelectRing }) {
  const [nodeCount, setNodeCount] = useState(0)
  const [edgeCount, setEdgeCount] = useState(0)

  useEffect(() => {
    const nodes = new Set()
    let edges = 0

    fraudRings.forEach(ring => {
      nodes.add(ring.cluster_id)
      edges += ring.member_count || 0
    })

    setNodeCount(nodes.size)
    setEdgeCount(edges)
  }, [fraudRings])

  return (
    <div
      style={{
        padding: '20px',
        background: '#0F172A',
        border: '1px solid #334155',
        borderRadius: '8px',
        minHeight: '300px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center'
      }}
    >
      <h3>📡 Fraud Network Graph</h3>
      <div style={{ fontSize: '48px', marginBottom: '20px' }}>🕸️</div>
      <p style={{ color: '#94a3b8', marginBottom: '10px' }}>
        Nodes: <strong>{nodeCount}</strong> | Edges: <strong>{edgeCount}</strong>
      </p>
      <p style={{ color: '#64748b', fontSize: '14px', textAlign: 'center' }}>
        Run detection to visualize fraud network
      </p>
    </div>
  )
}

export default NetworkGraph
